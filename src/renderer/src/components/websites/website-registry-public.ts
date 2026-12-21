import type { Website } from './website-registry'

/** Verified 39.107.124.47 endpoints (local services, hybrid static+relay, and SSH reverse tunnels). */
export const PUBLIC_39_WEBSITES: readonly Website[] = [
  // === 39.107.124.47: 本机直接提供的服务 ===
  {
    id: 'new-api',
    name: 'New API',
    url: 'http://39.107.124.47:3000/',
    host: '39.107.124.47',
    origin: 'local',
    category: '服务',
    state: 'online',
    description: 'New API 管理与服务入口',
    routeDetail: '39 本机 · Docker quota-gateway (0.0.0.0:3000) → new-api (127.0.0.1:3001)'
  },
  {
    id: 'cliproxyapi',
    name: 'CLIProxyAPI',
    url: 'http://39.107.124.47:8317/',
    host: '39.107.124.47',
    origin: 'local',
    category: '服务',
    state: 'degraded',
    description: 'CLIProxyAPI 服务入口（已停用）',
    routeDetail: '39 本机 · cliproxyapi.service（2026-12-21 已 stop & disable，:8317 已关闭）'
  },
  {
    id: 'horizon',
    name: 'Horizon',
    url: 'http://39.107.124.47:8080/',
    host: '39.107.124.47',
    origin: 'local',
    category: '应用',
    state: 'degraded',
    description: 'Horizon 静态站和 AI 对话（已停用）',
    routeDetail: '39 本机 · horizon-web.service（2026-12-21 已 stop & disable，:8080 已关闭）'
  },
  {
    id: 'techbrief',
    name: 'TechBrief',
    url: 'http://39.107.124.47:9000/',
    host: '39.107.124.47',
    origin: 'local',
    category: '应用',
    state: 'degraded',
    description: 'TechBrief Web 服务（已停用）',
    routeDetail: '39 本机 · techbrief.service（2026-12-21 已 stop & disable，:9000 已关闭）'
  },
  {
    id: 'x2v-frontend',
    name: 'LightX2V Frontend',
    url: 'http://39.107.124.47:16661/',
    host: '39.107.124.47',
    origin: 'local',
    category: '应用',
    state: 'degraded',
    description: 'LightX2V 独立前端（已停用）',
    routeDetail: '39 本机 · x2v-frontend.service（2026-12-21 已 stop & disable，:16661 已关闭）'
  },
  {
    id: 'xiaokao-parent',
    name: '小考家长端',
    url: 'https://39.107.124.47/xiaokao-parent/',
    host: '39.107.124.47',
    origin: 'local',
    category: '应用',
    state: 'auth',
    description: '小考家长端',
    routeDetail: '39 本机 · nginx /var/www/xiaokao-parent + xiaokao-usage.service'
  },
  {
    id: 'legacy-tools',
    name: 'Legacy Tools',
    url: 'http://39.107.124.47:8088/',
    host: '39.107.124.47',
    origin: 'local',
    category: '工具',
    state: 'degraded',
    description: 'Hanhua 客户门户与工具入口（已停用）',
    routeDetail: '39 本机 · hanhua-portal.service（2026-12-21 已 stop & disable，:8088 已关闭）'
  },
  {
    id: 'service-portal',
    name: 'Service Portal',
    url: 'http://39.107.124.47:13888/',
    host: '39.107.124.47',
    origin: 'local',
    category: '工具',
    state: 'degraded',
    description: '服务门户与 Codex Usage API 网关（已停用）',
    routeDetail:
      '39 本机 · codex-usage-gateway.service（2026-12-21 已 stop & disable，:13888 已关闭）'
  },
  {
    id: 'human-review',
    name: 'Human Review',
    url: 'https://39.107.124.47/human-review/',
    host: '39.107.124.47',
    origin: 'local',
    category: '工具',
    state: 'online',
    description: '人工审查中继',
    routeDetail: '39 本机 · nginx → 127.0.0.1:18792 (human-review-relay.service)'
  },
  {
    id: 'videos',
    name: '视频资料',
    url: 'https://39.107.124.47/videos/',
    host: '39.107.124.47',
    origin: 'local',
    category: '资料',
    state: 'online',
    description: '视频资料静态目录',
    routeDetail: '39 本机 · nginx alias /var/www/videos/'
  },
  {
    id: 'xy-gateway',
    name: 'XY Gateway',
    url: 'http://39.107.124.47:18080/',
    host: '39.107.124.47',
    origin: 'local',
    category: '服务',
    state: 'degraded',
    description: 'XY 网关入口（已停用）',
    routeDetail:
      '39 本机 · xy-gateway.service & zz-xy-gateway.conf（2026-12-21 已 stop & disable，:18080/:18081 已关闭）'
  },

  // === 39.107.124.47: 混合架构（本机静态 + SSH 中转后端） ===
  {
    id: 'xiaokao',
    name: '小考',
    url: 'https://39.107.124.47/xiaokao/',
    host: '39.107.124.47',
    origin: 'hybrid',
    category: '应用',
    state: 'auth',
    description: '小考学习站点（静态与 usage 在 39，ASR/LLM 走 H39 SSH 隧道）',
    routeDetail:
      '39 静态 /var/www/xiaokao + /api/asr → sshd:18499(H39) + /api/ → sshd:18401(H39:3425)'
  },
  {
    id: 'nova-ppt',
    name: 'Nova PPT Add-in',
    url: 'https://39.107.124.47:5227/',
    host: '39.107.124.47',
    origin: 'hybrid',
    category: '应用',
    state: 'degraded',
    description: 'Nova PowerPoint Web Add-in（已停用）',
    routeDetail: '39 本机 · nova.conf 5227 server 块已移除（保留 80 ACME，:5227 已关闭）'
  },

  // === 39.107.124.47: SSH 反向隧道中转 ===
  {
    id: 'herdr',
    name: 'Herdr Web UI',
    url: 'https://39.107.124.47:2039/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '工具',
    state: 'degraded',
    description: 'Herdr 主 Web UI（公网入口已停用）',
    routeDetail: 'SSH 中转 · zz-herdr-web-ui.conf 与 herdr-web-tunnel 已停用（H39:7317 本地仍在线）'
  },
  {
    id: 'orca-relay',
    name: 'Orca Remote Relay',
    url: 'https://39.107.124.47:4568/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '服务',
    state: 'online',
    description: 'Orca 远程配对与移动入口（根路径 404，需配对路径）',
    routeDetail: 'SSH 中转 · nginx:4568 → sshd:6768 ← H39:6769（另有一条 sshd:16769 隧道）',
    expectedStatuses: [404]
  },
  {
    id: 'story-atelier',
    name: 'Story Atelier',
    url: 'https://39.107.124.47/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '应用',
    state: 'degraded',
    description: '故事工作台（已停用）',
    routeDetail: 'SSH 中转 · nginx 443 location / 返回 404，H39 story-atelier 及隧道已 disable'
  },
  {
    id: 'herdr-legacy',
    name: 'Herdr Web UI（2033）',
    url: 'https://39.107.124.47:2033/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '工具',
    state: 'degraded',
    description: 'Herdr 兼容入口（已停用）',
    routeDetail: 'SSH 中转 · zz-herdr-web-ui-2033.conf 已停用（:2033 已关闭）'
  },
  {
    id: 'deepseek-harness',
    name: 'DeepSeek Harness',
    url: 'https://39.107.124.47:3080/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '开发',
    state: 'degraded',
    description: 'DeepSeek Harness Web 控制台',
    routeDetail: 'SSH 中转 · nginx:3080 → 127.0.0.1:13080（当前隧道未连接）'
  },
  {
    id: 't3code',
    name: 'T3Code',
    url: 'https://39.107.124.47:3333/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '开发',
    state: 'degraded',
    description: 'T3Code Web 入口',
    routeDetail: 'SSH 中转 · nginx:3333 → 127.0.0.1:13773/13774（当前隧道未连接）'
  },
  {
    id: 'lightllm-review',
    name: 'LightLLM Review',
    url: 'https://39.107.124.47:5566/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '开发',
    state: 'degraded',
    description: 'LightLLM 审查站点',
    routeDetail: 'SSH 中转 · nginx:5566 → 127.0.0.1:15566（当前隧道未连接；H39:8765 在线）'
  },
  {
    id: 'kairos-workbench',
    name: 'Kairos Workbench',
    url: 'https://39.107.124.47:5186/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '研究',
    state: 'degraded',
    description: 'Kairos 工作台',
    routeDetail: 'SSH 中转 · nginx:5186 → 127.0.0.1:5173（当前 39:5173 未监听）'
  },
  {
    id: 'kairos',
    name: 'Kairos Web',
    url: 'https://39.107.124.47:6990/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '研究',
    state: 'degraded',
    description: 'Kairos 主站',
    routeDetail: 'SSH 中转 · nginx:6990 → 127.0.0.1:16990（当前隧道未连接）'
  },
  {
    id: 'kairos-ntfy',
    name: 'Kairos 通知',
    url: 'https://39.107.124.47:8877/',
    host: '39.107.124.47',
    origin: 'ssh-relay',
    category: '研究',
    state: 'degraded',
    description: 'Kairos NTFY 通知入口',
    routeDetail: 'SSH 中转 · nginx:8877 → 127.0.0.1:2586（当前隧道未连接）'
  }
]
