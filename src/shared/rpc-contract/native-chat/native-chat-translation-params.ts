import { z } from 'zod'
import { CHAT_TRANSLATION_SEGMENT_LIMIT } from '../../native-chat/native-chat-translation'

export const NativeChatTranslate = z.object({
  text: z.string().trim().min(1).max(CHAT_TRANSLATION_SEGMENT_LIMIT),
  target: z.enum(['en', 'zh'])
})

export const NativeChatTranslationProviderInput = z.object({
  baseUrl: z.string().trim().min(1).max(2048),
  model: z.string().trim().min(1).max(256),
  apiKey: z.string().trim().max(4096)
})
