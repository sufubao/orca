import React from 'react'
import { GitMerge, Trash2 } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { BotCloneDiffResult, BotCloneRecord } from '../../../../../shared/bots/bot-clone-types'

function CloneDiffPreview({ diff }: { diff: BotCloneDiffResult }): React.JSX.Element {
  if (!diff.diff.trim()) {
    return (
      <p className="rounded bg-background/70 px-2 py-1.5 text-3xs text-muted-foreground">
        该分身尚未提交新的学习增量（0 文件变更）
      </p>
    )
  }
  return (
    <pre className="scrollbar-sleek max-h-48 overflow-auto rounded border border-border/60 bg-background/80 p-2 font-mono text-3xs leading-relaxed">
      {diff.diff.split('\n').map((line, idx) => (
        <div
          key={idx}
          className={cn(
            line.startsWith('+') && !line.startsWith('+++') && 'text-emerald-500',
            line.startsWith('-') && !line.startsWith('---') && 'text-rose-400',
            line.startsWith('@@') && 'text-sky-400'
          )}
        >
          {line || ' '}
        </div>
      ))}
    </pre>
  )
}

export function BotMissionCloneRow({
  clone,
  busy,
  expanded,
  diff,
  confirmProtected,
  onToggleDiff,
  onMerge,
  onDiscard
}: {
  clone: BotCloneRecord
  busy: boolean
  expanded: boolean
  diff: BotCloneDiffResult | undefined
  confirmProtected: boolean
  onToggleDiff: () => void
  onMerge: (allowProtected: boolean) => void
  onDiscard: () => void
}): React.JSX.Element {
  return (
    <div className="space-y-1.5 rounded-md border border-border/50 bg-background/60 p-2">
      <div className="flex items-center justify-between gap-1.5">
        <span className="truncate font-mono text-3xs font-medium text-foreground">
          {clone.cloneId}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <span className="rounded bg-muted px-1 py-px font-mono text-3xs text-muted-foreground">
            +{clone.aheadCommits}
          </span>
          {clone.changedFiles.length > 0 ? (
            <span
              className={cn(
                'rounded px-1 py-px text-3xs font-medium',
                clone.hasProtectedChanges
                  ? 'bg-amber-500/15 text-amber-500'
                  : 'bg-emerald-500/15 text-emerald-500'
              )}
            >
              {clone.hasProtectedChanges ? '含 SOUL/技能' : '仅记忆'}
            </span>
          ) : null}
        </div>
      </div>
      <p className="line-clamp-2 text-3xs text-muted-foreground">{clone.task}</p>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={onToggleDiff}
          className="rounded border border-border px-1.5 py-0.5 text-3xs text-foreground hover:bg-accent"
        >
          {expanded ? '收起 Diff' : '看 Diff'}
        </button>
        {confirmProtected ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onMerge(true)}
            className="inline-flex items-center gap-0.5 rounded bg-amber-500 px-1.5 py-0.5 text-3xs font-medium text-black hover:opacity-90"
          >
            <GitMerge className="size-3" />
            确认合并受保护改动
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => onMerge(false)}
            className="inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-3xs font-medium text-white hover:opacity-90"
          >
            <GitMerge className="size-3" />
            合并进 main
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onDiscard}
          title="丢弃分身"
          className="ml-auto rounded p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
        >
          <Trash2 className="size-3" />
        </button>
      </div>
      {expanded && diff ? <CloneDiffPreview diff={diff} /> : null}
    </div>
  )
}
