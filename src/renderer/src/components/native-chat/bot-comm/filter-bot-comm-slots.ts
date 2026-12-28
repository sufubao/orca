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
      // Any turn containing a human prompt must keep its assistant reply even if peer/worker mail arrives in the same turn.
      if (!turnOrigin.has(slot.turnKey) || channel === 'human') {
        turnOrigin.set(slot.turnKey, channel)
      }
    }
  }

  const kept: NativeChatTranscriptSlot[] = []
  const keptStatusTurns = new Set<string>()
  let hiddenTraceCount = 0

  for (const slot of slots) {
    if (slot.kind === 'subagent') {
      hiddenTraceCount += 1
      continue
    }
    const { message, receipt, turnKey } = slot
    if (receipt !== undefined) {
      kept.push(slot)
      if (turnKey && slot.status !== undefined) {
        keptStatusTurns.add(turnKey)
      }
      continue
    }
    const channel = classifyBotMessageChannel(message)
    const origin = turnKey ? turnOrigin.get(turnKey) : undefined
    const isHumanTurn = origin === undefined || origin === 'human'

    if (channel !== 'human') {
      hiddenTraceCount += 1
      // Preserve the turn's live/settled duration status bar even when its host tool/reasoning row is hidden.
      if (isHumanTurn && slot.status !== undefined && (!turnKey || !keptStatusTurns.has(turnKey))) {
        kept.push({ ...slot, drawsMessage: false, folded: true })
        if (turnKey) {
          keptStatusTurns.add(turnKey)
        }
      }
      continue
    }
    if (origin && origin !== 'human' && message.role === 'assistant' && !message.botOwnerReport) {
      hiddenTraceCount += 1
      continue
    }
    kept.push(slot)
    if (turnKey && slot.status !== undefined) {
      keptStatusTurns.add(turnKey)
    }
  }

  return { slots: kept, hiddenTraceCount }
}
