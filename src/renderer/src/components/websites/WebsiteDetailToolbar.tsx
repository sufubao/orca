import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  LoaderCircle,
  PanelTopOpen,
  RefreshCw,
  Terminal
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Website } from './website-registry'
import {
  EncryptedUrlBadge,
  hasUrlSecret,
  maskUrlSecrets,
  ORIGIN_VARIANT,
  rowOriginLabel,
  STATE_LABEL,
  STATE_VARIANT
} from './WebsiteRow'

export function WebsiteDetailToolbar({
  site,
  currentUrl,
  tunnelLabel,
  loading,
  canGoBack,
  canGoForward,
  copiedKey,
  onBack,
  onForward,
  onReload,
  onCopyUrl,
  onCopySsh,
  onOpenWorkspace,
  onOpenExternal
}: {
  site: Website
  currentUrl: string
  tunnelLabel?: string | null
  loading: boolean
  canGoBack: boolean
  canGoForward: boolean
  copiedKey: 'url' | 'ssh' | null
  onBack: () => void
  onForward: () => void
  onReload: () => void
  onCopyUrl: () => void
  onCopySsh: () => void
  onOpenWorkspace: () => void
  onOpenExternal: () => void
}): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1.5 border-b border-border px-2.5 py-2">
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        disabled={!canGoBack}
        onClick={onBack}
        aria-label="后退"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        disabled={!canGoForward}
        onClick={onForward}
        aria-label="前进"
      >
        <ArrowRight className="size-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onReload}
        aria-label="重新加载页面"
      >
        {loading ? (
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
        ) : (
          <RefreshCw className="size-3.5" aria-hidden />
        )}
      </Button>
      <div className="flex h-7 min-w-0 flex-1 items-center gap-2 rounded-md border border-border bg-muted/35 px-2.5">
        {hasUrlSecret(site.url) || hasUrlSecret(currentUrl) ? <EncryptedUrlBadge /> : null}
        <span className="min-w-0 flex-1 truncate font-mono text-xs">
          {maskUrlSecrets(currentUrl || site.url)}
        </span>
        {tunnelLabel ? (
          <Badge variant="success" className="h-4 shrink-0 px-1.5 text-3xs">
            {tunnelLabel}
          </Badge>
        ) : null}
        {site.liveStatusText ? (
          <span className="shrink-0 text-3xs text-muted-foreground">{site.liveStatusText}</span>
        ) : null}
      </div>
      <Badge variant={ORIGIN_VARIANT[site.origin]} className="shrink-0 text-3xs">
        {rowOriginLabel(site)}
      </Badge>
      <Badge variant={STATE_VARIANT[site.state]} className="shrink-0 text-3xs">
        {STATE_LABEL[site.state]}
      </Badge>
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onCopyUrl}
        title={
          hasUrlSecret(currentUrl || site.url) ? '复制完整加密 URL（含 token）' : '复制当前 URL'
        }
        aria-label="复制当前 URL"
      >
        {copiedKey === 'url' ? (
          <Check className="size-3.5 text-status-success" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </Button>
      {site.sshForwardCommand ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCopySsh}
          title={`复制 SSH 转发命令：${site.sshForwardCommand}`}
          className="h-7 gap-1 px-2 text-2xs"
        >
          {copiedKey === 'ssh' ? (
            <Check className="size-3 text-status-success" aria-hidden />
          ) : (
            <Terminal className="size-3" aria-hidden />
          )}
          转发
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onOpenWorkspace}
        title="在工作区浏览器标签页打开"
        aria-label="在工作区打开"
      >
        <PanelTopOpen className="size-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onOpenExternal}
        title="用系统默认浏览器打开"
        aria-label="外部浏览器打开"
      >
        <ExternalLink className="size-3.5" aria-hidden />
      </Button>
    </div>
  )
}
