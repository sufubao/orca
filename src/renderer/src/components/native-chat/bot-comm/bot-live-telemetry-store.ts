import { useSyncExternalStore } from 'react'
import { classifyBotMessageChannel } from '../../../../../shared/bots/bot-comm-channel'
import type {
  NativeChatBlock,
  NativeChatMessage,
  NativeChatToolCallBlock
} from '../../../../../shared/native-chat/native-chat-types'
import type { NativeChatTranscriptSlot } from '../conversation/slots/native-chat-transcript-slots'

export type BotTelemetryEventKind = 'worker' | 'peer' | 'memory' | 'file' | 'command' | 'error'

export type BotTelemetryEvent = {
  id: string
  kind: BotTelemetryEventKind
  title: string
  detail: string
  timestamp: number | null
  failed?: boolean
}

export type BotLiveAction = {
  tool: string
  detail: string
  state: 'running' | 'done' | 'failed'
}

export type BotLiveTelemetry = {
  sessionId: string
  working: boolean
  activeToolCount: number
  activeReasoningCount: number
  activePeerCount: number
  currentAction: BotLiveAction | null
  latestTurnHasAssistantProse: boolean
  latestTurnStopped: boolean
  recentEvents: readonly BotTelemetryEvent[]
  memoryTouchedCount: number
}

const telemetryBySession = new Map<string, BotLiveTelemetry>()
const listeners = new Set<() => void>()

function emitChange(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function publishBotLiveTelemetry(telemetry: BotLiveTelemetry): void {
  const prev = telemetryBySession.get(telemetry.sessionId)
  if (
    prev &&
    prev.working === telemetry.working &&
    prev.activeToolCount === telemetry.activeToolCount &&
    prev.activeReasoningCount === telemetry.activeReasoningCount &&
    prev.activePeerCount === telemetry.activePeerCount &&
    prev.latestTurnHasAssistantProse === telemetry.latestTurnHasAssistantProse &&
    prev.latestTurnStopped === telemetry.latestTurnStopped &&
    prev.memoryTouchedCount === telemetry.memoryTouchedCount &&
    prev.currentAction?.tool === telemetry.currentAction?.tool &&
    prev.currentAction?.detail === telemetry.currentAction?.detail &&
    prev.currentAction?.state === telemetry.currentAction?.state &&
    prev.recentEvents.length === telemetry.recentEvents.length &&
    prev.recentEvents[0]?.id === telemetry.recentEvents[0]?.id
  ) {
    return
  }
  telemetryBySession.set(telemetry.sessionId, telemetry)
  emitChange()
}

export function useBotLiveTelemetry(sessionId: string | null | undefined): BotLiveTelemetry | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => (sessionId ? (telemetryBySession.get(sessionId) ?? null) : null),
    () => null
  )
}

function compactText(raw: string, max = 96): string {
  const oneLine = raw.replace(/\s+/g, ' ').trim()
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine
}

function basenameOf(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').replace(/\/+$/, '')
  const idx = normalized.lastIndexOf('/')
  return idx !== -1 ? normalized.slice(idx + 1) : normalized
}

function readToolDetail(block: NativeChatToolCallBlock): string {
  const input = block.input
  if (typeof input === 'string') {
    return compactText(input, 84)
  }
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const rec = input as Record<string, unknown>
    for (const key of [
      'command',
      'CommandLine',
      'cmd',
      'code',
      'file_path',
      'path',
      'Path',
      'url',
      'query',
      'description'
    ]) {
      if (typeof rec[key] === 'string' && rec[key].trim()) {
        const value = rec[key].trim()
        return key.toLowerCase().includes('path') ? basenameOf(value) : compactText(value, 84)
      }
    }
  }
  return ''
}

function shortToolName(name: string): string {
  if (name.includes('__')) {
    return name.slice(name.lastIndexOf('__') + 2)
  }
  return name
}

function isMemoryPath(text: string): boolean {
  return /(?:^|\/)(?:MEMORY|SOUL)\.md\b|(?:^|\/)memory\/[^\s'"]+\.md/i.test(text)
}

function extractMessageText(message: NativeChatMessage): string {
  for (const block of message.blocks) {
    if (block.type === 'text' && block.text.trim()) {
      return block.text.trim()
    }
  }
  return ''
}

function classifyToolEvent(
  id: string,
  block: NativeChatToolCallBlock,
  timestamp: number | null,
  hasErrorResult: boolean
): BotTelemetryEvent | null {
  const tool = shortToolName(block.name)
  const rawInput = typeof block.input === 'string' ? block.input : JSON.stringify(block.input ?? '')
  const detail = readToolDetail(block) || tool
  const failed = hasErrorResult || block.state === 'failed' || block.endedAs === 'interrupted'
  const make = (kind: BotTelemetryEventKind, title: string): BotTelemetryEvent => ({
    id,
    kind,
    title,
    detail,
    timestamp,
    failed
  })

  if (isMemoryPath(rawInput)) {
    return /^(?:read|view|get|cat)/i.test(tool) && !failed ? null : make('memory', '更新记忆/规则')
  }
  if (/worker-start|orchestration\s+worker/i.test(rawInput)) {
    return make('worker', '派发后台 Worker')
  }
  if (/orchestration\s+(?:send|reply|ask)|bot\s+reply/i.test(rawInput)) {
    return make('peer', '跨 Bot 协作消息')
  }
  if (/^(?:write|edit|replace|create|patch|multi_edit)/i.test(tool)) {
    return make('file', `修改文件 (${tool})`)
  }
  if (/^(?:read|view|list|glob|grep|find|search|ls)/i.test(tool) && !failed) {
    return null
  }
  return make(failed ? 'error' : 'command', failed ? `${tool} 执行失败` : `执行 ${tool}`)
}

function toolResultErrorMap(blocks: readonly NativeChatBlock[]): ReadonlySet<string> {
  const failedIds = new Set<string>()
  for (const block of blocks) {
    if (block.type === 'tool-result' && block.isError && block.callId) {
      failedIds.add(block.callId)
    }
  }
  return failedIds
}

export function extractBotLiveTelemetry(
  sessionId: string,
  slots: readonly NativeChatTranscriptSlot[],
  working: boolean
): BotLiveTelemetry {
  let latestHumanTurnKey: string | undefined
  for (let i = slots.length - 1; i >= 0; i -= 1) {
    const slot = slots[i]
    if (slot?.kind === 'message' && slot.turnKey) {
      if (slot.message.role === 'user' && classifyBotMessageChannel(slot.message) === 'human') {
        latestHumanTurnKey = slot.turnKey
        break
      }
    }
  }
  const fallbackTurnKey = slots.findLast(
    (slot) => slot.kind === 'message' && slot.turnKey !== undefined
  )?.turnKey
  const focusTurnKey = latestHumanTurnKey ?? fallbackTurnKey

  let activeToolCount = 0
  let activeReasoningCount = 0
  let activePeerCount = 0
  let latestTurnHasAssistantProse = false
  let latestTurnStopped = false
  let currentAction: BotLiveAction | null = null
  let memoryTouchedCount = 0
  const events: BotTelemetryEvent[] = []

  for (const slot of slots) {
    if (slot.kind !== 'message') {
      continue
    }
    const { message, turnKey } = slot
    const inFocusTurn = focusTurnKey !== undefined && turnKey === focusTurnKey
    const channel = classifyBotMessageChannel(message)

    if (inFocusTurn) {
      if (message.role === 'reasoning') {
        activeReasoningCount += 1
      }
      if (channel === 'peer' && message.role === 'user') {
        activePeerCount += 1
      }
      if (message.role === 'assistant' && channel === 'human') {
        const text = extractMessageText(message)
        if (text && text !== 'NO_REPLY') {
          latestTurnHasAssistantProse = true
        }
      }
      if (message.role === 'system') {
        const sysText = extractMessageText(message)
        if (/cancel|stopped|interrupted/i.test(sysText)) {
          latestTurnStopped = true
        }
      }
    }

    if (channel === 'peer' && message.role === 'user') {
      const peerText = compactText(extractMessageText(message), 92)
      const isWorker = /structworker|worker_done/i.test(peerText)
      events.push({
        id: `peer:${message.id}`,
        kind: isWorker ? 'worker' : 'peer',
        title: isWorker ? '收到 Worker 交工汇报' : '收到协作 Bot 消息',
        detail: peerText || '内部协作消息',
        timestamp: message.timestamp
      })
    }

    const failedCallIds = toolResultErrorMap(message.blocks)
    for (let idx = 0; idx < message.blocks.length; idx += 1) {
      const block = message.blocks[idx]
      if (!block || block.type !== 'tool-call') {
        continue
      }
      const isErr = Boolean(
        block.state === 'failed' ||
        block.endedAs === 'interrupted' ||
        (block.callId && failedCallIds.has(block.callId))
      )
      if (inFocusTurn) {
        activeToolCount += 1
        currentAction = {
          tool: shortToolName(block.name),
          detail: readToolDetail(block),
          state: isErr
            ? 'failed'
            : block.state === 'running' || (working && block.endedAs === undefined)
              ? 'running'
              : 'done'
        }
      }
      const event = classifyToolEvent(`${message.id}:${idx}`, block, message.timestamp, isErr)
      if (event) {
        if (event.kind === 'memory') {
          memoryTouchedCount += 1
        }
        events.push(event)
      }
    }
  }

  return {
    sessionId,
    working,
    activeToolCount,
    activeReasoningCount,
    activePeerCount,
    currentAction,
    latestTurnHasAssistantProse,
    latestTurnStopped,
    recentEvents: events.slice(-16).toReversed(),
    memoryTouchedCount
  }
}
