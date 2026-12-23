import { RuntimeRpcCallError } from '@/runtime/rpc/calls/runtime-rpc-result'
import { isRuntimeCompatBlockError } from '@/runtime/rpc/compatibility/runtime-protocol-compat'
import {
  CHAT_TRANSLATION_FAILED,
  CHAT_TRANSLATION_HOST_UPDATE_REQUIRED,
  type ChatTranslationResult
} from '../../../../../shared/native-chat/native-chat-translation'

export function isChatTranslationHostUpdateRequired(error: unknown): boolean {
  return (
    isRuntimeCompatBlockError(error) ||
    (error instanceof RuntimeRpcCallError &&
      (error.code === 'method_not_found' || error.code === 'unsupported_method'))
  )
}

export function chatTranslationRpcFailure(error: unknown): ChatTranslationResult {
  return isChatTranslationHostUpdateRequired(error)
    ? CHAT_TRANSLATION_HOST_UPDATE_REQUIRED
    : CHAT_TRANSLATION_FAILED
}
