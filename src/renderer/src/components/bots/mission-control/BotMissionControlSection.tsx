import type { Bot } from '../../../../../shared/bot-types'
import { BotMissionBrainCard } from './BotMissionBrainCard'
import { BotMissionClonesCard } from './BotMissionClonesCard'
import { BotMissionTimelineCard } from './BotMissionTimelineCard'
import { BotMissionWorkersCard } from './BotMissionWorkersCard'

/** Transparent mission-control overview for a Bot's Home panel: live workers, key timeline, and SOUL/MEMORY state. */
export function BotMissionControlSection({
  bot,
  now,
  offline
}: {
  bot: Bot
  now: number
  offline: boolean
}): React.JSX.Element {
  return (
    <div data-bot-mission-control="" className="flex flex-col gap-2">
      <BotMissionWorkersCard bot={bot} />
      <BotMissionClonesCard bot={bot} offline={offline} />
      <BotMissionTimelineCard bot={bot} now={now} />
      <BotMissionBrainCard bot={bot} offline={offline} />
    </div>
  )
}
