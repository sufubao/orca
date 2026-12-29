import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { isConfirmedFileNotFoundError } from '../../../../../shared/file-write/file-write-disk-precondition'
import type { ActiveRightSidebarTab } from '../../../../../shared/ui-chrome/ui-chrome-types'
import { physicalWorkspaceOf } from '../../../../../shared/workspace/identity/person-workspace-key'
import {
  folderWorkspaceKey,
  parseWorkspaceKey
} from '../../../../../shared/workspace/identity/workspace-scope'
import { useSyntaxColorScheme } from '@/lib/syntax-highlighting/syntax-color-scheme'
import { readIpcErrorDetail } from '@/runtime/errors/ipc-error'
import type { AppState } from '@/store/types'
import { useAppStoreFields } from '@/store/use-app-store-keys'
import { selectWorktreeCreationSurfaceShown } from '@/lib/workspace/creation/worktree-creation-surface'
import { useBotForWorkspace, useBotGroupForWorkspace } from '../bot-workspace'
import { useBotActivity } from '../use-bot-activity'
import {
  botHomeKey,
  readBotHomeFile,
  subscribeToBotHomeFileSaves
} from '../../settings/bots/bot-home-files'
import { openValidatedExternalUrl } from '../../native-chat/openui/openui-action-context'
import {
  openBotHomeRelativeFile,
  sendPromptToWorkspaceChat
} from './bot-custom-panel-action-bridge'
import { botCustomPanelIdFromTab } from './bot-custom-panel-manifest'
import type { BotPanelRuntimeSnapshot } from './bot-custom-panel-html-srcdoc'
import { notifyBotCustomPanelsRefresh, useBotCustomPanels } from './use-bot-custom-panels'
import { BotCustomPanelView } from './BotCustomPanelView'

const OWNER_WORKTREE_FIELDS = [
  'activeView',
  'activePendingCreationId',
  'pendingWorktreeCreations',
  'activeWorktreeId'
] as const

const selectOwnerWorktreeId = (
  s: Pick<AppState, (typeof OWNER_WORKTREE_FIELDS)[number]>
): string | null => (selectWorktreeCreationSurfaceShown(s) ? null : s.activeWorktreeId)

export function BotCustomPanelHost({
  tab,
  rightSidebarOpen
}: {
  tab: ActiveRightSidebarTab
  rightSidebarOpen: boolean
}): React.JSX.Element {
  const theme = useSyntaxColorScheme()
  const ownerWorktreeId = useAppStoreFields(OWNER_WORKTREE_FIELDS, selectOwnerWorktreeId)
  const activeWorktreeId = rightSidebarOpen ? ownerWorktreeId : null
  const physicalWorkspaceId = activeWorktreeId ? physicalWorkspaceOf(activeWorktreeId) : null
  const isFolderWorkspace = parseWorkspaceKey(physicalWorkspaceId ?? '')?.type === 'folder'
  const bot = useBotForWorkspace(isFolderWorkspace ? physicalWorkspaceId : null)
  const group = useBotGroupForWorkspace(isFolderWorkspace && !bot ? physicalWorkspaceId : null)
  const botActivity = useBotActivity(rightSidebarOpen ? bot : null)
  const runtimeSnapshot = useMemo<BotPanelRuntimeSnapshot>(
    () => ({
      activeWorkerCount: botActivity.workers.length,
      runningWorkers: botActivity.workers.map((w) => ({
        id: w.dispatchId || w.key,
        title: w.title,
        at: w.at,
        ...(w.tool ? { tool: w.tool.name } : {})
      })),
      automationsCount: botActivity.automations.filter((a) => a.automation.enabled).length,
      latestWorkerAt: botActivity.workers[0]?.at ?? null
    }),
    [botActivity]
  )
  const {
    panels,
    loading: catalogLoading,
    home,
    homeKey
  } = useBotCustomPanels({
    bot,
    group,
    enabled: rightSidebarOpen && (bot !== null || group !== null)
  })

  const panelId = botCustomPanelIdFromTab(tab)
  const descriptor = useMemo(
    () => (panelId ? (panels.find((p) => p.id === panelId) ?? null) : null),
    [panels, panelId]
  )

  const [content, setContent] = useState<string | null>(null)
  const [data, setData] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const generationRef = useRef(0)
  const hasContentRef = useRef(false)

  const loadPanelPayload = useCallback(
    async (isManual: boolean) => {
      if (!home || !descriptor) {
        return
      }
      const runId = ++generationRef.current
      if (isManual) {
        setRefreshing(true)
      } else if (!hasContentRef.current) {
        setLoading(true)
      }
      try {
        const [entryText, rawData] = await Promise.all([
          readBotHomeFile(home, descriptor.entryPath),
          descriptor.dataPath
            ? readBotHomeFile(home, descriptor.dataPath).catch((err) => {
                if (isConfirmedFileNotFoundError(err)) {
                  return null
                }
                throw err
              })
            : Promise.resolve(null)
        ])
        if (runId !== generationRef.current) {
          return
        }
        let parsedData: unknown = null
        if (rawData !== null && rawData.trim()) {
          try {
            parsedData = JSON.parse(rawData)
          } catch {
            parsedData = null
          }
        }
        hasContentRef.current = true
        setContent(entryText)
        setData(parsedData)
        setError(null)
      } catch (err) {
        if (runId !== generationRef.current) {
          return
        }
        const detail = readIpcErrorDetail(err) ?? (err instanceof Error ? err.message : String(err))
        setError(detail)
      } finally {
        if (runId === generationRef.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [home, descriptor]
  )

  useEffect(() => {
    hasContentRef.current = false
    setContent(null)
    setData(null)
    setError(null)
    if (!home || !descriptor) {
      setLoading(false)
      return
    }
    setLoading(true)
    void loadPanelPayload(false)
  }, [home, descriptor, loadPanelPayload])

  useEffect(() => {
    if (!rightSidebarOpen || !home || !homeKey || !descriptor) {
      return
    }
    const onFocus = (): void => {
      void loadPanelPayload(false)
    }
    window.addEventListener('focus', onFocus)
    const unsubscribeSaves = subscribeToBotHomeFileSaves((saved) => {
      if (botHomeKey(saved.home) !== homeKey) {
        return
      }
      const savedPath = saved.relativePath.replaceAll('\\', '/')
      if (savedPath === descriptor.entryPath || savedPath === descriptor.dataPath) {
        void loadPanelPayload(false)
      }
    })
    const intervalId = descriptor.refreshSeconds
      ? window.setInterval(() => {
          void loadPanelPayload(false)
        }, descriptor.refreshSeconds * 1000)
      : null
    return () => {
      window.removeEventListener('focus', onFocus)
      unsubscribeSaves()
      if (intervalId !== null) {
        window.clearInterval(intervalId)
      }
    }
  }, [rightSidebarOpen, home, homeKey, descriptor, loadPanelPayload])

  const workspaceKey = home ? folderWorkspaceKey(home.bot.folderWorkspaceId) : physicalWorkspaceId
  const ownerMeta = useMemo(
    () =>
      bot
        ? { kind: 'bot' as const, id: bot.id, name: bot.name }
        : { kind: 'group' as const, id: group?.id ?? 'unknown', name: group?.name ?? 'Group' },
    [bot, group]
  )

  const handleSendPrompt = useCallback(
    (text: string): 'sent' | 'composed' | 'unavailable' => {
      const outcome = sendPromptToWorkspaceChat(workspaceKey, text)
      if (outcome === 'sent') {
        toast.success('已发送指令到对话')
      } else if (outcome === 'composed') {
        toast.info('已填入对话输入框')
      } else {
        toast.error('当前对话暂不可接收指令，请先打开主聊天')
      }
      return outcome
    },
    [workspaceKey]
  )

  const handleRefresh = useCallback(() => {
    if (homeKey) {
      notifyBotCustomPanelsRefresh(homeKey)
    }
    void loadPanelPayload(true)
  }, [homeKey, loadPanelPayload])

  if (!descriptor) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
        <span>{catalogLoading ? '正在发现插件面板…' : '未找到该侧边栏插件面板'}</span>
      </div>
    )
  }

  return (
    <BotCustomPanelView
      descriptor={descriptor}
      content={content}
      data={data}
      runtime={runtimeSnapshot}
      loading={loading}
      refreshing={refreshing}
      error={error}
      theme={theme}
      owner={ownerMeta}
      onRefresh={handleRefresh}
      onEditEntry={home ? () => openBotHomeRelativeFile(home, descriptor.entryPath) : undefined}
      onEditManifest={
        home && descriptor.manifestPath
          ? () => openBotHomeRelativeFile(home, descriptor.manifestPath!)
          : undefined
      }
      onSendPrompt={handleSendPrompt}
      onOpenFile={home ? (path) => openBotHomeRelativeFile(home, path) : undefined}
      onOpenUrl={openValidatedExternalUrl}
    />
  )
}

export default BotCustomPanelHost
