import { randomUUID } from 'node:crypto'
import type { Bot } from '../../../shared/bot-types'
import type { BotGroup, BotGroupMember } from '../../../shared/bots/bot-group'
import { botGroupRoomMembers } from '../../../shared/bots/bot-group'
import { runKeyedSerializedOperation } from '../../../shared/concurrency/keyed-serialized-operations'
import { startBotSession } from '../bot-chat-session'
import { botHomeFolder } from '../bot-home'
import { followNewBotGroupSeats } from '../bot-home-permission-sync'
import { discardBotClone } from '../clones/bot-brain-git'
import { publishMembershipRevocation } from '../bot-group-membership-revocation'
import type { BotGroupRuntime } from '../bot-group-runtime'
import { closeMemberChat } from '../bot-mail-chat'
import { provisionProjectCloneWorktree } from './project-room-git'
import { readProjectRoomRecord, writeProjectRoomRecord } from './project-room-store'

/** Each room remembers the sessions that left it, so its Session History rows still open it. */
export function withFormerGroupSessions(previous: BotGroup, next: BotGroup): BotGroup {
  type Room = Pick<BotGroup, 'members' | 'formerSessionIds'>
  const remember = <T extends Room>(room: T, before: Room | undefined): T => {
    const left = (before?.members ?? [])
      .map((member) => member.sessionId)
      .filter((sessionId) => !room.members.some((member) => member.sessionId === sessionId))
    return left.length === 0
      ? room
      : { ...room, formerSessionIds: [...(room.formerSessionIds ?? []), ...left] }
  }
  return {
    ...remember(next, previous),
    ...(next.threads && {
      threads: next.threads.map((thread) =>
        remember(
          thread,
          previous.threads?.find((entry) => entry.id === thread.id)
        )
      )
    })
  }
}

export const closeGroupMemberSessions = async (
  groups: BotGroupRuntime,
  sessions: readonly BotGroupMember[]
): Promise<void> => {
  await Promise.allSettled(sessions.map((member) => closeMemberChat(groups.runtime, member)))
}

/** One background native session per bot; if any fails to start, the others close. */
export async function startGroupMemberSessions(
  groups: BotGroupRuntime,
  bots: readonly Bot[],
  hostLaunchDirectoryByBotId?: ReadonlyMap<string, string>
): Promise<BotGroupMember[]> {
  const started = await Promise.allSettled(
    bots.map(async (bot) => {
      const hostLaunchDirectory = hostLaunchDirectoryByBotId?.get(bot.id)
      return {
        botId: bot.id,
        sessionId: await startBotSession(groups.runtime, bot, {
          sessionId: `bot-group-member-${randomUUID()}`,
          background: true,
          ...(hostLaunchDirectory ? { hostLaunchDirectory } : {})
        })
      }
    })
  )
  const members = started.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
  const failed = started.find((result) => result.status === 'rejected')
  if (failed) {
    await closeGroupMemberSessions(groups, members)
    throw failed.reason
  }
  void followNewBotGroupSeats(groups.runtime, bots, members)
  return members
}

/** Provisions isolated clone worktrees when new main bots join an existing Project Room. */
export async function provisionJoiningProjectClones(
  groupFolder: string,
  groupName: string,
  joiningBots: readonly Bot[]
): Promise<Map<string, string> | undefined> {
  if (joiningBots.length === 0) {
    return undefined
  }
  const projectRecord = await readProjectRoomRecord(groupFolder)
  if (!projectRecord) {
    return undefined
  }
  const launchDirs = new Map<string, string>()
  for (const bot of joiningBots) {
    const existing = projectRecord.memberClones[bot.id]
    if (existing?.state === 'live') {
      launchDirs.set(bot.id, existing.worktreePath)
      continue
    }
    const binding = await provisionProjectCloneWorktree(botHomeFolder(bot), {
      botId: bot.id,
      botName: bot.name,
      projectSlug: projectRecord.slug,
      projectName: groupName
    })
    projectRecord.memberClones[bot.id] = binding
    launchDirs.set(bot.id, binding.worktreePath)
  }
  projectRecord.updatedAt = Date.now()
  await writeProjectRoomRecord(groupFolder, projectRecord)
  return launchDirs
}

/** Cleans up any live project clone worktrees when a Project Room group is directly deleted. */
export async function cleanupProjectClonesOnDelete(
  groups: BotGroupRuntime,
  groupFolder: string
): Promise<void> {
  const projectRoom = await readProjectRoomRecord(groupFolder)
  if (!projectRoom) {
    return
  }
  await Promise.allSettled(
    Object.values(projectRoom.memberClones)
      .filter((binding) => binding.state === 'live')
      .map(async (binding) => {
        const bot = groups.runtime.bots.list().find((entry) => entry.id === binding.botId)
        if (bot) {
          await discardBotClone(botHomeFolder(bot), binding.cloneId)
        }
      })
  )
}

/** Closes live member sessions of an archived project room while keeping room history intact. */
export function archiveProjectRoomGroupSessions(
  groups: BotGroupRuntime,
  groupId: string
): Promise<void> {
  return runKeyedSerializedOperation(groups.queues, groupId, async () => {
    const group = groups.store.get(groupId)
    const allMembers = botGroupRoomMembers(group).flat()
    publishMembershipRevocation(allMembers)
    await closeGroupMemberSessions(groups, allMembers)
  })
}

/** Reopens an archived project room by starting fresh member sessions bound to new clone worktrees. */
export function reopenProjectRoomGroupMembers(
  groups: BotGroupRuntime,
  groupId: string,
  bots: readonly Bot[],
  hostLaunchDirectoryByBotId: ReadonlyMap<string, string>
): Promise<BotGroup> {
  return runKeyedSerializedOperation(groups.queues, groupId, async () => {
    const previous = groups.store.get(groupId)
    const freshMembers = await startGroupMemberSessions(groups, bots, hostLaunchDirectoryByBotId)
    const prevReply = previous.replyMode
    const next: BotGroup = {
      ...withFormerGroupSessions(previous, { ...previous, members: freshMembers }),
      members: freshMembers,
      revision: previous.revision + 1,
      replyMode:
        prevReply.kind === 'bot' && bots.some((bot) => bot.id === prevReply.botId)
          ? prevReply
          : { kind: 'bot', botId: bots[0].id }
    }
    groups.store.put(next)
    groups.changed(groupId)
    return next
  })
}
