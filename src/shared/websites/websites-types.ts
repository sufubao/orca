export type WebsiteHost = '39.107.124.47' | 'H39'

export type WebsiteOrigin = 'local' | 'ssh-relay' | 'hybrid'

export type WebsiteState = 'online' | 'auth' | 'degraded' | 'unknown'

export type WebsiteHealthCheck = 'http' | 'tcp' | 'ssh-port'

export type WebsiteEntry = {
  id: string
  name: string
  url: string
  host: WebsiteHost
  origin: WebsiteOrigin
  category: string
  state: WebsiteState
  description?: string
  /** Static route, tunnel, or process description. */
  routeDetail: string
  /** Optional SSH port-forward helper for H39 loopback services accessed from Mac. */
  sshForwardCommand?: string
  /** Optional probing strategy; inferred from host if omitted. */
  healthCheck?: WebsiteHealthCheck
  /** Optional HTTP status codes treated as healthy for endpoints whose root returns 404 (e.g. token gateways). */
  expectedStatuses?: number[]
  /** Live probe result filled by main process. */
  liveStatusText?: string
  liveChecked?: boolean
  checkedAt?: number
}

export type WebsitesSnapshot = {
  sourcePath: string
  sourceExists: boolean
  checkedAt: number
  probed: boolean
  probeError?: string
  browserPartition?: string
  websites: WebsiteEntry[]
}

export type WebsiteForwardResult =
  | {
      ok: true
      localUrl: string
      localPort: number
      remotePort: number
      host: string
      reused: boolean
    }
  | {
      ok: false
      error: string
      remotePort?: number
      host: string
    }
