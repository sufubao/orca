// `orca bot report`: proactively deliver a concise report to the owner's Home Chat (`chatSessionId`).
import { randomUUID } from 'node:crypto'
import { getPresentStringFlag } from '../arguments/flags'
import { callerChat } from '../automations/automation-caller-chat'
import type { CommandHandler } from '../dispatch/dispatch'
import { printResult } from '../output/command-result-output'
import { RuntimeClientError } from '../runtime/connection/types'
import { readMessageText } from '../slack/slack-action-args'
import { findBot } from './bot'

export type BotReportResult = {
  status: 'delivered'
  reportId: string
  botId: string
  sessionId: string
  level: 'info' | 'attention' | 'done'
  createdAt: number
}

const VALID_LEVELS = new Set(['info', 'attention', 'done'])

export const BOT_REPORT_HANDLERS: Record<string, CommandHandler> = {
  'bot report': async ({ flags, client, json, cwd }) => {
    const text = await readMessageText(flags, cwd, true)
    const rawLevel = getPresentStringFlag(flags, 'level')?.trim().toLowerCase() ?? 'info'
    if (!VALID_LEVELS.has(rawLevel)) {
      throw new RuntimeClientError('invalid_argument', '--level must be info, attention, or done')
    }
    const title = getPresentStringFlag(flags, 'title')?.trim() || undefined
    const selector = getPresentStringFlag(flags, 'bot')
    const botId = selector ? (await findBot(client, selector)).id : undefined
    const caller = callerChat()
    const callerSessionId =
      'callerSessionId' in caller ? (caller.callerSessionId as string | undefined) : undefined
    const result = await client.call<BotReportResult>('bots.owner.report', {
      ...(callerSessionId ? { callerSessionId } : {}),
      ...(botId ? { botId } : {}),
      reportId: randomUUID(),
      ...(title ? { title } : {}),
      text,
      level: rawLevel as 'info' | 'attention' | 'done'
    })
    printResult(result, json, (value) => `Delivered report ${value.reportId} to owner chat.`)
  }
}
