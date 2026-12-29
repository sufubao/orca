import type { Bot } from '../../../shared/bot-types'
import type { BotGroup } from '../../../shared/bots/bot-group'
import type {
  ProjectCloneDissolveDecision,
  ProjectCloneDissolveOutcome,
  ProjectDissolvePreview,
  ProjectDissolveResult,
  ProjectMemberCloneBinding,
  ProjectRoomRecord
} from '../../../shared/bots/project-rooms/project-room-types'
import type {
  BotProjectDissolveInput,
  BotProjectReopenInput
} from '../../../shared/rpc-contract/bot-project-params'
import type { OrcaRuntimeService } from '../../runtime/orca-runtime'
import { InvalidArgumentError } from '../../runtime/rpc/core'
import { botHomeFolder } from '../bot-home'
import { discardBotClone } from '../clones/bot-brain-git'
import {
  archiveBotGroupSessions,
  deleteBotGroup,
  reopenBotGroupMembers,
  requireGroupBots
} from '../bot-group-membership'
import { openGroupRoomTabs, type BotGroupRoomTabOptions } from '../bot-group-room-tabs'
import { runtimeBotGroups } from '../bot-group-runtime'
import {
  executeProjectCloneDissolve,
  previewProjectCloneDissolve,
  provisionProjectCloneWorktree
} from './project-room-git'
import { readProjectRoomRecord, writeProjectRoomRecord } from './project-room-store'

function findBotById(runtime: OrcaRuntimeService, botId: string): Bot | undefined {
  return runtime.bots.list().find((entry) => entry.id === botId)
}

async function requireProjectContext(
  runtime: OrcaRuntimeService,
  groupId: string
): Promise<{ group: BotGroup; record: ProjectRoomRecord }> {
  runtime.bots.assertEnabled()
  const group = runtimeBotGroups(runtime).store.get(groupId)
  const record = await readProjectRoomRecord(group.folder)
  if (!record) {
    throw new InvalidArgumentError(`Group ${group.id} is not a project room.`)
  }
  return { group, record }
}

export async function previewProjectRoomDissolve(
  runtime: OrcaRuntimeService,
  groupId: string
): Promise<ProjectDissolvePreview> {
  const { group, record } = await requireProjectContext(runtime, groupId)
  const clones = await Promise.all(
    Object.values(record.memberClones).map(async (binding) => {
      const bot = findBotById(runtime, binding.botId)
      if (!bot) {
        return {
          botId: binding.botId,
          botName: binding.botName,
          cloneId: binding.cloneId,
          branch: binding.branch,
          worktreePath: binding.worktreePath,
          baseCommit: binding.baseCommit,
          worktreeExists: false,
          dirty: false,
          dirtyFiles: [],
          aheadCommits: 0,
          commits: [],
          changedFiles: [],
          hasProtectedChanges: false,
          diff: '',
          truncated: false
        }
      }
      return previewProjectCloneDissolve(botHomeFolder(bot), binding)
    })
  )
  return { groupId: group.id, groupName: group.name, slug: record.slug, clones }
}

export async function dissolveProjectRoom(
  runtime: OrcaRuntimeService,
  input: BotProjectDissolveInput
): Promise<ProjectDissolveResult> {
  const groups = runtimeBotGroups(runtime)
  const { group, record } = await requireProjectContext(runtime, input.groupId)
  const decisionByBotId = new Map<string, ProjectCloneDissolveDecision>(
    input.decisions.map((decision) => [decision.botId, decision])
  )
  const outcomes: ProjectCloneDissolveOutcome[] = []
  for (const binding of Object.values(record.memberClones)) {
    const decision: ProjectCloneDissolveDecision = decisionByBotId.get(binding.botId) ?? {
      botId: binding.botId,
      action: 'discard'
    }
    const bot = findBotById(runtime, binding.botId)
    if (!bot) {
      outcomes.push({
        botId: binding.botId,
        botName: binding.botName,
        cloneId: binding.cloneId,
        action: decision.action,
        merged: false,
        blockedByProtected: false,
        mergeCommit: null,
        cleanedUp: true
      })
      continue
    }
    const outcome = await executeProjectCloneDissolve(botHomeFolder(bot), binding, decision)
    outcomes.push(outcome)
    if (outcome.cleanedUp) {
      record.memberClones[binding.botId] = {
        ...binding,
        state: outcome.merged ? 'merged' : 'discarded',
        mergeCommit: outcome.mergeCommit
      }
    }
  }
  const hasBlockedOrFailed = outcomes.some((o) => o.blockedByProtected || Boolean(o.error))
  if (hasBlockedOrFailed) {
    record.updatedAt = Date.now()
    await writeProjectRoomRecord(group.folder, record)
    groups.changed(group.id)
    return { groupId: group.id, mode: input.mode, outcomes, project: record }
  }
  if (input.mode === 'delete') {
    await deleteBotGroup(groups, group.id)
    return { groupId: group.id, mode: 'delete', outcomes, project: null }
  }
  await archiveBotGroupSessions(groups, group.id)
  const now = Date.now()
  record.status = 'archived'
  record.archivedAt = now
  record.updatedAt = now
  await writeProjectRoomRecord(group.folder, record)
  groups.changed(group.id)
  return { groupId: group.id, mode: 'archive', outcomes, project: record }
}

export async function reopenProjectRoom(
  runtime: OrcaRuntimeService,
  input: BotProjectReopenInput,
  tabOptions: BotGroupRoomTabOptions = {}
): Promise<{ group: BotGroup; project: ProjectRoomRecord }> {
  const groups = runtimeBotGroups(runtime)
  const { group, record } = await requireProjectContext(runtime, input.groupId)
  const targetBotIds =
    input.botIds ??
    (group.members.length > 0
      ? group.members.map((member) => member.botId)
      : Object.keys(record.memberClones))
  const bots = requireGroupBots(groups, targetBotIds)
  const provisioned: { bot: Bot; binding: ProjectMemberCloneBinding }[] = []
  try {
    for (const bot of bots) {
      const binding = await provisionProjectCloneWorktree(botHomeFolder(bot), {
        botId: bot.id,
        botName: bot.name,
        projectSlug: record.slug,
        projectName: group.name
      })
      provisioned.push({ bot, binding })
    }
    const hostLaunchDirectoryByBotId = new Map(
      provisioned.map(({ bot, binding }) => [bot.id, binding.worktreePath])
    )
    const updatedGroup = groups.named(
      await reopenBotGroupMembers(groups, group.id, bots, hostLaunchDirectoryByBotId)
    )
    const now = Date.now()
    const nextClones: Record<string, ProjectMemberCloneBinding> = { ...record.memberClones }
    for (const { binding } of provisioned) {
      nextClones[binding.botId] = binding
    }
    const nextRecord: ProjectRoomRecord = {
      ...record,
      status: 'active',
      memberClones: nextClones,
      updatedAt: now,
      archivedAt: undefined
    }
    await writeProjectRoomRecord(updatedGroup.folder, nextRecord)
    if (tabOptions.openTab) {
      await openGroupRoomTabs(groups, updatedGroup)
    }
    groups.changed(updatedGroup.id)
    return { group: updatedGroup, project: nextRecord }
  } catch (error) {
    await Promise.allSettled(
      provisioned.map(({ bot, binding }) => discardBotClone(botHomeFolder(bot), binding.cloneId))
    )
    throw error
  }
}
