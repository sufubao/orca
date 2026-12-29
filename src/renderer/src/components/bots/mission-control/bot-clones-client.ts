import { callBotRpc, type BotRef } from '@/lib/bot-hosts'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import type { BotAgent } from '../../../../../shared/bot-types'
import type {
  BotBrainStatus,
  BotCloneDiffResult,
  BotCloneMergeResult,
  BotCloneSpawnResult
} from '../../../../../shared/bots/bot-clone-types'

export type BotBrainFetchOutcome =
  | { ok: true; status: BotBrainStatus }
  | { ok: false; unsupported: boolean; message: string }

function isUnsupportedMethodError(error: unknown): boolean {
  const text = `${readIpcErrorDetail(error) ?? ''} ${error instanceof Error ? error.message : String(error)}`
  return /unknown method|method_not_found|not found.*bots\.brain/i.test(text)
}

export async function fetchBotBrainStatus(bot: BotRef): Promise<BotBrainFetchOutcome> {
  try {
    const res = await callBotRpc<{ status: BotBrainStatus }>(bot, 'bots.brain.status', {
      botId: bot.id
    })
    return { ok: true, status: res.status }
  } catch (error) {
    return {
      ok: false,
      unsupported: isUnsupportedMethodError(error),
      message: readIpcErrorDetail(error) ?? (error instanceof Error ? error.message : String(error))
    }
  }
}

export async function initBotBrain(bot: BotRef): Promise<BotBrainStatus> {
  const res = await callBotRpc<{ status: BotBrainStatus }>(bot, 'bots.brain.init', {
    botId: bot.id
  })
  return res.status
}

export async function spawnBotClone(
  bot: BotRef,
  input: { task: string; cloneName?: string; agent?: BotAgent; startSession?: boolean }
): Promise<BotCloneSpawnResult> {
  return callBotRpc<BotCloneSpawnResult>(bot, 'bots.clones.spawn', {
    botId: bot.id,
    task: input.task,
    ...(input.cloneName ? { cloneName: input.cloneName } : {}),
    ...(input.agent ? { agent: input.agent } : {}),
    startSession: input.startSession ?? true
  })
}

export async function fetchBotCloneDiff(bot: BotRef, cloneId: string): Promise<BotCloneDiffResult> {
  const res = await callBotRpc<{ diff: BotCloneDiffResult }>(bot, 'bots.brain.diff', {
    botId: bot.id,
    cloneId
  })
  return res.diff
}

export async function mergeBotCloneBranch(
  bot: BotRef,
  cloneId: string,
  allowProtected: boolean
): Promise<BotCloneMergeResult> {
  const res = await callBotRpc<{ result: BotCloneMergeResult }>(bot, 'bots.brain.merge', {
    botId: bot.id,
    cloneId,
    allowProtected,
    cleanupWorktree: true
  })
  return res.result
}

export async function discardBotCloneBranch(bot: BotRef, cloneId: string): Promise<void> {
  await callBotRpc<{ discarded: boolean }>(bot, 'bots.brain.discard', {
    botId: bot.id,
    cloneId
  })
}

export async function revertBotBrainSha(bot: BotRef, sha: string): Promise<string> {
  const res = await callBotRpc<{ revertCommit: string }>(bot, 'bots.brain.revert', {
    botId: bot.id,
    sha
  })
  return res.revertCommit
}
