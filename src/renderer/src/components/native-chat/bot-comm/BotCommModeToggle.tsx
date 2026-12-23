import { TerminalSquare } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { Bot } from '../../../../../shared/bot-types'
import { openBotSession } from '../../bots/bot-session-open'
import { setBotHomeViewMode, useBotHomeViewMode } from './bot-comm-mode-store'

/** Segmented toggle separating a Bot's clean human communication layer from its execution trace,
 *  with a direct button to inspect the Bot's isolated background `workSessionId` when present. */
export function BotCommModeToggle({ bot }: { bot?: Bot | null }): React.JSX.Element {
  const t = useTranslate()
  const mode = useBotHomeViewMode()
  const workSessionId = bot?.workSessionId ?? null
  return (
    <div
      className="mr-1.5 inline-flex shrink-0 flex-nowrap items-center gap-1 whitespace-nowrap"
      onClick={(event) => event.stopPropagation()}
    >
      <div
        role="tablist"
        aria-label={t('bots.comm.viewMode', 'Bot chat view')}
        className="inline-flex shrink-0 flex-nowrap items-center rounded-md border border-border/60 bg-muted/40 p-0.5 text-2xs leading-none whitespace-nowrap"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'comm'}
          onClick={() => setBotHomeViewMode('comm')}
          className={cn(
            'shrink-0 whitespace-nowrap rounded-[5px] px-2 py-0.5 font-medium transition-colors',
            mode === 'comm'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t('bots.comm.tab', '沟通')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'trace'}
          onClick={() => setBotHomeViewMode('trace')}
          className={cn(
            'shrink-0 whitespace-nowrap rounded-[5px] px-2 py-0.5 font-medium transition-colors',
            mode === 'trace'
              ? 'bg-background text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {t('bots.comm.traceTab', '执行日志')}
        </button>
      </div>
      {bot && workSessionId ? (
        <button
          type="button"
          onClick={() => openBotSession(bot, workSessionId)}
          title={t('bots.comm.openWorkSession', 'Open isolated background work session')}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-border/60 bg-muted/30 px-2 py-0.5 text-2xs font-medium leading-none text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <TerminalSquare className="size-3 shrink-0" />
          <span>{t('bots.comm.workSession', '工作会话')}</span>
        </button>
      ) : null}
    </div>
  )
}
