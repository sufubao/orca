import { botHostTarget, callBotRpc, forEachBotHost, type BotOnHost } from '@/lib/bot-hosts'
import { refreshBotHostGroups } from '@/lib/bot-group-list'
import { publishCreatedBotGroup, stampBotGroupHost } from '@/lib/bot-group-catalog-snapshot'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import type {
  ProjectCloneDissolveDecision,
  ProjectCloneSyncResult,
  ProjectDissolvePreview,
  ProjectDissolveResult,
  ProjectRoomRecord,
  ProjectRoomStatus,
  ProjectRoomSummary
} from '../../../../../shared/bots/project-rooms/project-room-types'

const listeners = new Set<() => void>()

export function subscribeBotProjectRooms(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function notifyBotProjectRoomsChanged(): void {
  for (const listener of listeners) {
    listener()
  }
}

export async function fetchAllBotProjectRooms(): Promise<ProjectRoomSummary[]> {
  const results = await forEachBotHost(async (host) => {
    const res = await callBotRpc<{ projects: ProjectRoomSummary[] }>(host, 'bots.projects.list', {
      includeArchived: true
    })
    return res.projects.map((project) => ({ ...project, hostId: host.hostId }))
  })
  return results.flatMap((entry) => entry.value).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function createBotProjectRoom(
  hostId: ExecutionHostId,
  input: {
    name: string
    botIds: string[]
    slug?: string
    category?: string
    tags?: string[]
    summary?: string
    repoPath?: string
    previewUrl?: string
  }
): Promise<{ group: BotGroup; project: ProjectRoomRecord }> {
  const host: BotOnHost = { hostId }
  // Ensure the host target is resolvable before invoking RPC.
  botHostTarget(hostId)
  const res = await callBotRpc<{ group: BotGroup; project: ProjectRoomRecord }>(
    host,
    'bots.projects.create',
    { ...input, openTab: false }
  )
  const stamped = stampBotGroupHost(hostId, res.group)
  publishCreatedBotGroup(stamped)
  await refreshBotHostGroups(hostId)
  notifyBotProjectRoomsChanged()
  return { group: stamped, project: res.project }
}

export async function updateBotProjectRoomMeta(
  host: BotOnHost,
  input: {
    groupId: string
    status?: ProjectRoomStatus
    category?: string | null
    tags?: string[]
    summary?: string | null
    repoPath?: string | null
    previewUrl?: string | null
  }
): Promise<ProjectRoomRecord> {
  const res = await callBotRpc<{ project: ProjectRoomRecord }>(
    host,
    'bots.projects.updateMeta',
    input
  )
  notifyBotProjectRoomsChanged()
  return res.project
}

export async function syncBotProjectRoomFromMain(
  host: BotOnHost,
  groupId: string,
  botId?: string
): Promise<ProjectCloneSyncResult[]> {
  const res = await callBotRpc<{ results: ProjectCloneSyncResult[] }>(
    host,
    'bots.projects.syncFromMain',
    { groupId, ...(botId ? { botId } : {}) }
  )
  notifyBotProjectRoomsChanged()
  return res.results
}

export async function fetchProjectRoomDissolvePreview(
  host: BotOnHost,
  groupId: string
): Promise<ProjectDissolvePreview> {
  const res = await callBotRpc<{ preview: ProjectDissolvePreview }>(
    host,
    'bots.projects.dissolvePreview',
    { groupId }
  )
  return res.preview
}

export async function dissolveBotProjectRoom(
  host: BotOnHost,
  input: {
    groupId: string
    mode: 'archive' | 'delete'
    decisions: ProjectCloneDissolveDecision[]
  }
): Promise<ProjectDissolveResult> {
  const res = await callBotRpc<ProjectDissolveResult>(host, 'bots.projects.dissolve', input)
  await refreshBotHostGroups(host.hostId)
  notifyBotProjectRoomsChanged()
  return res
}

export async function reopenBotProjectRoom(
  host: BotOnHost,
  groupId: string,
  botIds?: string[]
): Promise<{ group: BotGroup; project: ProjectRoomRecord }> {
  const res = await callBotRpc<{ group: BotGroup; project: ProjectRoomRecord }>(
    host,
    'bots.projects.reopen',
    { groupId, ...(botIds ? { botIds } : {}), openTab: false }
  )
  const stamped = stampBotGroupHost(host.hostId, res.group)
  await refreshBotHostGroups(host.hostId)
  notifyBotProjectRoomsChanged()
  return { group: stamped, project: res.project }
}
