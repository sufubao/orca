// Shared Bot communication-channel classification (Electron-free for plain-Node backend & orcad).
import type { NativeChatMessage } from '../native-chat/native-chat-types'
import { nativeChatBotCardOf } from '../native-chat/bot-cards/native-chat-bot-card-kind'
import { NATIVE_CHAT_BOT_CARD_ROW_KIND } from '../native-chat/transcript/bot-chat/native-chat-bot-chat-rows'
import { nativeChatNoticeBlock } from '../native-chat/transcript/notices/native-chat-notice'

export type BotCommChannel = 'human' | 'peer' | 'automation' | 'trace'

export type BotHomeViewMode = 'comm' | 'trace'

export function botCommChannelOfSender(
  from: unknown
): Extract<BotCommChannel, 'human' | 'peer' | 'automation'> {
  if (!from || from === 'card-answer') {
    return 'human'
  }
  if (from === 'bot-created') {
    return 'automation'
  }
  return 'peer'
}

function isKeptBotActionCard(message: NativeChatMessage): boolean {
  if (message.role !== 'system') {
    return false
  }
  const notice = nativeChatNoticeBlock(message.blocks)
  if (!notice) {
    return false
  }
  const card = nativeChatBotCardOf(notice)
  return card !== null && NATIVE_CHAT_BOT_CARD_ROW_KIND[card.kind] === 'kept'
}

export function classifyBotMessageChannel(message: NativeChatMessage): BotCommChannel {
  if (message.botOwnerReport || isKeptBotActionCard(message)) {
    return 'human'
  }
  if (message.role === 'reasoning' || message.role === 'tool' || message.role === 'system') {
    return 'trace'
  }
  if (
    message.agentStart ||
    message.agentHandoff ||
    message.botItemNote ||
    message.restartContinuation
  ) {
    return 'trace'
  }
  if (
    message.automationRun ||
    message.automationSaved ||
    message.waitEnded ||
    message.automationRunNotStarted ||
    message.orcaNotice === 'bot-created'
  ) {
    return 'automation'
  }
  if (message.from || message.orcaNotice === 'took-over') {
    return 'peer'
  }
  return 'human'
}

export function isBotCommSlotMessage(message: NativeChatMessage): boolean {
  return classifyBotMessageChannel(message) === 'human'
}
