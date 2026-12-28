import { describe, expect, it } from 'vitest'
import type { NativeChatMessage } from '../../../../../shared/native-chat/native-chat-types'
import type { NativeChatMessageSlot } from '../conversation/slots/native-chat-transcript-slots'
import { filterBotCommSlots } from './filter-bot-comm-slots'

const PEER_FROM: NonNullable<NativeChatMessage['from']> = {
  kind: 'agent',
  senders: [],
  orchestration: null
}

function makeSlot(
  id: string,
  turnKey: string,
  overrides: Partial<NativeChatMessage>
): NativeChatMessageSlot {
  const message: NativeChatMessage = {
    id,
    role: 'assistant',
    source: 'transcript',
    timestamp: null,
    blocks: [{ type: 'text', text: id }],
    ...overrides
  }
  return {
    kind: 'message',
    message,
    turnKey,
    activeTurnIsWorking: false,
    trailingRun: false,
    receipt: undefined,
    status: undefined,
    statusAbove: false,
    folded: false,
    drawsMessage: true,
    turnFolds: false,
    turnDiff: undefined,
    openedPullRequests: undefined,
    estimatedHeight: 40
  }
}

describe('filterBotCommSlots', () => {
  it('keeps assistant reply when peer mail arrives in the same turn as a human prompt', () => {
    const humanPrompt = makeSlot('human-q', 'turn-1', { role: 'user' })
    const workerMail = makeSlot('worker-done', 'turn-1', {
      role: 'user',
      from: PEER_FROM
    })
    const assistantReply = makeSlot('ceo-reply', 'turn-1', { role: 'assistant' })

    const result = filterBotCommSlots([humanPrompt, workerMail, assistantReply])
    expect(result.slots.map((s) => (s.kind === 'message' ? s.message.id : s.agentId))).toEqual([
      'human-q',
      'ceo-reply'
    ])
    expect(result.hiddenTraceCount).toBe(1)
  })

  it('hides assistant reply on pure peer turns unless it is an explicit owner report', () => {
    const workerMail = makeSlot('worker-only', 'turn-2', {
      role: 'user',
      from: PEER_FROM
    })
    const internalReply = makeSlot('internal-ack', 'turn-2', { role: 'assistant' })
    const ownerReport = makeSlot('owner-report', 'turn-2', {
      role: 'assistant',
      botOwnerReport: {
        reportId: 'r1',
        botId: 'bot-ceo',
        botName: 'CEO',
        level: 'done',
        text: 'Ready for review',
        createdAt: 1
      }
    })

    const result = filterBotCommSlots([workerMail, internalReply, ownerReport])
    expect(result.slots.map((s) => (s.kind === 'message' ? s.message.id : s.agentId))).toEqual([
      'owner-report'
    ])
  })

  it('preserves turn status bar when tool/reasoning slot holding status is hidden', () => {
    const humanPrompt = makeSlot('human-goal', 'turn-3', { role: 'user' })
    const toolSlot = makeSlot('tool-1', 'turn-3', {
      role: 'tool',
      blocks: [{ type: 'tool-call', name: 'Bash', input: { command: 'ls' } }]
    })
    toolSlot.status = { startedAt: 1, thinking: false, workedSeconds: 44 }

    const result = filterBotCommSlots([humanPrompt, toolSlot])
    expect(result.slots).toHaveLength(2)
    expect(result.slots[1]?.kind === 'message' ? result.slots[1].drawsMessage : null).toBe(false)
    expect(result.slots[1]?.kind === 'message' ? result.slots[1].status : null).toEqual({
      startedAt: 1,
      thinking: false,
      workedSeconds: 44
    })
  })
})
