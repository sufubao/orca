export type WebsiteState = 'online' | 'auth' | 'degraded' | 'unknown'

export type Website = {
  id: string
  name: string
  url: string
  category: string
  state: WebsiteState
  description?: string
}

/** Snapshot of H39 ~/.orca/websites.json captured during registration. */
export const H39_WEBSITES: readonly Website[] = [
  {
    "id": "story-atelier",
    "name": "Story Atelier",
    "url": "https://39.107.124.47/",
    "category": "应用",
    "state": "degraded",
    "description": "H39 默认站点和故事工作台"
  },
  {
    "id": "herdr",
    "name": "Herdr Web UI",
    "url": "https://39.107.124.47:2039/",
    "category": "工具",
    "state": "online",
    "description": "Herdr 主 Web UI"
  },
  {
    "id": "herdr-legacy",
    "name": "Herdr Web UI（2033）",
    "url": "https://39.107.124.47:2033/",
    "category": "工具",
    "state": "degraded",
    "description": "Herdr 兼容入口"
  },
  {
    "id": "deepseek-harness",
    "name": "DeepSeek Harness",
    "url": "https://39.107.124.47:3080/",
    "category": "开发",
    "state": "auth",
    "description": "DeepSeek Harness Web 控制台"
  },
  {
    "id": "kairos-workbench",
    "name": "Kairos Workbench",
    "url": "https://39.107.124.47:5186/",
    "category": "研究",
    "state": "degraded",
    "description": "Kairos 工作台"
  },
  {
    "id": "nova-ppt",
    "name": "Nova PPT Add-in",
    "url": "https://39.107.124.47:5227/",
    "category": "应用",
    "state": "auth",
    "description": "Nova PowerPoint Web Add-in"
  },
  {
    "id": "lightllm-review",
    "name": "LightLLM Review",
    "url": "https://39.107.124.47:5566/",
    "category": "开发",
    "state": "auth",
    "description": "LightLLM 审查站点"
  },
  {
    "id": "kairos",
    "name": "Kairos Web",
    "url": "https://39.107.124.47:6990/",
    "category": "研究",
    "state": "degraded",
    "description": "Kairos 主站"
  },
  {
    "id": "kairos-ntfy",
    "name": "Kairos 通知",
    "url": "https://39.107.124.47:8877/",
    "category": "研究",
    "state": "degraded",
    "description": "Kairos NTFY 通知入口"
  },
  {
    "id": "t3code",
    "name": "T3Code",
    "url": "https://39.107.124.47:3333/",
    "category": "开发",
    "state": "degraded",
    "description": "T3Code Web 入口"
  },
  {
    "id": "new-api",
    "name": "New API",
    "url": "http://39.107.124.47:3000/",
    "category": "服务",
    "state": "online",
    "description": "New API 管理与服务入口"
  },
  {
    "id": "horizon",
    "name": "Horizon",
    "url": "http://39.107.124.47:8080/",
    "category": "应用",
    "state": "auth",
    "description": "Horizon 静态站和 AI 对话"
  },
  {
    "id": "legacy-tools",
    "name": "Legacy Tools",
    "url": "http://39.107.124.47:8088/",
    "category": "工具",
    "state": "online",
    "description": "H39 工具入口"
  },
  {
    "id": "techbrief",
    "name": "TechBrief",
    "url": "http://39.107.124.47:9000/",
    "category": "应用",
    "state": "online",
    "description": "TechBrief Web 服务"
  },
  {
    "id": "service-portal",
    "name": "Service Portal",
    "url": "http://39.107.124.47:13888/",
    "category": "工具",
    "state": "online",
    "description": "H39 服务门户"
  },
  {
    "id": "xiaokao",
    "name": "小考",
    "url": "https://39.107.124.47/xiaokao/",
    "category": "应用",
    "state": "auth",
    "description": "小考学习站点"
  },
  {
    "id": "xiaokao-parent",
    "name": "小考家长端",
    "url": "https://39.107.124.47/xiaokao-parent/",
    "category": "应用",
    "state": "auth",
    "description": "小考家长端"
  },
  {
    "id": "human-review",
    "name": "Human Review",
    "url": "https://39.107.124.47/human-review/",
    "category": "工具",
    "state": "degraded",
    "description": "人工审查中继"
  },
  {
    "id": "videos",
    "name": "视频资料",
    "url": "https://39.107.124.47/videos/",
    "category": "资料",
    "state": "online",
    "description": "H39 视频资料目录"
  }
] as const
