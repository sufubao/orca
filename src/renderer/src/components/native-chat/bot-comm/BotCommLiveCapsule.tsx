import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  ChevronRight,
  FileEdit,
  GitBranch,
  MessageSquareShare,
  Terminal,
  Wrench
} from 'lucide-react'
import { cn } from '@/lib/class-names'
import { setBotHomeViewMode, useBotHomeViewMode } from './bot-comm-mode-store'
import {
  publishBotLiveTelemetry,
  type BotLiveTelemetry,
  type BotTelemetryEvent
} from './bot-live-telemetry-store'

function eventIcon(kind: BotTelemetryEvent['kind']): React.JSX.Element {
  switch (kind) {
    case 'worker':
      return <GitBranch className="size-3 shrink-0 text-emerald-400" />
    case 'peer':
      return <MessageSquareShare className="size-3 shrink-0 text-sky-400" />
    case 'memory':
      return <Brain className="size-3 shrink-0 text-violet-400" />
    case 'file':
      return <FileEdit className="size-3 shrink-0 text-amber-400" />
    case 'error':
      return <AlertTriangle className="size-3 shrink-0 text-destructive" />
    default:
      return <Terminal className="size-3 shrink-0 text-muted-foreground" />
  }
}

/** Keeps Bot Home Chat live telemetry published and renders a compact real-time action capsule in 'comm' mode. */
export function BotCommLiveCapsule({
  telemetry,
  isBotChat
}: {
  telemetry: BotLiveTelemetry | null
  isBotChat: boolean
}): React.JSX.Element | null {
  const mode = useBotHomeViewMode()
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    if (isBotChat && telemetry) {
      publishBotLiveTelemetry(telemetry)
    }
  }, [isBotChat, telemetry])

  if (!isBotChat || mode !== 'comm' || !telemetry) {
    return null
  }

  const {
    working,
    activeToolCount,
    activeReasoningCount,
    activePeerCount,
    currentAction,
    latestTurnHasAssistantProse,
    latestTurnStopped,
    recentEvents
  } = telemetry

  const hasHiddenActivity =
    activeToolCount > 0 || activeReasoningCount > 0 || activePeerCount > 0 || latestTurnStopped
  if (!working && !hasHiddenActivity) {
    return null
  }

  const parts: string[] = []
  if (activeToolCount > 0) {
    parts.push(`${activeToolCount} 次工具`)
  }
  if (activeReasoningCount > 0) {
    parts.push(`${activeReasoningCount} 段思考`)
  }
  if (activePeerCount > 0) {
    parts.push(`${activePeerCount} 条协作`)
  }
  if (!working && latestTurnStopped && !latestTurnHasAssistantProse) {
    parts.push('已停止（未输出最终正文）')
  }

  const previewEvents = recentEvents.slice(0, 6)

  return (
    <div
      data-bot-comm-live-capsule=""
      className={cn(
        'my-2 rounded-lg border text-xs transition-colors',
        working
          ? 'border-emerald-500/30 bg-emerald-500/[0.06] text-chat-foreground'
          : !latestTurnHasAssistantProse
            ? 'border-amber-500/30 bg-amber-500/[0.05] text-chat-foreground'
            : 'border-chat-code-border bg-chat-code-surface/70 text-chat-foreground-muted'
      )}
    >
      <div className="flex items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          {working ? (
            <span className="relative flex size-2 shrink-0">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
          ) : (
            <Wrench className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="shrink-0 font-medium text-chat-foreground-strong">
            {working ? '正在后台执行' : '本轮后台动态'}
          </span>
          {parts.length > 0 ? (
            <span className="shrink-0 text-chat-foreground-faint">· {parts.join(' · ')}</span>
          ) : null}
          {working && currentAction ? (
            <span className="min-w-0 truncate font-mono text-2xs text-chat-foreground-muted">
              · {currentAction.tool}
              {currentAction.detail ? `: ${currentAction.detail}` : ''}
            </span>
          ) : null}
          {previewEvents.length > 0 ? (
            expanded ? (
              <ChevronDown className="ml-auto size-3.5 shrink-0 text-chat-foreground-faint" />
            ) : (
              <ChevronRight className="ml-auto size-3.5 shrink-0 text-chat-foreground-faint" />
            )
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => setBotHomeViewMode('trace')}
          className="shrink-0 rounded-md border border-chat-code-border bg-background/60 px-2 py-0.5 text-2xs font-medium text-chat-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          执行日志
        </button>
      </div>
      {expanded && previewEvents.length > 0 ? (
        <ul className="space-y-1 border-t border-chat-code-border/80 px-3 py-2">
          {previewEvents.map((event) => (
            <li key={event.id} className="flex min-w-0 items-center gap-2 text-2xs">
              {eventIcon(event.kind)}
              <span className="shrink-0 font-medium text-chat-foreground">{event.title}</span>
              {event.detail ? (
                <span className="min-w-0 truncate font-mono text-chat-foreground-faint">
                  {event.detail}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
