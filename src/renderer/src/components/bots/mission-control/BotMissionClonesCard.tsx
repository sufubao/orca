import React, { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, GitBranch, Plus, RefreshCw, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/class-names'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import type { Bot, BotAgent } from '../../../../../shared/bot-types'
import type {
  BotBrainStatus,
  BotCloneDiffResult,
  BotCloneRecord
} from '../../../../../shared/bots/bot-clone-types'
import {
  discardBotCloneBranch,
  fetchBotBrainStatus,
  fetchBotCloneDiff,
  initBotBrain,
  mergeBotCloneBranch,
  revertBotBrainSha,
  spawnBotClone
} from './bot-clones-client'
import { BotMissionCloneRow } from './BotMissionCloneRow'

const AGENT_CHOICES: { value: '' | BotAgent; label: string }[] = [
  { value: '', label: '同本体引擎' },
  { value: 'codex', label: 'Codex' },
  { value: 'antigravity', label: 'Antigravity' },
  { value: 'claude', label: 'Claude' }
]

async function runWithBusy(task: () => Promise<void>, onDone: () => void): Promise<void> {
  try {
    await task()
  } catch (error) {
    const detail =
      readIpcErrorDetail(error) ?? (error instanceof Error ? error.message : String(error))
    toast.error('操作失败', detail ? { description: detail } : undefined)
  }
  onDone()
}

export function BotMissionClonesCard({
  bot,
  offline
}: {
  bot: Bot
  offline: boolean
}): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false)
  const [status, setStatus] = useState<BotBrainStatus | null>(null)
  const [unsupported, setUnsupported] = useState(false)
  const [busy, setBusy] = useState(false)
  const [spawnOpen, setSpawnOpen] = useState(false)
  const [tasksText, setTasksText] = useState('')
  const [selectedAgent, setSelectedAgent] = useState<'' | BotAgent>('')
  const [expandedDiffId, setExpandedDiffId] = useState<string | null>(null)
  const [diffById, setDiffById] = useState<Record<string, BotCloneDiffResult>>({})
  const [confirmProtectedId, setConfirmProtectedId] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (offline) {
      return
    }
    const res = await fetchBotBrainStatus(bot)
    if (res.ok) {
      setStatus(res.status)
      setUnsupported(false)
    } else if (res.unsupported) {
      setUnsupported(true)
      setStatus(null)
    }
  }, [bot, offline])

  useEffect(() => {
    void reload()
  }, [reload])

  const handleInit = (): void => {
    setBusy(true)
    void runWithBusy(
      async () => {
        setStatus(await initBotBrain(bot))
        toast.success(`已为 ${bot.name} 初始化 Git 大脑（main）`)
      },
      () => setBusy(false)
    )
  }

  const handleSpawn = (): void => {
    const tasks = tasksText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 5)
    if (tasks.length === 0) {
      return
    }
    setBusy(true)
    void runWithBusy(
      async () => {
        await Promise.all(
          tasks.map((task) =>
            spawnBotClone(bot, { task, agent: selectedAgent || undefined, startSession: true })
          )
        )
        setTasksText('')
        setSpawnOpen(false)
        toast.success(`已并行派生 ${tasks.length} 个专项分身（独立 Git worktree）`)
        await reload()
      },
      () => setBusy(false)
    )
  }

  const handleToggleDiff = (clone: BotCloneRecord): void => {
    if (expandedDiffId === clone.cloneId) {
      setExpandedDiffId(null)
      return
    }
    setExpandedDiffId(clone.cloneId)
    setBusy(true)
    void runWithBusy(
      async () => {
        const diff = await fetchBotCloneDiff(bot, clone.cloneId)
        setDiffById((prev) => ({ ...prev, [clone.cloneId]: diff }))
      },
      () => setBusy(false)
    )
  }

  const handleMerge = (clone: BotCloneRecord, allowProtected: boolean): void => {
    setBusy(true)
    void runWithBusy(
      async () => {
        const result = await mergeBotCloneBranch(bot, clone.cloneId, allowProtected)
        if (result.blockedByProtected) {
          setConfirmProtectedId(clone.cloneId)
          toast.info('该分身修改了受保护文件（SOUL/技能/插件），请查看 Diff 后二次确认合并')
          const diff = await fetchBotCloneDiff(bot, clone.cloneId)
          setDiffById((prev) => ({ ...prev, [clone.cloneId]: diff }))
          setExpandedDiffId(clone.cloneId)
          return
        }
        setConfirmProtectedId(null)
        setExpandedDiffId(null)
        toast.success(`已将分身 ${clone.cloneId} 的学习增量合并进 main`)
        await reload()
      },
      () => setBusy(false)
    )
  }

  const handleDiscard = (cloneId: string): void => {
    setBusy(true)
    void runWithBusy(
      async () => {
        await discardBotCloneBranch(bot, cloneId)
        setExpandedDiffId((prev) => (prev === cloneId ? null : prev))
        setConfirmProtectedId((prev) => (prev === cloneId ? null : prev))
        toast.success(`已清理分身 ${cloneId}`)
        await reload()
      },
      () => setBusy(false)
    )
  }

  const handleRevert = (sha: string): void => {
    setBusy(true)
    void runWithBusy(
      async () => {
        await revertBotBrainSha(bot, sha)
        toast.success(`已 git revert 提交 ${sha.slice(0, 7)}`)
        await reload()
      },
      () => setBusy(false)
    )
  }

  return (
    <section
      data-bot-mission-clones=""
      className="rounded-lg border border-border/60 bg-muted/20 p-2"
    >
      <div className="flex items-center gap-1.5 px-1 py-0.5">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <GitBranch className="size-3.5 shrink-0 text-sky-500" />
          <span className="truncate text-xs font-medium text-foreground">Git 大脑与分身</span>
          {status?.initialized && status.headShortSha ? (
            <span className="rounded bg-muted px-1.5 py-px font-mono text-3xs text-muted-foreground">
              {status.headShortSha}
            </span>
          ) : null}
          {status && status.clones.length > 0 ? (
            <span className="rounded-full bg-sky-500/15 px-1.5 py-px text-3xs font-medium text-sky-400">
              {status.clones.length} 分身
            </span>
          ) : null}
          <span className="ml-auto text-muted-foreground">
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </span>
        </button>
        {!unsupported && status?.initialized ? (
          <button
            type="button"
            disabled={offline || busy}
            onClick={() => setSpawnOpen((prev) => !prev)}
            title="派生并发分身"
            className="inline-flex items-center gap-0.5 rounded bg-primary/15 px-1.5 py-0.5 text-3xs font-medium text-primary hover:bg-primary/25 disabled:opacity-40"
          >
            <Plus className="size-3" />
            派分身
          </button>
        ) : null}
        <button
          type="button"
          disabled={offline || busy}
          onClick={() => void reload()}
          title="刷新 Git 状态"
          className="rounded p-1 text-muted-foreground hover:bg-muted/60 hover:text-foreground disabled:opacity-40"
        >
          <RefreshCw className={cn('size-3', busy && 'animate-spin')} />
        </button>
      </div>

      {!collapsed ? (
        <div className="mt-1.5 space-y-2 px-1">
          {unsupported ? (
            <p className="rounded-md border border-border/50 bg-background/50 px-2 py-1.5 text-3xs leading-relaxed text-muted-foreground">
              当前宿主机 <span className="font-mono">orcad</span> 尚未启用 Git 分身 RPC；该 Bot
              可直接运行 <span className="font-mono text-foreground">bot-clone</span> CLI
              派生分身与合并经验。
            </p>
          ) : !status ? (
            <p className="text-3xs text-muted-foreground">读取 Git 大脑状态中…</p>
          ) : !status.initialized ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-border/50 bg-background/50 px-2.5 py-2">
              <span className="text-3xs text-muted-foreground">
                尚未纳入 Git 控制，启用后可一键派生并发分身并回滚记忆。
              </span>
              <button
                type="button"
                disabled={offline || busy}
                onClick={handleInit}
                className="shrink-0 rounded-md bg-primary px-2 py-1 text-3xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
              >
                初始化 Git
              </button>
            </div>
          ) : (
            <>
              {spawnOpen ? (
                <div className="space-y-1.5 rounded-md border border-border/60 bg-background/70 p-2">
                  <textarea
                    rows={3}
                    value={tasksText}
                    onChange={(event) => setTasksText(event.target.value)}
                    placeholder="每行 1 个任务（最多 5 行并发派生独立分身，均继承 SOUL+MEMORY+skills）"
                    className="w-full resize-none rounded border border-border bg-background px-2 py-1.5 text-3xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <select
                      value={selectedAgent}
                      onChange={(event) => setSelectedAgent(event.target.value as '' | BotAgent)}
                      className="rounded border border-border bg-background px-1.5 py-1 text-3xs text-foreground"
                    >
                      {AGENT_CHOICES.map((choice) => (
                        <option key={choice.value || 'same'} value={choice.value}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !tasksText.trim()}
                      onClick={handleSpawn}
                      className="rounded-md bg-primary px-2.5 py-1 text-3xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-40"
                    >
                      立即派生
                    </button>
                  </div>
                </div>
              ) : null}

              {status.clones.length > 0 ? (
                <div className="space-y-1.5">
                  {status.clones.map((clone) => (
                    <BotMissionCloneRow
                      key={clone.cloneId}
                      clone={clone}
                      busy={busy}
                      expanded={expandedDiffId === clone.cloneId}
                      diff={diffById[clone.cloneId]}
                      confirmProtected={confirmProtectedId === clone.cloneId}
                      onToggleDiff={() => handleToggleDiff(clone)}
                      onMerge={(allow) => handleMerge(clone, allow)}
                      onDiscard={() => handleDiscard(clone.cloneId)}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-3xs text-muted-foreground">
                  当前无活跃分身分支，点右上角「派分身」可并发复制多个专项分身。
                </p>
              )}

              {status.recentCommits.length > 0 ? (
                <div className="space-y-1 pt-1">
                  <div className="text-3xs font-medium text-muted-foreground">最近大脑提交</div>
                  {status.recentCommits.slice(0, 4).map((commit) => (
                    <div
                      key={commit.sha}
                      className="flex items-center justify-between gap-1.5 rounded bg-background/40 px-1.5 py-1 text-3xs"
                    >
                      <span className="shrink-0 font-mono text-muted-foreground">
                        {commit.shortSha}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground/90">
                        {commit.subject}
                      </span>
                      {!commit.subject.startsWith('init(brain):') ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRevert(commit.sha)}
                          title="git revert 回滚此提交"
                          className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <RotateCcw className="size-3" />
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  )
}
