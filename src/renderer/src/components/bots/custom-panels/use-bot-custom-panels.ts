import { useCallback, useEffect, useRef, useState } from 'react'
import { isConfirmedFileNotFoundError } from '../../../../../shared/file-write/file-write-disk-precondition'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import {
  botHomeKey,
  readBotHomeDir,
  readBotHomeFile,
  subscribeToBotHomeFileSaves,
  type BotHome
} from '../../settings/bots/bot-home-files'
import { useBotHome } from '../../settings/bots/use-bot-home-file'
import { useBotLiveTelemetry } from '../../native-chat/bot-comm/bot-live-telemetry-store'
import {
  BOT_CUSTOM_PANELS_DIR,
  parseBotCustomPanelManifest,
  parseSingleFilePanelDescriptor,
  sanitizeBotPanelId,
  sanitizeBotPanelRelativePath,
  type BotCustomPanelDescriptor
} from './bot-custom-panel-manifest'

const FALLBACK_DIR_ENTRIES = [
  { file: 'panel.openui', type: 'openui' as const },
  { file: 'index.openui', type: 'openui' as const },
  { file: 'index.md', type: 'markdown' as const },
  { file: 'index.html', type: 'html' as const }
]

type CachedPanels = {
  panels: BotCustomPanelDescriptor[]
  fetchedAt: number
}

const panelCacheByHome = new Map<string, CachedPanels>()
const refreshListenersByHome = new Map<string, Set<() => void>>()

/** Triggers a re-scan of `<home>/panels` across all mounted hooks for the same Bot/Group home. */
export function notifyBotCustomPanelsRefresh(homeKey: string): void {
  const listeners = refreshListenersByHome.get(homeKey)
  if (!listeners) {
    return
  }
  for (const listener of listeners) {
    listener()
  }
}

function subscribeHomeRefresh(homeKey: string, listener: () => void): () => void {
  let set = refreshListenersByHome.get(homeKey)
  if (!set) {
    set = new Set()
    refreshListenersByHome.set(homeKey, set)
  }
  set.add(listener)
  return () => {
    set?.delete(listener)
    if (set?.size === 0) {
      refreshListenersByHome.delete(homeKey)
    }
  }
}

async function resolveDirectoryPanel(
  home: BotHome,
  dirName: string
): Promise<BotCustomPanelDescriptor | null> {
  const safeDir = sanitizeBotPanelRelativePath(dirName)
  if (!safeDir || safeDir.includes('/') || safeDir.startsWith('.')) {
    return null
  }
  const manifestPath = `${BOT_CUSTOM_PANELS_DIR}/${safeDir}/panel.json`
  try {
    const raw = await readBotHomeFile(home, manifestPath)
    const parsed = parseBotCustomPanelManifest(safeDir, raw)
    if (parsed) {
      return parsed
    }
  } catch (error) {
    if (!isConfirmedFileNotFoundError(error)) {
      return null
    }
  }
  // Zero-config directory fallback when `panel.json` is absent.
  const id = sanitizeBotPanelId(safeDir)
  if (!id) {
    return null
  }
  try {
    const children = await readBotHomeDir(home, `${BOT_CUSTOM_PANELS_DIR}/${safeDir}`)
    const fileNames = new Set(children.filter((c) => !c.isDirectory).map((c) => c.name))
    for (const candidate of FALLBACK_DIR_ENTRIES) {
      if (fileNames.has(candidate.file)) {
        return {
          id,
          title: id.replaceAll(/[-_]+/g, ' '),
          type: candidate.type,
          entryPath: `${BOT_CUSTOM_PANELS_DIR}/${safeDir}/${candidate.file}`,
          manifestPath: null,
          dataPath: fileNames.has('data.json')
            ? `${BOT_CUSTOM_PANELS_DIR}/${safeDir}/data.json`
            : null,
          order: 150
        }
      }
    }
  } catch {
    return null
  }
  return null
}

async function scanBotCustomPanels(home: BotHome): Promise<BotCustomPanelDescriptor[]> {
  let entries
  try {
    entries = await readBotHomeDir(home, BOT_CUSTOM_PANELS_DIR)
  } catch (error) {
    if (isConfirmedFileNotFoundError(error)) {
      return []
    }
    return []
  }
  const visibleEntries = entries.filter((entry) => !entry.name.startsWith('.'))
  const resolved = await Promise.all(
    visibleEntries.map(async (entry) =>
      entry.isDirectory
        ? resolveDirectoryPanel(home, entry.name)
        : parseSingleFilePanelDescriptor(entry.name)
    )
  )
  const byId = new Map<string, BotCustomPanelDescriptor>()
  for (const descriptor of resolved) {
    if (descriptor && !byId.has(descriptor.id)) {
      byId.set(descriptor.id, descriptor)
    }
  }
  return [...byId.values()].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}

export type BotCustomPanelsState = {
  panels: readonly BotCustomPanelDescriptor[]
  loading: boolean
  home: BotHome | null
  homeKey: string | null
  refresh: () => Promise<void>
}

const EMPTY_PANELS: readonly BotCustomPanelDescriptor[] = []

export function useBotCustomPanels({
  bot,
  group,
  enabled
}: {
  bot: Bot | null
  group: BotGroup | null
  enabled: boolean
}): BotCustomPanelsState {
  const owner = bot ?? group
  const home = useBotHome(enabled ? owner : null)
  const homeKey = home ? botHomeKey(home) : null
  const telemetrySteps = useBotLiveTelemetry(bot?.chatSessionId)?.activeToolCount ?? 0

  const [state, setState] = useState<{
    homeKey: string | null
    panels: readonly BotCustomPanelDescriptor[]
    loading: boolean
  }>(() => {
    const cached = homeKey ? panelCacheByHome.get(homeKey) : undefined
    return {
      homeKey,
      panels: cached ? cached.panels : EMPTY_PANELS,
      loading: Boolean(homeKey && !cached)
    }
  })

  const generationRef = useRef(0)

  const refresh = useCallback(async () => {
    if (!home || !homeKey) {
      setState({ homeKey: null, panels: EMPTY_PANELS, loading: false })
      return
    }
    const runId = ++generationRef.current
    const cached = panelCacheByHome.get(homeKey)
    if (!cached) {
      setState((prev) =>
        prev.homeKey === homeKey ? prev : { homeKey, panels: EMPTY_PANELS, loading: true }
      )
    }
    const nextPanels = await scanBotCustomPanels(home)
    if (runId !== generationRef.current) {
      return
    }
    panelCacheByHome.set(homeKey, { panels: nextPanels, fetchedAt: Date.now() })
    setState({ homeKey, panels: nextPanels, loading: false })
  }, [home, homeKey])

  useEffect(() => {
    if (!enabled || !home || !homeKey) {
      setState({ homeKey: null, panels: EMPTY_PANELS, loading: false })
      return
    }
    const cached = panelCacheByHome.get(homeKey)
    if (cached) {
      setState({ homeKey, panels: cached.panels, loading: false })
    }
    void refresh()
    const onFocus = (): void => {
      void refresh()
    }
    window.addEventListener('focus', onFocus)
    const unsubscribeSaves = subscribeToBotHomeFileSaves((saved) => {
      if (
        botHomeKey(saved.home) === homeKey &&
        saved.relativePath.replaceAll('\\', '/').startsWith(`${BOT_CUSTOM_PANELS_DIR}/`)
      ) {
        void refresh()
      }
    })
    const unsubscribeBus = subscribeHomeRefresh(homeKey, () => {
      void refresh()
    })
    return () => {
      window.removeEventListener('focus', onFocus)
      unsubscribeSaves()
      unsubscribeBus()
    }
  }, [enabled, home, homeKey, refresh])

  // Re-scan when the active bot performs tool steps (e.g. creating/updating its own panels/).
  useEffect(() => {
    if (!enabled || !homeKey || telemetrySteps === 0) {
      return
    }
    const timer = window.setTimeout(() => {
      void refresh()
    }, 800)
    return () => window.clearTimeout(timer)
  }, [enabled, homeKey, telemetrySteps, refresh])

  if (!enabled || !homeKey) {
    return { panels: EMPTY_PANELS, loading: false, home: null, homeKey: null, refresh }
  }
  const activePanels =
    state.homeKey === homeKey
      ? state.panels
      : (panelCacheByHome.get(homeKey)?.panels ?? EMPTY_PANELS)
  const isLoading = state.homeKey === homeKey ? state.loading : !panelCacheByHome.has(homeKey)
  return { panels: activePanels, loading: isLoading, home, homeKey, refresh }
}
