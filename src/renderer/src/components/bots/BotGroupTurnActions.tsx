import { Reply, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'

export function BotGroupTurnActions({
  botId,
  botName,
  canStop,
  onStop,
  onReply
}: {
  botId: string
  botName: string
  canStop: boolean
  onStop: (botId: string) => void
  onReply: (botId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {canStop ? (
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t('bots.groups.stopValue', 'Stop {{value0}}', { value0: botName })}
          onClick={() => onStop(botId)}
        >
          <Square className="size-3" />
        </Button>
      ) : null}
      <Button
        variant="ghost"
        size="icon-xs"
        className="opacity-0 transition-opacity group-hover/turn:opacity-100 group-focus-within/turn:opacity-100 focus-visible:opacity-100"
        aria-label={t('bots.groups.replyToValue', 'Reply to {{value0}}', { value0: botName })}
        onClick={() => onReply(botId)}
      >
        <Reply className="size-3.5" />
      </Button>
    </div>
  )
}
