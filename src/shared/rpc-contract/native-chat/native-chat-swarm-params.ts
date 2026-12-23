import { z } from 'zod'

export const NativeChatSwarmReadParams = z.object({
  sessionId: z.string().trim().min(1).max(256),
  afterSeq: z.number().int().min(0).optional()
})
