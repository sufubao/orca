import { spawn, type ChildProcess } from 'node:child_process'
import net from 'node:net'
import { app } from 'electron'
import type { WebsiteForwardResult } from '../../shared/websites/websites-types'

type ActiveTunnel = {
  host: string
  remotePort: number
  localPort: number
  proc: ChildProcess
  exited: boolean
}

const activeTunnels = new Map<string, ActiveTunnel>()
const pendingStarts = new Map<string, Promise<WebsiteForwardResult>>()
let quitHookRegistered = false

const HOST_PATTERN = /^[A-Za-z0-9._-]+$/
const CONNECT_WAIT_MS = 8000
const POLL_INTERVAL_MS = 100

function registerQuitCleanup(): void {
  if (quitHookRegistered || typeof app?.on !== 'function') {
    return
  }
  quitHookRegistered = true
  app.on('will-quit', () => {
    for (const tunnel of activeTunnels.values()) {
      if (!tunnel.exited) {
        try {
          tunnel.proc.kill('SIGTERM')
        } catch {
          // Process may already be gone.
        }
      }
    }
    activeTunnels.clear()
  })
}

function canConnectLoopback(port: number, timeoutMs = 400): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    let settled = false
    const finish = (ok: boolean): void => {
      if (settled) {
        return
      }
      settled = true
      socket.destroy()
      resolve(ok)
    }
    socket.setTimeout(timeoutMs, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

function isLocalPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen({ host: '127.0.0.1', port }, () => {
      server.close(() => resolve(true))
    })
  })
}

function allocateEphemeralPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen({ host: '127.0.0.1', port: 0 }, () => {
      const addr = server.address()
      const port = addr && typeof addr === 'object' ? addr.port : 0
      server.close(() => {
        if (port > 0) {
          resolve(port)
        } else {
          reject(new Error('无法分配本地临时端口'))
        }
      })
    })
  })
}

function rewriteLoopbackPort(rawUrl: string, localPort: number): string {
  const parsed = new URL(rawUrl)
  parsed.hostname = '127.0.0.1'
  parsed.port = String(localPort)
  return parsed.toString()
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function startTunnel(
  host: string,
  rawUrl: string,
  remotePort: number
): Promise<WebsiteForwardResult> {
  registerQuitCleanup()
  const key = `${host}:${remotePort}`
  const existing = activeTunnels.get(key)
  if (existing && !existing.exited) {
    const alive = await canConnectLoopback(existing.localPort)
    if (alive) {
      return {
        ok: true,
        localUrl: rewriteLoopbackPort(rawUrl, existing.localPort),
        localPort: existing.localPort,
        remotePort,
        host,
        reused: true
      }
    }
    try {
      existing.proc.kill('SIGTERM')
    } catch {
      // Ignore kill errors.
    }
    activeTunnels.delete(key)
  }

  let localPort = remotePort
  const preferredFree = await isLocalPortAvailable(remotePort)
  if (!preferredFree) {
    localPort = await allocateEphemeralPort()
  }

  let stderrBuf = ''
  const proc = spawn(
    '/usr/bin/ssh',
    [
      '-N',
      '-o',
      'BatchMode=yes',
      '-o',
      'ConnectTimeout=5',
      '-o',
      'ExitOnForwardFailure=yes',
      '-o',
      'ServerAliveInterval=15',
      '-o',
      'ServerAliveCountMax=3',
      '-L',
      `127.0.0.1:${localPort}:127.0.0.1:${remotePort}`,
      host
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] }
  )

  const tunnel: ActiveTunnel = {
    host,
    remotePort,
    localPort,
    proc,
    exited: false
  }
  activeTunnels.set(key, tunnel)

  proc.stderr?.on('data', (chunk: Buffer) => {
    if (stderrBuf.length < 1024) {
      stderrBuf += chunk.toString('utf8')
    }
  })

  let exitCode: number | null = null
  proc.once('exit', (code) => {
    tunnel.exited = true
    exitCode = code
    if (activeTunnels.get(key) === tunnel) {
      activeTunnels.delete(key)
    }
  })
  proc.once('error', (err) => {
    tunnel.exited = true
    stderrBuf = err.message
    if (activeTunnels.get(key) === tunnel) {
      activeTunnels.delete(key)
    }
  })

  const deadline = Date.now() + CONNECT_WAIT_MS
  while (Date.now() < deadline) {
    if (tunnel.exited) {
      const msg = stderrBuf.trim().split('\n').pop() || `ssh 进程退出 (${exitCode ?? 'error'})`
      return { ok: false, error: msg, remotePort, host }
    }
    const ready = await canConnectLoopback(localPort, 250)
    if (ready) {
      return {
        ok: true,
        localUrl: rewriteLoopbackPort(rawUrl, localPort),
        localPort,
        remotePort,
        host,
        reused: false
      }
    }
    await delay(POLL_INTERVAL_MS)
  }

  try {
    proc.kill('SIGTERM')
  } catch {
    // Ignore kill errors.
  }
  activeTunnels.delete(key)
  return {
    ok: false,
    error: stderrBuf.trim().split('\n').pop() || `SSH 隧道建立超时（${host}:${remotePort}）`,
    remotePort,
    host
  }
}

export async function ensureWebsitePortForward(args: {
  host: string
  url: string
}): Promise<WebsiteForwardResult> {
  const host = args.host.trim()
  if (!HOST_PATTERN.test(host) || host === '39.107.124.47') {
    return { ok: false, error: `不支持自动转发到主机：${host}`, host }
  }
  let remotePort: number
  try {
    const parsed = new URL(args.url)
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
      return { ok: true, localUrl: args.url, localPort: 0, remotePort: 0, host, reused: true }
    }
    remotePort = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80
  } catch {
    return { ok: false, error: '无效的 URL', host }
  }
  if (!Number.isInteger(remotePort) || remotePort < 1 || remotePort > 65535) {
    return { ok: false, error: `无效端口：${remotePort}`, host }
  }

  const key = `${host}:${remotePort}`
  const inflight = pendingStarts.get(key)
  if (inflight) {
    const res = await inflight
    if (res.ok) {
      return { ...res, localUrl: rewriteLoopbackPort(args.url, res.localPort) }
    }
    return res
  }

  const task = startTunnel(host, args.url, remotePort).finally(() => {
    pendingStarts.delete(key)
  })
  pendingStarts.set(key, task)
  return task
}
