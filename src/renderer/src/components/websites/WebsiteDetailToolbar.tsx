import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Info,
  LoaderCircle,
  PanelLeft,
  PanelTopOpen,
  RefreshCw,
  Terminal,
  X
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { Website } from './website-registry'
import {
  EncryptedUrlBadge,
  hasUrlSecret,
  maskUrlSecrets,
  ORIGIN_LABEL,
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
  sidebarOpen,
  copiedKey,
  onToggleSidebar,
  onClose,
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
  sidebarOpen: boolean
  copiedKey: 'url' | 'ssh' | null
  onToggleSidebar: () => void
  onClose: () => void
  onBack: () => void
  onForward: () => void
  onReload: () => void
  onCopyUrl: () => void
  onCopySsh: () => void
  onOpenWorkspace: () => void
  onOpenExternal: () => void
}): React.JSX.Element {
  const encrypted = hasUrlSecret(site.url) || hasUrlSecret(currentUrl)

  return (
    <div className="flex shrink-0 items-center gap-1 border-b border-border bg-background px-2 py-1.5">
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onToggleSidebar}
        title={sidebarOpen ? '收起列表' : '展开列表'}
        aria-label={sidebarOpen ? '收起列表' : '展开列表'}
      >
        <PanelLeft className="size-3.5" aria-hidden />
      </Button>
      <div className="mx-0.5 h-4 w-px bg-border/70" aria-hidden />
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

      <div className="mx-1 flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-border/80 bg-muted/35 px-2.5">
        {encrypted ? <EncryptedUrlBadge /> : null}
        <span className="shrink-0 text-xs font-medium text-foreground">{site.name}</span>
        <span className="shrink-0 text-muted-foreground/50">·</span>
        <span className="min-w-0 flex-1 truncate font-mono text-2xs text-muted-foreground">
          {maskUrlSecrets(currentUrl || site.url)}
        </span>
        {tunnelLabel ? (
          <Badge variant="success" className="h-4 shrink-0 px-1.5 text-3xs">
            {tunnelLabel}
          </Badge>
        ) : null}
      </div>

      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-toolbar"
            title="查看路由与服务详情"
            aria-label="查看详情"
          >
            <Info className="size-3.5" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 space-y-2.5 p-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
              {site.name}
            </span>
            <Badge variant={STATE_VARIANT[site.state]} className="text-3xs">
              {STATE_LABEL[site.state]}
            </Badge>
          </div>
          {site.description ? <p className="text-muted-foreground">{site.description}</p> : null}
          <div className="space-y-1 rounded-md border border-border/70 bg-muted/25 p-2 text-2xs">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">主机 / 来源</span>
              <span className="font-medium text-foreground">
                {site.host} · {ORIGIN_LABEL[site.origin]} ({rowOriginLabel(site)})
              </span>
            </div>
            {site.category ? (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">分类</span>
                <span className="text-foreground">{site.category}</span>
              </div>
            ) : null}
            {site.liveStatusText ? (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">状态</span>
                <span className="text-foreground">{site.liveStatusText}</span>
              </div>
            ) : null}
            <div className="pt-1 text-muted-foreground">{site.routeDetail}</div>
          </div>
        </PopoverContent>
      </Popover>

      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onCopyUrl}
        title={encrypted ? '复制完整加密 URL（含 token）' : '复制当前 URL'}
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
          size="icon-toolbar"
          onClick={onCopySsh}
          title={`复制 SSH 转发命令：${site.sshForwardCommand}`}
          aria-label="复制 SSH 转发命令"
        >
          {copiedKey === 'ssh' ? (
            <Check className="size-3.5 text-status-success" aria-hidden />
          ) : (
            <Terminal className="size-3.5" aria-hidden />
          )}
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
      <div className="mx-0.5 h-4 w-px bg-border/70" aria-hidden />
      <Button
        type="button"
        variant="ghost"
        size="icon-toolbar"
        onClick={onClose}
        title="返回概览"
        aria-label="返回概览"
      >
        <X className="size-3.5" aria-hidden />
      </Button>
    </div>
  )
}
