import { useLayoutEffect, useRef, useState } from 'react'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { chatTranslationRpcFailure } from './chat-translation-rpc-error'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import {
  CHAT_TRANSLATION_TEXT_LIMIT,
  translateChatText,
  type ChatTranslationLanguage,
  type ChatTranslationResult
} from '../../../../../shared/native-chat/native-chat-translation'

export function useChatTranslation({
  source,
  target,
  enabled,
  language,
  scope,
  onTranslated
}: {
  source: string
  target: RuntimeClientTarget | undefined
  enabled: boolean
  language: ChatTranslationLanguage
  scope: string
  onTranslated?: (text: string) => void
}) {
  const active = useRef<AbortController | null>(null)
  const [state, setState] = useState<{
    key: string
    pending?: true
    progress?: { done: number; total: number }
    result?: ChatTranslationResult
    showing?: boolean
  } | null>(null)
  const environmentId = target?.kind === 'environment' ? target.environmentId : null
  const available = enabled && target !== undefined
  const key = JSON.stringify([scope, environmentId, source, language, available])
  const shown = state?.key === key ? state : null
  const result = shown?.result
  if (state && !shown) {
    setState(null)
  }
  useLayoutEffect(() => {
    return () => {
      active.current?.abort()
      active.current = null
    }
  }, [key])

  const start = (): void => {
    if (
      !available ||
      !target ||
      !source.trim() ||
      source.length > CHAT_TRANSLATION_TEXT_LIMIT ||
      active.current
    ) {
      return
    }
    if (result && 'text' in result && !onTranslated) {
      setState({ key, result, showing: !shown?.showing })
      return
    }
    const controller = new AbortController()
    active.current = controller
    setState({ key, pending: true })
    void translateChatText(
      source,
      (text) =>
        callRuntimeRpc<ChatTranslationResult>(
          target,
          'nativeChat.translate',
          { text, target: language },
          {
            signal: controller.signal,
            timeoutMs: 30_000
          }
        ),
      controller.signal,
      (done, total) => setState({ key, pending: true, progress: { done, total } })
    )
      .then((next) => {
        if (controller.signal.aborted) {
          return
        }
        if ('text' in next && onTranslated) {
          setState(null)
          onTranslated(next.text)
        } else {
          setState({ key, result: next, showing: 'text' in next })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ key, result: chatTranslationRpcFailure(error) })
        }
      })
      .finally(() => {
        if (active.current === controller) {
          active.current = null
        }
      })
  }
  return {
    start,
    error: result && 'error' in result ? result.error : null,
    pending: shown?.pending === true,
    progress: shown?.progress,
    showing: shown?.showing === true,
    text: shown?.showing && result && 'text' in result ? result.text : null,
    disabled: !available || !source.trim() || source.length > CHAT_TRANSLATION_TEXT_LIMIT
  }
}
