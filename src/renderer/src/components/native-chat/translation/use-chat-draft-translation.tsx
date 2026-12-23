import { createContext, useContext } from 'react'
import { ChatTranslationButton } from './ChatTranslationButton'
import { ChatTranslationError } from './ChatTranslationError'
import { useChatTranslation } from './use-chat-translation'
import { readNativeChatComposerDraft } from '../drafts/native-chat-composer-draft-store'
import { writeNativeChatComposerText } from '../composer/editor/native-chat-composer-input'
import type { NativeChatComposerProps } from '../composer/native-chat-composer-types'
import type { NativeChatComposerFieldProps } from '../native-chat-composer-field-props'

export const ChatDraftTranslationContext =
  createContext<NativeChatComposerProps['translation']>(undefined)

export function useChatDraftTranslation({
  draft,
  draftScopeKey,
  disabled,
  imeEnterGesture,
  onDraftChange,
  textareaRef
}: Pick<
  NativeChatComposerFieldProps,
  'draft' | 'draftScopeKey' | 'disabled' | 'imeEnterGesture' | 'onDraftChange' | 'textareaRef'
>) {
  const owner = useContext(ChatDraftTranslationContext)
  const translation = useChatTranslation({
    source: draft,
    target: owner?.target,
    enabled: owner?.visible === true && !disabled && !/^[/$]/.test(draft),
    language: 'en',
    scope: draftScopeKey,
    onTranslated: (text) => {
      const input = textareaRef.current
      if (
        !input ||
        input.disabled ||
        input.value !== draft ||
        readNativeChatComposerDraft(draftScopeKey).text !== draft ||
        imeEnterGesture.isComposing()
      ) {
        return
      }
      writeNativeChatComposerText(input, text, text.length)
      onDraftChange(text, input)
    }
  })
  return {
    translationAction: owner?.target ? (
      <ChatTranslationButton direction="draft" translation={translation} />
    ) : undefined,
    translationError: translation.error ? (
      <ChatTranslationError
        error={translation.error}
        target={owner?.target}
        onRetry={translation.retranslate}
      />
    ) : undefined
  }
}
