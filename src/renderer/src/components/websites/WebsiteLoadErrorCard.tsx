import { Check, Copy, ExternalLink, Globe, RefreshCw, Server } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Website } from './website-registry'
import { EncryptedUrlBadge, hasUrlSecret, maskUrlSecrets } from './WebsiteRow'

export type WebsiteLoadError = {
  code: number
  description: string
}

export function WebsiteLoadErrorCard({
  site,
  error,
  copiedSsh,
  onCopySsh,
  onRetry,
  onOpenExternal
}: {
  site: Website
  error: WebsiteLoadError
  copiedSsh: boolean
  onCopySsh: () => void
  onRetry: () => void
  onOpenExternal: () => void
}): React.JSX.Element {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-background/95 p-6">
      <div className="flex w-full max-w-lg flex-col gap-3 rounded-xl border border-border bg-muted/20 p-5 shadow-sm">
        <div className="flex items-center gap-2">
          {site.host === 'H39' ? (
            <Server className="size-4 text-status-warning-text" aria-hidden />
          ) : (
            <Globe className="size-4 text-status-warning-text" aria-hidden />
          )}
          <h3 className="text-sm font-semibold">无法加载 {site.name}</h3>
          {hasUrlSecret(site.url) ? <EncryptedUrlBadge /> : null}
        </div>
        <p className="font-mono text-2xs text-muted-foreground">
          {maskUrlSecrets(site.url)} · {error.description} ({error.code})
        </p>
        <p className="text-xs text-muted-foreground">{site.routeDetail}</p>
        {site.sshForwardCommand ? (
          <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3">
            <span className="text-2xs text-muted-foreground">
              这是 H39 内网本地端口，先在终端执行 SSH 转发后再点重试：
            </span>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1 font-mono text-xs">
                {site.sshForwardCommand}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 shrink-0 gap-1 px-2.5 text-xs"
                onClick={onCopySsh}
              >
                {copiedSsh ? (
                  <Check className="size-3 text-status-success" aria-hidden />
                ) : (
                  <Copy className="size-3" aria-hidden />
                )}
                {copiedSsh ? '已复制' : '复制'}
              </Button>
            </div>
          </div>
        ) : null}
        <div className="flex items-center gap-2 pt-1">
          <Button type="button" size="sm" onClick={onRetry} className="h-8 gap-1.5">
            <RefreshCw className="size-3.5" aria-hidden />
            重试加载
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenExternal}
            className="h-8 gap-1.5"
          >
            <ExternalLink className="size-3.5" aria-hidden />
            系统浏览器打开
          </Button>
        </div>
      </div>
    </div>
  )
}
