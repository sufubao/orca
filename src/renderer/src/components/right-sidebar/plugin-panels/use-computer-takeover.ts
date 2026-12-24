import { useLayoutEffect, useMemo, type RefObject } from 'react'
import { callPanelActionViaPreload } from '../../plugins/frames/plugin-frame-host'
import { COMPUTER_TAB, isComputerOwnerBot } from './bot-computer'

// Promote the mounted slot in place. Moving the guest into a portal would destroy its session.
function expand(slot: HTMLElement): () => void {
  slot.popover = 'manual'
  slot.classList.add('inset-0', 'm-0', 'size-full', 'border-0', 'p-0', 'bg-background')
  slot.showPopover()
  window.api.ui.setComputerFullscreen?.(true)
  return () => {
    window.api.ui.setComputerFullscreen?.(false)
    if (slot.matches(':popover-open')) {
      slot.hidePopover()
    }
    slot.popover = null
    slot.classList.remove('inset-0', 'm-0', 'size-full', 'border-0', 'p-0', 'bg-background')
  }
}

type Call = Parameters<typeof callPanelActionViaPreload>[0]
function computerSession(frame: RefObject<HTMLElement | null>) {
  let active = false
  let restore: (() => void) | undefined
  let release: Call | undefined
  let sequence = 0
  function close(sendRelease: boolean) {
    sequence++
    restore?.()
    restore = undefined
    if (sendRelease && release) {
      void callPanelActionViaPreload(release).catch(() => undefined)
    }
    release = undefined
  }
  const call: typeof callPanelActionViaPreload = async (request) => {
    const params = request.params as
      | { name?: string; input?: { op?: string; id?: string; token?: string } }
      | undefined
    const input = params?.input
    if (
      request.action !== 'plugin.request' ||
      params?.name !== 'desk.call' ||
      !input ||
      !isComputerOwnerBot(input.id)
    ) {
      return callPanelActionViaPreload(request)
    }
    const taking = input.op === 'take'
    const current = taking || input.op === 'release' ? ++sequence : sequence
    if (taking) {
      release = { ...request, params: { name: 'desk.call', input: { ...input, op: 'release' } } }
    }
    const result = await callPanelActionViaPreload(request)
    if (!active || current !== sequence) {
      return result
    }
    const output = result.ok ? (result.value as { output?: { state?: string } })?.output : undefined
    if (taking && output?.state === 'control') {
      const slot = frame.current?.closest<HTMLElement>('[data-plugin-panel-surface]')
      if (slot && !restore) {
        restore = expand(slot)
      }
    } else if (
      input.op === 'release' ||
      (input.op === 'view' && restore && output?.state !== 'control')
    ) {
      close(output?.state === undefined)
    } else if (taking) {
      release = undefined
    }
    return result
  }
  return {
    call,
    mount() {
      active = true
      return () => {
        active = false
        close(true)
      }
    }
  }
}

export function useComputerTakeover(
  tab: string,
  frameKey: string | null,
  frame: RefObject<HTMLElement | null>
) {
  const session = useMemo(
    () => (tab === COMPUTER_TAB && frameKey ? computerSession(frame) : null),
    [tab, frameKey, frame]
  )
  useLayoutEffect(() => session?.mount(), [session])
  return session?.call
}
