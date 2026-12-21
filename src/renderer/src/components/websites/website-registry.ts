import type { WebsiteHost } from '../../../../shared/websites/websites-types'

export type {
  WebsiteEntry as Website,
  WebsiteHealthCheck,
  WebsiteHost,
  WebsiteOrigin,
  WebsiteState,
  WebsitesSnapshot
} from '../../../../shared/websites/websites-types'

export const WEBSITE_HOST_ORDER: readonly WebsiteHost[] = ['39.107.124.47', 'H39']

export const WEBSITE_HOST_META: Record<WebsiteHost, { label: string; subtitle: string }> = {
  '39.107.124.47': {
    label: '39.107.124.47',
    subtitle: '公网网关 · 区分本机服务、混合架构与 SSH 反向中转'
  },
  H39: {
    label: 'H39（10-116-218-88）',
    subtitle: '内网开发机 · 10.210.8.11:2039 本地 127.0.0.1 / 0.0.0.0 服务'
  }
}

export { H39_WEBSITES } from './website-registry-data'
