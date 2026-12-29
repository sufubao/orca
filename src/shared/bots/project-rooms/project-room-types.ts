import type { BotBrainChangedFile, BotBrainCommit } from '../bot-clone-types'

export const PROJECT_ROOM_STATUSES = ['active', 'review', 'shipped', 'archived'] as const

export type ProjectRoomStatus = (typeof PROJECT_ROOM_STATUSES)[number]

export type ProjectMemberCloneState = 'live' | 'merged' | 'discarded'

export type ProjectMemberCloneBinding = {
  botId: string
  botName: string
  cloneId: string
  branch: string
  worktreePath: string
  baseCommit: string
  syncedAt: number
  state: ProjectMemberCloneState
  mergeCommit?: string | null
}

export type ProjectRoomRecord = {
  schemaVersion: 1
  groupId: string
  slug: string
  category?: string
  tags: string[]
  status: ProjectRoomStatus
  summary?: string
  repoPath?: string
  previewUrl?: string
  memberClones: Record<string, ProjectMemberCloneBinding>
  createdAt: number
  updatedAt: number
  archivedAt?: number
}

export type ProjectMemberCloneLiveStatus = ProjectMemberCloneBinding & {
  aheadCommits: number
  changedFiles: BotBrainChangedFile[]
  hasProtectedChanges: boolean
  dirty: boolean
  worktreeExists: boolean
}

export type ProjectRoomSummary = {
  groupId: string
  hostId: string
  groupName: string
  folder: string
  slug: string
  category?: string
  tags: string[]
  status: ProjectRoomStatus
  summary?: string
  repoPath?: string
  previewUrl?: string
  memberBotIds: string[]
  memberClones: ProjectMemberCloneLiveStatus[]
  pendingLearningCount: number
  hasProtectedLearnings: boolean
  createdAt: number
  updatedAt: number
  archivedAt?: number
}

export type ProjectCloneSyncResult = {
  botId: string
  botName: string
  cloneId: string
  synced: boolean
  upToDate: boolean
  conflicts: string[]
  error?: string
  headCommit?: string
}

export type ProjectCloneDissolvePreviewItem = {
  botId: string
  botName: string
  cloneId: string
  branch: string
  worktreePath: string
  baseCommit: string
  worktreeExists: boolean
  dirty: boolean
  dirtyFiles: string[]
  aheadCommits: number
  commits: BotBrainCommit[]
  changedFiles: BotBrainChangedFile[]
  hasProtectedChanges: boolean
  diff: string
  truncated: boolean
}

export type ProjectDissolvePreview = {
  groupId: string
  groupName: string
  slug: string
  clones: ProjectCloneDissolvePreviewItem[]
}

export type ProjectCloneDissolveDecision = {
  botId: string
  action: 'merge' | 'discard'
  autoCommitDirty?: boolean
  allowProtected?: boolean
}

export type ProjectCloneDissolveOutcome = {
  botId: string
  botName: string
  cloneId: string
  action: 'merge' | 'discard'
  merged: boolean
  blockedByProtected: boolean
  mergeCommit: string | null
  cleanedUp: boolean
  error?: string
}

export type ProjectDissolveResult = {
  groupId: string
  mode: 'archive' | 'delete'
  outcomes: ProjectCloneDissolveOutcome[]
  project: ProjectRoomRecord | null
}

/** Normalizes a project title or custom slug into a Git-branch-safe identifier. */
export function sanitizeProjectSlug(raw: string): string {
  const ascii = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 36)
  return ascii || 'project'
}

/** True when a project room should remain visible in the primary Bots sidebar list. */
export function isProjectRoomSidebarVisible(status: ProjectRoomStatus): boolean {
  return status === 'active'
}

export function filterProjectRoomSummaries(
  projects: readonly ProjectRoomSummary[],
  options: {
    status?: ProjectRoomStatus | 'all'
    category?: string | 'all'
    query?: string
  }
): ProjectRoomSummary[] {
  const query = options.query?.trim().toLowerCase() ?? ''
  return projects.filter((project) => {
    if (options.status && options.status !== 'all' && project.status !== options.status) {
      return false
    }
    if (
      options.category &&
      options.category !== 'all' &&
      (project.category ?? '') !== options.category
    ) {
      return false
    }
    if (!query) {
      return true
    }
    const haystack = [
      project.groupName,
      project.slug,
      project.category ?? '',
      project.summary ?? '',
      ...project.tags,
      ...project.memberClones.map((clone) => clone.botName)
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(query)
  })
}
