// The person's own message bubble, for their prompts and anything else they said in the chat.
import { cn } from '@/lib/class-names'
import { useT3ChatLayout } from '../../t3code/t3-chat-layout-context'
import { T3UserBubble } from '../../t3code/T3ChatPrimitives'

export function NativeChatUserBubble({
  className,
  children
}: {
  className?: string
  children: React.ReactNode
}): React.JSX.Element {
  const t3Layout = useT3ChatLayout()
  if (t3Layout) {
    return <T3UserBubble className={className}>{children}</T3UserBubble>
  }
  return (
    <div
      className={cn(
        'min-w-0 max-w-[80%] rounded-xl border border-chat-user-border bg-chat-user-surface px-3.5 py-2.5 text-sm text-chat-foreground-strong',
        className
      )}
    >
      {children}
    </div>
  )
}
