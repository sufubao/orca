// Dedicated background work session per Bot: isolates peer handoffs, automations, and
// internal wakeups from the human-facing Home Chat (`chatSessionId`) context and transcript.
import { randomUUID } from 'node:crypto'
import type { Bot } from '../../shared/bot-types'
import { runKeyedSerializedOperation } from '../../shared/concurrency/keyed-serialized-operations'
import type { BotHomeOf } from '../../shared/bots/bot-home-of'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import type { StructuredAgentTurnHost } from '../runtime/orchestration/turn-delivery/send-agent-turn'
import { deliver, type BotChatSender, type BotRunFields, type Delivered } from './bot-chat-delivery'
import type { BotChatHost } from './bot-chat-session'
import { persistBotStore, requireBotStore } from './bot-controller-store'

const workSessionQueues = new Map<string, Promise<void>>()

/** True when a turn is internal Bot traffic (peer handoff/reply, automation, or kickoff) rather than human chat. */
export function isInternalBotTurn(from?: BotChatSender, run?: BotRunFields): boolean {
  if (run?.automationRun) {
    return true
  }
  if (!from || from === 'card-answer') {
    return false
  }
  if (from === 'bot-created') {
    return true
  }
  if ('kind' in from && from.kind === 'took-over') {
    return false
  }
  return true
}

export async function saveBotWorkSessionOnRuntime(
  runtime: OrcaRuntimeService,
  id: string,
  workSessionId: string,
  agent: Bot['agent']
): Promise<Bot> {
  const store = requireBotStore(runtime.requireStore())
  const bot = store.getBots().find((entry) => entry.id === id)
  if (!bot) {
    throw new Error('bot_not_found')
  }
  const next: Bot = {
    ...bot,
    workSessionId,
    workSessionAgent: agent,
    updatedAt: Date.now()
  }
  store.saveBot(next)
  await persistBotStore(store)
  return next
}

export type BotWorkChatHooks = {
  createWorkChat: (bot: Bot, sessionId: string) => Promise<void>
  saveWorkSession: (botId: string, workSessionId: string, agent: Bot['agent']) => Promise<Bot>
}

export async function ensureBotWorkSession(
  hooks: BotWorkChatHooks & { getBot: (botId: string) => Bot },
  host: BotChatHost,
  botId: string
): Promise<string> {
  return runKeyedSerializedOperation(workSessionQueues, `${botId}:work`, async () => {
    const bot = hooks.getBot(botId)
    const existing = bot.workSessionId
    if (
      existing &&
      (!bot.workSessionAgent || bot.workSessionAgent === bot.agent) &&
      host.deps.store.getConversation(existing)
    ) {
      return existing
    }
    const sessionId = randomUUID()
    await hooks.createWorkChat(bot, sessionId)
    await hooks.saveWorkSession(bot.id, sessionId, bot.agent)
    return sessionId
  })
}

export function routeInternalBotTurn(
  hooks: BotWorkChatHooks | undefined,
  getBot: (botId: string) => Bot,
  deliverUnderLock: (
    lockKey: string,
    botId: string,
    work: (host: BotChatHost, bot: Bot, admitting: StructuredAgentTurnHost) => Promise<Delivered>
  ) => Promise<Delivered>,
  botId: string,
  of: BotHomeOf,
  text: string,
  from?: BotChatSender,
  run?: BotRunFields
): Promise<Delivered> | null {
  if (!hooks || of !== 'owner' || !isInternalBotTurn(from, run)) {
    return null
  }
  return deliverUnderLock(`${botId}:work-send`, botId, async (host, _bot, admitting) => {
    const workSessionId = await ensureBotWorkSession({ ...hooks, getBot }, host, botId)
    return deliver(host, admitting, botId, workSessionId, text, from, run)
  })
}

export function createRuntimeBotWorkHooks(
  runtime: OrcaRuntimeService,
  startSession: (bot: Bot, sessionId: string) => Promise<unknown>
): BotWorkChatHooks {
  return {
    createWorkChat: async (bot, sessionId) => {
      await startSession(bot, sessionId)
    },
    saveWorkSession: (botId, workSessionId, agent) =>
      saveBotWorkSessionOnRuntime(runtime, botId, workSessionId, agent)
  }
}

export function notifyRuntimeBotsWritten(runtime: OrcaRuntimeService): void {
  const bots = runtime.bots as unknown as { deps?: { notifyBotsWritten?: (r: boolean) => void } }
  bots.deps?.notifyBotsWritten?.(false)
}
