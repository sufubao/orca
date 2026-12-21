import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type {
  WebsiteEntry,
  WebsiteHost,
  WebsiteOrigin,
  WebsiteState,
  WebsitesSnapshot
} from '../../shared/websites/websites-types'

const execFileAsync = promisify(execFile)
const HTTP_TIMEOUT_MS = 3000
const TCP_TIMEOUT_MS = 2500
const SSH_TIMEOUT_MS = 6000
const MAX_CONCURRENCY = 8

function websitesConfigPath(): string {
  return join(homedir(), '.orca', 'websites.json')
}

function isValidHost(value: unknown): value is WebsiteHost {
  return value === '39.107.124.47' || value === 'H39'
}

function isValidOrigin(value: unknown): value is WebsiteOrigin {
  return value === 'local' || value === 'ssh-relay' || value === 'hybrid'
}

function isValidState(value: unknown): value is WebsiteState {
  return value === 'online' || value === 'auth' || value === 'degraded' || value === 'unknown'
}

function normalizeEntry(raw: unknown): WebsiteEntry | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const obj = raw as Record<string, unknown>
  if (typeof obj.id !== 'string' || typeof obj.name !== 'string' || typeof obj.url !== 'string') {
    return null
  }
  const host: WebsiteHost = isValidHost(obj.host)
    ? obj.host
    : obj.url.includes('127.0.0.1')
      ? 'H39'
      : '39.107.124.47'
  const origin: WebsiteOrigin = isValidOrigin(obj.origin) ? obj.origin : 'local'
  const state: WebsiteState = isValidState(obj.state) ? obj.state : 'unknown'
  const expectedStatuses = Array.isArray(obj.expectedStatuses)
    ? obj.expectedStatuses.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    : undefined
  const healthCheck =
    obj.healthCheck === 'http' || obj.healthCheck === 'tcp' || obj.healthCheck === 'ssh-port'
      ? obj.healthCheck
      : undefined
  return {
    id: obj.id,
    name: obj.name,
    url: obj.url,
    host,
    origin,
    category: typeof obj.category === 'string' && obj.category ? obj.category : '未分类',
    state,
    description: typeof obj.description === 'string' ? obj.description : undefined,
    routeDetail: typeof obj.routeDetail === 'string' ? obj.routeDetail : '',
    sshForwardCommand:
      typeof obj.sshForwardCommand === 'string' ? obj.sshForwardCommand : undefined,
    healthCheck,
    expectedStatuses: expectedStatuses && expectedStatuses.length > 0 ? expectedStatuses : undefined
  }
}

function parsePort(urlStr: string): number | null {
  try {
    const parsed = new URL(urlStr)
    if (parsed.port) {
      return Number(parsed.port)
    }
    if (parsed.protocol === 'https:') {
      return 443
    }
    if (parsed.protocol === 'http:') {
      return 80
    }
    return null
  } catch {
    return null
  }
}

function probeTcp(hostname: string, port: number): Promise<{ state: WebsiteState; text: string }> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: hostname, port })
    let settled = false
    const finish = (state: WebsiteState, text: string): void => {
      if (settled) {
        return
      }
      settled = true
      socket.destroy()
      resolve({ state, text })
    }
    socket.setTimeout(TCP_TIMEOUT_MS, () => finish('degraded', `:${port} 超时`))
    socket.once('connect', () => finish('online', `TCP :${port} 监听中`))
    socket.once('error', (err: NodeJS.ErrnoException) => {
      const code = err.code ?? 'ERR'
      finish('degraded', code === 'ECONNREFUSED' ? `:${port} 已关闭` : `:${port} ${code}`)
    })
  })
}

function requestStatus(urlStr: string, method: 'HEAD' | 'GET'): Promise<number> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr)
    const client = parsed.protocol === 'https:' ? https : http
    const req = client.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method,
        timeout: HTTP_TIMEOUT_MS,
        rejectUnauthorized: false,
        headers: { 'User-Agent': 'Orca-Websites-Probe/1.0' }
      },
      (res) => {
        const status = res.statusCode ?? 0
        res.destroy()
        resolve(status)
      }
    )
    req.once('timeout', () => {
      req.destroy(new Error('TIMEOUT'))
    })
    req.once('error', reject)
    req.end()
  })
}

async function probeHttp(entry: WebsiteEntry): Promise<{ state: WebsiteState; text: string }> {
  try {
    let status = await requestStatus(entry.url, 'HEAD')
    if (status === 405 || status === 501) {
      status = await requestStatus(entry.url, 'GET')
    }
    if (entry.expectedStatuses?.includes(status)) {
      return { state: 'online', text: `HTTP ${status} (正常)` }
    }
    if (status >= 200 && status < 400) {
      return { state: 'online', text: `HTTP ${status}` }
    }
    if (status === 401 || status === 403) {
      return { state: 'auth', text: `HTTP ${status}` }
    }
    return { state: 'degraded', text: `HTTP ${status}` }
  } catch (err) {
    const code =
      (err as NodeJS.ErrnoException)?.code ?? (err instanceof Error ? err.message : 'ERROR')
    if (code === 'ECONNREFUSED') {
      return { state: 'degraded', text: '端口已关闭' }
    }
    if (code === 'TIMEOUT' || code === 'ETIMEDOUT') {
      return { state: 'degraded', text: '探测超时' }
    }
    return { state: 'degraded', text: String(code) }
  }
}

async function probeH39Ports(): Promise<{ ports: Set<number> | null; error?: string }> {
  try {
    const { stdout } = await execFileAsync(
      '/usr/bin/ssh',
      ['-o', 'ConnectTimeout=3', '-o', 'BatchMode=yes', 'H39', 'ss -lnt'],
      { timeout: SSH_TIMEOUT_MS, maxBuffer: 512 * 1024 }
    )
    const ports = new Set<number>()
    for (const line of stdout.split('\n')) {
      const match = line.match(/:(\d+)\s/)
      if (match) {
        ports.add(Number(match[1]))
      }
    }
    return { ports }
  } catch (err) {
    return {
      ports: null,
      error: err instanceof Error ? err.message.split('\n')[0] : 'SSH 探测失败'
    }
  }
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = Array.from<R>({ length: items.length })
  let nextIndex = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const current = nextIndex
      nextIndex += 1
      results[current] = await worker(items[current])
    }
  })
  await Promise.all(runners)
  return results
}

export async function readWebsitesSnapshot(options?: {
  probe?: boolean
}): Promise<WebsitesSnapshot> {
  const sourcePath = websitesConfigPath()
  const checkedAt = Date.now()
  let sourceExists = false
  let websites: WebsiteEntry[] = []

  try {
    const raw = await readFile(sourcePath, 'utf8')
    const parsed: unknown = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      sourceExists = true
      websites = parsed.map(normalizeEntry).filter((item): item is WebsiteEntry => item !== null)
    }
  } catch {
    sourceExists = false
  }

  if (!options?.probe || websites.length === 0) {
    return { sourcePath, sourceExists, checkedAt, probed: false, websites }
  }

  const hasH39 = websites.some((site) => site.host === 'H39' || site.healthCheck === 'ssh-port')
  const h39Result = hasH39 ? await probeH39Ports() : { ports: null }

  const probedWebsites = await mapWithConcurrency(websites, MAX_CONCURRENCY, async (site) => {
    if (site.host === 'H39' || site.healthCheck === 'ssh-port') {
      const port = parsePort(site.url)
      if (!h39Result.ports || port === null) {
        return { ...site, liveChecked: false, checkedAt }
      }
      const listening = h39Result.ports.has(port)
      return {
        ...site,
        state: (listening ? 'online' : 'degraded') as WebsiteState,
        liveStatusText: listening ? `H39 :${port} 监听中` : `H39 :${port} 未监听`,
        liveChecked: true,
        checkedAt
      }
    }

    if (site.healthCheck === 'tcp') {
      const parsed = new URL(site.url)
      const port = parsePort(site.url) ?? 80
      const res = await probeTcp(parsed.hostname, port)
      return {
        ...site,
        state: res.state,
        liveStatusText: res.text,
        liveChecked: true,
        checkedAt
      }
    }

    const res = await probeHttp(site)
    return {
      ...site,
      state: res.state,
      liveStatusText: res.text,
      liveChecked: true,
      checkedAt
    }
  })

  return {
    sourcePath,
    sourceExists,
    checkedAt: Date.now(),
    probed: true,
    probeError: h39Result.error,
    websites: probedWebsites
  }
}
