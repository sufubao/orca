import { Bell, CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/class-names'
import type { BotOwnerReportItem } from '../../../../../shared/bots/bot-owner-report'
import { NativeChatMarkdown } from '../markdown/NativeChatMarkdown'

const LEVEL_META = {
  attention: {
    label: '需关注',
    icon: Bell,
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    accentClass: 'border-l-amber-400/70'
  },
  done: {
    label: '已完成',
    icon: CheckCircle2,
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    accentClass: 'border-l-emerald-400/70'
  },
  info: {
    label: '主动汇报',
    icon: Info,
    badgeClass: 'border-border/70 bg-muted/40 text-chat-foreground-muted',
    accentClass: 'border-l-border'
  }
} as const

export function NativeChatBotOwnerReportCard({
  report
}: {
  report: BotOwnerReportItem
}): React.JSX.Element {
  const meta = LEVEL_META[report.level]
  const Icon = meta.icon
  return (
    <article
      data-bot-owner-report={report.reportId}
      data-bot-owner-report-level={report.level}
      className={cn(
        'min-w-0 space-y-2 rounded-[10px] border border-border/60 border-l-2 bg-chat-composer-surface/75 px-3.5 py-2.5',
        meta.accentClass
      )}
    >
      <header className="flex min-w-0 items-center gap-2 text-xs">
        <span className="truncate font-semibold text-chat-foreground-strong">{report.botName}</span>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-3xs font-medium leading-none',
            meta.badgeClass
          )}
        >
          <Icon className="size-2.5 shrink-0" aria-hidden="true" />
          <span>{meta.label}</span>
        </span>
      </header>
      {report.title ? (
        <h3 className="text-sm font-medium leading-snug text-chat-foreground-strong">
          {report.title}
        </h3>
      ) : null}
      <div className="min-w-0 text-sm text-chat-foreground">
        <NativeChatMarkdown content={report.text} />
      </div>
    </article>
  )
}
