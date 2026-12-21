import { useCallback, useEffect, useMemo, useState } from 'react'
import { Globe, RefreshCw, Search, Server } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RailPage, RailPageBody } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import {
  H39_WEBSITES,
  WEBSITE_HOST_META,
  WEBSITE_HOST_ORDER,
  type Website,
  type WebsiteHost,
  type WebsiteOrigin
} from './website-registry'
import { ORIGIN_LABEL, rowOriginLabel, STATE_LABEL, WebsiteRow } from './WebsiteRow'

export default function WebsitesPage(): React.JSX.Element {
  const [websites, setWebsites] = useState<readonly Website[]>(H39_WEBSITES)
  const [sourceExists, setSourceExists] = useState<boolean>(false)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const [probeError, setProbeError] = useState<string | undefined>(undefined)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [query, setQuery] = useState('')
  const [hostFilter, setHostFilter] = useState<'all' | WebsiteHost>('all')
  const [originFilter, setOriginFilter] = useState<'all' | WebsiteOrigin>('all')

  const refresh = useCallback(async (probe: boolean): Promise<void> => {
    const readWebsites = window.api?.ui?.readWebsites
    if (!readWebsites) {
      return
    }
    setRefreshing(true)
    try {
      const snapshot = await readWebsites({ probe })
      setSourceExists(snapshot.sourceExists)
      setCheckedAt(snapshot.checkedAt)
      setProbeError(snapshot.probeError)
      if (snapshot.sourceExists && snapshot.websites.length > 0) {
        setWebsites(snapshot.websites)
      }
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void refresh(true)
  }, [refresh])

  const hostCounts = useMemo(() => {
    const counts: Record<WebsiteHost, number> = {
      '39.107.124.47': 0,
      H39: 0
    }
    for (const site of websites) {
      counts[site.host] += 1
    }
    return counts
  }, [websites])

  const originCounts = useMemo(() => {
    const base =
      hostFilter === 'all' ? websites : websites.filter((site) => site.host === hostFilter)
    const counts: Record<WebsiteOrigin, number> = {
      local: 0,
      'ssh-relay': 0,
      hybrid: 0
    }
    for (const site of base) {
      counts[site.origin] += 1
    }
    return counts
  }, [hostFilter, websites])

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => {
    return websites.filter((site) => {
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
        site.liveStatusText ?? '',
        ORIGIN_LABEL[site.origin],
        rowOriginLabel(site),
        STATE_LABEL[site.state]
      ]
        .join(' ')
        .toLocaleLowerCase()
        .includes(normalizedQuery)
    })
  }, [hostFilter, normalizedQuery, originFilter, websites])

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

  const checkedTimeLabel = checkedAt
    ? new Date(checkedAt).toLocaleTimeString('zh-CN', { hour12: false })
    : '未探测'
  const headerMeta = `${sourceExists ? '~/.orca/websites.json' : '内置默认'} · 上次刷新 ${checkedTimeLabel}`

  return (
    <RailPage>
      <RailPageHeader
        title="互联网"
        count={filtered.length}
        meta={headerMeta}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 px-2.5 text-xs"
            disabled={refreshing}
            onClick={() => void refresh(true)}
          >
            <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden />
            {refreshing ? '探测中...' : '刷新'}
          </Button>
        }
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
            全部机器 · {websites.length}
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
        {probeError ? (
          <p className="text-2xs text-status-warning-text">H39 端口探测失败：{probeError}</p>
        ) : null}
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
            动态读取 <code className="rounded bg-muted px-1">~/.orca/websites.json</code>
            （缺失时回退内置默认），点击「刷新」实时探测 39.107.124.47 HTTP/HTTPS 状态及 H39{' '}
            <code className="rounded bg-muted px-1">ss -lnt</code> 监听端口，无需重启 Orca。
          </p>
        </div>
      </RailPageBody>
    </RailPage>
  )
}
