import { useEffect, useMemo, useState } from 'react'
import { botHostKey } from '../../../../../shared/bots/bot-host-key'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import type { ProjectRoomSummary } from '../../../../../shared/bots/project-rooms/project-room-types'
import { fetchAllBotProjectRooms, subscribeBotProjectRooms } from './bot-projects-client'

let cachedProjects: ProjectRoomSummary[] = []

export function projectRoomLookupKey(hostId: string, groupId: string): string {
  return botHostKey(hostId, groupId)
}

/** Loads and caches Project Room metadata across all connected bot hosts (local + remote). */
export function useBotProjectRooms(
  groups: readonly Pick<BotGroup, 'id' | 'hostId' | 'revision'>[]
) {
  const [projects, setProjects] = useState<ProjectRoomSummary[]>(cachedProjects)
  const [loading, setLoading] = useState(false)
  const [tick, setTick] = useState(0)

  const groupsFingerprint = useMemo(
    () => groups.map((g) => `${g.hostId}:${g.id}:${g.revision}`).join('|'),
    [groups]
  )

  useEffect(() => subscribeBotProjectRooms(() => setTick((n) => n + 1)), [])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void fetchAllBotProjectRooms()
      .then((next) => {
        if (cancelled) {
          return
        }
        cachedProjects = next
        setProjects(next)
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [groupsFingerprint, tick])

  const byKey = useMemo(() => {
    const map = new Map<string, ProjectRoomSummary>()
    for (const project of projects) {
      map.set(projectRoomLookupKey(project.hostId, project.groupId), project)
    }
    return map
  }, [projects])

  return {
    projects,
    byKey,
    loading,
    refresh: () => setTick((n) => n + 1)
  }
}

export function useBotProjectRoom(
  group: Pick<BotGroup, 'id' | 'hostId' | 'revision'>
): ProjectRoomSummary | null {
  const single = useMemo(() => [group], [group])
  const { byKey } = useBotProjectRooms(single)
  return byKey.get(projectRoomLookupKey(group.hostId, group.id)) ?? null
}
