import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { NATIVE_CHAT_TOOL_ACTIVITY_COPY } from '../../../../../../shared/native-chat/tools/native-chat-tool-activity'

/** Count failures separately from calls interrupted by Stop. */
export function NativeChatToolRunCallCounts({
  failed,
  interrupted
}: {
  failed: number
  interrupted: number
}): React.JSX.Element | null {
  const t = useTranslate()
  const marks = [
    failed > 0
      ? {
          key: 'failed',
          text: t(
            'components.native-chat.tool.failedCount',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.failedCount,
            { value0: failed }
          ),
          label: t(
            'components.native-chat.tool.failedCallsLabel',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.failedCallsLabel,
            { value0: failed }
          ),
          className: 'bg-destructive/12 text-destructive'
        }
      : null,
    interrupted > 0
      ? {
          key: 'interrupted',
          text: t(
            'components.native-chat.tool.interruptedCount',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.interruptedCount,
            { value0: interrupted }
          ),
          label: t(
            'components.native-chat.tool.interruptedCallsLabel',
            NATIVE_CHAT_TOOL_ACTIVITY_COPY.interruptedCallsLabel,
            { value0: interrupted }
          ),
          className: 'bg-muted text-muted-foreground'
        }
      : null
  ].filter((mark) => mark !== null)
  if (marks.length === 0) {
    return null
  }
  return (
    /* Keep counts outside truncation and on the first summary line so narrow panes cannot hide outcomes. */
    <span
      aria-label={marks.map((mark) => mark.label).join(', ')}
      className="inline-flex shrink-0 items-center gap-1"
    >
      {marks.map((mark) => (
        <span
          key={mark.key}
          className={cn(
            'rounded-md px-1.5 py-0.5 font-sans text-2xs font-medium leading-none tabular-nums',
            mark.className
          )}
        >
          {mark.text}
        </span>
      ))}
    </span>
  )
}
