import { useMemo, useState } from 'react'
import { isProjectRoomSidebarVisible } from '../../../../src/shared/bots/project-rooms/project-room-types'
import { filterHomeBotRows } from '../../home/tabs/MobileHomeBotsBottomBar'
import type { HomeBotFolder } from '../../home/bots/home-bot-folders'
import type { HomeBotRow } from '../../home/bots/home-bot-rows'
import type { MobileHomeData } from '../../home/use-mobile-home-data'
import { mobileProjectRoomKey, useMobileProjectRooms } from './mobile-project-room-operations'
import {
  MobileProjectInventoryBanner,
  MobileProjectInventorySheet
} from './MobileProjectInventorySheet'

/** Encapsulates Project Room filtering, inventory banner, and modal sheet for MobileHomeBotsTab. */
export function useMobileHomeProjectRooms(
  data: MobileHomeData,
  active: boolean,
  listedRows: readonly HomeBotRow[],
  query: string,
  folders: readonly HomeBotFolder[]
) {
  const [inventoryOpen, setInventoryOpen] = useState(false)
  const projectRooms = useMobileProjectRooms(data, active)

  const shown = useMemo(() => {
    const base = filterHomeBotRows(listedRows, query, folders)
    if (query.trim() !== '' || projectRooms.byKey.size === 0) {
      return base
    }
    return base.filter((row) => {
      if (row.kind !== 'group') {
        return true
      }
      const entry = projectRooms.byKey.get(
        mobileProjectRoomKey(row.pairedHostId, row.executionHost, row.group.id)
      )
      return !entry || isProjectRoomSidebarVisible(entry.summary.status)
    })
  }, [listedRows, query, folders, projectRooms.byKey])

  const reviewCount = useMemo(
    () => projectRooms.entries.filter((e) => e.summary.status === 'review').length,
    [projectRooms.entries]
  )

  const banner = (
    <MobileProjectInventoryBanner
      count={projectRooms.entries.length}
      reviewCount={reviewCount}
      onPress={() => setInventoryOpen(true)}
    />
  )

  const sheet = (
    <MobileProjectInventorySheet
      visible={inventoryOpen}
      onClose={() => setInventoryOpen(false)}
      entries={projectRooms.entries}
      onNavigateRoom={(href) => data.router.push(href)}
    />
  )

  return { shown, banner, sheet }
}
