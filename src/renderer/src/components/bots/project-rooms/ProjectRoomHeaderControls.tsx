import React, { useState } from 'react'
import { Archive, GitBranch, Loader2, RefreshCw, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/class-names'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import type { ProjectRoomStatus } from '../../../../../shared/bots/project-rooms/project-room-types'
import { botErrorMessage } from '../bot-presentation'
import {
  reopenBotProjectRoom,
  syncBotProjectRoomFromMain,
  updateBotProjectRoomMeta
} from './bot-projects-client'
import { ProjectRoomDissolveDialog } from './ProjectRoomDissolveDialog'
import { useBotProjectRoom } from './use-bot-project-rooms'

const STATUS_LABELS: Record<ProjectRoomStatus, string> = {
  active: '施工中',
  review: '待验收',
  shipped: '已上线',
  archived: '已归档'
}

export function ProjectRoomHeaderControls({
  group
}: {
  group: BotGroup
}): React.JSX.Element | null {
  const project = useBotProjectRoom(group)
  const [syncing, setSyncing] = useState(false)
  const [reopening, setReopening] = useState(false)
  const [dissolveOpen, setDissolveOpen] = useState(false)

  if (!project) {
    return null
  }

  const liveClones = project.memberClones.filter((clone) => clone.state === 'live')

  const handleStatusChange = async (status: ProjectRoomStatus) => {
    try {
      await updateBotProjectRoomMeta(group, { groupId: group.id, status })
      toast.success(`项目状态已切换为「${STATUS_LABELS[status]}」`)
    } catch (error) {
      toast.error(botErrorMessage(error))
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    try {
      const results = await syncBotProjectRoomFromMain(group, group.id)
      const failed = results.filter((r) => !r.synced)
      const updated = results.filter((r) => r.synced && !r.upToDate)
      if (failed.length > 0) {
        toast.warning(
          failed
            .map(
              (f) =>
                `${f.botName}: ${f.conflicts.length ? `冲突(${f.conflicts.join(',')})` : f.error}`
            )
            .join('；')
        )
      } else if (updated.length > 0) {
        toast.success(`已将主脑最新规范同步到 ${updated.length} 个分身 worktree`)
      } else {
        toast.info('所有分身均已是主脑最新版本')
      }
    } catch (error) {
      toast.error(botErrorMessage(error))
    } finally {
      setSyncing(false)
    }
  }

  const handleReopen = async () => {
    setReopening(true)
    try {
      await reopenBotProjectRoom(group, group.id)
      toast.success('已重新激活项目群并切出最新分身 worktree')
    } catch (error) {
      toast.error(botErrorMessage(error))
    } finally {
      setReopening(false)
    }
  }

  return (
    <>
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {project.status === 'archived' ? (
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={reopening}
            onClick={() => void handleReopen()}
          >
            {reopening ? (
              <Loader2 className="mr-1 size-3 animate-spin" />
            ) : (
              <RotateCcw className="mr-1 size-3" />
            )}
            重新激活
          </Button>
        ) : (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="xs" className="h-6 px-2 text-[11px]">
                  <span
                    className={cn(
                      'mr-1.5 inline-block size-1.5 rounded-full',
                      project.status === 'active'
                        ? 'bg-emerald-500'
                        : project.status === 'review'
                          ? 'bg-amber-500'
                          : 'bg-sky-400'
                    )}
                  />
                  {STATUS_LABELS[project.status]}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="text-xs">切换项目阶段</DropdownMenuLabel>
                {(['active', 'review', 'shipped'] as const).map((st) => (
                  <DropdownMenuItem
                    key={st}
                    onSelect={() => void handleStatusChange(st)}
                    className="text-xs"
                  >
                    {STATUS_LABELS[st]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="xs" className="h-6 px-2 text-[11px]">
                  <GitBranch className="mr-1 size-3" />
                  {liveClones.length} 分身
                  {project.pendingLearningCount > 0 ? (
                    <span className="ml-1 rounded-full bg-emerald-500/20 px-1.5 text-[10px] text-emerald-500">
                      +{project.pendingLearningCount}
                    </span>
                  ) : null}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="text-xs">项目分身 Worktree 状态</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {liveClones.map((clone) => (
                  <div key={clone.botId} className="px-2 py-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{clone.botName}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {clone.aheadCommits > 0 || clone.dirty
                          ? `${clone.aheadCommits} commits${clone.dirty ? ' · dirty' : ''}`
                          : 'clean'}
                      </span>
                    </div>
                    <div className="truncate font-mono text-[10px] text-muted-foreground">
                      {clone.branch}
                    </div>
                  </div>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-6 px-2 text-[11px]"
              disabled={syncing}
              onClick={() => void handleSync()}
              title="将各主 Bot main 分支最新规范同步到本项目群分身"
            >
              {syncing ? (
                <Loader2 className="mr-1 size-3 animate-spin" />
              ) : (
                <RefreshCw className="mr-1 size-3" />
              )}
              同步主脑
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() => setDissolveOpen(true)}
            >
              <Archive className="mr-1 size-3" />
              解散归档
            </Button>
          </>
        )}
      </div>

      <ProjectRoomDissolveDialog
        open={dissolveOpen}
        onOpenChange={setDissolveOpen}
        host={group}
        groupId={group.id}
      />
    </>
  )
}
