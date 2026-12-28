import { toast } from 'sonner'
import { botTarget } from '@/lib/bot-hosts'
import { runtimeTargetEnvironmentId } from '@/runtime/rpc/targets/runtime-client-target'
import { useAppStore } from '@/store'
import { detectLanguage } from '../../../../../shared/editor-language/editor-language-detect'
import { folderWorkspaceKey } from '../../../../../shared/workspace/identity/workspace-scope'
import type { NativeChatOpenUiActionBridge } from '../../native-chat/openui/openui-action-context'
import { botHomePath, type BotHome } from '../../settings/bots/bot-home-files'
import { sanitizeBotPanelRelativePath } from './bot-custom-panel-manifest'

type RegisteredBridge = {
  id: symbol
  bridge: NativeChatOpenUiActionBridge
}

const bridgesByWorkspace = new Map<string, RegisteredBridge[]>()

/** Registers a mounted chat surface's OpenUI action bridge for its physical workspace key. */
export function registerWorkspaceChatActionBridge(
  workspaceKey: string | null | undefined,
  bridge: NativeChatOpenUiActionBridge
): () => void {
  if (!workspaceKey) {
    return () => undefined
  }
  const entry: RegisteredBridge = { id: Symbol('workspace-chat-bridge'), bridge }
  const list = bridgesByWorkspace.get(workspaceKey) ?? []
  bridgesByWorkspace.set(workspaceKey, [...list, entry])
  return () => {
    const current = bridgesByWorkspace.get(workspaceKey)
    if (!current) {
      return
    }
    const next = current.filter((item) => item.id !== entry.id)
    if (next.length === 0) {
      bridgesByWorkspace.delete(workspaceKey)
    } else {
      bridgesByWorkspace.set(workspaceKey, next)
    }
  }
}

/** Sends or composes a prompt into the focused chat of a Bot or Bot Group workspace. */
export function sendPromptToWorkspaceChat(
  workspaceKey: string | null | undefined,
  text: string
): 'sent' | 'composed' | 'unavailable' {
  const trimmed = text.trim()
  if (!trimmed || !workspaceKey) {
    return 'unavailable'
  }
  const list = bridgesByWorkspace.get(workspaceKey)
  const latest = list?.at(-1) ?? null
  if (!latest) {
    return 'unavailable'
  }
  return latest.bridge.sendMessage(trimmed)
}

/** Opens a validated relative file inside a Bot or Bot Group's home folder in Orca's editor. */
export function openBotHomeRelativeFile(home: BotHome, relativePath: string): boolean {
  const safePath = sanitizeBotPanelRelativePath(relativePath)
  if (!safePath) {
    toast.error('拒绝打开非法路径')
    return false
  }
  const environmentId = runtimeTargetEnvironmentId(botTarget(home.bot))
  useAppStore.getState().openFile(
    {
      filePath: botHomePath(home, safePath),
      relativePath: safePath,
      worktreeId: folderWorkspaceKey(home.bot.folderWorkspaceId),
      runtimeEnvironmentId: environmentId ?? undefined,
      language: detectLanguage(safePath),
      mode: 'edit'
    },
    { focusEditor: true, suppressActiveRuntimeFallback: environmentId === null }
  )
  return true
}
