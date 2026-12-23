import { useCallback, useEffect, useRef, useState } from 'react'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { NativeChatSwarmSnapshot } from '../../../../../shared/native-chat/swarm/native-chat-swarm'

const POLL_INTERVAL_MS = 2_500

export function useNativeChatSwarm({
  target,
  sessionId,
  enabled,
  open
}: {
  target: RuntimeClientTarget
  sessionId: string
  enabled: boolean
  open: boolean
}): {
  snapshot: NativeChatSwarmSnapshot | null
  refreshing: boolean
  refresh: () => void
} {
  const [snapshot, setSnapshot] = useState<NativeChatSwarmSnapshot | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const inFlight = useRef<AbortController | null>(null)
  const environmentId = target.kind === 'environment' ? target.environmentId : null

  const load = useCallback(
    (showSpinner: boolean) => {
      if (!enabled) {
        return
      }
      inFlight.current?.abort()
      const controller = new AbortController()
      inFlight.current = controller
      if (showSpinner) {
        setRefreshing(true)
      }
      const rpcTarget: RuntimeClientTarget = environmentId
        ? { kind: 'environment', environmentId }
        : { kind: 'local' }
      void callRuntimeRpc<NativeChatSwarmSnapshot>(
        rpcTarget,
        'nativeChat.swarm.read',
        { sessionId },
        { signal: controller.signal, timeoutMs: 10_000 }
      )
        .then((next) => {
          if (!controller.signal.aborted) {
            setSnapshot(next)
          }
        })
        .catch(() => {
          // Ignore unsupported older hosts or transient reconnects.
        })
        .finally(() => {
          if (inFlight.current === controller) {
            inFlight.current = null
            if (showSpinner) {
              setRefreshing(false)
            }
          }
        })
    },
    [enabled, environmentId, sessionId]
  )

  useEffect(() => {
    setSnapshot(null)
    if (!enabled) {
      return
    }
    load(false)
    return () => {
      inFlight.current?.abort()
      inFlight.current = null
    }
  }, [enabled, load])

  useEffect(() => {
    if (!enabled || !open) {
      return
    }
    load(true)
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        load(false)
      }
    }, POLL_INTERVAL_MS)
    return () => {
      window.clearInterval(timer)
    }
  }, [enabled, open, load])

  const refresh = useCallback(() => load(true), [load])
  return { snapshot, refreshing, refresh }
}
