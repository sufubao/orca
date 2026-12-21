import { useEffect, useRef, useState } from 'react'
import { Info, LoaderCircle } from 'lucide-react'
import { useAppStore } from '@/store'
import { ORCA_BROWSER_GUEST_WEB_PREFERENCES_ATTRIBUTE } from '../../../../shared/browser/guest-lifecycle/browser-guest-web-preferences'
import type { Website } from './website-registry'
import { WebsiteOverview } from './WebsiteOverview'
import { WebsiteLoadErrorCard, type WebsiteLoadError } from './WebsiteLoadErrorCard'
import { WebsiteDetailToolbar } from './WebsiteDetailToolbar'

type WebviewNode = HTMLElement & {
  canGoBack?: () => boolean
  canGoForward?: () => boolean
  goBack?: () => void
  goForward?: () => void
  reload?: () => void
  getURL?: () => string
}

export function WebsiteDetailPanel({
  site,
  websites,
  browserPartition,
  onSelect
}: {
  site: Website | null
  websites: readonly Website[]
  browserPartition?: string
  onSelect: (site: Website) => void
}): React.JSX.Element {
  const webviewRef = useRef<WebviewNode | null>(null)
  const [currentUrl, setCurrentUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [canGoBack, setCanGoBack] = useState(false)
  const [canGoForward, setCanGoForward] = useState(false)
  const [loadError, setLoadError] = useState<WebsiteLoadError | null>(null)
  const [copiedKey, setCopiedKey] = useState<'url' | 'ssh' | null>(null)
  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    setCurrentUrl(site?.url ?? '')
    setLoadError(null)
    setCanGoBack(false)
    setCanGoForward(false)
    setLoading(Boolean(site && browserPartition))
  }, [browserPartition, site?.id, site?.url])

  useEffect(() => {
    const view = webviewRef.current
    if (!view || !site) {
      return
    }
    const syncNav = (): void => {
      try {
        setCanGoBack(Boolean(view.canGoBack?.()))
        setCanGoForward(Boolean(view.canGoForward?.()))
        const liveUrl = view.getURL?.()
        if (liveUrl && liveUrl !== 'about:blank') {
          setCurrentUrl(liveUrl)
        }
      } catch {
        // Guest may not be attached yet.
      }
    }
    const onStart = (): void => {
      setLoading(true)
      setLoadError(null)
    }
    const onStop = (): void => {
      setLoading(false)
      syncNav()
    }
    const onNavigate = (event: Event & { url?: string }): void => {
      if (event.url && event.url !== 'about:blank') {
        setCurrentUrl(event.url)
      }
      syncNav()
    }
    const onFail = (
      event: Event & { errorCode?: number; errorDescription?: string; isMainFrame?: boolean }
    ): void => {
      if (event.isMainFrame === false || event.errorCode === -3) {
        return
      }
      setLoading(false)
      setLoadError({
        code: event.errorCode ?? -1,
        description: event.errorDescription || '无法加载页面'
      })
    }
    view.addEventListener('did-start-loading', onStart)
    view.addEventListener('did-stop-loading', onStop)
    view.addEventListener('did-navigate', onNavigate)
    view.addEventListener('did-navigate-in-page', onNavigate)
    view.addEventListener('did-fail-load', onFail)
    return () => {
      view.removeEventListener('did-start-loading', onStart)
      view.removeEventListener('did-stop-loading', onStop)
      view.removeEventListener('did-navigate', onNavigate)
      view.removeEventListener('did-navigate-in-page', onNavigate)
      view.removeEventListener('did-fail-load', onFail)
    }
  }, [browserPartition, reloadNonce, site?.id])

  if (!site) {
    return <WebsiteOverview websites={websites} onSelect={onSelect} />
  }

  const copyText = async (key: 'url' | 'ssh', text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1500)
    } catch {
      // Ignore clipboard failures.
    }
  }

  const handleReload = (): void => {
    setLoadError(null)
    if (webviewRef.current?.reload && !loadError) {
      webviewRef.current.reload()
      return
    }
    setReloadNonce((n) => n + 1)
  }

  const openExternal = async (): Promise<void> => {
    const target = currentUrl || site.url
    try {
      await window.api.shell.openUrl(target)
    } catch {
      window.open(target, '_blank', 'noopener,noreferrer')
    }
  }

  const openInWorkspace = async (): Promise<void> => {
    const state = useAppStore.getState()
    const workspaceId = state.activeWorktreeId
    if (!workspaceId) {
      return
    }
    state.closeWebsitesPage()
    try {
      const { openWorkspaceBrowserTab } =
        await import('@/lib/browser/workspace/workspace-browser-tab-open')
      await openWorkspaceBrowserTab({
        workspaceId,
        url: currentUrl || site.url,
        intent: { kind: 'url' }
      })
    } catch {
      // Ignore if workspace has no managed browser.
    }
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
      <WebsiteDetailToolbar
        site={site}
        currentUrl={currentUrl}
        loading={loading}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        copiedKey={copiedKey}
        onBack={() => webviewRef.current?.goBack?.()}
        onForward={() => webviewRef.current?.goForward?.()}
        onReload={handleReload}
        onCopyUrl={() => void copyText('url', currentUrl || site.url)}
        onCopySsh={() => void copyText('ssh', site.sshForwardCommand ?? '')}
        onOpenWorkspace={() => void openInWorkspace()}
        onOpenExternal={() => void openExternal()}
      />
      <div className="flex shrink-0 items-center gap-2 border-b border-border/70 bg-muted/20 px-3 py-1.5 text-2xs text-muted-foreground">
        <Info className="size-3.5 shrink-0 text-primary/80" aria-hidden />
        <span className="shrink-0 font-medium text-foreground">{site.name}</span>
        {site.description ? <span className="shrink-0">· {site.description}</span> : null}
        <span className="min-w-0 flex-1 truncate">{site.routeDetail}</span>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col bg-background">
        {browserPartition ? (
          <webview
            key={`${site.id}-${reloadNonce}`}
            ref={(el) => {
              webviewRef.current = el as WebviewNode | null
            }}
            partition={browserPartition}
            webpreferences={ORCA_BROWSER_GUEST_WEB_PREFERENCES_ATTRIBUTE}
            src={site.url}
            title={site.name}
            className="flex min-h-0 w-full flex-1 border-0 bg-background"
          />
        ) : (
          <div className="flex flex-1 items-center justify-center gap-2 text-xs text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
            正在初始化内嵌浏览器...
          </div>
        )}
        {loadError ? (
          <WebsiteLoadErrorCard
            site={site}
            error={loadError}
            copiedSsh={copiedKey === 'ssh'}
            onCopySsh={() => void copyText('ssh', site.sshForwardCommand ?? '')}
            onRetry={handleReload}
            onOpenExternal={() => void openExternal()}
          />
        ) : null}
      </div>
    </div>
  )
}
