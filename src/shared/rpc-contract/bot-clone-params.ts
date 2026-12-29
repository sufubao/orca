import * as z from 'zod'
import { BOT_AGENTS } from '../bot-types'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

const botIdObject = () => z.object({ botId: z.string().min(1) })

const cloneIdField = () =>
  z
    .string()
    .min(1)
    .max(48)
    .regex(/^[a-z0-9][a-z0-9-]*$/, 'Clone id must be lowercase alphanumeric and hyphens')

const commitShaField = () =>
  z
    .string()
    .min(7)
    .max(40)
    .regex(/^[0-9a-f]+$/i, 'Commit SHA must be hexadecimal')

export const BotBrainStatusParams = lazyZodSchema(botIdObject)
export const BotBrainInitParams = lazyZodSchema(botIdObject)

export const BotBrainDiffParams = lazyZodSchema(() =>
  botIdObject().extend({
    cloneId: cloneIdField()
  })
)

export const BotBrainMergeParams = lazyZodSchema(() =>
  botIdObject().extend({
    cloneId: cloneIdField(),
    allowProtected: z.boolean().optional(),
    cleanupWorktree: z.boolean().optional()
  })
)

export const BotBrainDiscardParams = lazyZodSchema(() =>
  botIdObject().extend({
    cloneId: cloneIdField()
  })
)

export const BotBrainRevertParams = lazyZodSchema(() =>
  botIdObject().extend({
    sha: commitShaField()
  })
)

export const BotCloneSpawnParams = lazyZodSchema(() =>
  botIdObject().extend({
    task: z.string().trim().min(1).max(8000),
    cloneName: z.string().trim().max(40).optional(),
    agent: z.enum(BOT_AGENTS).optional(),
    startSession: z.boolean().optional()
  })
)

export type BotBrainStatusInput = z.infer<typeof BotBrainStatusParams>
export type BotBrainInitInput = z.infer<typeof BotBrainInitParams>
export type BotBrainDiffInput = z.infer<typeof BotBrainDiffParams>
export type BotBrainMergeInput = z.infer<typeof BotBrainMergeParams>
export type BotBrainDiscardInput = z.infer<typeof BotBrainDiscardParams>
export type BotBrainRevertInput = z.infer<typeof BotBrainRevertParams>
export type BotCloneSpawnInput = z.infer<typeof BotCloneSpawnParams>
