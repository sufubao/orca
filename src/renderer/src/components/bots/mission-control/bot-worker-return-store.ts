import { useSyncExternalStore } from 'react'
import { useAppStore } from '@/store'
import { activateAndRevealFolderWorkspaceWithOutcome } from '@/lib/workspace/activation/worktree-activation'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotChatTreeWorker } from '../../../../../shared/bots/bot-chat-tree'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import { openBotSession } from '../bot-session-open'

export type BotWorkerReturnTarget = {
  bot: Bot
  botWorkspaceKey: string
  workerWorktreeId: string | null
  workerTitle: string
  openedAt: number
}

let currentTarget: BotWorkerReturnTarget | null = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function rememberBotWorkerReturn(bot: Bot, worker: BotChatTreeWorker): void {
  const botWorkspaceKey = folderWorkspaceKey(bot.folderWorkspaceId)
  // Ensure Orca's native top-left Back button also has the Bot Home workspace on its history stack.
  useAppStore.getState().recordWorktreeVisit(botWorkspaceKey)
  currentTarget = {
    bot,
    botWorkspaceKey,
    workerWorktreeId: worker.worktreeId ?? null,
    workerTitle: worker.title,
    openedAt: Date.now()
  }
  emit()
}

export function clearBotWorkerReturn(): void {
  if (currentTarget === null) {
    return
  }
  currentTarget = null
  emit()
}

export function returnToOriginBot(target: BotWorkerReturnTarget): void {
  const { bot } = target
  clearBotWorkerReturn()
  const { setRightSidebarTab, setRightSidebarOpen } = useAppStore.getState()
  if (bot.chatSessionId) {
    openBotSession(bot, bot.chatSessionId)
  } else {
    activateAndRevealFolderWorkspaceWithOutcome(bot.folderWorkspaceId, {
      executionHostId: bot.hostId,
      revealInSidebar: false
    })
  }
  setRightSidebarTab('bot-activity')
  setRightSidebarOpen(true)
}

function matchesWorkerWorktree(workerWorktreeId: string | null, activeWorktreeId: string): boolean {
  if (!workerWorktreeId) {
    return true
  }
  return (
    workerWorktreeId === activeWorktreeId ||
    activeWorktreeId.endsWith(workerWorktreeId) ||
    workerWorktreeId.endsWith(activeWorktreeId)
  )
}

export function useBotWorkerReturnTarget(
  activeWorktreeId: string | null | undefined,
  onBotHomeChat = false,
  activeSessionId?: string | null
): BotWorkerReturnTarget | null {
  const target = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => currentTarget,
    () => null
  )
  if (!target || !activeWorktreeId || onBotHomeChat) {
    return null
  }
  if (activeSessionId && target.bot.chatSessionId && activeSessionId === target.bot.chatSessionId) {
    return null
  }
  if (matchesWorkerWorktree(target.workerWorktreeId, activeWorktreeId)) {
    return target
  }
  // Also allow returning when a worker opened as a side tab inside the Bot's own folder workspace.
  if (activeWorktreeId === target.botWorkspaceKey) {
    return target
  }
  return null
}
