import { useState } from 'react'
import { ArrowLeftRight, Check, Copy, Globe, Server } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store'
import type { Website, WebsiteOrigin, WebsiteState } from './website-registry'

export const STATE_LABEL: Record<WebsiteState, string> = {
  online: '可访问',
  auth: '需要登录',
  degraded: '已关闭/离线',
  unknown: '未检查'
}

const STATE_VARIANT: Record<WebsiteState, 'success' | 'warning' | 'secondary' | 'outline'> = {
  online: 'success',
  auth: 'warning',
  degraded: 'secondary',
  unknown: 'outline'
}

export const ORIGIN_LABEL: Record<WebsiteOrigin, string> = {
  local: '本机服务',
  'ssh-relay': 'SSH 中转',
  hybrid: '混合'
}

const ORIGIN_VARIANT: Record<WebsiteOrigin, 'compactOutline' | 'warning' | 'hostContext'> = {
  local: 'compactOutline',
  'ssh-relay': 'warning',
  hybrid: 'hostContext'
}

export function rowOriginLabel(site: Website): string {
  if (site.origin === 'local') {
    return site.host === '39.107.124.47' ? '39 本机' : 'H39 本机'
  }
  return ORIGIN_LABEL[site.origin]
}

export function WebsiteRow({ site }: { site: Website }): React.JSX.Element {
  const [copied, setCopied] = useState(false)

  const open = async (): Promise<void> => {
    const state = useAppStore.getState()
    const workspaceId = state.activeWorktreeId
    if (!workspaceId) {
      return
    }

    // Return to the workspace surface first so the managed browser tab renders in the center pane.
    state.closeWebsitesPage()
    try {
      const { openWorkspaceBrowserTab } =
        await import('@/lib/browser/workspace/workspace-browser-tab-open')
      await openWorkspaceBrowserTab({
        workspaceId,
        url: site.url,
        intent: { kind: 'url' }
      })
    } catch {
      // A site may be offline or the active workspace may not expose a managed browser.
    }
  }

  const copyForward = async (event: React.MouseEvent<HTMLButtonElement>): Promise<void> => {
    event.stopPropagation()
    if (!site.sshForwardCommand) {
      return
    }
    try {
      await navigator.clipboard.writeText(site.sshForwardCommand)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  }

  const RowIcon =
    site.origin === 'ssh-relay' ? ArrowLeftRight : site.host === 'H39' ? Server : Globe

  return (
    <div className="group flex min-h-12 w-full items-center gap-2 border-b border-border/60 px-(--rail-page-gutter) py-2.5 transition-colors hover:bg-accent/45">
      <button
        type="button"
        onClick={open}
        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`打开 ${site.name}`}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <RowIcon className="size-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{site.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{site.url}</span>
          <span className="block truncate text-2xs text-muted-foreground/80">
            {site.routeDetail}
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        {site.liveStatusText ? (
          <Badge variant="compactMuted" className="shrink-0 text-2xs">
            {site.liveStatusText}
          </Badge>
        ) : null}
        <Badge variant={ORIGIN_VARIANT[site.origin]} className="shrink-0 text-2xs">
          {rowOriginLabel(site)}
        </Badge>
        <Badge variant={STATE_VARIANT[site.state]} className="shrink-0 text-2xs">
          {STATE_LABEL[site.state]}
        </Badge>
        {site.sshForwardCommand ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={copyForward}
            title={`复制 SSH 端口转发命令：${site.sshForwardCommand}`}
            aria-label={`复制 ${site.name} 的 SSH 端口转发命令`}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            {copied ? (
              <Check className="size-3.5 text-status-success" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
