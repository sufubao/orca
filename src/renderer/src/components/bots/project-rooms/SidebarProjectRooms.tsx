import React, { useMemo, useState } from 'react'
import { FolderMinus, Package } from 'lucide-react'
import { WorktreeSidebarDropIndicator } from '@/components/sidebar/worktree-list/drag/WorktreeSidebarDropIndicator'
import { BotWindowUnresolvedBotRow } from '../BotWindowOfflineRows'
import { BotFolderRow } from '../BotFolderRow'
import { BotGroupRow } from '../BotGroupRow'
import { BotSidebarDragFrame } from '../BotSidebarDragFrame'
import type { BotSidebarRowSelection } from '../BotSidebarRow'
import { botGroupMemberBots } from '../../../../../shared/bots/bot-group-roster'
import type { collectUnresolvedBotWindowClaims } from '../bot-window-scope'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotGroup } from '../../../../../shared/bots/bot-group'
import type { BotSidebarEntry } from '../../../../../shared/bots/bot-sidebar-entries'
import type { FolderWorkspace } from '../../../../../shared/folder-workspaces/folder-workspace-types'
import { isProjectRoomSidebarVisible } from '../../../../../shared/bots/project-rooms/project-room-types'
import { ProjectInventoryDialog } from './ProjectInventoryDialog'
import { ProjectRoomCreateDialog } from './ProjectRoomCreateDialog'
import { projectRoomLookupKey, useBotProjectRooms } from './use-bot-project-rooms'

/** Manages Project Room sidebar filtering, inventory trigger strip, and creation/inventory modals. */
export function useSidebarProjectRooms(
  groups: readonly BotGroup[],
  savedEntries: BotSidebarEntry<Bot, BotGroup, FolderWorkspace>[],
  activeGroupId: string | null | undefined
) {
  const [creatingProjectRoom, setCreatingProjectRoom] = useState(false)
  const [inventoryOpen, setInventoryOpen] = useState(false)
  const projectRooms = useBotProjectRooms(groups)

  const sidebarEntries = useMemo(() => {
    if (projectRooms.byKey.size === 0) {
      return savedEntries
    }
    return savedEntries.filter((entry) => {
      if (entry.kind !== 'group') {
        return true
      }
      const project = projectRooms.byKey.get(
        projectRoomLookupKey(entry.group.hostId, entry.group.id)
      )
      if (!project) {
        return true
      }
      return isProjectRoomSidebarVisible(project.status) || activeGroupId === entry.group.id
    })
  }, [savedEntries, projectRooms.byKey, activeGroupId])

  const reviewCount = useMemo(
    () => projectRooms.projects.filter((p) => p.status === 'review').length,
    [projectRooms.projects]
  )

  return {
    sidebarEntries,
    projects: projectRooms.projects,
    inventoryCount: projectRooms.projects.length,
    reviewCount,
    creatingProjectRoom,
    setCreatingProjectRoom,
    inventoryOpen,
    setInventoryOpen
  }
}

export function BotSidebarProjectInventoryStrip({
  visible,
  inventoryCount,
  reviewCount,
  onOpen
}: {
  visible: boolean
  inventoryCount: number
  reviewCount: number
  onOpen: () => void
}): React.JSX.Element | null {
  if (!visible) {
    return null
  }
  return (
    <div className="px-1.5 pb-1">
      <button
        type="button"
        data-bot-project-inventory-trigger=""
        onClick={onOpen}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-border/70 bg-muted/40 px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <Package className="size-3.5 text-primary" />
          项目库存台
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-[11px]">
          {reviewCount > 0 ? (
            <span className="rounded-full bg-amber-500/15 px-1.5 text-[10px] text-amber-500">
              {reviewCount} 待验
            </span>
          ) : null}
          <span>{inventoryCount}</span>
        </span>
      </button>
    </div>
  )
}

export function BotSidebarProjectDialogs({
  creatingProjectRoom,
  onCreatingChange,
  inventoryOpen,
  onInventoryChange,
  projects,
  groups,
  onOpenBot
}: {
  creatingProjectRoom: boolean
  onCreatingChange: (open: boolean) => void
  inventoryOpen: boolean
  onInventoryChange: (open: boolean) => void
  projects: ReturnType<typeof useBotProjectRooms>['projects']
  groups: readonly BotGroup[]
  onOpenBot: () => void
}): React.JSX.Element {
  return (
    <>
      {creatingProjectRoom ? (
        <ProjectRoomCreateDialog
          open={creatingProjectRoom}
          onOpenChange={onCreatingChange}
          onCreated={onOpenBot}
        />
      ) : null}
      {inventoryOpen ? (
        <ProjectInventoryDialog
          open={inventoryOpen}
          onOpenChange={onInventoryChange}
          projects={projects}
          groups={groups}
          onOpenCreate={() => onCreatingChange(true)}
          onAfterOpenRoom={onOpenBot}
        />
      ) : null}
    </>
  )
}

export function BotSidebarFolderEntryRow({
  row,
  permissions,
  onReview,
  savedIds,
  hasArranged,
  draggingId,
  canDragFolders,
  onHandlePointerDown
}: {
  row: React.ComponentProps<typeof BotFolderRow>['row']
  permissions: React.ComponentProps<typeof BotFolderRow>['permissions']
  onReview: React.ComponentProps<typeof BotFolderRow>['onReview']
  savedIds: ReadonlySet<string>
  hasArranged: boolean
  draggingId: string | null
  canDragFolders: boolean
  onHandlePointerDown: (event: React.PointerEvent<HTMLElement>, id: string) => void
}): React.JSX.Element {
  return (
    <BotFolderRow
      row={row}
      permissions={permissions}
      onReview={onReview}
      filtered={row.folder.keys.some((key) => savedIds.has(key))}
      showFilterHint={hasArranged}
      dragging={draggingId === row.id}
      onPointerDown={canDragFolders ? (event) => onHandlePointerDown(event, row.id) : undefined}
    />
  )
}

export function BotSidebarGroupEntryFrame({
  entryId,
  dragIndex,
  rowRef,
  group,
  home,
  allBots,
  isActive,
  onOpen,
  onManageMembers,
  onDelete,
  dragHandle,
  rename,
  selection
}: {
  entryId: string
  dragIndex: number | undefined
  rowRef: React.Ref<HTMLDivElement> | undefined
  group: BotGroup
  home: FolderWorkspace
  allBots: readonly Bot[]
  isActive: boolean
  onOpen: () => void
  onManageMembers: () => void
  onDelete: () => void
  dragHandle: boolean
  rename: { beginRename?: boolean; onBeginRenameConsumed?: () => void }
  selection?: BotSidebarRowSelection
}): React.JSX.Element {
  return (
    <BotSidebarDragFrame id={entryId} dragIndex={dragIndex} rowRef={rowRef}>
      <BotGroupRow
        group={group}
        home={home}
        members={botGroupMemberBots(group, allBots)}
        isActive={isActive}
        onOpen={onOpen}
        onManageMembers={onManageMembers}
        onDelete={onDelete}
        dragHandle={dragHandle}
        {...rename}
        selection={selection}
      />
    </BotSidebarDragFrame>
  )
}

export function BotSidebarListFooter({
  unresolvedClaims,
  showNoFolder,
  noFolderLabel,
  dropIndicatorY
}: {
  unresolvedClaims: ReturnType<typeof collectUnresolvedBotWindowClaims>
  showNoFolder: boolean
  noFolderLabel: string
  dropIndicatorY: number | null
}): React.JSX.Element {
  return (
    <>
      {unresolvedClaims.map(({ claim, bot }) => (
        <BotWindowUnresolvedBotRow key={`${claim.hostId}|${claim.botId}`} claim={claim} bot={bot} />
      ))}
      {showNoFolder ? (
        <div
          data-bot-no-folder=""
          className="sticky bottom-0 z-10 flex h-8 shrink-0 items-center justify-center gap-2 rounded-md border border-dashed border-worktree-sidebar-border bg-worktree-sidebar text-sm text-worktree-sidebar-foreground"
        >
          <FolderMinus className="size-4" />
          {noFolderLabel}
        </div>
      ) : null}
      {dropIndicatorY !== null ? <WorktreeSidebarDropIndicator y={dropIndicatorY} /> : null}
    </>
  )
}

export function BotSidebarSectionDialogs({
  creation,
  onCloseCreation,
  onImport,
  editingGroup,
  onCloseGroup,
  windowScoped,
  bots,
  proj,
  groups,
  onOpenBot,
  CreationDialog,
  GroupDialog
}: {
  creation: 'new' | 'import' | null
  onCloseCreation: () => void
  onImport: () => void
  editingGroup: BotGroup | 'new' | null
  onCloseGroup: () => void
  windowScoped: boolean
  bots: readonly Bot[]
  proj: ReturnType<typeof useSidebarProjectRooms>
  groups: readonly BotGroup[]
  onOpenBot: () => void
  CreationDialog: React.ComponentType<{
    mode: 'new' | 'import'
    onClose: () => void
    onCreated: () => void
    onImport: () => void
  }>
  GroupDialog: React.ComponentType<{
    group?: BotGroup
    availableBots?: readonly Bot[]
    onClose: () => void
  }>
}): React.JSX.Element {
  return (
    <>
      {creation ? (
        <CreationDialog
          mode={creation}
          onClose={onCloseCreation}
          onCreated={onOpenBot}
          onImport={onImport}
        />
      ) : null}
      {editingGroup ? (
        <GroupDialog
          group={editingGroup === 'new' ? undefined : editingGroup}
          availableBots={windowScoped && editingGroup === 'new' ? bots : undefined}
          onClose={onCloseGroup}
        />
      ) : null}
      <BotSidebarProjectDialogs
        creatingProjectRoom={proj.creatingProjectRoom}
        onCreatingChange={proj.setCreatingProjectRoom}
        inventoryOpen={proj.inventoryOpen}
        onInventoryChange={proj.setInventoryOpen}
        projects={proj.projects}
        groups={groups}
        onOpenBot={onOpenBot}
      />
    </>
  )
}
