import { cn } from '@/lib/class-names'

/** Compact right-aligned T3 Code user prompt bubble. */
export function T3UserBubble({
  className,
  children
}: {
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <div
      data-native-chat-user-bubble=""
      data-t3-user-bubble=""
      className={cn(
        'min-w-0 max-w-[min(74%,42rem)] rounded-2xl border border-[var(--t3-hairline)] bg-[var(--t3-user-bg)] px-4 py-2.5 text-sm leading-[1.54] text-[var(--chat-foreground-strong)]',
        className
      )}
    >
      {children}
    </div>
  )
}

export const T3_TURN_DIFF_CARD_CLASS =
  'rounded-xl border border-[var(--t3-hairline)] bg-[var(--t3-surface-1)] px-3 py-2 text-xs text-[var(--chat-foreground-muted)]'
