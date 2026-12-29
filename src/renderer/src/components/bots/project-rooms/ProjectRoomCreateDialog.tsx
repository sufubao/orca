import React, { useMemo, useState } from 'react'
import { GitBranch, Loader2, Check } from 'lucide-react'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/class-names'
import { useBots } from '@/lib/bot-catalog'
import { openBotGroup } from '@/lib/bot-group-catalog'
import { botRefKey } from '@/lib/bot-hosts'
import { selectExecutionHostDisplayLabel } from '@/runtime/hosts/display/execution-host-display-label'
import { useAppStore } from '@/store'
import type { Bot } from '../../../../../shared/bot-types'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../../shared/execution-host/execution-host'
import { sanitizeProjectSlug } from '../../../../../shared/bots/project-rooms/project-room-types'
import { BotAvatar } from '../BotAvatar'
import { botErrorMessage } from '../bot-presentation'
import { createBotProjectRoom } from './bot-projects-client'

export function ProjectRoomCreateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
}): React.JSX.Element {
  const allBots = useBots()
  const hosts = useMemo(() => {
    const counts = new Map<ExecutionHostId, Bot[]>()
    for (const bot of allBots) {
      const list = counts.get(bot.hostId) ?? []
      list.push(bot)
      counts.set(bot.hostId, list)
    }
    return [...counts.entries()].sort((a, b) => b[1].length - a[1].length)
  }, [allBots])

  const defaultHost: ExecutionHostId = hosts[0]?.[0] ?? LOCAL_EXECUTION_HOST_ID
  const [hostId, setHostId] = useState<ExecutionHostId>(defaultHost)
  const effectiveHostId = hosts.some(([id]) => id === hostId) ? hostId : defaultHost
  const hostBots = useMemo(
    () => allBots.filter((bot) => bot.hostId === effectiveHostId),
    [allBots, effectiveHostId]
  )

  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [tagsRaw, setTagsRaw] = useState('')
  const [summary, setSummary] = useState('')
  const [repoPath, setRepoPath] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [selectedBotIds, setSelectedBotIds] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)

  const hostLabel = useAppStore((state) => selectExecutionHostDisplayLabel(state, effectiveHostId))
  const slugPreview = sanitizeProjectSlug(name || 'new-project')
  const validSelectedIds = selectedBotIds.filter((id) => hostBots.some((b) => b.id === id))
  const canSubmit = name.trim().length > 0 && validSelectedIds.length > 0 && !submitting

  const toggleBot = (botId: string) => {
    setSelectedBotIds((prev) =>
      prev.includes(botId) ? prev.filter((id) => id !== botId) : [...prev, botId]
    )
  }

  const handleCreate = async () => {
    if (!canSubmit) {
      return
    }
    setSubmitting(true)
    try {
      const tags = tagsRaw
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean)
      const { group } = await createBotProjectRoom(effectiveHostId, {
        name: name.trim(),
        botIds: validSelectedIds,
        slug: slugPreview,
        ...(category.trim() ? { category: category.trim() } : {}),
        ...(tags.length > 0 ? { tags } : {}),
        ...(summary.trim() ? { summary: summary.trim() } : {}),
        ...(repoPath.trim() ? { repoPath: repoPath.trim() } : {}),
        ...(previewUrl.trim() ? { previewUrl: previewUrl.trim() } : {})
      })
      toast.success(
        `项目群「${group.name}」已创建，已为 ${validSelectedIds.length} 个主 Bot 切出独立 worktree 分身`
      )
      onOpenChange(false)
      onCreated?.()
      await openBotGroup(group)
    } catch (error) {
      toast.error(botErrorMessage(error))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitBranch className="size-4 text-primary" />
            新建项目群（独立分身 Worktree）
          </DialogTitle>
          <DialogDescription>
            选中的主 Bot 将各自切出独立 Git
            分身分支进入项目群（无私聊界面），群内自由协作，解散时可按 Diff 选择性回流经验回主脑。
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 py-1">
          {hosts.length > 1 ? (
            <div className="grid gap-1.5">
              <Label className="text-xs">目标主机</Label>
              <div className="flex flex-wrap gap-1.5">
                {hosts.map(([id, list]) => (
                  <Button
                    key={id}
                    type="button"
                    size="xs"
                    variant={id === effectiveHostId ? 'default' : 'outline'}
                    onClick={() => {
                      setHostId(id)
                      setSelectedBotIds([])
                    }}
                  >
                    {id === LOCAL_EXECUTION_HOST_ID ? '本机' : id} ({list.length})
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="grid gap-1.5">
            <Label htmlFor="proj-name" className="text-xs">
              项目名称
            </Label>
            <Input
              id="proj-name"
              placeholder="例如：#1 PadDeck 上线、LightLLM-PR-1820"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <p className="font-mono text-[11px] text-muted-foreground">
              分身分支前缀：clone/proj-{slugPreview} · 主机：{hostLabel}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="proj-cat" className="text-xs">
                所属业务线（可选）
              </Label>
              <Input
                id="proj-cat"
                placeholder="例如：碳基生命 / LightLLM"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="proj-tags" className="text-xs">
                标签（逗号分隔）
              </Label>
              <Input
                id="proj-tags"
                placeholder="MVP, 买断, P0"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="proj-summary" className="text-xs">
              目标 / 摘要（展示在库存台卡片）
            </Label>
            <Input
              id="proj-summary"
              placeholder="一句话描述本次项目目标或交付物"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="proj-repo" className="text-xs">
                关联代码仓路径（可选）
              </Label>
              <Input
                id="proj-repo"
                placeholder="/path/to/repo"
                value={repoPath}
                onChange={(e) => setRepoPath(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="proj-preview" className="text-xs">
                预览地址（可选）
              </Label>
              <Input
                id="proj-preview"
                placeholder="http://127.0.0.1:3000"
                value={previewUrl}
                onChange={(e) => setPreviewUrl(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs">
              拉入哪些主 Bot 派生分身？（已选 {validSelectedIds.length}）
            </Label>
            <div className="scrollbar-sleek max-h-44 space-y-1 overflow-y-auto rounded-md border border-border p-1.5">
              {hostBots.map((bot) => {
                const picked = validSelectedIds.includes(bot.id)
                return (
                  <button
                    key={botRefKey(bot)}
                    type="button"
                    onClick={() => toggleBot(bot.id)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors',
                      picked
                        ? 'bg-primary/15 text-foreground'
                        : 'hover:bg-accent hover:text-accent-foreground'
                    )}
                  >
                    <BotAvatar bot={bot} className="size-6 shrink-0 rounded-full text-xs" />
                    <span className="min-w-0 flex-1 truncate font-medium">{bot.name}</span>
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                      {bot.agent}
                    </span>
                    {picked ? <Check className="size-3.5 text-primary" /> : null}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button type="button" disabled={!canSubmit} onClick={() => void handleCreate()}>
            {submitting ? <Loader2 className="mr-1.5 size-3.5 animate-spin" /> : null}
            创建项目群并切分身
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
