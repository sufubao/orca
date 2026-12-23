import { Languages, Loader2 } from 'lucide-react'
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
  direction: 'draft' | 'reply'
}): React.JSX.Element {
  const t = useTranslate()
  const action = translation.showing
    ? t('components.native-chat.translation.original', 'Show original')
    : direction === 'draft'
      ? t('components.native-chat.translation.draft', 'Translate draft to English')
      : t('components.native-chat.translation.reply', 'Translate reply to Chinese')
  const { pending, progress } = translation
  const label = pending
    ? progress && progress.total > 1
      ? t('components.native-chat.translation.progress', 'Translating {{done}}/{{total}}', progress)
      : t('components.native-chat.translation.pending', 'Translating')
    : action
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="chat-tool"
          size="icon-xs"
          aria-label={label}
          aria-busy={pending || undefined}
          aria-pressed={direction === 'reply' ? translation.showing : undefined}
          disabled={translation.disabled || pending}
          onMouseDown={(event) => event.preventDefault()}
          onClick={translation.start}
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
  )
}
