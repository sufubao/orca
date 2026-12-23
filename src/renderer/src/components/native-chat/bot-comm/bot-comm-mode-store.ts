import { useSyncExternalStore } from 'react'
import type { BotHomeViewMode } from '../../../../../shared/bots/bot-comm-channel'

const STORAGE_KEY = 'orca.botHomeViewMode'

const listeners = new Set<() => void>()

function readInitialMode(): BotHomeViewMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw === 'trace' || raw === 'comm') {
      return raw
    }
  } catch {
    // Ignore storage read errors in restricted contexts.
  }
  return 'comm'
}

let currentMode: BotHomeViewMode = typeof window === 'undefined' ? 'comm' : readInitialMode()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getBotHomeViewMode(): BotHomeViewMode {
  return currentMode
}

export function setBotHomeViewMode(next: BotHomeViewMode): void {
  if (next === currentMode) {
    return
  }
  currentMode = next
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // Ignore storage write errors.
  }
  for (const listener of listeners) {
    listener()
  }
}

export function useBotHomeViewMode(): BotHomeViewMode {
  return useSyncExternalStore(subscribe, getBotHomeViewMode, () => 'comm')
}
