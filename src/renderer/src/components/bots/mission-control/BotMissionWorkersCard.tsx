import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, Cpu } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotChatTreeWorker } from '../../../../../shared/bots/bot-chat-tree'
import { BotChatTreeWorkerRow, botChatTreeWorkerRunning } from '../BotChatTreeWorkerRow'
import { useBotOwnChatTree } from '../use-bot-chat-tree'
import { rememberBotWorkerReturn } from './bot-worker-return-store'

type FlattenedBotWorker = {
  worker: BotChatTreeWorker
  chatTitle: string
}

const DEFAULT_VISIBLE = 4

export function BotMissionWorkersCard({ bot }: { bot: Bot }): React.JSX.Element | null {
  const { chats } = useBotOwnChatTree(bot)
  const [collapsed, setCollapsed] = useState(false)
  const [showAll, setShowAll] = useState(false)

  const workers = useMemo<FlattenedBotWorker[]>(() => {
    const seen = new Set<string>()
    const running: FlattenedBotWorker[] = []
    const finished: FlattenedBotWorker[] = []

    for (const chat of chats) {
      for (const worker of [...chat.running, ...chat.finished]) {
        const key = worker.dispatchId || worker.key
        if (seen.has(key)) {
          continue
        }
        seen.add(key)
        const item = { worker, chatTitle: chat.title }
        if (botChatTreeWorkerRunning(worker)) {
          running.push(item)
        } else {
          finished.push(item)
        }
      }
    }

    running.sort((a, b) => b.worker.startedAt - a.worker.startedAt)
    finished.sort(
      (a, b) =>
        (b.worker.settledAt ?? b.worker.startedAt) - (a.worker.settledAt ?? a.worker.startedAt)
    )
    return [...running, ...finished]
  }, [chats])

  if (workers.length === 0) {
    return null
  }

  const runningCount = workers.filter((item) => botChatTreeWorkerRunning(item.worker)).length
  const visible = showAll ? workers : workers.slice(0, DEFAULT_VISIBLE)
  const hiddenCount = workers.length - visible.length

  return (
    <section
      data-bot-mission-workers=""
      className="rounded-lg border border-border/60 bg-muted/20 p-2"
    >
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="flex w-full items-center gap-1.5 px-1 py-0.5 text-left"
      >
        <Cpu className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="text-xs font-medium text-foreground">后台 Workers</span>
        {runningCount > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-3xs font-medium text-emerald-500">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
            {runningCount} 运行中
          </span>
        ) : (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-3xs text-muted-foreground">
            {workers.length} 已交工
          </span>
        )}
        <span className="ml-auto text-muted-foreground">
          {collapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </span>
      </button>

      {!collapsed ? (
        <div className="mt-1.5 space-y-0.5">
          {visible.map(({ worker, chatTitle }) => (
            <BotChatTreeWorkerRow
              key={worker.dispatchId || worker.key}
              bot={bot}
              worker={worker}
              chat={chatTitle}
              onAfterOpen={() => rememberBotWorkerReturn(bot, worker)}
            />
          ))}
          {hiddenCount > 0 || showAll ? (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className={cn(
                'mt-1 w-full rounded px-2 py-1 text-center text-2xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground'
              )}
            >
              {showAll ? '收起' : `查看其余 ${hiddenCount} 个 Worker`}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
