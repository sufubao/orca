// RPC method `bots.owner.report`: lets a Bot proactively deliver a concise report or
// attention notice directly into its owner's Home Chat (`chatSessionId`) without starting
// a redundant LLM turn. Electron-free.
import { randomUUID } from 'node:crypto'
import { BotOwnerReportParams } from '../../../../shared/bots/bot-owner-report'
import { appendOrcaChatCard } from '../../orca-chat-card'
import { defineMethod, InvalidArgumentError } from '../core'
import { namedOrCallerBot } from './bots-caller-bot'

export const BOT_REPORT_OWNER_METHOD = defineMethod({
  name: 'bots.owner.report',
  permission: 'workspace',
  share: 'not-shared',
  params: BotOwnerReportParams,
  handler: async (params, context) => {
    const { bot, caller } = namedOrCallerBot(params, context)
    const chatSessionId = bot.chatSessionId
    if (!chatSessionId) {
      throw new InvalidArgumentError(
        'Bot does not have an owner chat session yet. Open the bot first.'
      )
    }
    const reportId = params.reportId ?? randomUUID()
    const createdAt = Date.now()
    const level = params.level ?? 'info'
    const title = params.title?.trim() || undefined
    const appended = await appendOrcaChatCard(
      chatSessionId,
      {
        kind: 'bot-owner-report',
        reportId,
        botId: bot.id,
        botName: bot.name,
        text: params.text,
        ...(title ? { title } : {}),
        level,
        createdAt,
        ...(caller ? { fromSessionId: caller } : {})
      },
      'delivering proactive bot report to owner chat'
    )
    if (!appended) {
      throw new Error('bot_report_not_saved')
    }
    return {
      status: 'delivered' as const,
      reportId,
      botId: bot.id,
      sessionId: chatSessionId,
      level,
      createdAt
    }
  }
})
