import { execFile } from 'node:child_process'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import type { BotAgent } from '../../../shared/bot-types'
import {
  classifyBotBrainPath,
  type BotBrainChangedFile,
  type BotBrainCommit
} from '../../../shared/bots/bot-clone-types'

const execFileAsync = promisify(execFile)

export const BOT_CLONES_DIR_NAME = '.clones'
export const BOT_CLONE_BRANCH_PREFIX = 'clone/'
export const CLONE_BRIEF_FILE = '.clone-brief.md'
const CLONE_REGISTRY_FILE = '.registry.json'
const GIT_TIMEOUT_MS = 20_000

const REQUIRED_GITIGNORE_LINES = [
  '.clones/',
  '.clone-brief.md',
  '.state/',
  '.agents/',
  '.claude/',
  '*.sqlite',
  '*.sqlite-shm',
  '*.sqlite-wal',
  '*.sock',
  '*.pid',
  '.env',
  '.env.*',
  'node_modules/'
]

const CLONE_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,47}$/
const SHA_PATTERN = /^[0-9a-f]{7,40}$/i

export type StoredCloneMeta = {
  cloneId: string
  branch: string
  worktreePath: string
  baseCommit: string
  task: string
  agent: BotAgent | null
  sessionId: string | null
  createdAt: number
}

export function sanitizeCloneId(raw: string): string | null {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replaceAll(/[^a-z0-9-]+/g, '-')
    .replaceAll(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)
  return CLONE_ID_PATTERN.test(normalized) ? normalized : null
}

export function sanitizeCommitSha(raw: string): string | null {
  const trimmed = raw.trim()
  return SHA_PATTERN.test(trimmed) ? trimmed : null
}

export function assertConfinedClonePath(homeDir: string, cloneId: string): string {
  const clonesRoot = resolve(homeDir, BOT_CLONES_DIR_NAME)
  const target = resolve(clonesRoot, cloneId)
  if (!target.startsWith(`${clonesRoot}${sep}`)) {
    throw new Error(`Invalid clone path for id: ${cloneId}`)
  }
  return target
}

export async function runGit(cwd: string, args: readonly string[]): Promise<string> {
  const { stdout } = await execFileAsync('git', [...args], {
    cwd,
    timeout: GIT_TIMEOUT_MS,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true
  })
  return stdout
}

export async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await stat(targetPath)
    return true
  } catch {
    return false
  }
}

export async function isBotBrainGitRepo(homeDir: string): Promise<boolean> {
  return pathExists(join(homeDir, '.git'))
}

export async function ensureBrainGitignore(homeDir: string): Promise<void> {
  const ignorePath = join(homeDir, '.gitignore')
  const existing = await readFile(ignorePath, 'utf8').catch(() => '')
  const lines = existing
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const missing = REQUIRED_GITIGNORE_LINES.filter((entry) => !lines.includes(entry))
  if (missing.length === 0 && existing.length > 0) {
    return
  }
  const prefix = existing.trimEnd()
  const block = missing.join('\n')
  const next = prefix ? `${prefix}\n${block}\n` : `# Orca Bot Git Brain\n${block}\n`
  await writeFile(ignorePath, next, 'utf8')
}

export async function ensureRepoIdentity(homeDir: string, botName: string): Promise<void> {
  const name = await runGit(homeDir, ['config', '--get', 'user.name']).catch(() => '')
  if (!name.trim()) {
    await runGit(homeDir, ['config', 'user.name', `Orca Bot (${botName})`])
  }
  const email = await runGit(homeDir, ['config', '--get', 'user.email']).catch(() => '')
  if (!email.trim()) {
    await runGit(homeDir, ['config', 'user.email', 'bot@orca.local'])
  }
}

export async function commitAllIfDirty(homeDir: string, message: string): Promise<string | null> {
  await runGit(homeDir, ['add', '-A'])
  const status = (await runGit(homeDir, ['status', '--porcelain'])).trim()
  if (!status) {
    return null
  }
  await runGit(homeDir, ['commit', '-m', message])
  return (await runGit(homeDir, ['rev-parse', 'HEAD'])).trim()
}

export async function readCloneRegistry(homeDir: string): Promise<Record<string, StoredCloneMeta>> {
  const file = join(homeDir, BOT_CLONES_DIR_NAME, CLONE_REGISTRY_FILE)
  const raw = await readFile(file, 'utf8').catch(() => null)
  if (!raw) {
    return {}
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, StoredCloneMeta>
    }
  } catch {
    return {}
  }
  return {}
}

export async function writeCloneRegistry(
  homeDir: string,
  registry: Record<string, StoredCloneMeta>
): Promise<void> {
  const dir = join(homeDir, BOT_CLONES_DIR_NAME)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, CLONE_REGISTRY_FILE), `${JSON.stringify(registry, null, 2)}\n`, 'utf8')
}

export async function setCloneSessionId(
  homeDir: string,
  cloneId: string,
  sessionId: string
): Promise<void> {
  const registry = await readCloneRegistry(homeDir)
  const current = registry[cloneId]
  if (!current) {
    return
  }
  registry[cloneId] = { ...current, sessionId }
  await writeCloneRegistry(homeDir, registry)
}

export async function readGitLog(
  homeDir: string,
  revRange: string,
  limit: number
): Promise<BotBrainCommit[]> {
  const format = '%H%x1f%h%x1f%s%x1f%an%x1f%ct%x1e'
  const raw = await runGit(homeDir, [
    'log',
    revRange,
    '-n',
    String(limit),
    `--format=${format}`,
    '--name-only'
  ]).catch(() => '')
  if (!raw.trim()) {
    return []
  }
  const commits: BotBrainCommit[] = []
  const records = raw.split('\x1e')
  for (let i = 0; i < records.length; i += 1) {
    const chunk = records[i]?.trim()
    if (!chunk || !chunk.includes('\x1f')) {
      continue
    }
    const parts = chunk.split('\x1f')
    const sha = parts[0]?.trim()
    const shortSha = parts[1]?.trim()
    if (!sha || !shortSha) {
      continue
    }
    const subject = parts[2]?.trim() || '(no subject)'
    const author = parts[3]?.trim() || 'unknown'
    const [tsLine, ...inlineFiles] = (parts[4] ?? '').split('\n')
    const nextChunk = records[i + 1]
    const trailingFiles =
      nextChunk && !nextChunk.trim().includes('\x1f')
        ? nextChunk
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
        : []
    commits.push({
      sha,
      shortSha,
      subject,
      author,
      timestampMs: Number(tsLine?.trim() || '0') * 1000,
      files: [...inlineFiles.map((line) => line.trim()).filter(Boolean), ...trailingFiles]
    })
  }
  return commits
}

export async function listChangedFilesBetween(
  homeDir: string,
  baseRef: string,
  headRef: string
): Promise<BotBrainChangedFile[]> {
  const raw = await runGit(homeDir, ['diff', '--name-only', `${baseRef}...${headRef}`]).catch(
    () => ''
  )
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((filePath) => ({
      path: filePath,
      classification: classifyBotBrainPath(filePath)
    }))
}
