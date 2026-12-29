import { randomUUID } from 'node:crypto'
import type { Bot } from '../../../shared/bot-types'
import type { BotGroup } from '../../../shared/bots/bot-group'
import {
  sanitizeProjectSlug,
  type ProjectCloneSyncResult,
  type ProjectMemberCloneBinding,
  type ProjectRoomRecord,
  type ProjectRoomSummary
} from '../../../shared/bots/project-rooms/project-room-types'
import type {
  BotProjectCreateInput,
  BotProjectSyncFromMainInput,
  BotProjectUpdateMetaInput
} from '../../../shared/rpc-contract/bot-project-params'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import { InvalidArgumentError } from '../../runtime/rpc/core'
import { botHomeFolder } from '../bot-home'
import { discardBotClone } from '../clones/bot-brain-git'
import { createBotGroup, requireGroupBots } from '../bot-group-membership'
import { sendBotGroupMessage } from '../bot-group-delivery'
import { openGroupRoomTabs, type BotGroupRoomTabOptions } from '../bot-group-room-tabs'
import { runtimeBotGroups } from '../bot-group-runtime'
import {
  provisionProjectCloneWorktree,
  readProjectCloneLiveStatus,
  syncProjectCloneFromMain
} from './project-room-git'
import { readProjectRoomRecord, writeProjectRoomRecord } from './project-room-store'

export {
  dissolveProjectRoom,
  previewProjectRoomDissolve,
  reopenProjectRoom
} from './project-room-dissolve'

function findBotById(runtime: OrcaRuntimeService, botId: string): Bot | undefined {
  return runtime.bots.list().find((entry) => entry.id === botId)
}

function normalizeOptionalString(value: string | null | undefined): string | undefined {
  const trimmed = typeof value === 'string' ? value.trim() : ''
  return trimmed.length > 0 ? trimmed : undefined
}

function optionalField(
  incoming: string | null | undefined,
  current: string | undefined
): string | undefined {
  if (incoming === null) {
    return undefined
  }
  return incoming !== undefined ? normalizeOptionalString(incoming) : current
}

function requireProjectGroup(runtime: OrcaRuntimeService, groupId: string): BotGroup {
  runtime.bots.assertEnabled()
  return runtimeBotGroups(runtime).store.get(groupId)
}

async function requireProjectRecord(group: BotGroup): Promise<ProjectRoomRecord> {
  const record = await readProjectRoomRecord(group.folder)
  if (!record) {
    throw new InvalidArgumentError(`Group ${group.id} is not a project room.`)
  }
  return record
}

export async function listProjectRooms(
  runtime: OrcaRuntimeService,
  options: { includeArchived?: boolean } = {}
): Promise<ProjectRoomSummary[]> {
  if (!runtime.bots.enabled()) {
    return []
  }
  const groups = runtimeBotGroups(runtime).store.listing()
  const includeArchived = options.includeArchived !== false
  const summaries = await Promise.all(
    groups.map(async (group): Promise<ProjectRoomSummary | null> => {
      const record = await readProjectRoomRecord(group.folder)
      if (!record || (!includeArchived && record.status === 'archived')) {
        return null
      }
      const liveClones = await Promise.all(
        Object.values(record.memberClones).map(async (binding) => {
          const bot = findBotById(runtime, binding.botId)
          if (!bot) {
            return {
              ...binding,
              aheadCommits: 0,
              changedFiles: [],
              hasProtectedChanges: false,
              dirty: false,
              worktreeExists: false
            }
          }
          return readProjectCloneLiveStatus(botHomeFolder(bot), binding)
        })
      )
      const pendingLearningCount = liveClones.reduce(
        (sum, clone) => sum + (clone.aheadCommits > 0 || clone.dirty ? 1 : 0),
        0
      )
      return {
        groupId: group.id,
        hostId: group.hostId,
        groupName: group.name,
        folder: group.folder,
        slug: record.slug,
        ...(record.category ? { category: record.category } : {}),
        tags: record.tags,
        status: record.status,
        ...(record.summary ? { summary: record.summary } : {}),
        ...(record.repoPath ? { repoPath: record.repoPath } : {}),
        ...(record.previewUrl ? { previewUrl: record.previewUrl } : {}),
        memberBotIds: group.members.map((member) => member.botId),
        memberClones: liveClones,
        pendingLearningCount,
        hasProtectedLearnings: liveClones.some((clone) => clone.hasProtectedChanges),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        ...(record.archivedAt !== undefined ? { archivedAt: record.archivedAt } : {})
      }
    })
  )
  return summaries
    .filter((item): item is ProjectRoomSummary => item !== null)
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

function resolveProjectBotIds(
  runtime: OrcaRuntimeService,
  input: Pick<BotProjectCreateInput, 'botIds' | 'botNames'>
): string[] {
  const localBots = runtime.bots.list().filter((entry) => entry.hostId === 'local')
  const resolved = new Set<string>(input.botIds ?? [])
  for (const rawName of input.botNames ?? []) {
    const target = rawName.trim()
    const matches = localBots.filter((entry) => entry.name === target)
    if (matches.length === 0) {
      throw new InvalidArgumentError(`Local bot not found by name: ${target}`)
    }
    if (matches.length > 1) {
      const ids = matches.map((m) => `${m.id} (${m.folder})`).join(', ')
      throw new InvalidArgumentError(
        `Multiple local bots share name "${target}"; specify botIds instead: ${ids}`
      )
    }
    resolved.add(matches[0].id)
  }
  if (resolved.size === 0) {
    throw new InvalidArgumentError('At least one local bot is required to create a project room.')
  }
  return [...resolved]
}

export async function createProjectRoom(
  runtime: OrcaRuntimeService,
  input: BotProjectCreateInput,
  tabOptions: BotGroupRoomTabOptions = {}
): Promise<{ group: BotGroup; project: ProjectRoomRecord }> {
  const groups = runtimeBotGroups(runtime)
  const botIds = resolveProjectBotIds(runtime, input)
  const bots = requireGroupBots(groups, botIds)
  const slug = sanitizeProjectSlug(input.slug?.trim() || input.name)
  const provisioned: { bot: Bot; binding: ProjectMemberCloneBinding }[] = []
  try {
    for (const bot of bots) {
      const binding = await provisionProjectCloneWorktree(botHomeFolder(bot), {
        botId: bot.id,
        botName: bot.name,
        projectSlug: slug,
        projectName: input.name
      })
      provisioned.push({ bot, binding })
    }
    const hostLaunchDirectoryByBotId = new Map(
      provisioned.map(({ bot, binding }) => [bot.id, binding.worktreePath])
    )
    const group = groups.named(
      await createBotGroup(groups, { name: input.name, botIds }, { hostLaunchDirectoryByBotId })
    )
    const now = Date.now()
    const memberClones: Record<string, ProjectMemberCloneBinding> = {}
    for (const { binding } of provisioned) {
      memberClones[binding.botId] = binding
    }
    const category = normalizeOptionalString(input.category)
    const summary = normalizeOptionalString(input.summary)
    const repoPath = normalizeOptionalString(input.repoPath)
    const previewUrl = normalizeOptionalString(input.previewUrl)
    const project: ProjectRoomRecord = {
      schemaVersion: 1,
      groupId: group.id,
      slug,
      ...(category ? { category } : {}),
      tags: input.tags ?? [],
      status: 'active',
      ...(summary ? { summary } : {}),
      ...(repoPath ? { repoPath } : {}),
      ...(previewUrl ? { previewUrl } : {}),
      memberClones,
      createdAt: now,
      updatedAt: now
    }
    await writeProjectRoomRecord(group.folder, project)
    if (tabOptions.openTab) {
      await openGroupRoomTabs(groups, group)
    }
    if (input.initialMessage) {
      await sendBotGroupMessage(groups, {
        groupId: group.id,
        messageId: randomUUID(),
        revision: group.revision,
        text: input.initialMessage
      })
    }
    groups.changed(group.id)
    return { group, project }
  } catch (error) {
    await Promise.allSettled(
      provisioned.map(({ bot, binding }) => discardBotClone(botHomeFolder(bot), binding.cloneId))
    )
    throw error
  }
}

export async function updateProjectRoomMeta(
  runtime: OrcaRuntimeService,
  input: BotProjectUpdateMetaInput
): Promise<ProjectRoomRecord> {
  const group = requireProjectGroup(runtime, input.groupId)
  const current = await requireProjectRecord(group)
  const next: ProjectRoomRecord = {
    ...current,
    ...(input.status ? { status: input.status } : {}),
    ...(input.tags ? { tags: input.tags } : {}),
    category: optionalField(input.category, current.category),
    summary: optionalField(input.summary, current.summary),
    repoPath: optionalField(input.repoPath, current.repoPath),
    previewUrl: optionalField(input.previewUrl, current.previewUrl),
    updatedAt: Date.now()
  }
  await writeProjectRoomRecord(group.folder, next)
  runtimeBotGroups(runtime).changed(group.id)
  return next
}

export async function syncProjectRoomFromMain(
  runtime: OrcaRuntimeService,
  input: BotProjectSyncFromMainInput
): Promise<ProjectCloneSyncResult[]> {
  const group = requireProjectGroup(runtime, input.groupId)
  const record = await requireProjectRecord(group)
  const targets = Object.values(record.memberClones).filter(
    (binding) => binding.state === 'live' && (!input.botId || binding.botId === input.botId)
  )
  const results: ProjectCloneSyncResult[] = []
  let changed = false
  for (const binding of targets) {
    const bot = findBotById(runtime, binding.botId)
    if (!bot) {
      results.push({
        botId: binding.botId,
        botName: binding.botName,
        cloneId: binding.cloneId,
        synced: false,
        upToDate: false,
        conflicts: [],
        error: 'Parent main bot no longer exists.'
      })
      continue
    }
    const res = await syncProjectCloneFromMain(botHomeFolder(bot), binding)
    results.push(res)
    if (res.synced && res.headCommit) {
      record.memberClones[binding.botId] = {
        ...binding,
        baseCommit: res.headCommit,
        syncedAt: Date.now()
      }
      changed = true
    }
  }
  if (changed) {
    record.updatedAt = Date.now()
    await writeProjectRoomRecord(group.folder, record)
    runtimeBotGroups(runtime).changed(group.id)
  }
  return results
}
