import { ArrowLeft } from 'lucide-react'
import { BotAvatar } from '../BotAvatar'
import {
  returnToOriginBot,
  useBotWorkerReturnTarget,
  type BotWorkerReturnTarget
} from './bot-worker-return-store'

/** Compact header pill to jump back from a Bot's background worker to its parent Bot Home chat. */
export function BotWorkerReturnButton({
  worktreeId,
  onBotHomeChat
}: {
  worktreeId: string | null | undefined
  onBotHomeChat: boolean
}): React.JSX.Element | null {
  const target = useBotWorkerReturnTarget(worktreeId, onBotHomeChat)
  if (!target) {
    return null
  }
  return (
    <button
      type="button"
      data-bot-worker-return=""
      onClick={(event) => {
        event.stopPropagation()
        returnToOriginBot(target)
      }}
      className="inline-flex max-w-52 shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-2.5 py-0.5 text-2xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
    >
      <ArrowLeft className="size-3 shrink-0" />
      <BotAvatar bot={target.bot} className="size-3.5 rounded-full text-3xs" />
      <span className="truncate">返回 {target.bot.name}</span>
    </button>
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
        className="flex w-full items-center gap-2 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <ArrowLeft className="size-3.5 shrink-0" />
        <BotAvatar bot={target.bot} className="size-4 rounded-full text-3xs" />
        <span className="min-w-0 flex-1 truncate">返回 {target.bot.name}</span>
      </button>
    </div>
  )
}
