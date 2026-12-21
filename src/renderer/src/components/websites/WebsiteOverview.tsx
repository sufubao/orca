import { Globe, Server } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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

export function WebsiteOverview({
  websites,
  onSelect
}: {
  websites: readonly Website[]
  onSelect: (site: Website) => void
}): React.JSX.Element {
  const onlineCount = websites.filter((s) => s.state === 'online').length
  const encryptedCount = websites.filter((s) => hasUrlSecret(s.url)).length
  const publicSites = websites.filter((s) => s.host === '39.107.124.47')
  const h39Sites = websites.filter((s) => s.host === 'H39')

  return (
    <div className="scrollbar-sleek flex min-h-0 flex-1 flex-col overflow-y-auto p-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <h2 className="text-base font-semibold">选择一个服务在中部打开</h2>
          <p className="text-xs text-muted-foreground">
            点击左侧列表或下方卡片，页面会直接在当前中部内嵌浏览器打开，不会跳回工作区。
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
            <div className="text-2xs text-muted-foreground">总计</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums">{websites.length}</div>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
            <div className="text-2xs text-muted-foreground">可访问 / 监听中</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums text-status-success">
              {onlineCount}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
            <div className="text-2xs text-muted-foreground">加密 URL（带 token）</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums text-status-warning-text">
              {encryptedCount}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-muted/20 px-3.5 py-2.5">
            <div className="text-2xs text-muted-foreground">公网 / H39</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums">
              {publicSites.length} / {h39Sites.length}
            </div>
          </div>
        </div>
        {publicSites.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Globe className="size-3.5 text-primary" aria-hidden />
              39.107.124.47 公网入口
            </h3>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {publicSites.map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => onSelect(site)}
                  className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{site.name}</span>
                    {hasUrlSecret(site.url) ? <EncryptedUrlBadge /> : null}
                    <Badge variant={ORIGIN_VARIANT[site.origin]} className="text-3xs">
                      {rowOriginLabel(site)}
                    </Badge>
                    <Badge variant={STATE_VARIANT[site.state]} className="text-3xs">
                      {STATE_LABEL[site.state]}
                    </Badge>
                  </div>
                  <div className="truncate font-mono text-2xs text-muted-foreground">
                    {maskUrlSecrets(site.url)}
                  </div>
                  <div className="line-clamp-2 text-2xs text-muted-foreground/85">
                    {site.routeDetail}
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}
        {h39Sites.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Server className="size-3.5 text-primary" aria-hidden />
              H39 本地服务（需 SSH 端口转发到 Mac 后可访问）
            </h3>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {h39Sites.slice(0, 8).map((site) => (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => onSelect(site)}
                  className="flex flex-col gap-1.5 rounded-lg border border-border bg-background p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{site.name}</span>
                    {hasUrlSecret(site.url) ? <EncryptedUrlBadge /> : null}
                    <Badge variant={STATE_VARIANT[site.state]} className="text-3xs">
                      {STATE_LABEL[site.state]}
                    </Badge>
                  </div>
                  <div className="truncate font-mono text-2xs text-muted-foreground">
                    {maskUrlSecrets(site.url)}
                  </div>
                  <div className="line-clamp-2 text-2xs text-muted-foreground/85">
                    {site.routeDetail}
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  )
}
