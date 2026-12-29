import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  PROJECT_ROOM_STATUSES,
  type ProjectMemberCloneBinding,
  type ProjectRoomRecord,
  type ProjectRoomStatus
} from '../../../shared/bots/project-rooms/project-room-types'
import { botsRootFolder } from '../bot-home'

export const PROJECT_ROOM_FILE_NAME = 'project-room.json'

const VALID_STATUS_SET = new Set<string>(PROJECT_ROOM_STATUSES)

export function projectRoomFilePath(
  groupFolder: string,
  botsRoot: string = botsRootFolder()
): string {
  return join(botsRoot, groupFolder, PROJECT_ROOM_FILE_NAME)
}

function isValidMemberBinding(value: unknown): value is ProjectMemberCloneBinding {
  if (!value || typeof value !== 'object') {
    return false
  }
  const obj = value as Record<string, unknown>
  return (
    typeof obj.botId === 'string' &&
    typeof obj.botName === 'string' &&
    typeof obj.cloneId === 'string' &&
    typeof obj.branch === 'string' &&
    typeof obj.worktreePath === 'string' &&
    typeof obj.baseCommit === 'string' &&
    typeof obj.syncedAt === 'number' &&
    (obj.state === 'live' || obj.state === 'merged' || obj.state === 'discarded')
  )
}

export function parseProjectRoomRecord(raw: unknown): ProjectRoomRecord | null {
  if (!raw || typeof raw !== 'object') {
    return null
  }
  const obj = raw as Record<string, unknown>
  if (
    obj.schemaVersion !== 1 ||
    typeof obj.groupId !== 'string' ||
    typeof obj.slug !== 'string' ||
    typeof obj.status !== 'string' ||
    !VALID_STATUS_SET.has(obj.status) ||
    typeof obj.createdAt !== 'number' ||
    typeof obj.updatedAt !== 'number'
  ) {
    return null
  }
  const memberClones: Record<string, ProjectMemberCloneBinding> = {}
  if (obj.memberClones && typeof obj.memberClones === 'object') {
    for (const [key, entry] of Object.entries(obj.memberClones as Record<string, unknown>)) {
      if (isValidMemberBinding(entry)) {
        memberClones[key] = entry
      }
    }
  }
  const tags = Array.isArray(obj.tags)
    ? obj.tags.filter((tag): tag is string => typeof tag === 'string' && tag.trim().length > 0)
    : []
  return {
    schemaVersion: 1,
    groupId: obj.groupId,
    slug: obj.slug,
    ...(typeof obj.category === 'string' && obj.category.trim() ? { category: obj.category } : {}),
    tags,
    status: obj.status as ProjectRoomStatus,
    ...(typeof obj.summary === 'string' && obj.summary.trim() ? { summary: obj.summary } : {}),
    ...(typeof obj.repoPath === 'string' && obj.repoPath.trim() ? { repoPath: obj.repoPath } : {}),
    ...(typeof obj.previewUrl === 'string' && obj.previewUrl.trim()
      ? { previewUrl: obj.previewUrl }
      : {}),
    memberClones,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    ...(typeof obj.archivedAt === 'number' ? { archivedAt: obj.archivedAt } : {})
  }
}

export async function readProjectRoomRecord(
  groupFolder: string,
  botsRoot: string = botsRootFolder()
): Promise<ProjectRoomRecord | null> {
  try {
    const raw = await readFile(projectRoomFilePath(groupFolder, botsRoot), 'utf8')
    return parseProjectRoomRecord(JSON.parse(raw))
  } catch {
    return null
  }
}

export async function writeProjectRoomRecord(
  groupFolder: string,
  record: ProjectRoomRecord,
  botsRoot: string = botsRootFolder()
): Promise<void> {
  const filePath = projectRoomFilePath(groupFolder, botsRoot)
  await mkdir(dirname(filePath), { recursive: true })
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`
  await writeFile(tempPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
  await rename(tempPath, filePath)
}

export type ProjectCloneTurnContext = {
  projectName: string
  slug: string
  botName: string
  branch: string
  worktreePath: string
  mainHomeDir: string
}

/** Builds the project-room brain isolation directive injected into each member turn. */
export function buildProjectCloneTurnDirective(ctx: ProjectCloneTurnContext): string {
  return [
    `[Project Clone Brain · ${ctx.botName} @ ${ctx.projectName}]`,
    `You are the dedicated project clone of "${ctx.botName}" for project "${ctx.projectName}" (slug: ${ctx.slug}).`,
    `Your process working directory and isolated Git worktree brain is "${ctx.worktreePath}" (branch: ${ctx.branch}).`,
    `1. Read SOUL.md, MEMORY.md, memory/, and skills/ from "${ctx.worktreePath}". You have the full domain capability of "${ctx.botName}"—execute and decide within this project room without escalating routine work back to the main brain.`,
    `2. Collaborate freely with other project clones in this room using @Name. Never modify the parent main brain directory ("${ctx.mainHomeDir}").`,
    `3. Only when you discover reusable domain experience, pitfalls, or skill improvements worth feeding back to the main brain, update files inside "${ctx.worktreePath}" and commit: git -C "${ctx.worktreePath}" add -A && git -C "${ctx.worktreePath}" commit -m "learn(${ctx.slug}): <concise summary>".`
  ].join('\n')
}

export async function resolveProjectCloneTurnContext(
  group: { folder: string; name: string },
  turn: { botId: string; botName: string },
  bots: readonly { id: string; folder: string }[]
): Promise<ProjectCloneTurnContext | undefined> {
  const projectRoom = await readProjectRoomRecord(group.folder)
  const cloneBinding = projectRoom?.memberClones[turn.botId]
  if (!projectRoom || cloneBinding?.state !== 'live') {
    return undefined
  }
  const parentBot = bots.find((entry) => entry.id === turn.botId)
  if (!parentBot) {
    return undefined
  }
  return {
    projectName: group.name,
    slug: projectRoom.slug,
    botName: turn.botName,
    branch: cloneBinding.branch,
    worktreePath: cloneBinding.worktreePath,
    mainHomeDir: join(botsRootFolder(), parentBot.folder)
  }
}
