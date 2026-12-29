import React from 'react'
import { Archive, ExternalLink, FolderGit2, GitBranch, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import type {
  ProjectRoomStatus,
  ProjectRoomSummary
} from '../../../../../shared/bots/project-rooms/project-room-types'

export const PROJECT_STATUS_LABELS: Record<ProjectRoomStatus, string> = {
  active: '施工中',
  review: '待验收',
  shipped: '已上线',
  archived: '已归档'
}

const PROJECT_STATUS_STYLES: Record<ProjectRoomStatus, string> = {
  active: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30',
  review: 'bg-amber-500/15 text-amber-500 border-amber-500/30',
  shipped: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  archived: 'bg-muted text-muted-foreground border-border'
}

export function ProjectInventoryCard({
  project,
  isBusy,
  onStatusChange,
  onOpenRoom,
  onDissolve,
  onReopen
}: {
  project: ProjectRoomSummary
  isBusy: boolean
  onStatusChange: (status: ProjectRoomStatus) => void
  onOpenRoom: () => void
  onDissolve: () => void
  onReopen: () => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{project.groupName}</div>
          <div className="truncate font-mono text-[10.5px] text-muted-foreground">
            {project.category ? `${project.category} · ` : ''}
            proj-{project.slug}
          </div>
        </div>
        <select
          aria-label="项目状态"
          disabled={isBusy || project.status === 'archived'}
          value={project.status}
          onChange={(e) => onStatusChange(e.target.value as ProjectRoomStatus)}
          className={cn(
            'rounded-full border px-2 py-0.5 text-[11px] font-medium outline-none',
            PROJECT_STATUS_STYLES[project.status]
          )}
        >
          <option value="active">施工中</option>
          <option value="review">待验收</option>
          <option value="shipped">已上线</option>
          <option value="archived">已归档</option>
        </select>
      </div>

      {project.summary ? (
        <p className="line-clamp-2 text-xs text-muted-foreground">{project.summary}</p>
      ) : null}

      <div className="flex flex-wrap gap-1">
        {project.memberClones.map((clone) => (
          <span
            key={clone.botId}
            className={cn(
              'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px]',
              clone.state === 'live'
                ? 'border-border bg-muted/60 text-foreground'
                : 'border-border/60 bg-muted/30 text-muted-foreground'
            )}
          >
            <GitBranch className="size-2.5" />
            {clone.botName}
            {clone.state === 'live' && (clone.aheadCommits > 0 || clone.dirty) ? (
              <span className="text-emerald-500">+{clone.aheadCommits || 1}</span>
            ) : null}
            {clone.state === 'merged' ? <span className="text-sky-400">已回流</span> : null}
          </span>
        ))}
      </div>

      {project.repoPath || project.previewUrl ? (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {project.repoPath ? (
            <span
              className="inline-flex max-w-full items-center gap-1 truncate font-mono"
              title={project.repoPath}
            >
              <FolderGit2 className="size-3 shrink-0" />
              <span className="truncate">{project.repoPath}</span>
            </span>
          ) : null}
          {project.previewUrl ? (
            <a
              href={project.previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
            >
              <ExternalLink className="size-3" />
              预览
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex items-center gap-1.5 pt-1">
        {project.status === 'archived' ? (
          <Button type="button" size="xs" variant="outline" disabled={isBusy} onClick={onReopen}>
            {isBusy ? (
              <Loader2 className="mr-1 size-3 animate-spin" />
            ) : (
              <RotateCcw className="mr-1 size-3" />
            )}
            重新激活
          </Button>
        ) : (
          <>
            <Button type="button" size="xs" variant="secondary" onClick={onOpenRoom}>
              进入项目群
            </Button>
            <Button type="button" size="xs" variant="outline" onClick={onDissolve}>
              <Archive className="mr-1 size-3" />
              归档回流
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
