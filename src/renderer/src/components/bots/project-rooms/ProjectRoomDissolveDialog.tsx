import React, { useEffect, useState } from 'react'
import { AlertTriangle, ChevronDown, ChevronRight, GitMerge, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { cn } from '@/lib/class-names'
import type { BotOnHost } from '@/lib/bot-hosts'
import type {
  ProjectCloneDissolveDecision,
  ProjectCloneDissolvePreviewItem,
  ProjectDissolvePreview
} from '../../../../../shared/bots/project-rooms/project-room-types'
import { botErrorMessage } from '../bot-presentation'
import { dissolveBotProjectRoom, fetchProjectRoomDissolvePreview } from './bot-projects-client'

type RowChoice = {
  merge: boolean
  autoCommitDirty: boolean
  allowProtected: boolean
  expanded: boolean
}

function renderDiffLines(diff: string): React.JSX.Element {
  const lines = diff.split('\n')
  return (
    <pre className="scrollbar-sleek max-h-56 overflow-auto rounded-md border border-border bg-muted/50 p-2 font-mono text-[11px] leading-relaxed">
      {lines.map((line, idx) => {
        const cls =
          line.startsWith('+') && !line.startsWith('+++')
            ? 'text-emerald-500'
            : line.startsWith('-') && !line.startsWith('---')
              ? 'text-rose-500'
              : line.startsWith('@@')
                ? 'text-sky-400'
                : 'text-muted-foreground'
        return (
          <div key={idx} className={cls}>
            {line || ' '}
          </div>
        )
      })}
    </pre>
  )
}

export function ProjectRoomDissolveDialog({
  open,
  onOpenChange,
  host,
  groupId,
  onDissolved
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  host: BotOnHost
  groupId: string
  onDissolved?: (mode: 'archive' | 'delete') => void
}): React.JSX.Element {
  const [preview, setPreview] = useState<ProjectDissolvePreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState<'archive' | 'delete'>('archive')
  const [choices, setChoices] = useState<Record<string, RowChoice>>({})

  const hostId = host.hostId
  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    setLoading(true)
    void fetchProjectRoomDissolvePreview({ hostId }, groupId)
      .then((data) => {
        if (cancelled) {
          return
        }
        setPreview(data)
        const nextChoices: Record<string, RowChoice> = {}
        for (const clone of data.clones) {
          const hasChanges = clone.aheadCommits > 0 || clone.dirty
          nextChoices[clone.botId] = {
            merge: hasChanges && !clone.hasProtectedChanges,
            autoCommitDirty: clone.dirty,
            allowProtected: false,
            expanded: hasChanges
          }
        }
        setChoices(nextChoices)
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(botErrorMessage(error))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, hostId, groupId])

  const patchChoice = (botId: string, patch: Partial<RowChoice>) => {
    setChoices((prev) => ({
      ...prev,
      [botId]: {
        ...(prev[botId] ?? {
          merge: false,
          autoCommitDirty: false,
          allowProtected: false,
          expanded: false
        }),
        ...patch
      }
    }))
  }

  const handleConfirm = async () => {
    if (!preview || submitting) {
      return
    }
    setSubmitting(true)
    try {
      const decisions: ProjectCloneDissolveDecision[] = preview.clones.map((clone) => {
        const c = choices[clone.botId]
        const hasChanges = clone.aheadCommits > 0 || clone.dirty
        const shouldMerge = Boolean(c?.merge && hasChanges)
        return {
          botId: clone.botId,
          action: shouldMerge ? 'merge' : 'discard',
          autoCommitDirty: shouldMerge ? Boolean(c?.autoCommitDirty) : false,
          allowProtected: shouldMerge ? Boolean(c?.allowProtected) : false
        }
      })
      const res = await dissolveBotProjectRoom(host, { groupId, mode, decisions })
      const blocked = res.outcomes.filter((o) => o.blockedByProtected)
      const failed = res.outcomes.filter((o) => o.error)
      if (blocked.length > 0) {
        toast.warning(
          `${blocked.map((b) => b.botName).join('、')} 含受保护文件改动（SOUL/skills），请勾选确认后再合并`
        )
        return
      }
      if (failed.length > 0) {
        toast.error(failed.map((f) => `${f.botName}: ${f.error}`).join('；'))
        return
      }
      const mergedCount = res.outcomes.filter((o) => o.merged).length
      toast.success(
        mode === 'archive'
          ? `已归档项目群（回流 ${mergedCount} 个分身经验，所有 worktree 已销毁）`
          : `已删除项目群（回流 ${mergedCount} 个分身经验，所有 worktree 已销毁）`
      )
      onOpenChange(false)
      onDissolved?.(mode)
    } catch (error) {
      toast.error(botErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  const renderCloneRow = (clone: ProjectCloneDissolvePreviewItem) => {
    const choice = choices[clone.botId] ?? {
      merge: false,
      autoCommitDirty: false,
      allowProtected: false,
      expanded: false
    }
    const hasChanges = clone.aheadCommits > 0 || clone.dirty
    return (
      <div
        key={clone.botId}
        className={cn(
          'rounded-lg border border-border bg-card p-3 space-y-2',
          !hasChanges && 'opacity-70'
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {hasChanges ? (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => patchChoice(clone.botId, { expanded: !choice.expanded })}
              >
                {choice.expanded ? (
                  <ChevronDown className="size-4" />
                ) : (
                  <ChevronRight className="size-4" />
                )}
              </button>
            ) : null}
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                disabled={!hasChanges}
                checked={hasChanges && choice.merge}
                onChange={(e) => patchChoice(clone.botId, { merge: e.target.checked })}
              />
              <span>{clone.botName}</span>
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {clone.branch}
              </span>
            </label>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            {!hasChanges ? (
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                无新经验 · 直接销毁 worktree
              </span>
            ) : clone.hasProtectedChanges ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-500">
                <AlertTriangle className="size-3" />含 SOUL / skills 改动
              </span>
            ) : (
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-500">
                纯记忆增量 · 安全合并
              </span>
            )}
          </div>
        </div>

        {hasChanges && choice.merge && clone.dirty ? (
          <label className="flex items-center gap-2 pl-6 text-[11px] text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={choice.autoCommitDirty}
              onChange={(e) => patchChoice(clone.botId, { autoCommitDirty: e.target.checked })}
            />
            检测到 {clone.dirtyFiles.length} 个未提交文件（{clone.dirtyFiles.slice(0, 3).join(', ')}
            ），合并前自动提交为经验 commit
          </label>
        ) : null}

        {hasChanges && choice.merge && clone.hasProtectedChanges ? (
          <label className="flex items-center gap-2 pl-6 text-[11px] text-amber-500 cursor-pointer">
            <input
              type="checkbox"
              checked={choice.allowProtected}
              onChange={(e) => patchChoice(clone.botId, { allowProtected: e.target.checked })}
            />
            我已审阅下方 Diff，确认允许修改主 Bot 的受保护文件（SOUL.md / skills / panels）
          </label>
        ) : null}

        {hasChanges && choice.expanded ? (
          <div className="pl-6 space-y-1.5">
            <div className="text-[11px] text-muted-foreground">
              变更文件：
              {clone.changedFiles.map((f) => f.path).join(', ') || clone.dirtyFiles.join(', ')}
            </div>
            {clone.diff ? renderDiffLines(clone.diff) : null}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitMerge className="size-4 text-primary" />
            解散 / 归档项目群{preview ? `：${preview.groupName}` : ''}
          </DialogTitle>
          <DialogDescription>
            选择需要回流到主 Bot <code>main</code> 分支的新经验；确认后所有分身{' '}
            <code>worktree</code> 将被清理释放。
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            正在扫描各分身 worktree 的经验差异…
          </div>
        ) : preview ? (
          <div className="scrollbar-sleek max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">
            {preview.clones.map(renderCloneRow)}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="dissolve-mode"
                checked={mode === 'archive'}
                onChange={() => setMode('archive')}
              />
              归档入库存台（销毁分身，保留历史，可随时重开）
            </label>
            <label className="flex items-center gap-1.5 text-destructive cursor-pointer">
              <input
                type="radio"
                name="dissolve-mode"
                checked={mode === 'delete'}
                onChange={() => setMode('delete')}
              />
              彻底删除
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            variant={mode === 'delete' ? 'destructive' : 'default'}
            disabled={loading || submitting || !preview}
            onClick={() => void handleConfirm()}
          >
            {submitting ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            {mode === 'delete' ? (
              <>
                <Trash2 className="mr-1 size-3.5" />
                回流经验并彻底删除
              </>
            ) : (
              '回流勾选经验并归档项目群'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
