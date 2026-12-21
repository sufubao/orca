import { useMemo, useState } from 'react'
import { Globe, Search } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RailPage, RailPageBody } from '@/components/rail-page/RailPage'
import { RailPageHeader } from '@/components/rail-page/RailPageHeader'
import { useAppStore } from '@/store'
import { H39_WEBSITES, type Website, type WebsiteState } from './website-registry'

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

function WebsiteRow({ site }: { site: Website }): React.JSX.Element {
  const open = async (): Promise<void> => {
    const state = useAppStore.getState()
    const workspaceId = state.activeWorktreeId
    if (!workspaceId) return

    // Return to the workspace surface first so the managed browser tab renders in the center pane.
    state.closeWebsitesPage()
    try {
      const { openWorkspaceBrowserTab } = await import('@/lib/browser/workspace/workspace-browser-tab-open')
      await openWorkspaceBrowserTab({
        workspaceId,
        url: site.url,
        intent: { kind: 'url' }
      })
    } catch {
      // A site may be offline or the active workspace may not expose a managed browser.
    }
  }
  return (
    <button
      type="button"
      onClick={open}
      className="group flex min-h-12 w-full items-center gap-3 border-b border-border/60 px-(--rail-page-gutter) py-2.5 text-left transition-colors hover:bg-accent/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`打开 ${site.name}`}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
        <Globe className="size-3.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{site.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{site.url}</span>
      </span>
      <Badge variant={STATE_VARIANT[site.state]} className="shrink-0 text-2xs">
        {STATE_LABEL[site.state]}
      </Badge>
    </button>
  )
}

export default function WebsitesPage(): React.JSX.Element {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filtered = useMemo(() => {
    if (!normalizedQuery) return H39_WEBSITES
    return H39_WEBSITES.filter((site) =>
      [site.name, site.url, site.category, site.description ?? '', STATE_LABEL[site.state]]
        .join(' ')
        .toLocaleLowerCase()
        .includes(normalizedQuery)
    )
  }, [normalizedQuery])
  const groups = useMemo(() => {
    const grouped = new Map<string, Website[]>()
    for (const site of filtered) {
      const entries = grouped.get(site.category) ?? []
      entries.push(site)
      grouped.set(site.category, entries)
    }
    return grouped
  }, [filtered])

  return (
    <RailPage>
      <RailPageHeader
        title="互联网"
        count={H39_WEBSITES.length}
        meta="H39 网站注册表"
      />
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-(--rail-page-gutter) py-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索已部署的网站"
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
      <RailPageBody className="overflow-y-auto">
        <div className="flex flex-col py-3">
          {Array.from(groups, ([category, sites]) => (
            <section key={category} className="flex flex-col">
              <h2 className="px-(--rail-page-gutter) pb-1 pt-3 text-xs font-medium text-muted-foreground">{category} · {sites.length}</h2>
              <div className="flex flex-col">
                {sites.map((site) => <WebsiteRow key={site.id} site={site} />)}
              </div>
            </section>
          ))}
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-muted-foreground">没有匹配的网站</div>
          ) : null}
          <p className="text-xs text-muted-foreground">
            列表来自 H39 的 <code className="rounded bg-muted px-1">~/.orca/websites.json</code> 注册快照。部署新网站后请同步注册，关闭网站时请注销。
          </p>
        </div>
      </RailPageBody>
    </RailPage>
  )
}
