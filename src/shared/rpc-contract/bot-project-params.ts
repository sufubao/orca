import * as z from 'zod'
import { BotNameSchema } from '../bot-types'
import { PROJECT_ROOM_STATUSES } from '../bots/project-rooms/project-room-types'
import { lazyZodSchema } from '../schema/lazy-zod-schema'

const groupIdObject = () => z.object({ groupId: z.string().min(1) })

const projectTagField = () => z.string().trim().min(1).max(32)

export const BotProjectsListParams = lazyZodSchema(() =>
  z
    .object({
      includeArchived: z.boolean().optional()
    })
    .optional()
)

export const BotProjectCreateParams = lazyZodSchema(() =>
  z
    .object({
      name: BotNameSchema,
      botIds: z.array(z.string().min(1)).max(16).optional(),
      botNames: z.array(z.string().trim().min(1)).max(16).optional(),
      slug: z.string().trim().max(40).optional(),
      category: z.string().trim().max(48).optional(),
      tags: z.array(projectTagField()).max(12).optional(),
      summary: z.string().trim().max(400).optional(),
      repoPath: z.string().trim().max(512).optional(),
      previewUrl: z.string().trim().max(512).optional(),
      /** Optional kickoff brief posted immediately to wake up the room's clones. */
      initialMessage: z.string().trim().min(1).max(8000).optional(),
      openTab: z.boolean().optional()
    })
    .refine((value) => (value.botIds?.length ?? 0) + (value.botNames?.length ?? 0) > 0, {
      message: 'At least one botId or botName is required.'
    })
)

export const BotProjectUpdateMetaParams = lazyZodSchema(() =>
  groupIdObject().extend({
    status: z.enum(PROJECT_ROOM_STATUSES).optional(),
    category: z.string().trim().max(48).nullable().optional(),
    tags: z.array(projectTagField()).max(12).optional(),
    summary: z.string().trim().max(400).nullable().optional(),
    repoPath: z.string().trim().max(512).nullable().optional(),
    previewUrl: z.string().trim().max(512).nullable().optional()
  })
)

export const BotProjectSyncFromMainParams = lazyZodSchema(() =>
  groupIdObject().extend({
    botId: z.string().min(1).optional()
  })
)

export const BotProjectDissolvePreviewParams = lazyZodSchema(groupIdObject)

export const BotProjectDissolveParams = lazyZodSchema(() =>
  groupIdObject().extend({
    mode: z.enum(['archive', 'delete']),
    decisions: z
      .array(
        z.object({
          botId: z.string().min(1),
          action: z.enum(['merge', 'discard']),
          autoCommitDirty: z.boolean().optional(),
          allowProtected: z.boolean().optional()
        })
      )
      .max(32)
  })
)

export const BotProjectReopenParams = lazyZodSchema(() =>
  groupIdObject().extend({
    botIds: z.array(z.string().min(1)).min(1).max(16).optional(),
    openTab: z.boolean().optional()
  })
)

export type BotProjectsListInput = z.infer<typeof BotProjectsListParams>
export type BotProjectCreateInput = z.infer<typeof BotProjectCreateParams>
export type BotProjectUpdateMetaInput = z.infer<typeof BotProjectUpdateMetaParams>
export type BotProjectSyncFromMainInput = z.infer<typeof BotProjectSyncFromMainParams>
export type BotProjectDissolvePreviewInput = z.infer<typeof BotProjectDissolvePreviewParams>
export type BotProjectDissolveInput = z.infer<typeof BotProjectDissolveParams>
export type BotProjectReopenInput = z.infer<typeof BotProjectReopenParams>
