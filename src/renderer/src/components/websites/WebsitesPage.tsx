import { useCallback, useEffect, useMemo, useState } from 'react'
import { Globe, RefreshCw, Search, Server } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RailPage } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import {
  H39_WEBSITES,
  WEBSITE_HOST_ORDER,
  type Website,
  type WebsiteHost,
  type WebsiteOrigin
} from './website-registry'
import { hasUrlSecret, ORIGIN_LABEL, rowOriginLabel, STATE_LABEL, WebsiteRow } from './WebsiteRow'
import { WebsiteDetailPanel } from './WebsiteDetailPanel'

export default function WebsitesPage(): React.JSX.Element {
  const [websites, setWebsites] = useState<readonly Website[]>(H39_WEBSITES)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [browserPartition, setBrowserPartition] = useState<string | undefined>(undefined)
  const [sourceExists, setSourceExists] = useState<boolean>(false)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const [probeError, setProbeError] = useState<string | undefined>(undefined)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [query, setQuery] = useState('')
  const [hostFilter, setHostFilter] = useState<'all' | WebsiteHost>('all')
  const [originFilter, setOriginFilter] = useState<'all' | WebsiteOrigin>('all')
  const [encryptedOnly, setEncryptedOnly] = useState(false)

  const refresh = useCallback(async (probe: boolean): Promise<void> => {
    const readWebsites = window.api?.ui?.readWebsites
    if (!readWebsites) {
      return
    }
    if (probe) {
      setRefreshing(true)
    }
    try {
      const snapshot = await readWebsites({ probe })
      setSourceExists(snapshot.sourceExists)
      setCheckedAt(snapshot.checkedAt)
      setProbeError(snapshot.probeError)
      if (snapshot.browserPartition) {
        setBrowserPartition(snapshot.browserPartition)
      }
      if (snapshot.sourceExists && snapshot.websites.length > 0) {
        setWebsites(snapshot.websites)
      }
    } finally {
      if (probe) {
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    void refresh(false).then(() => refresh(true))
  }, [refresh])

  const selectedSite = useMemo(
    () => (selectedId ? (websites.find((site) => site.id === selectedId) ?? null) : null),
    [selectedId, websites]
  )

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

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => {
    return websites.filter((site) => {
      if (hostFilter !== 'all' && site.host !== hostFilter) {
        return false
      }
      if (originFilter !== 'all' && site.origin !== originFilter) {
        return false
      }
      if (encryptedOnly && !hasUrlSecret(site.url)) {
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
  }, [encryptedOnly, hostFilter, normalizedQuery, originFilter, websites])

  const groupedByHost = useMemo(() => {
    const map = new Map<WebsiteHost, Website[]>()
    for (const host of WEBSITE_HOST_ORDER) {
      const items = filtered.filter((site) => site.host === host)
      if (items.length > 0) {
        map.set(host, items)
      }
    }
    return map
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
          <div className="flex items-center gap-1.5">
            {selectedSite ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setSelectedId(null)}
              >
                概览
              </Button>
            ) : null}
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
          </div>
        }
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside className="flex w-[320px] shrink-0 flex-col border-r border-border bg-muted/10">
          <div className="flex shrink-0 flex-col gap-2 border-b border-border p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索服务、端口、项目..."
                aria-label="搜索已部署的网站"
                className="h-8 pl-8 text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Button
                type="button"
                variant={hostFilter === 'all' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-6 px-2 text-2xs"
                onClick={() => setHostFilter('all')}
              >
                全部 · {websites.length}
              </Button>
              {WEBSITE_HOST_ORDER.map((host) => (
                <Button
                  key={host}
                  type="button"
                  variant={hostFilter === host ? 'secondary' : 'ghost'}
                  size="sm"
                  className="h-6 px-2 text-2xs"
                  onClick={() => setHostFilter(host)}
                >
                  {host === 'H39' ? 'H39' : '39'} · {hostCounts[host]}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  ['all', '全部来源'],
                  ['local', '本机'],
                  ['ssh-relay', 'SSH'],
                  ['hybrid', '混合']
                ] as const
              ).map(([value, label]) => (
                <Button
                  key={value}
                  type="button"
                  variant={originFilter === value ? 'outline' : 'ghost'}
                  size="sm"
                  className="h-6 px-2 text-2xs"
                  onClick={() => setOriginFilter(value)}
                >
                  {label}
                </Button>
              ))}
              <Button
                type="button"
                variant={encryptedOnly ? 'outline' : 'ghost'}
                size="sm"
                className="h-6 px-2 text-2xs"
                onClick={() => setEncryptedOnly((v) => !v)}
              >
                加密URL
              </Button>
            </div>
            {probeError ? (
              <p className="text-3xs text-status-warning-text">H39 探测失败：{probeError}</p>
            ) : null}
          </div>
          <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto">
            {Array.from(groupedByHost, ([host, sites]) => (
              <section key={host}>
                <header className="sticky top-0 z-10 flex items-center gap-1.5 border-b border-border/70 bg-background/95 px-3 py-1.5 text-2xs font-semibold text-muted-foreground backdrop-blur">
                  {host === 'H39' ? (
                    <Server className="size-3 text-primary" aria-hidden />
                  ) : (
                    <Globe className="size-3 text-primary" aria-hidden />
                  )}
                  <span className="min-w-0 flex-1 truncate">{host}</span>
                  <span className="tabular-nums">{sites.length}</span>
                </header>
                {sites.map((site) => (
                  <WebsiteRow
                    key={site.id}
                    site={site}
                    selected={site.id === selectedId}
                    onSelect={(picked) => setSelectedId(picked.id)}
                  />
                ))}
              </section>
            ))}
            {filtered.length === 0 ? (
              <div className="px-4 py-12 text-center text-xs text-muted-foreground">
                没有匹配的服务
              </div>
            ) : null}
          </div>
        </aside>
        <WebsiteDetailPanel
          site={selectedSite}
          websites={websites}
          browserPartition={browserPartition}
          onSelect={(picked) => setSelectedId(picked.id)}
        />
      </div>
    </RailPage>
  )
}
