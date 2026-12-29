import type { BotAgent } from '../bot-types'

export type BotBrainFileClass = 'memory' | 'protected' | 'other'

export type BotBrainChangedFile = {
  path: string
  classification: BotBrainFileClass
}

export type BotBrainCommit = {
  sha: string
  shortSha: string
  subject: string
  author: string
  timestampMs: number
  files: string[]
}

export type BotCloneRecord = {
  cloneId: string
  branch: string
  worktreePath: string
  baseCommit: string
  task: string
  agent: BotAgent | null
  sessionId: string | null
  createdAt: number
  aheadCommits: number
  changedFiles: BotBrainChangedFile[]
  hasProtectedChanges: boolean
  dirty: boolean
}

export type BotBrainStatus = {
  initialized: boolean
  branch: string | null
  headCommit: string | null
  headShortSha: string | null
  dirtyFiles: string[]
  clones: BotCloneRecord[]
  recentCommits: BotBrainCommit[]
}

export type BotCloneDiffResult = {
  cloneId: string
  branch: string
  baseCommit: string
  commits: BotBrainCommit[]
  changedFiles: BotBrainChangedFile[]
  hasProtectedChanges: boolean
  diff: string
  truncated: boolean
}

export type BotCloneMergeResult = {
  merged: boolean
  blockedByProtected: boolean
  mergeCommit: string | null
  cleanedUp: boolean
  changedFiles: BotBrainChangedFile[]
}

export type BotCloneSpawnResult = {
  clone: BotCloneRecord
  sessionId: string | null
}

const PROTECTED_ROOT_FILES = new Set(['SOUL.md', 'proactive.json'])
const PROTECTED_PREFIXES = ['skills/', 'panels/', 'scripts/']

/** Classifies a brain repo relative path into safe auto-merge memory vs human-gated protected evolution. */
export function classifyBotBrainPath(relativePath: string): BotBrainFileClass {
  const normalized = relativePath.replaceAll('\\', '/').replace(/^\.\//, '')
  if (normalized === 'MEMORY.md' || normalized.startsWith('memory/')) {
    return 'memory'
  }
  if (
    PROTECTED_ROOT_FILES.has(normalized) ||
    PROTECTED_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  ) {
    return 'protected'
  }
  return 'other'
}

export function hasProtectedBrainFiles(files: readonly BotBrainChangedFile[]): boolean {
  return files.some((entry) => entry.classification !== 'memory')
}
