import { useMemo } from 'react'
import {
  classifyBotMessageChannel,
  type BotCommChannel
} from '../../../../../shared/bots/bot-comm-channel'
import type { NativeChatTranscriptSlot } from '../conversation/slots/native-chat-transcript-slots'
import { useBotHomeViewMode } from './bot-comm-mode-store'

export type BotCommFilterResult = {
  slots: readonly NativeChatTranscriptSlot[]
  hiddenTraceCount: number
}

/** Filters Bot Home Chat slots into human communication when in 'comm' mode. */
export function useBotCommFilteredSlots(
  rawSlots: readonly NativeChatTranscriptSlot[],
  rawWaitingSlots: readonly NativeChatTranscriptSlot[],
  isBotChat: boolean
): {
  slots: readonly NativeChatTranscriptSlot[]
  waitingSlots: readonly NativeChatTranscriptSlot[]
} {
  const mode = useBotHomeViewMode()
  const active = isBotChat && mode === 'comm'
  const slots = useMemo(
    () => (active ? filterBotCommSlots(rawSlots).slots : rawSlots),
    [active, rawSlots]
  )
  const waitingSlots = useMemo(
    () => (active ? filterBotCommSlots(rawWaitingSlots).slots : rawWaitingSlots),
    [active, rawWaitingSlots]
  )
  return { slots, waitingSlots }
}

/**
 * Separates a Bot's Home Chat transcript into human communication (user prompts,
 * assistant conclusions, question/approval receipts) versus internal execution trace
 * (tool calls, reasoning, command failures, peer handoffs, item notes, automations).
 */
export function filterBotCommSlots(
  slots: readonly NativeChatTranscriptSlot[]
): BotCommFilterResult {
  const turnOrigin = new Map<string, BotCommChannel>()
  for (const slot of slots) {
    if (slot.kind !== 'message' || !slot.turnKey) {
      continue
    }
    const { message } = slot
    if (message.role === 'user') {
      const channel = classifyBotMessageChannel(message)
      if (!turnOrigin.has(slot.turnKey) || channel !== 'human') {
        turnOrigin.set(slot.turnKey, channel)
      }
    }
  }

  const kept: NativeChatTranscriptSlot[] = []
  let hiddenTraceCount = 0

  for (const slot of slots) {
    if (slot.kind === 'subagent') {
      hiddenTraceCount += 1
      continue
    }
    const { message, receipt, turnKey } = slot
    if (receipt !== undefined) {
      kept.push(slot)
      continue
    }
    const channel = classifyBotMessageChannel(message)
    if (channel !== 'human') {
      hiddenTraceCount += 1
      continue
    }
    const origin = turnKey ? turnOrigin.get(turnKey) : undefined
    if (origin && origin !== 'human' && message.role === 'assistant') {
      hiddenTraceCount += 1
      continue
    }
    kept.push(slot)
  }

  return { slots: kept, hiddenTraceCount }
}
