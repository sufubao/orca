import { useMemo, useState } from 'react'
import { ArrowLeftRight, Check, Copy, Globe, Search, Server } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RailPage, RailPageBody } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { useAppStore } from '@/store'
import {
  H39_WEBSITES,
  WEBSITE_HOST_META,
  WEBSITE_HOST_ORDER,
  type Website,
  type WebsiteHost,
  type WebsiteOrigin,
  type WebsiteState
} from './website-registry'

const STATE_LABEL: Record<WebsiteState, string> = {
  online: '可访问',
  auth: '需要登录',
  degraded: '可能离线',
  unknown: '未检查'
}

const STATE_VARIANT: Record<WebsiteState, 'success' | 'warning' | 'secondary' | 'outline'> = {
  online: 'success',
  auth: 'warning',
  degraded: 'secondary',
  unknown: 'outline'
}

const ORIGIN_LABEL: Record<WebsiteOrigin, string> = {
  local: '本机服务',
  'ssh-relay': 'SSH 中转',
  hybrid: '混合'
}

const ORIGIN_VARIANT: Record<WebsiteOrigin, 'compactOutline' | 'warning' | 'hostContext'> = {
  local: 'compactOutline',
  'ssh-relay': 'warning',
  hybrid: 'hostContext'
}

function rowOriginLabel(site: Website): string {
  if (site.origin === 'local') {
    return site.host === '39.107.124.47' ? '39 本机' : 'H39 本机'
  }
  return ORIGIN_LABEL[site.origin]
}

function WebsiteRow({ site }: { site: Website }): React.JSX.Element {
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

export default function WebsitesPage(): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [hostFilter, setHostFilter] = useState<'all' | WebsiteHost>('all')
  const [originFilter, setOriginFilter] = useState<'all' | WebsiteOrigin>('all')

  const hostCounts = useMemo(() => {
    const counts: Record<WebsiteHost, number> = {
      '39.107.124.47': 0,
      H39: 0
    }
    for (const site of H39_WEBSITES) {
      counts[site.host] += 1
    }
    return counts
  }, [])

  const originCounts = useMemo(() => {
    const base =
      hostFilter === 'all' ? H39_WEBSITES : H39_WEBSITES.filter((site) => site.host === hostFilter)
    const counts: Record<WebsiteOrigin, number> = {
      local: 0,
      'ssh-relay': 0,
      hybrid: 0
    }
    for (const site of base) {
      counts[site.origin] += 1
    }
    return counts
  }, [hostFilter])

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => {
    return H39_WEBSITES.filter((site) => {
      if (hostFilter !== 'all' && site.host !== hostFilter) {
        return false
      }
      if (originFilter !== 'all' && site.origin !== originFilter) {
        return false
      }
      if (!normalizedQuery) {
        return true
      }
      return [
        site.name,
        site.url,
        site.host,
        site.category,
        site.description ?? '',
        site.routeDetail,
        ORIGIN_LABEL[site.origin],
        rowOriginLabel(site),
        STATE_LABEL[site.state]
      ]
        .join(' ')
        .toLocaleLowerCase()
        .includes(normalizedQuery)
    })
  }, [hostFilter, normalizedQuery, originFilter])

  const groupedByHost = useMemo(() => {
    const hosts = new Map<WebsiteHost, Map<string, Website[]>>()
    for (const host of WEBSITE_HOST_ORDER) {
      const hostSites = filtered.filter((site) => site.host === host)
      if (hostSites.length === 0) {
        continue
      }
      const categories = new Map<string, Website[]>()
      for (const site of hostSites) {
        const entries = categories.get(site.category) ?? []
        entries.push(site)
        categories.set(site.category, entries)
      }
      hosts.set(host, categories)
    }
    return hosts
  }, [filtered])

  return (
    <RailPage>
      <RailPageHeader
        title="互联网"
        count={filtered.length}
        meta={`共 ${H39_WEBSITES.length} 项 · 39.107.124.47 (${hostCounts['39.107.124.47']}) / H39 (${hostCounts.H39})`}
      />
      <div className="flex shrink-0 flex-col gap-2.5 border-b border-border px-(--rail-page-gutter) py-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索服务名、端口、机器、本机/SSH 中转"
              aria-label="搜索已部署的网站"
              className="h-9 pl-8"
            />
          </div>
          {query ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setQuery('')}>
              清除
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={hostFilter === 'all' ? 'secondary' : 'ghost'}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setHostFilter('all')}
          >
            全部机器 · {H39_WEBSITES.length}
          </Button>
          {WEBSITE_HOST_ORDER.map((host) => (
            <Button
              key={host}
              type="button"
              variant={hostFilter === host ? 'secondary' : 'ghost'}
              size="sm"
              className="h-7 px-2.5 text-xs"
              onClick={() => setHostFilter(host)}
            >
              {host} · {hostCounts[host]}
            </Button>
          ))}
          <span className="mx-1 h-4 w-px bg-border" aria-hidden />
          <Button
            type="button"
            variant={originFilter === 'all' ? 'outline' : 'ghost'}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setOriginFilter('all')}
          >
            全部来源
          </Button>
          <Button
            type="button"
            variant={originFilter === 'local' ? 'outline' : 'ghost'}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setOriginFilter('local')}
          >
            本机服务 · {originCounts.local}
          </Button>
          <Button
            type="button"
            variant={originFilter === 'ssh-relay' ? 'outline' : 'ghost'}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setOriginFilter('ssh-relay')}
          >
            SSH 中转 · {originCounts['ssh-relay']}
          </Button>
          <Button
            type="button"
            variant={originFilter === 'hybrid' ? 'outline' : 'ghost'}
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setOriginFilter('hybrid')}
          >
            混合 · {originCounts.hybrid}
          </Button>
        </div>
      </div>
      <RailPageBody className="scrollbar-sleek overflow-y-auto">
        <div className="flex flex-col py-3">
          {Array.from(groupedByHost, ([host, categories]) => {
            const totalForHost = Array.from(categories.values()).reduce(
              (sum, list) => sum + list.length,
              0
            )
            return (
              <section key={host} className="mb-4 flex flex-col">
                <header className="flex items-center gap-2 border-b border-border/80 bg-muted/30 px-(--rail-page-gutter) py-2">
                  {host === 'H39' ? (
                    <Server className="size-4 text-primary" aria-hidden />
                  ) : (
                    <Globe className="size-4 text-primary" aria-hidden />
                  )}
                  <span className="text-sm font-semibold">{WEBSITE_HOST_META[host].label}</span>
                  <Badge variant="compactMuted" className="text-2xs">
                    {totalForHost}
                  </Badge>
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                    {WEBSITE_HOST_META[host].subtitle}
                  </span>
                </header>
                {Array.from(categories, ([category, sites]) => (
                  <div key={`${host}-${category}`} className="flex flex-col">
                    <h3 className="px-(--rail-page-gutter) pb-1 pt-3 text-xs font-medium text-muted-foreground">
                      {category} · {sites.length}
                    </h3>
                    <div className="flex flex-col">
                      {sites.map((site) => (
                        <WebsiteRow key={site.id} site={site} />
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )
          })}
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">没有匹配的服务</div>
          ) : null}
          <p className="px-(--rail-page-gutter) pt-2 text-xs text-muted-foreground">
            快照于 2026-12-21 实测自 <code className="rounded bg-muted px-1">39.107.124.47</code>
            （nginx / systemd / Docker / sshd 反向隧道）与{' '}
            <code className="rounded bg-muted px-1">H39</code>
            （ss / systemd / ps）。H39 本地 127.0.0.1 服务可点击右侧复制按钮获取 SSH 端口转发命令。
          </p>
        </div>
      </RailPageBody>
    </RailPage>
  )
}
