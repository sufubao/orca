import { useContext } from 'react'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { translate } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import {
  nativeChatReasoningDisclosureKey,
  nativeChatReasoningHeadline,
  type NativeChatReasoningHeadline
} from '../../../../../../shared/native-chat/transcript/row-content/native-chat-reasoning-row'
import { NativeChatReasoningBody } from './NativeChatReasoningDisclosure'
import { NativeChatTimelineRightSlot } from '../events/native-chat-timeline-row'
import { NativeChatToolRunIcon } from '../../tools/lines/NativeChatToolIcon'
import { useNativeChatDisclosure } from '../disclosure/native-chat-disclosure-store'
import {
  NativeChatReplyRevealsContext,
  useNativeChatHeldReveals
} from '../../markdown/native-chat-reply-reveals'
import { ChatTranslationButton } from '../../translation/ChatTranslationButton'
import { ChatTranslationError } from '../../translation/ChatTranslationError'
import { useChatTranslation } from '../../translation/use-chat-translation'
import { useChatTranslationDisplayMode } from '../../translation/chat-translation-preferences'
import { NativeChatInSubagentSheet } from '../../subagents/native-chat-subagent-sheet-context'

function translatedHeadline(
  headline: NativeChatReasoningHeadline,
  t: Translate = translate
): string {
  if (headline.kind === 'thoughtFor') {
    return t('components.native-chat.thoughtForDuration', 'Thought for {{duration}}', {
      duration: headline.duration
    })
  }
  return headline.kind === 'thought'
    ? t('components.native-chat.thought', 'Thought')
    : t('components.native-chat.reasoning', 'Reasoning')
}

export function NativeChatReasoningRow({
  message,
  markdown,
  turnIsWorking = false,
  runtimeTarget
}: {
  message: Pick<
    NativeChatMessage,
    'id' | 'role' | 'state' | 'completedAt' | 'timestamp' | 'journalRevision'
  >
  markdown: string
  /** The row's own turn (or subagent) is still running; an open row there has not ended. */
  turnIsWorking?: boolean
  runtimeTarget?: RuntimeClientTarget
}): React.JSX.Element | null {
  const t = useTranslate()
  const inSheet = useContext(NativeChatInSubagentSheet)
  const displayMode = useChatTranslationDisplayMode()
  // Keyed like the live line, so a block opened while it streamed lands open, and windowing keeps it.
  const disclosureKey = nativeChatReasoningDisclosureKey(message.id)
  const disclosure = useNativeChatDisclosure(disclosureKey, false)
  // Held outside the collapsible body, so collapsing and reopening a streaming thought resumes its reveal.
  const heldReveals = useNativeChatHeldReveals(disclosureKey)
  const streaming = turnIsWorking && message.state !== 'completed'
  const canTranslate =
    !inSheet && !streaming && runtimeTarget !== undefined && markdown.trim().length > 0
  const translation = useChatTranslation({
    enabled: canTranslate,
    source: markdown,
    target: runtimeTarget,
    language: 'zh',
    purpose: 'reasoning',
    scope: `${message.id}:reasoning`
  })
  if (!markdown.trim()) {
    return null
  }
  const label = t('components.native-chat.reasoning', 'Reasoning')
  const headline = translatedHeadline(
    nativeChatReasoningHeadline(message, { live: turnIsWorking }, t),
    t
  )
  const bilingual = displayMode === 'bilingual' && translation.text !== null
  const reasoningButton = {
    ...translation,
    start: () => {
      if (!disclosure.open && !translation.showing) {
        disclosure.setOpen(true)
      }
      translation.start()
    }
  }

  return (
    <div data-native-chat-reasoning-row="" className="min-w-0 text-sm text-chat-foreground-faint">
      <Collapsible open={disclosure.open} onOpenChange={disclosure.setOpen}>
        <div className="group/reasoning flex min-h-6 w-full min-w-0 items-center gap-1">
          <CollapsibleTrigger asChild>
            <button
              type="button"
              className="group/timeline-row flex min-h-6 min-w-0 flex-1 items-center gap-1.5 rounded-md py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {headline === label ? null : <span className="sr-only">{label}: </span>}
              <NativeChatToolRunIcon iconName="brain" className="text-chat-foreground-faint" />
              <span className="min-w-0 truncate text-sm leading-relaxed text-chat-foreground-faint transition-colors group-hover/timeline-row:text-chat-foreground">
                {headline}
              </span>
              <NativeChatTimelineRightSlot
                kind="chevron"
                open={disclosure.open}
                className="ms-0 size-3.5"
              />
            </button>
          </CollapsibleTrigger>
          {canTranslate ? (
            <div
              className={
                disclosure.open || translation.showing || translation.pending
                  ? 'shrink-0 opacity-100 transition-opacity'
                  : 'shrink-0 opacity-0 transition-opacity can-hover:group-hover/reasoning:opacity-100 group-has-[:focus-visible]/reasoning:opacity-100'
              }
            >
              <ChatTranslationButton direction="reasoning" translation={reasoningButton} />
            </div>
          ) : null}
        </div>
        <CollapsibleContent animation="height">
          <NativeChatReplyRevealsContext.Provider value={heldReveals}>
            <NativeChatReasoningBody
              rowKey={disclosureKey}
              markdown={bilingual ? markdown : (translation.text ?? markdown)}
              streaming={streaming}
              savedRevision={message.journalRevision}
            />
            {bilingual && translation.text ? (
              <div className="mt-1.5 ml-5.5 border-l-2 border-ring/40 pl-3">
                <div className="mb-1 text-2xs font-medium text-chat-foreground-faint">
                  {t('components.native-chat.translation.labelZh', 'Translation')}
                </div>
                <NativeChatReasoningBody
                  rowKey={`${disclosureKey}:zh`}
                  markdown={translation.text}
                  streaming={false}
                  savedRevision={message.journalRevision}
                />
              </div>
            ) : null}
            <div className="pl-5.5">
              <ChatTranslationError
                error={translation.error}
                target={runtimeTarget}
                onRetry={translation.retranslate}
              />
            </div>
          </NativeChatReplyRevealsContext.Provider>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
