import { useAppStoreKey } from '@/store/use-app-store-keys'
import { useTranslate } from '@/i18n/use-translate'
import type { AgentType } from '../../../../../shared/agent-status/contracts/agent-status-types'
import type {
  ProviderRateLimits,
  RateLimitState
} from '../../../../../shared/agent-usage/rate-limits/rate-limit-types'
import type { NativeChatContextUsageSummary } from '../../../../../shared/native-chat/native-chat-context-usage-summary'

const FIVE_HOUR_WINDOW_MINUTES = 300

function providerLimitsForAgent(
  rateLimits: RateLimitState,
  agent: AgentType | undefined
): ProviderRateLimits | null {
  switch (agent) {
    case 'claude':
      return rateLimits.claude
    case 'codex':
      return rateLimits.codex
    case 'antigravity':
      return rateLimits.antigravity
    case 'gemini':
      return rateLimits.gemini
    case 'kimi':
      return rateLimits.kimi
    case 'grok':
      return rateLimits.grok
    case 'cursor':
      return rateLimits.cursor
    case 'copilot':
      return rateLimits.copilot
    case 'opencode':
      return rateLimits.opencodeGo
    case 'zcode':
      return rateLimits.zcode
    case 'muse':
      return rateLimits.muse
    case 'deepseek':
      return rateLimits.deepseek
    default:
      return null
  }
}

function fiveHourUsedPercent(limits: ProviderRateLimits | null): number | null {
  if (!limits || limits.status !== 'ok') {
    return null
  }
  if (limits.session && limits.session.windowMinutes === FIVE_HOUR_WINDOW_MINUTES) {
    return limits.session.usedPercent
  }
  const bucket = limits.buckets?.find((entry) => entry.windowMinutes === FIVE_HOUR_WINDOW_MINUTES)
  return bucket ? bucket.usedPercent : null
}

export type ComposerTelemetryPart = { key: string; label: string; title: string }

export function useNativeChatComposerTelemetryParts({
  agent,
  contextUsage
}: {
  agent?: AgentType
  contextUsage?: NativeChatContextUsageSummary | null
}): ComposerTelemetryPart[] {
  const t = useTranslate()
  const usageDisplay = useAppStoreKey('usagePercentageDisplay')
  const usedPercent = useAppStoreKey('rateLimits', (rateLimits) =>
    fiveHourUsedPercent(providerLimitsForAgent(rateLimits, agent))
  )

  const parts: ComposerTelemetryPart[] = []

  if (usedPercent !== null && Number.isFinite(usedPercent)) {
    const clamped = Math.min(100, Math.max(0, usedPercent))
    const value = Math.round(usageDisplay === 'remaining' ? 100 - clamped : clamped)
    parts.push({
      key: '5h',
      label: `5h ${value}%`,
      title:
        usageDisplay === 'remaining'
          ? t(
              'components.native-chat.telemetry.fiveHourRemaining',
              '5h quota remaining: {{percent}}%',
              { percent: value }
            )
          : t('components.native-chat.telemetry.fiveHourUsed', '5h quota used: {{percent}}%', {
              percent: value
            })
    })
  }

  if (
    contextUsage?.outputTokensPerSecond !== undefined &&
    Number.isFinite(contextUsage.outputTokensPerSecond)
  ) {
    const speed = contextUsage.outputTokensPerSecond.toFixed(1)
    parts.push({
      key: 'speed',
      label: `${speed} tok/s`,
      title: t(
        'components.native-chat.telemetry.speed',
        'Average output speed from the last completed turn: {{speed}} tok/s',
        { speed }
      )
    })
  }

  if (contextUsage?.cacheHitRate !== undefined && Number.isFinite(contextUsage.cacheHitRate)) {
    const rate = contextUsage.cacheHitRate.toFixed(1)
    parts.push({
      key: 'cache',
      label: `Cache ${rate}%`,
      title: t(
        'components.native-chat.telemetry.cache',
        'Prompt cache hit rate from the latest response: {{rate}}%',
        { rate }
      )
    })
  }

  return parts
}

/** Compact inline telemetry beside the context ring; omits any metric without real data. */
export function NativeChatComposerTelemetry({
  parts
}: {
  parts: readonly ComposerTelemetryPart[]
}): React.JSX.Element | null {
  if (parts.length === 0) {
    return null
  }
  return (
    <div
      data-native-chat-composer-telemetry
      className="flex shrink-0 items-center gap-1.5 text-2xs tabular-nums text-chat-foreground-faint"
    >
      {parts.map((part, index) => (
        <span key={part.key} title={part.title} className="inline-flex items-center gap-1.5">
          {index > 0 ? (
            <span aria-hidden className="opacity-50">
              ·
            </span>
          ) : null}
          <span className="whitespace-nowrap">{part.label}</span>
        </span>
      ))}
    </div>
  )
}
