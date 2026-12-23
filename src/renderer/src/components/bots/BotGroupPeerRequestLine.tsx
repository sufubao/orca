import { useTranslate } from '@/i18n/use-translate'
import { useUiLanguageRevision } from '@/i18n/use-ui-language-revision'
import type { BotGroupMessage } from '../../../../shared/bots/bot-group'
import { botGroupPeerLine } from '../../../../shared/bots/bot-group-peer-line'

function formatQuotePreview(text: string): string | null {
  const collapsed = text.replace(/\s+/g, ' ').trim()
  if (!collapsed) {
    return null
  }
  return collapsed.length > 140 ? `${collapsed.slice(0, 139)}…` : collapsed
}

/** A bot-to-bot hand-off: Feishu-style quoted reply inside a turn card, inline on quiet turns,
 *  or a standalone divider when it has no single turn to attach to. */
export function BotGroupPeerRequestLine({
  message,
  variant = 'divider'
}: {
  message: BotGroupMessage
  variant?: 'divider' | 'quote' | 'inline'
}): React.JSX.Element {
  const t = useTranslate()
  useUiLanguageRevision()
  const line = botGroupPeerLine(message)
  const preview = variant === 'divider' ? null : formatQuotePreview(message.text)
  const label =
    line.kind === 'asked'
      ? variant === 'divider'
        ? t('bots.groups.peerAsked', '{{from}} asked {{to}}', line)
        : preview
          ? `回复 ${line.from}: ${preview}`
          : `回复 ${line.from} 的提问`
      : line.kind === 'told'
        ? variant === 'divider'
          ? t('bots.groups.peerTold', '{{from}} told {{to}}', line)
          : preview
            ? `来自 ${line.from}: ${preview}`
            : `来自 ${line.from} 的同步`
        : line.kind === 'read'
          ? variant === 'divider'
            ? t('bots.groups.peerReplyRead', "{{reader}} read {{peer}}'s reply", line)
            : preview
              ? `回复 ${line.peer}: ${preview}`
              : `已读 ${line.peer} 的回复`
          : line.kind === 'items'
            ? variant === 'divider'
              ? t('bots.groups.peerReadItems', '{{bot}} read an update to its items', line)
              : preview
                ? `工作项更新: ${preview}`
                : '工作项更新'
            : line.kind === 'paused'
              ? t(
                  'bots.groups.handoffsPaused',
                  'Paused after {{count}} hand-offs. Reply to continue.',
                  line
                )
              : t('bots.groups.peerFollowedUp', '{{bot}} followed up', line)

  if (variant === 'quote') {
    return (
      <div
        data-group-peer-request
        data-group-peer-variant="quote"
        className="flex min-w-0 items-center gap-2 pb-1 text-[12px] leading-snug text-chat-foreground-faint"
      >
        <span aria-hidden="true" className="h-3.5 w-[2px] shrink-0 rounded-full bg-border" />
        <span className="truncate">{label}</span>
      </div>
    )
  }

  if (variant === 'inline') {
    return (
      <div
        data-group-peer-request
        data-group-peer-variant="inline"
        className="flex min-w-0 items-center gap-1.5 pl-8 text-[11px] leading-snug text-chat-foreground-faint"
      >
        <span aria-hidden="true" className="h-3 w-[2px] shrink-0 rounded-full bg-border/80" />
        <span className="truncate">{label}</span>
      </div>
    )
  }

  return (
    <div
      data-group-peer-request
      className="flex items-center gap-3 py-0.5 text-[11px] leading-none text-chat-foreground-faint"
    >
      <span aria-hidden="true" className="h-px flex-1 bg-border/50" />
      <span className="truncate">{label}</span>
      <span aria-hidden="true" className="h-px flex-1 bg-border/50" />
    </div>
  )
}
