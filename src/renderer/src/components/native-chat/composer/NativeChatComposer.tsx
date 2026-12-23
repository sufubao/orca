import { ChatDraftTranslationContext } from '../translation/use-chat-draft-translation'
import { NativeChatTextAttachmentScope } from '../media/text/NativeChatTextAttachments'
import { forwardRef } from 'react'
import { NativeChatComposerPane } from './NativeChatComposerPane'
import type {
  NativeChatComposerHandle,
  NativeChatComposerProps
} from './native-chat-composer-types'

export const NativeChatComposer = forwardRef<NativeChatComposerHandle, NativeChatComposerProps>(
  function NativeChatComposer(props, ref): React.JSX.Element {
    return (
      <NativeChatTextAttachmentScope enabled draftScopeKey={props.draftScopeKey ?? props.paneKey}>
        <ChatDraftTranslationContext
          value={
            props.room || props.editSession || props.launchPrompt || props.inputOwnedByCard
              ? undefined
              : (props.translation ?? props.structuredTransport?.translation)
          }
        >
          <NativeChatComposerPane {...props} ref={ref} />
        </ChatDraftTranslationContext>
      </NativeChatTextAttachmentScope>
    )
  }
)
