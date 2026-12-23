import { defineMethod } from '../../core'
import {
  NativeChatTranslate,
  NativeChatTranslationProviderInput
} from '../../../../../shared/rpc-contract/native-chat/native-chat-translation-params'
import {
  chatTranslationProviderStatus,
  clearChatTranslationProvider,
  saveChatTranslationProvider,
  translateChatSegment
} from '../../../../native-chat/translation/chat-translation-host'

export const NATIVE_CHAT_TRANSLATION_METHODS = [
  defineMethod({
    name: 'nativeChat.translate',
    permission: 'workspace',
    share: 'not-shared',
    params: NativeChatTranslate,
    handler: (params, { signal }) => translateChatSegment(params.text, params.target, signal)
  }),
  defineMethod({
    name: 'nativeChat.translationProvider.status',
    permission: 'settings-write',
    share: 'not-shared',
    params: null,
    handler: chatTranslationProviderStatus
  }),
  defineMethod({
    name: 'nativeChat.translationProvider.save',
    permission: 'settings-write',
    share: 'not-shared',
    params: NativeChatTranslationProviderInput,
    handler: async (params) => {
      await saveChatTranslationProvider(params)
      return chatTranslationProviderStatus()
    }
  }),
  defineMethod({
    name: 'nativeChat.translationProvider.clear',
    permission: 'settings-write',
    share: 'not-shared',
    params: null,
    handler: async () => {
      await clearChatTranslationProvider()
      return chatTranslationProviderStatus()
    }
  })
]
