import { Check, Copy, ExternalLink, Lock } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/class-names'
import type { Website, WebsiteOrigin, WebsiteState } from './website-registry'

export const STATE_LABEL: Record<WebsiteState, string> = {
  online: '可访问',
  auth: '需登录',
  degraded: '离线',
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

export const DOT_CLASS: Record<WebsiteState, string> = {
  online: 'bg-status-success',
  auth: 'bg-status-warning-text',
  degraded: 'bg-muted-foreground/45',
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
    return site.host === '39.107.124.47' ? '39' : 'H39'
  }
  return site.origin === 'ssh-relay' ? 'SSH' : '混合'
}

export function maskUrlSecrets(urlStr: string): string {
  return urlStr.replace(/([?&](?:token|key|secret|password)=)[^&#]+/gi, '$1***')
}

export function compactEndpoint(urlStr: string): string {
  try {
    const parsed = new URL(urlStr)
    const path = parsed.pathname === '/' ? '' : parsed.pathname
    const port = parsed.port ? `:${parsed.port}` : ''
    if (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost') {
      return `localhost${port}${path}`
    }
    return `${parsed.hostname}${port}${path}`
  } catch {
    return maskUrlSecrets(urlStr)
  }
}

export function EncryptedUrlBadge({ className }: { className?: string }): React.JSX.Element {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center text-status-warning-text/90', className)}
      title="携带加密/免登 token，界面已脱敏，打开仍使用完整 URL"
    >
      <Lock className="size-3" aria-hidden />
      <span className="sr-only">加密 URL</span>
    </span>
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
  const [copied, setCopied] = useState(false)
  const encrypted = hasUrlSecret(site.url)

  const handleCopy = async (event: React.MouseEvent): Promise<void> => {
    event.stopPropagation()
    try {
      await navigator.clipboard.writeText(site.url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      // Ignore clipboard failures.
    }
  }

  const handleOpenExternal = async (event: React.MouseEvent): Promise<void> => {
    event.stopPropagation()
    try {
      await window.api.shell.openUrl(site.url)
    } catch {
      window.open(site.url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <div
      data-website-id={site.id}
      className={cn(
        'group relative flex w-full items-center border-b border-border/40 border-l-2 transition-colors',
        selected
          ? 'border-l-primary bg-accent/70 text-accent-foreground'
          : 'border-l-transparent hover:bg-accent/35'
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(site)}
        aria-current={selected ? 'true' : undefined}
        aria-label={`打开 ${site.name}${encrypted ? '（加密 URL）' : ''}`}
        className="flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span
          className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', DOT_CLASS[site.state])}
          title={STATE_LABEL[site.state]}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-snug">
              {site.name}
            </span>
            {encrypted ? <EncryptedUrlBadge /> : null}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-2xs text-muted-foreground">
            <span className="min-w-0 flex-1 truncate font-mono opacity-80">
              {compactEndpoint(site.url)}
            </span>
            {site.origin !== 'local' ? (
              <span className="shrink-0 rounded bg-muted px-1 py-px text-3xs leading-tight text-muted-foreground">
                {rowOriginLabel(site)}
              </span>
            ) : null}
          </span>
        </span>
      </button>
      <div className="pointer-events-none absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-0.5 rounded-md bg-background/90 px-0.5 py-0.5 opacity-0 shadow-sm backdrop-blur transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
        <button
          type="button"
          onClick={(event) => void handleCopy(event)}
          title={encrypted ? '复制完整加密 URL' : '复制 URL'}
          aria-label="复制 URL"
          className="inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {copied ? (
            <Check className="size-3 text-status-success" aria-hidden />
          ) : (
            <Copy className="size-3" aria-hidden />
          )}
        </button>
        <button
          type="button"
          onClick={(event) => void handleOpenExternal(event)}
          title="在系统浏览器中打开"
          aria-label="外部浏览器打开"
          className="inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ExternalLink className="size-3" aria-hidden />
        </button>
      </div>
    </div>
  )
}
