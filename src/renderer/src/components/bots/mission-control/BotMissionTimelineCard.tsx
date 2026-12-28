import { useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  Brain,
  ChevronDown,
  ChevronRight,
  FileEdit,
  GitBranch,
  MessageSquareShare,
  Terminal
} from 'lucide-react'
import type { Bot } from '../../../../../shared/bot-types'
import { setBotHomeViewMode } from '../../native-chat/bot-comm/bot-comm-mode-store'
import {
  useBotLiveTelemetry,
  type BotTelemetryEvent,
  type BotTelemetryEventKind
} from '../../native-chat/bot-comm/bot-live-telemetry-store'
import { botChatTreeWorkerRunning } from '../BotChatTreeWorkerRow'
import { useBotOwnChatTree } from '../use-bot-chat-tree'

function formatRelativeTime(ts: number | null, now: number): string {
  if (!ts || ts <= 0) {
    return ''
  }
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000))
  if (diffSec < 60) {
    return '刚刚'
  }
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) {
    return `${diffMin}分钟前`
  }
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) {
    return `${diffHr}小时前`
  }
  return `${Math.floor(diffHr / 24)}天前`
}

function EventIcon({ kind }: { kind: BotTelemetryEventKind }): React.JSX.Element {
  switch (kind) {
    case 'worker':
      return <GitBranch className="mt-0.5 size-3 shrink-0 text-emerald-500" />
    case 'peer':
      return <MessageSquareShare className="mt-0.5 size-3 shrink-0 text-sky-500" />
    case 'memory':
      return <Brain className="mt-0.5 size-3 shrink-0 text-violet-500" />
    case 'file':
      return <FileEdit className="mt-0.5 size-3 shrink-0 text-amber-500" />
    case 'error':
      return <AlertTriangle className="mt-0.5 size-3 shrink-0 text-destructive" />
    default:
      return <Terminal className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
  }
}

export function BotMissionTimelineCard({
  bot,
  now
}: {
  bot: Bot
  now: number
}): React.JSX.Element | null {
  const telemetry = useBotLiveTelemetry(bot.chatSessionId)
  const { chats } = useBotOwnChatTree(bot)
  const [collapsed, setCollapsed] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const timeline = useMemo<BotTelemetryEvent[]>(() => {
    const merged: BotTelemetryEvent[] = []
    const seen = new Set<string>()

    for (const event of telemetry?.recentEvents ?? []) {
      if (!seen.has(event.id)) {
        seen.add(event.id)
        merged.push(event)
      }
    }

    for (const chat of chats) {
      for (const worker of [...chat.running, ...chat.finished].slice(0, 8)) {
        const id = `tree-worker:${worker.dispatchId || worker.key}`
        if (seen.has(id)) {
          continue
        }
        seen.add(id)
        const running = botChatTreeWorkerRunning(worker)
        merged.push({
          id,
          kind: worker.state === 'failed' ? 'error' : 'worker',
          title: running
            ? 'Worker 运行中'
            : worker.state === 'failed'
              ? 'Worker 执行失败'
              : 'Worker 已交工',
          detail: worker.summary ? `${worker.title} — ${worker.summary}` : worker.title,
          timestamp: worker.settledAt ?? worker.startedAt,
          failed: worker.state === 'failed'
        })
      }
    }

    return merged.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0)).slice(0, 12)
  }, [chats, telemetry])

  if (timeline.length === 0) {
    return null
  }

  const visible = expanded ? timeline : timeline.slice(0, 5)

  return (
    <section
      data-bot-mission-timeline=""
      className="rounded-lg border border-border/60 bg-muted/20 p-2"
    >
      <div className="flex items-center gap-1.5 px-1 py-0.5">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <Activity className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="text-xs font-medium text-foreground">关键动态</span>
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-3xs text-muted-foreground">
            {timeline.length}
          </span>
          <span className="ml-auto text-muted-foreground">
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setBotHomeViewMode('trace')}
          className="shrink-0 rounded px-1.5 py-0.5 text-3xs font-medium text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          完整日志
        </button>
      </div>

      {!collapsed ? (
        <ul className="mt-1.5 space-y-1.5 px-1">
          {visible.map((event) => {
            const rel = formatRelativeTime(event.timestamp, now)
            return (
              <li key={event.id} className="flex min-w-0 items-start gap-2 text-2xs leading-snug">
                <EventIcon kind={event.kind} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-foreground">{event.title}</span>
                    {rel ? (
                      <span className="shrink-0 text-3xs text-muted-foreground">{rel}</span>
                    ) : null}
                  </div>
                  {event.detail ? (
                    <p className="line-clamp-2 break-words text-3xs text-muted-foreground">
                      {event.detail}
                    </p>
                  ) : null}
                </div>
              </li>
            )
          })}
          {timeline.length > 5 ? (
            <li>
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="w-full rounded px-2 py-0.5 text-center text-3xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
              >
                {expanded ? '收起' : `展开其余 ${timeline.length - 5} 条动态`}
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </section>
  )
}
