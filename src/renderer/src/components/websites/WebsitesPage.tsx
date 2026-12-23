import { useCallback, useEffect, useMemo, useState } from 'react'
import { Globe, Lock, RefreshCw, Search, Server, SlidersHorizontal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RailPage } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { cn } from '@/lib/class-names'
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
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [browserPartition, setBrowserPartition] = useState<string | undefined>(undefined)
  const [sourceExists, setSourceExists] = useState<boolean>(false)
  const [checkedAt, setCheckedAt] = useState<number | null>(null)
  const [probeError, setProbeError] = useState<string | undefined>(undefined)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [query, setQuery] = useState('')
  const [hostFilter, setHostFilter] = useState<'all' | WebsiteHost>('all')
  const [originFilter, setOriginFilter] = useState<'all' | WebsiteOrigin>('all')
  const [onlineOnly, setOnlineOnly] = useState(false)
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

  const activeFilterCount =
    (originFilter !== 'all' ? 1 : 0) + (onlineOnly ? 1 : 0) + (encryptedOnly ? 1 : 0)

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => {
    return websites.filter((site) => {
      if (hostFilter !== 'all' && site.host !== hostFilter) {
        return false
      }
      if (originFilter !== 'all' && site.origin !== originFilter) {
        return false
      }
      if (onlineOnly && site.state !== 'online') {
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
  }, [encryptedOnly, hostFilter, normalizedQuery, onlineOnly, originFilter, websites])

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
  const headerMeta = `${sourceExists ? '~/.orca/websites.json' : '内置列表'} · ${checkedTimeLabel}`

  return (
    <RailPage>
      <RailPageHeader
        title="产物"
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
                全部概览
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
              <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} aria-hidden />
              {refreshing ? '探测中…' : '刷新'}
            </Button>
          </div>
        }
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {sidebarOpen || !selectedSite ? (
          <aside className="flex w-[272px] shrink-0 flex-col border-r border-border/80 bg-muted/10">
            <div className="flex shrink-0 flex-col gap-2 border-b border-border/70 p-2.5">
              <div className="flex items-center gap-1.5">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="搜索产物、端口…"
                    aria-label="搜索产物或服务"
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant={activeFilterCount > 0 ? 'secondary' : 'ghost'}
                      size="icon-toolbar"
                      className="relative size-8 shrink-0"
                      title="更多筛选"
                      aria-label="更多筛选"
                    >
                      <SlidersHorizontal className="size-3.5" aria-hidden />
                      {activeFilterCount > 0 ? (
                        <span className="absolute right-1 top-1 size-1.5 rounded-full bg-primary" />
                      ) : null}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent align="end" className="w-60 space-y-3 p-3">
                    <div className="space-y-1.5">
                      <div className="text-2xs font-medium text-muted-foreground">来源</div>
                      <div className="flex flex-wrap gap-1">
                        {(
                          [
                            ['all', '全部'],
                            ['local', '本机'],
                            ['ssh-relay', 'SSH'],
                            ['hybrid', '混合']
                          ] as const
                        ).map(([value, label]) => (
                          <Button
                            key={value}
                            type="button"
                            variant={originFilter === value ? 'secondary' : 'ghost'}
                            size="sm"
                            className="h-6 px-2 text-2xs"
                            onClick={() => setOriginFilter(value)}
                          >
                            {label}
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-2xs font-medium text-muted-foreground">状态与类型</div>
                      <div className="flex flex-wrap gap-1">
                        <Button
                          type="button"
                          variant={onlineOnly ? 'secondary' : 'ghost'}
                          size="sm"
                          className="h-6 px-2 text-2xs"
                          onClick={() => setOnlineOnly((v) => !v)}
                        >
                          仅在线
                        </Button>
                        <Button
                          type="button"
                          variant={encryptedOnly ? 'secondary' : 'ghost'}
                          size="sm"
                          className="h-6 gap-1 px-2 text-2xs"
                          onClick={() => setEncryptedOnly((v) => !v)}
                        >
                          <Lock className="size-3" aria-hidden />
                          加密 URL
                        </Button>
                      </div>
                    </div>
                    {activeFilterCount > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 w-full text-2xs text-muted-foreground"
                        onClick={() => {
                          setOriginFilter('all')
                          setOnlineOnly(false)
                          setEncryptedOnly(false)
                        }}
                      >
                        清除筛选
                      </Button>
                    ) : null}
                  </PopoverContent>
                </Popover>
              </div>
              <div className="grid grid-cols-3 gap-0.5 rounded-md bg-muted/50 p-0.5">
                <button
                  type="button"
                  onClick={() => setHostFilter('all')}
                  className={cn(
                    'rounded px-2 py-1 text-2xs font-medium transition-colors',
                    hostFilter === 'all'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  全部 {websites.length}
                </button>
                <button
                  type="button"
                  onClick={() => setHostFilter('39.107.124.47')}
                  className={cn(
                    'rounded px-2 py-1 text-2xs font-medium transition-colors',
                    hostFilter === '39.107.124.47'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  公网 {hostCounts['39.107.124.47']}
                </button>
                <button
                  type="button"
                  onClick={() => setHostFilter('H39')}
                  className={cn(
                    'rounded px-2 py-1 text-2xs font-medium transition-colors',
                    hostFilter === 'H39'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  H39 {hostCounts.H39}
                </button>
              </div>
              {probeError ? (
                <p className="text-3xs text-status-warning-text">H39 探测失败：{probeError}</p>
              ) : null}
            </div>
            <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto">
              {Array.from(groupedByHost, ([host, sites]) => (
                <section key={host}>
                  <header className="sticky top-0 z-10 flex items-center gap-1.5 border-b border-border/60 bg-background/95 px-3 py-1.5 text-2xs font-medium text-muted-foreground backdrop-blur">
                    {host === 'H39' ? (
                      <Server className="size-3" aria-hidden />
                    ) : (
                      <Globe className="size-3" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      {host === 'H39' ? 'H39 内网' : '39 公网'}
                    </span>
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
                  没有匹配的产物
                </div>
              ) : null}
            </div>
          </aside>
        ) : null}
        <WebsiteDetailPanel
          site={selectedSite}
          websites={websites}
          filtered={filtered}
          browserPartition={browserPartition}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onClose={() => {
            setSelectedId(null)
            setSidebarOpen(true)
          }}
          onSelect={(picked) => setSelectedId(picked.id)}
        />
      </div>
    </RailPage>
  )
}
