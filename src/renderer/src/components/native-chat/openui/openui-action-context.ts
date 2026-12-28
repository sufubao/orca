import { createContext, useContext, useMemo, type RefObject } from 'react'
import type { NativeChatComposerHandle } from '../composer/native-chat-composer-types'

export type NativeChatOpenUiActionBridge = {
  /** Sends a prompt to the active chat if possible; otherwise inserts it into the composer. */
  sendMessage: (text: string) => 'sent' | 'composed' | 'unavailable'
  /** Opens a validated http/https URL using the host shell or browser tab. */
  openExternalUrl: (url: string) => void
}

export const NativeChatOpenUiActionContext = createContext<NativeChatOpenUiActionBridge | null>(
  null
)

export function useNativeChatOpenUiActions(): NativeChatOpenUiActionBridge | null {
  return useContext(NativeChatOpenUiActionContext)
}

export function openValidatedExternalUrl(url: string): void {
  const openUrl = typeof window !== 'undefined' ? window.api?.shell?.openUrl : undefined
  if (openUrl) {
    void openUrl(url).catch(() => undefined)
    return
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}

export function useNativeChatOpenUiActionBridge(
  composerRef: RefObject<NativeChatComposerHandle | null>
): NativeChatOpenUiActionBridge {
  return useMemo<NativeChatOpenUiActionBridge>(
    () => ({
      sendMessage: (text: string) => {
        const composer = composerRef.current
        if (!composer) {
          return 'unavailable'
        }
        if (composer.resend?.(text)) {
          return 'sent'
        }
        if (composer.acceptsText()) {
          composer.appendText(text, { glow: true })
          composer.focus()
          return 'composed'
        }
        return 'unavailable'
      },
      openExternalUrl: openValidatedExternalUrl
    }),
    [composerRef]
  )
}
