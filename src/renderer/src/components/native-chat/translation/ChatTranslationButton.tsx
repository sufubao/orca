import { Languages, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import type { useChatTranslation } from './use-chat-translation'

type Translation = ReturnType<typeof useChatTranslation>

export function ChatTranslationButton({
  translation,
  direction
}: {
  translation: Translation
  direction: 'draft' | 'reply' | 'reasoning'
}): React.JSX.Element {
  const t = useTranslate()
  const action = translation.showing
    ? t('components.native-chat.translation.original', 'Show original')
    : direction === 'draft'
      ? t('components.native-chat.translation.draft', 'Translate draft to English')
      : direction === 'reasoning'
        ? t('components.native-chat.translation.reasoning', 'Translate reasoning to Chinese')
        : t('components.native-chat.translation.reply', 'Translate reply to Chinese')
  const { pending, progress } = translation
  const label = pending
    ? progress && progress.total > 1
      ? t('components.native-chat.translation.progress', 'Translating {{done}}/{{total}}', progress)
      : t('components.native-chat.translation.pending', 'Translating')
    : action
  const retranslateLabel = t('components.native-chat.translation.retranslate', 'Re-translate')
  return (
    <span className="inline-flex items-center gap-0.5">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="chat-tool"
            size="icon-xs"
            aria-label={label}
            aria-busy={pending || undefined}
            aria-pressed={direction !== 'draft' ? translation.showing : undefined}
            disabled={translation.disabled || pending}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.stopPropagation()
              translation.start()
            }}
          >
            {pending ? (
              <Loader2 className="size-3.5 motion-safe:animate-spin" />
            ) : (
              <Languages className="size-3.5" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      {direction !== 'draft' && translation.showing && !pending ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="chat-tool"
              size="icon-xs"
              aria-label={retranslateLabel}
              disabled={translation.disabled}
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                event.stopPropagation()
                translation.retranslate()
              }}
            >
              <RefreshCw className="size-3" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{retranslateLabel}</TooltipContent>
        </Tooltip>
      ) : null}
    </span>
  )
}
