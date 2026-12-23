import { useSyncExternalStore } from 'react'
import type { ChatTranslationDisplayMode } from '../../../../../shared/native-chat/native-chat-translation'

const DISPLAY_MODE_STORAGE_KEY = 'orca.chatTranslation.displayMode'
const listeners = new Set<() => void>()

function readDisplayMode(): ChatTranslationDisplayMode {
  if (typeof window === 'undefined') {
    return 'replace'
  }
  try {
    return window.localStorage.getItem(DISPLAY_MODE_STORAGE_KEY) === 'bilingual'
      ? 'bilingual'
      : 'replace'
  } catch {
    return 'replace'
  }
}

export function setChatTranslationDisplayMode(mode: ChatTranslationDisplayMode): void {
  try {
    window.localStorage.setItem(DISPLAY_MODE_STORAGE_KEY, mode)
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  for (const listener of listeners) {
    listener()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent): void => {
    if (event.key === DISPLAY_MODE_STORAGE_KEY) {
      listener()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useChatTranslationDisplayMode(): ChatTranslationDisplayMode {
  return useSyncExternalStore(subscribe, readDisplayMode, () => 'replace')
}
