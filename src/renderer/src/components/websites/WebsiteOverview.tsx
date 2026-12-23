import { ArrowUpRight, Globe, Server } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { WEBSITE_HOST_ORDER, type Website, type WebsiteHost } from './website-registry'
import {
  compactEndpoint,
  DOT_CLASS,
  EncryptedUrlBadge,
  hasUrlSecret,
  rowOriginLabel,
  STATE_LABEL
} from './WebsiteRow'

function WebsiteCard({
  site,
  onSelect
}: {
  site: Website
  onSelect: (site: Website) => void
}): React.JSX.Element {
  const encrypted = hasUrlSecret(site.url)
  const summary = site.description?.trim() || site.category || site.routeDetail

  return (
    <button
      type="button"
      onClick={() => onSelect(site)}
      className="group flex flex-col gap-2 rounded-lg border border-border/80 bg-card/50 p-3.5 text-left transition-all hover:border-border hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-center gap-2">
        <span
          className={cn('size-2 shrink-0 rounded-full', DOT_CLASS[site.state])}
          title={STATE_LABEL[site.state]}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
          {site.name}
        </span>
        {encrypted ? <EncryptedUrlBadge /> : null}
        <ArrowUpRight
          className="size-3.5 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
          aria-hidden
        />
      </div>
      <p className="line-clamp-2 min-h-[2.25em] text-xs leading-relaxed text-muted-foreground">
        {summary}
      </p>
      <div className="flex items-center gap-2 pt-0.5 text-2xs text-muted-foreground/85">
        <span className="min-w-0 flex-1 truncate font-mono">{compactEndpoint(site.url)}</span>
        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-3xs leading-none text-muted-foreground">
          {site.origin === 'local' ? rowOriginLabel(site) : rowOriginLabel(site)}
        </span>
        {site.state === 'degraded' ? (
          <span className="shrink-0 text-3xs text-muted-foreground">离线</span>
        ) : null}
      </div>
    </button>
  )
}

export function WebsiteOverview({
  websites,
  filtered,
  onSelect
}: {
  websites: readonly Website[]
  filtered: readonly Website[]
  onSelect: (site: Website) => void
}): React.JSX.Element {
  const onlineCount = websites.filter((s) => s.state === 'online').length
  const encryptedCount = websites.filter((s) => hasUrlSecret(s.url)).length
  const publicCount = websites.filter((s) => s.host === '39.107.124.47').length
  const h39Count = websites.filter((s) => s.host === 'H39').length

  const grouped = WEBSITE_HOST_ORDER.map((host) => ({
    host,
    sites: filtered.filter((s) => s.host === host)
  })).filter((group) => group.sites.length > 0)

  const hostHeading: Record<WebsiteHost, { label: string; hint: string }> = {
    '39.107.124.47': {
      label: '公网入口 · 39.107.124.47',
      hint: '直接打开或经 SSH 反向中转访问'
    },
    H39: {
      label: '内网服务 · H39',
      hint: '打开时自动建立 SSH 端口映射'
    }
  }

  return (
    <div className="scrollbar-sleek flex min-h-0 flex-1 flex-col overflow-y-auto px-6 py-5">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-foreground">产物与服务</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              点击任意卡片即可在当前窗口内嵌打开，不离开工作区。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span>总计</span>
              <span className="font-semibold tabular-nums text-foreground">{websites.length}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-status-success" aria-hidden />
              <span>在线</span>
              <span className="font-semibold tabular-nums text-foreground">{onlineCount}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span>加密</span>
              <span className="font-semibold tabular-nums text-foreground">{encryptedCount}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span>39 / H39</span>
              <span className="font-semibold tabular-nums text-foreground">
                {publicCount} / {h39Count}
              </span>
            </span>
          </div>
        </div>

        {grouped.length === 0 ? (
          <div className="py-16 text-center text-xs text-muted-foreground">
            没有匹配的产物或服务，试试调整左侧搜索或筛选条件。
          </div>
        ) : (
          grouped.map(({ host, sites }) => (
            <section key={host} className="flex flex-col gap-3">
              <header className="flex items-center gap-2">
                {host === 'H39' ? (
                  <Server className="size-3.5 text-muted-foreground" aria-hidden />
                ) : (
                  <Globe className="size-3.5 text-muted-foreground" aria-hidden />
                )}
                <h3 className="text-xs font-semibold text-foreground">{hostHeading[host].label}</h3>
                <span className="rounded bg-muted px-1.5 py-0.5 text-3xs tabular-nums text-muted-foreground">
                  {sites.length}
                </span>
                <span className="hidden text-2xs text-muted-foreground sm:inline">
                  {hostHeading[host].hint}
                </span>
              </header>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {sites.map((site) => (
                  <WebsiteCard key={site.id} site={site} onSelect={onSelect} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  )
}
