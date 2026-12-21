import { Lock } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/class-names'
import type { Website, WebsiteOrigin, WebsiteState } from './website-registry'

export const STATE_LABEL: Record<WebsiteState, string> = {
  online: '可访问',
  auth: '需要登录',
  degraded: '已关闭/离线',
  unknown: '未检查'
}

export const STATE_VARIANT: Record<WebsiteState, 'success' | 'warning' | 'secondary' | 'outline'> =
  {
    online: 'success',
    auth: 'warning',
    degraded: 'secondary',
    unknown: 'outline'
  }

export const ORIGIN_LABEL: Record<WebsiteOrigin, string> = {
  local: '本机',
  'ssh-relay': 'SSH 中转',
  hybrid: '混合'
}

export const ORIGIN_VARIANT: Record<WebsiteOrigin, 'compactOutline' | 'warning' | 'hostContext'> = {
  local: 'compactOutline',
  'ssh-relay': 'warning',
  hybrid: 'hostContext'
}

const DOT_CLASS: Record<WebsiteState, string> = {
  online: 'bg-status-success',
  auth: 'bg-status-warning-text',
  degraded: 'bg-muted-foreground/50',
  unknown: 'bg-border'
}

const SECRET_PARAMS = ['token', 'key', 'secret', 'password'] as const

export function hasUrlSecret(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr)
    return SECRET_PARAMS.some((key) => parsed.searchParams.has(key))
  } catch {
    return /[?&](?:token|key|secret|password)=/i.test(urlStr)
  }
}

export function rowOriginLabel(site: Website): string {
  if (site.origin === 'local') {
    return site.host === '39.107.124.47' ? '39 本机' : 'H39 本机'
  }
  return ORIGIN_LABEL[site.origin]
}

export function maskUrlSecrets(urlStr: string): string {
  return urlStr.replace(/([?&](?:token|key|secret|password)=)[^&#]+/gi, '$1***')
}

function compactEndpoint(urlStr: string): string {
  try {
    const parsed = new URL(urlStr)
    const path = parsed.pathname === '/' ? '' : parsed.pathname
    const port = parsed.port ? `:${parsed.port}` : ''
    if (parsed.hostname === '127.0.0.1') {
      return `127.0.0.1${port}${path}`
    }
    return `${port || parsed.hostname}${path || '/'}`
  } catch {
    return maskUrlSecrets(urlStr)
  }
}

export function EncryptedUrlBadge({ className }: { className?: string }): React.JSX.Element {
  return (
    <Badge
      variant="warning"
      className={cn('h-4 shrink-0 gap-1 px-1.5 text-3xs font-medium', className)}
      title="该入口携带加密/免登 token，界面已脱敏显示，真实打开仍使用完整 URL"
    >
      <Lock className="size-2.5" aria-hidden />
      加密URL
    </Badge>
  )
}

export function WebsiteRow({
  site,
  selected,
  onSelect
}: {
  site: Website
  selected: boolean
  onSelect: (site: Website) => void
}): React.JSX.Element {
  const encrypted = hasUrlSecret(site.url)
  return (
    <button
      type="button"
      onClick={() => onSelect(site)}
      aria-current={selected ? 'true' : undefined}
      aria-label={`打开 ${site.name}${encrypted ? '（加密URL）' : ''}`}
      data-website-id={site.id}
      className={cn(
        'group flex w-full items-start gap-2.5 border-b border-border/50 border-l-2 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        selected
          ? 'border-l-primary bg-accent/80 text-accent-foreground'
          : 'border-l-transparent hover:bg-accent/45'
      )}
    >
      <span
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOT_CLASS[site.state])}
        title={STATE_LABEL[site.state]}
        aria-hidden
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-tight">
            {site.name}
          </span>
          {encrypted ? <EncryptedUrlBadge /> : null}
          <Badge variant={ORIGIN_VARIANT[site.origin]} className="h-4 shrink-0 px-1.5 text-3xs">
            {rowOriginLabel(site)}
          </Badge>
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-2xs text-muted-foreground">
          <span className="min-w-0 flex-1 truncate font-mono">{compactEndpoint(site.url)}</span>
          {site.liveStatusText ? (
            <span className="shrink-0 truncate text-3xs opacity-80">{site.liveStatusText}</span>
          ) : null}
        </span>
      </span>
    </button>
  )
}
