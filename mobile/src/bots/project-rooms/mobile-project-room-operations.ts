import { useEffect, useMemo, useState } from 'react'
import * as z from 'zod'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../src/shared/execution-host/execution-host'
import type {
  ProjectCloneDissolveDecision,
  ProjectCloneSyncResult,
  ProjectDissolvePreview,
  ProjectDissolveResult,
  ProjectRoomRecord,
  ProjectRoomStatus,
  ProjectRoomSummary
} from '../../../../src/shared/bots/project-rooms/project-room-types'
import { bindDeferredRpcOperation, defineRpcOperation } from '../../transport/rpc/rpc-operation'
import { rpcResultVariant } from '../../transport/rpc/rpc-operation-result-reader'
import type { RpcClient } from '../../transport/rpc/rpc-client-contract'
import { scopeRpcClientToExecutionHost } from '../../worktree/execution-hosts/execution-host-scoped-rpc-client'
import { pairedHostIdOfBotsKey } from '../host-bots-read'
import type { MobileHomeData } from '../../home/use-mobile-home-data'

const AnyProjectsList = z.object({
  projects: z.array(z.custom<ProjectRoomSummary>(() => true))
})
const AnyProjectRecord = z.object({
  project: z.custom<ProjectRoomRecord>(() => true)
})
const AnySyncResults = z.object({
  results: z.array(z.custom<ProjectCloneSyncResult>(() => true))
})
const AnyDissolvePreview = z.object({
  preview: z.custom<ProjectDissolvePreview>(() => true)
})
const AnyDissolveResult = z.custom<ProjectDissolveResult>(() => true)
const AnyReopenResult = z.object({
  project: z.custom<ProjectRoomRecord>(() => true)
})

export const projectsListOp = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'bot-projects.list',
    method: 'bots.projects.list',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('projects', AnyProjectsList)
  })
)

export const projectUpdateMetaOp = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'bot-projects.update-meta',
    method: 'bots.projects.updateMeta',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('project', AnyProjectRecord)
  })
)

export const projectSyncFromMainOp = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'bot-projects.sync-from-main',
    method: 'bots.projects.syncFromMain',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('results', AnySyncResults)
  })
)

export const projectDissolvePreviewOp = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'bot-projects.dissolve-preview',
    method: 'bots.projects.dissolvePreview',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('preview', AnyDissolvePreview)
  })
)

export const projectDissolveOp = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'bot-projects.dissolve',
    method: 'bots.projects.dissolve',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('dissolve', AnyDissolveResult)
  })
)

export const projectReopenOp = bindDeferredRpcOperation(
  defineRpcOperation({
    name: 'bot-projects.reopen',
    method: 'bots.projects.reopen',
    acceptance: 'require-result-or-throw-message',
    barrier: 'after-caller-barrier',
    read: rpcResultVariant('reopen', AnyReopenResult)
  })
)

export type MobileProjectRoomEntry = {
  key: string
  pairedHostId: string
  executionHost: ExecutionHostId
  hostLabel: string
  client: RpcClient
  summary: ProjectRoomSummary
}

const listeners = new Set<() => void>()

export function subscribeMobileProjectRooms(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function notifyMobileProjectRoomsChanged(): void {
  for (const listener of listeners) {
    listener()
  }
}

export function mobileProjectRoomKey(
  pairedHostId: string,
  executionHost: ExecutionHostId,
  groupId: string
): string {
  return `${pairedHostId}:${executionHost}:${groupId}`
}

export async function listMobileProjects(
  client: RpcClient,
  includeArchived = true
): Promise<ProjectRoomSummary[]> {
  const res = projectsListOp.interpret(await projectsListOp.request(client, { includeArchived }))
  return res.projects
}

export async function updateMobileProjectStatus(
  client: RpcClient,
  groupId: string,
  status: ProjectRoomStatus
): Promise<ProjectRoomRecord> {
  const res = projectUpdateMetaOp.interpret(
    await projectUpdateMetaOp.request(client, { groupId, status })
  )
  notifyMobileProjectRoomsChanged()
  return res.project
}

export async function syncMobileProjectFromMain(
  client: RpcClient,
  groupId: string
): Promise<ProjectCloneSyncResult[]> {
  const res = projectSyncFromMainOp.interpret(
    await projectSyncFromMainOp.request(client, { groupId })
  )
  notifyMobileProjectRoomsChanged()
  return res.results
}

export async function previewMobileProjectDissolve(
  client: RpcClient,
  groupId: string
): Promise<ProjectDissolvePreview> {
  const res = projectDissolvePreviewOp.interpret(
    await projectDissolvePreviewOp.request(client, { groupId })
  )
  return res.preview
}

export async function dissolveMobileProject(
  client: RpcClient,
  input: {
    groupId: string
    mode: 'archive' | 'delete'
    decisions: ProjectCloneDissolveDecision[]
  }
): Promise<ProjectDissolveResult> {
  const res = projectDissolveOp.interpret(await projectDissolveOp.request(client, input))
  notifyMobileProjectRoomsChanged()
  return res
}

export async function reopenMobileProject(
  client: RpcClient,
  groupId: string
): Promise<ProjectRoomRecord> {
  const res = projectReopenOp.interpret(
    await projectReopenOp.request(client, { groupId, openTab: false })
  )
  notifyMobileProjectRoomsChanged()
  return res.project
}

/** Fetches all Project Rooms across every connected paired desktop and relayed server (e.g. H39). */
export function useMobileProjectRooms(data: MobileHomeData, active: boolean) {
  const [entries, setEntries] = useState<MobileProjectRoomEntry[]>([])
  const [tick, setTick] = useState(0)

  useEffect(() => subscribeMobileProjectRooms(() => setTick((n) => n + 1)), [])

  const targetList = useMemo(() => {
    const clientByHost = new Map(data.allClients.map((entry) => [entry.hostId, entry.client]))
    const out: {
      pairedHostId: string
      executionHost: ExecutionHostId
      hostLabel: string
      client: RpcClient
    }[] = []
    const seen = new Set<string>()
    for (const computer of data.bots.computers) {
      if (computer.mode !== 'live' || computer.answer.kind !== 'bots' || !computer.answer.enabled) {
        continue
      }
      const pairedHostId = pairedHostIdOfBotsKey(computer.key) ?? computer.key
      const baseClient = clientByHost.get(pairedHostId)
      if (!baseClient) {
        continue
      }
      const dedupeKey = `${pairedHostId}:${computer.executionHost}`
      if (seen.has(dedupeKey)) {
        continue
      }
      seen.add(dedupeKey)
      const scoped =
        computer.executionHost === LOCAL_EXECUTION_HOST_ID
          ? baseClient
          : scopeRpcClientToExecutionHost(baseClient, computer.executionHost)
      out.push({
        pairedHostId,
        executionHost: computer.executionHost,
        hostLabel: data.bots.labels.get(computer.key) ?? pairedHostId,
        client: scoped
      })
    }
    return out
  }, [data.allClients, data.bots.computers, data.bots.labels])

  const targetFingerprint = useMemo(
    () => targetList.map((item) => `${item.pairedHostId}:${item.executionHost}`).join('|'),
    [targetList]
  )

  useEffect(() => {
    if (!active || targetList.length === 0) {
      return
    }
    let cancelled = false
    void Promise.allSettled(
      targetList.map(async (target) => {
        const projects = await listMobileProjects(target.client, true)
        return projects.map((summary): MobileProjectRoomEntry => ({
          key: mobileProjectRoomKey(target.pairedHostId, target.executionHost, summary.groupId),
          pairedHostId: target.pairedHostId,
          executionHost: target.executionHost,
          hostLabel: target.hostLabel,
          client: target.client,
          summary
        }))
      })
    ).then((settled) => {
      if (cancelled) {
        return
      }
      const next = settled
        .flatMap((result) => (result.status === 'fulfilled' ? result.value : []))
        .sort((a, b) => b.summary.updatedAt - a.summary.updatedAt)
      setEntries(next)
    })
    return () => {
      cancelled = true
    }
  }, [active, targetFingerprint, targetList, tick])

  const byKey = useMemo(() => {
    const map = new Map<string, MobileProjectRoomEntry>()
    for (const entry of entries) {
      map.set(entry.key, entry)
    }
    return map
  }, [entries])

  return { entries, byKey, refresh: () => setTick((n) => n + 1) }
}
