import { defineFixture } from '../../../component-fixtures/component-fixture'
import { BotCommLiveCapsule } from '../../native-chat/bot-comm/BotCommLiveCapsule'
import type { BotLiveTelemetry } from '../../native-chat/bot-comm/bot-live-telemetry-store'

const LIVE_TELEMETRY: BotLiveTelemetry = {
  sessionId: 'fixture-ceo',
  working: true,
  activeToolCount: 14,
  activeReasoningCount: 9,
  activePeerCount: 2,
  currentAction: {
    tool: 'Bash',
    detail: 'orca orchestration worker-start --branch sufubao/wp-plugin-core',
    state: 'running'
  },
  latestTurnHasAssistantProse: false,
  latestTurnStopped: false,
  memoryTouchedCount: 1,
  recentEvents: [
    {
      id: 'e1',
      kind: 'worker',
      title: '派发后台 Worker',
      detail: 'wp-plugin-core · WP 6.2+ 安全回滚插件核心',
      timestamp: Date.now() - 45_000
    },
    {
      id: 'e2',
      kind: 'memory',
      title: '更新记忆/规则',
      detail: 'MEMORY.md（新增零线上算力成本红线）',
      timestamp: Date.now() - 120_000
    },
    {
      id: 'e3',
      kind: 'peer',
      title: '跨 Bot 协作消息',
      detail: '发消息给 碳基生命-CTO：复核插件安全权限边界',
      timestamp: Date.now() - 240_000
    }
  ]
}

const STOPPED_TELEMETRY: BotLiveTelemetry = {
  ...LIVE_TELEMETRY,
  sessionId: 'fixture-cto',
  working: false,
  activeToolCount: 113,
  activeReasoningCount: 77,
  activePeerCount: 0,
  latestTurnHasAssistantProse: false,
  latestTurnStopped: true
}

export const botCommCapsules = defineFixture({
  width: 720,
  render: () => (
    <div className="space-y-4 bg-chat-canvas p-5 text-chat-foreground">
      <BotCommLiveCapsule telemetry={LIVE_TELEMETRY} isBotChat />
      <BotCommLiveCapsule telemetry={STOPPED_TELEMETRY} isBotChat />
    </div>
  )
})
