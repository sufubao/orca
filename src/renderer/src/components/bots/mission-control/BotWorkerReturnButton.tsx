import { ArrowLeft } from 'lucide-react'
import { BotAvatar } from '../BotAvatar'
import {
  returnToOriginBot,
  useBotWorkerReturnTarget,
  type BotWorkerReturnTarget
} from './bot-worker-return-store'

/** In-flow top return strip to jump back from a Bot's background worker without overlapping the Worker auto-close banner. */
export function BotWorkerReturnButton({
  worktreeId,
  sessionId,
  onBotHomeChat
}: {
  worktreeId: string | null | undefined
  sessionId?: string | null
  onBotHomeChat: boolean
}): React.JSX.Element | null {
  const target = useBotWorkerReturnTarget(worktreeId, onBotHomeChat, sessionId)
  if (!target) {
    return null
  }
  return (
    <div
      data-bot-worker-return-bar=""
      className="pointer-events-auto relative z-10 flex shrink-0 items-center border-b border-border/50 px-3 py-1.5 pr-24 font-(family-name:--font-sans)"
    >
      <button
        type="button"
        data-bot-worker-return=""
        onClick={(event) => {
          event.stopPropagation()
          returnToOriginBot(target)
        }}
        className="pointer-events-auto inline-flex max-w-72 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border/70 bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <ArrowLeft className="size-3.5 shrink-0" />
        <BotAvatar bot={target.bot} className="size-4 rounded-full text-3xs" />
        <span className="truncate">返回 {target.bot.name}</span>
      </button>
    </div>
  )
}

/** Right-sidebar return banner when viewing a worker opened from a Bot's Mission Control panel. */
export function BotWorkerSidebarReturnBanner({
  target
}: {
  target: BotWorkerReturnTarget
}): React.JSX.Element {
  return (
    <div className="border-b border-border/60 px-3 py-2">
      <button
        type="button"
        data-bot-worker-sidebar-return=""
        onClick={() => returnToOriginBot(target)}
        className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <ArrowLeft className="size-3.5 shrink-0" />
        <BotAvatar bot={target.bot} className="size-4 rounded-full text-3xs" />
        <span className="min-w-0 flex-1 truncate">返回 {target.bot.name}</span>
      </button>
    </div>
  )
}
