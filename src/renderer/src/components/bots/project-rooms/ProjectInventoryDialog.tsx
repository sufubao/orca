import React, { useMemo, useState } from 'react'
import { Package, Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'
import { openBotGroup } from '@/lib/bot-group-catalog'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import type { ExecutionHostId } from '../../../../../shared/execution-host/execution-host'
import {
  filterProjectRoomSummaries,
  type ProjectRoomStatus,
  type ProjectRoomSummary
} from '../../../../../shared/bots/project-rooms/project-room-types'
import { botErrorMessage } from '../bot-presentation'
import { reopenBotProjectRoom, updateBotProjectRoomMeta } from './bot-projects-client'
import { PROJECT_STATUS_LABELS, ProjectInventoryCard } from './ProjectInventoryCard'
import { ProjectRoomDissolveDialog } from './ProjectRoomDissolveDialog'

export function ProjectInventoryDialog({
  open,
  onOpenChange,
  projects,
  groups,
  onOpenCreate,
  onAfterOpenRoom
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  projects: readonly ProjectRoomSummary[]
  groups: readonly BotGroup[]
  onOpenCreate: () => void
  onAfterOpenRoom?: () => void
}): React.JSX.Element {
  const [statusFilter, setStatusFilter] = useState<ProjectRoomStatus | 'all'>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [dissolving, setDissolving] = useState<{ hostId: ExecutionHostId; groupId: string } | null>(
    null
  )

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const p of projects) {
      if (p.category) {
        set.add(p.category)
      }
    }
    return [...set].sort()
  }, [projects])

  const counts = useMemo(() => {
    const acc: Record<ProjectRoomStatus | 'all', number> = {
      all: projects.length,
      active: 0,
      review: 0,
      shipped: 0,
      archived: 0
    }
    for (const p of projects) {
      acc[p.status]++
    }
    return acc
  }, [projects])

  const filtered = useMemo(
    () =>
      filterProjectRoomSummaries(projects, {
        status: statusFilter,
        category: categoryFilter,
        query
      }),
    [projects, statusFilter, categoryFilter, query]
  )

  const handleOpenRoom = async (project: ProjectRoomSummary) => {
    const group = groups.find((g) => g.id === project.groupId && g.hostId === project.hostId)
    if (!group) {
      toast.error('未找到对应项目群记录，请稍后重试')
      return
    }
    onOpenChange(false)
    await openBotGroup(group)
    onAfterOpenRoom?.()
  }

  const handleStatusChange = async (project: ProjectRoomSummary, status: ProjectRoomStatus) => {
    if (status === 'archived') {
      setDissolving({ hostId: project.hostId as ExecutionHostId, groupId: project.groupId })
      return
    }
    const key = `${project.hostId}:${project.groupId}`
    setBusyKey(key)
    try {
      await updateBotProjectRoomMeta(
        { hostId: project.hostId as ExecutionHostId },
        { groupId: project.groupId, status }
      )
      toast.success(`「${project.groupName}」已移至「${PROJECT_STATUS_LABELS[status]}」`)
    } catch (error) {
      toast.error(botErrorMessage(error))
    } finally {
      setBusyKey(null)
    }
  }

  const handleReopen = async (project: ProjectRoomSummary) => {
    const key = `${project.hostId}:${project.groupId}`
    setBusyKey(key)
    try {
      const { group } = await reopenBotProjectRoom(
        { hostId: project.hostId as ExecutionHostId },
        project.groupId
      )
      toast.success(`已重新激活「${project.groupName}」并切出最新分身 worktree`)
      onOpenChange(false)
      await openBotGroup(group)
      onAfterOpenRoom?.()
    } catch (error) {
      toast.error(botErrorMessage(error))
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex h-[80vh] max-w-5xl flex-col gap-3">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  <Package className="size-4 text-primary" />
                  项目库存台（Project Inventory）
                </DialogTitle>
                <DialogDescription>
                  仅「施工中」项目留在左侧栏，其余待验收、已上线与归档项目统一收容在此，随时筛选、验货或一键重开。
                </DialogDescription>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onOpenChange(false)
                  onOpenCreate()
                }}
              >
                <Plus className="mr-1 size-3.5" />
                新建项目群
              </Button>
            </div>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(['all', 'active', 'review', 'shipped', 'archived'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                    statusFilter === st
                      ? 'border-primary bg-primary/15 text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                >
                  {st === 'all' ? '全部' : PROJECT_STATUS_LABELS[st]} ({counts[st]})
                </button>
              ))}
            </div>
            <div className="relative w-60">
              <Search className="pointer-events-none absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜项目名 / 分身 / 标签…"
                className="h-7 pl-8 text-xs"
              />
            </div>
          </div>

          {categories.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-muted-foreground">业务线：</span>
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={cn(
                  'rounded px-2 py-0.5 transition-colors',
                  categoryFilter === 'all'
                    ? 'bg-secondary font-medium text-secondary-foreground'
                    : 'text-muted-foreground hover:bg-accent'
                )}
              >
                全部
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={cn(
                    'rounded px-2 py-0.5 transition-colors',
                    categoryFilter === cat
                      ? 'bg-secondary font-medium text-secondary-foreground'
                      : 'text-muted-foreground hover:bg-accent'
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          ) : null}

          <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                <Package className="size-6 opacity-50" />
                <span>当前筛选下暂无项目群</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {filtered.map((project) => {
                  const rowKey = `${project.hostId}:${project.groupId}`
                  return (
                    <ProjectInventoryCard
                      key={rowKey}
                      project={project}
                      isBusy={busyKey === rowKey}
                      onStatusChange={(st) => void handleStatusChange(project, st)}
                      onOpenRoom={() => void handleOpenRoom(project)}
                      onDissolve={() =>
                        setDissolving({
                          hostId: project.hostId as ExecutionHostId,
                          groupId: project.groupId
                        })
                      }
                      onReopen={() => void handleReopen(project)}
                    />
                  )
                })}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {dissolving ? (
        <ProjectRoomDissolveDialog
          open={true}
          onOpenChange={(next) => {
            if (!next) {
              setDissolving(null)
            }
          }}
          host={{ hostId: dissolving.hostId }}
          groupId={dissolving.groupId}
        />
      ) : null}
    </>
  )
}
