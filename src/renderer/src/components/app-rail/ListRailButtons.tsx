import React from 'react'
import { Bot, Layers } from 'lucide-react'
import { useAppStore } from '@/store/index'
import { useTranslate } from '@/i18n/use-translate'
import { ActivityRailButton } from './ActivityRailButton'
import {
  APP_RAIL_ICON_SIZE,
  APP_RAIL_ICON_STROKE_WIDTH,
  AppRailButton,
  RailItem,
  type AppRailItemId
} from './AppRailButton'
import { WORKSPACE_LIST_REGION_ID } from './app-rail-layout'
import type { RailListState } from './app-rail-list-state'
import { activateListRailItem, navigateFromRail, type ListRailItemId } from './app-rail-navigation'
import { useWorkspaceListRegionPresent } from './workspace-list-region-presence'

export function ListRailButtons({
  state,
  botsEnabled,
  listVisible,
  tabStopItem
}: {
  state: RailListState
  botsEnabled: boolean
  listVisible: boolean
  tabStopItem: AppRailItemId
}): React.JSX.Element {
  const t = useTranslate()
  const listPresent = useWorkspaceListRegionPresent()
  const current = state.listShowsBots
    ? 'bots'
    : state.listShowsWorkspaces
      ? 'workspaces'
      : 'activity'
  const props = (id: ListRailItemId) => ({
    expanded: id === current ? listVisible : undefined,
    controls: id === current && listPresent ? WORKSPACE_LIST_REGION_ID : undefined,
    tabStop: tabStopItem === id,
    onClick: () => navigateFromRail(() => activateListRailItem(useAppStore, id))
  })
  const button = (id: 'workspaces' | 'bots', label: string, active: boolean) => {
    const Icon = id === 'bots' ? Bot : Layers
    const { expanded, controls, ...rest } = props(id)
    return (
      <RailItem tooltip={label}>
        <AppRailButton
          itemId={id}
          icon={
            <Icon size={APP_RAIL_ICON_SIZE} strokeWidth={APP_RAIL_ICON_STROKE_WIDTH} aria-hidden />
          }
          label={label}
          active={active}
          aria-expanded={expanded}
          aria-controls={controls}
          {...rest}
        />
      </RailItem>
    )
  }
  return (
    <>
      {button('workspaces', t('appRail.workspaces', 'Workspaces'), state.workspacesActive)}
      {botsEnabled ? button('bots', t('bots.section.title', 'Bots'), state.botsActive) : null}
      {state.activityInbox ? (
        <ActivityRailButton active={state.activityActive} {...props('activity')} />
      ) : null}
    </>
  )
}
