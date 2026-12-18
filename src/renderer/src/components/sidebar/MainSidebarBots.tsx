import React from 'react'
import { lazyWithPreload } from '@/app-shell/startup/lazy-with-retry'
import { LoadingMarker, SidebarLoadingBoundary } from './SidebarLoadingStatus'
import { SidebarBotsSplit } from './SidebarBotsSplit'

const MainSidebarBotsSection = lazyWithPreload(() =>
  import('@/components/bots/SidebarBotsSectionGate').then((module) => ({
    default: module.SidebarBotsSectionGate
  }))
)

export function MainSidebarBots({
  sidebarOpen,
  standalone,
  projectsCollapsed,
  projectsFirst,
  onOpenBot
}: {
  sidebarOpen: boolean
  standalone: boolean
  projectsCollapsed: boolean
  projectsFirst: boolean
  onOpenBot: () => void
}): React.JSX.Element | null {
  if (!sidebarOpen && !MainSidebarBotsSection.isLoaded()) {
    return null
  }
  const content = (
    <SidebarLoadingBoundary section="bots">
      <MainSidebarBotsSection.WithFallback
        recoveryEnabled={sidebarOpen}
        sidebarOpen={sidebarOpen}
        fallback={<LoadingMarker active={sidebarOpen} />}
        onOpenBot={onOpenBot}
        reorderable={!standalone}
      />
    </SidebarLoadingBoundary>
  )
  if (standalone) {
    return (
      <div data-sidebar-bots-page="" className="flex min-h-0 flex-1 flex-col pb-2">
        {content}
      </div>
    )
  }
  return (
    <SidebarBotsSplit projectsCollapsed={projectsCollapsed} projectsFirst={projectsFirst}>
      {content}
    </SidebarBotsSplit>
  )
}
