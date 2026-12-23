// Shared schema and types for proactive Bot → Owner reports delivered into the Bot's
// human-facing Home Chat (`chatSessionId`). Electron-free for plain-Node backend & orcad.
import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

export const BotOwnerReportLevelSchema = z.enum(['info', 'attention', 'done'])
export type BotOwnerReportLevel = z.infer<typeof BotOwnerReportLevelSchema>

export type BotOwnerReportItem = {
  reportId: string
  botId: string
  botName: string
  text: string
  title?: string
  level: BotOwnerReportLevel
  createdAt: number
  fromSessionId?: string
}

export type AgentJournalBotOwnerReportItem = {
  kind: 'bot-owner-report'
} & BotOwnerReportItem

export const botOwnerReportBodySchema = lazyZodSchema(() =>
  z.object({
    kind: z.literal('bot-owner-report'),
    reportId: z.string().min(1),
    botId: z.string().min(1),
    botName: z.string(),
    text: z.string().min(1),
    title: z.string().optional(),
    level: BotOwnerReportLevelSchema,
    createdAt: z.number().finite(),
    fromSessionId: z.string().min(1).optional()
  })
)

export const BotOwnerReportParams = z.object({
  botId: z.string().min(1).optional(),
  callerSessionId: z.string().min(1).optional(),
  reportId: z.string().min(1).max(128).optional(),
  title: z.string().max(200).optional(),
  text: z.string().trim().min(1).max(16_000),
  level: BotOwnerReportLevelSchema.optional()
})
