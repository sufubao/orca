import { useMemo } from 'react'
import { Cpu } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useAppStore } from '@/store'
import type { Bot } from '../../../../../shared/bot-types'
import { useBotLiveTelemetry } from '../../native-chat/bot-comm/bot-live-telemetry-store'
import { botChatTreeWorkerRunning } from '../BotChatTreeWorkerRow'
import { useBotOwnChatTree } from '../use-bot-chat-tree'
import { useBotNeedsYouCount, useBotNow } from '../use-bot-now'

function openBotMissionPanel(): void {
  const { setRightSidebarTab, setRightSidebarOpen } = useAppStore.getState()
  setRightSidebarTab('bot-activity')
  setRightSidebarOpen(true)
}

/** Compact always-visible telemetry strip inside a Bot Home chat header. */
export function BotLiveTelemetryBar({ bot }: { bot: Bot }): React.JSX.Element {
  const now = useBotNow(bot)
  const needsYou = useBotNeedsYouCount(bot, now)
  const telemetry = useBotLiveTelemetry(bot.chatSessionId)
  const { chats } = useBotOwnChatTree(bot)

  const workerStats = useMemo(() => {
    const seen = new Set<string>()
    let running = 0
    let finished = 0
    for (const chat of chats) {
      for (const worker of [...chat.running, ...chat.finished]) {
        const key = worker.dispatchId || worker.key
        if (seen.has(key)) {
          continue
        }
        seen.add(key)
        if (botChatTreeWorkerRunning(worker)) {
          running += 1
        } else {
          finished += 1
        }
      }
    }
    return { running, finished, total: running + finished }
  }, [chats])

  const working = Boolean(now.working || telemetry?.working)
  const currentTool = working ? telemetry?.currentAction?.tool : undefined

  return (
    <div
      data-bot-live-telemetry-bar=""
      className="ml-2 hidden min-w-0 items-center gap-1.5 overflow-hidden sm:inline-flex"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={openBotMissionPanel}
        className={cn(
          'inline-flex max-w-44 shrink-0 items-center gap-1.5 truncate rounded-full border px-2 py-0.5 text-3xs font-medium leading-none transition-colors',
          working
            ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/15'
            : needsYou > 0
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-500 hover:bg-amber-500/15'
              : 'border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
        )}
      >
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            working
              ? 'animate-pulse bg-emerald-500'
              : needsYou > 0
                ? 'bg-amber-500'
                : 'bg-muted-foreground/50'
          )}
        />
        <span className="truncate">
          {working
            ? currentTool
              ? `工作中 · ${currentTool}`
              : '工作中'
            : needsYou > 0
              ? `待拍板 (${needsYou})`
              : '待命中'}
        </span>
      </button>

      {workerStats.total > 0 ? (
        <button
          type="button"
          onClick={openBotMissionPanel}
          className={cn(
            'hidden shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-3xs font-medium leading-none transition-colors md:inline-flex',
            workerStats.running > 0
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/15'
              : 'border-border/60 bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          <Cpu className="size-2.5 shrink-0" />
          <span>
            {workerStats.running > 0
              ? `${workerStats.running} Worker 运行中`
              : `${workerStats.finished} Worker 已交工`}
          </span>
        </button>
      ) : null}
    </div>
  )
}
