import { useEffect, useMemo, useState } from 'react'
import { Brain, ChevronDown, ChevronRight, FileText, RefreshCw } from 'lucide-react'
import type { Bot } from '../../../../../shared/bot-types'
import type { BotHome } from '../../settings/bots/bot-home-files'
import { openBotHomeFileTab } from '../../settings/bots/bot-home-file-open'
import { useBotHome, useBotHomeFile } from '../../settings/bots/use-bot-home-file'
import { useBotLiveTelemetry } from '../../native-chat/bot-comm/bot-live-telemetry-store'

type ParsedMemoryFact = {
  date: string | null
  text: string
}

function parseMemoryFacts(markdown: string | null): ParsedMemoryFact[] {
  if (!markdown) {
    return []
  }
  const facts: ParsedMemoryFact[] = []
  for (const rawLine of markdown.split('\n')) {
    const line = rawLine.trim()
    if (!line.startsWith('- ')) {
      continue
    }
    const body = line.slice(2).trim()
    if (!body) {
      continue
    }
    const match = body.match(/^(\d{4}-\d{2}-\d{2})\s+(.*)$/)
    if (match) {
      facts.push({ date: match[1] ?? null, text: match[2] ?? body })
    } else {
      facts.push({ date: null, text: body })
    }
  }
  return facts
}

function BotMissionBrainBody({
  bot,
  home,
  offline
}: {
  bot: Bot
  home: BotHome
  offline: boolean
}): React.JSX.Element {
  const memoryFile = useBotHomeFile(home, 'MEMORY.md')
  const { refresh: refreshMemory } = memoryFile
  const telemetry = useBotLiveTelemetry(bot.chatSessionId)
  const memoryTouched = telemetry?.memoryTouchedCount ?? 0
  const [collapsed, setCollapsed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    if (memoryTouched > 0 && !offline) {
      void refreshMemory()
    }
  }, [refreshMemory, memoryTouched, offline])

  const facts = useMemo(() => parseMemoryFacts(memoryFile.disk), [memoryFile.disk])
  const visibleFacts = expanded ? facts.slice(0, 8) : facts.slice(0, 3)

  const handleRefresh = async (): Promise<void> => {
    setRefreshing(true)
    try {
      await memoryFile.refresh()
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <section
      data-bot-mission-brain=""
      className="rounded-lg border border-border/60 bg-muted/20 p-2"
    >
      <div className="flex items-center gap-1.5 px-1 py-0.5">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        >
          <Brain className="size-3.5 shrink-0 text-violet-500" />
          <span className="text-xs font-medium text-foreground">大脑与记忆</span>
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-3xs text-muted-foreground">
            {facts.length} 条
          </span>
          <span className="ml-auto text-muted-foreground">
            {collapsed ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronDown className="size-3.5" />
            )}
          </span>
        </button>
        <button
          type="button"
          disabled={offline || refreshing}
          onClick={() => void handleRefresh()}
          title="刷新记忆"
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground disabled:opacity-40"
        >
          <RefreshCw className={`size-3 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {!collapsed ? (
        <div className="mt-1.5 space-y-2 px-1">
          {visibleFacts.length > 0 ? (
            <ul className="space-y-1.5">
              {visibleFacts.map((fact, idx) => (
                <li
                  key={`${fact.date ?? 'n'}-${idx}`}
                  className="rounded-md border border-border/40 bg-background/50 px-2 py-1.5 text-3xs leading-relaxed text-muted-foreground"
                >
                  {fact.date ? (
                    <span className="mr-1.5 inline-block rounded bg-muted px-1 py-px font-mono text-3xs text-foreground/80">
                      {fact.date}
                    </span>
                  ) : null}
                  <span className="line-clamp-3 break-words text-foreground/90">{fact.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-3xs text-muted-foreground">
              {memoryFile.disk === null ? '读取 MEMORY.md 中…' : 'MEMORY.md 暂无记忆条目'}
            </p>
          )}

          {facts.length > 3 ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="w-full rounded px-2 py-0.5 text-center text-3xs text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
            >
              {expanded ? '收起记忆' : `展开更多（共 ${facts.length} 条）`}
            </button>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <button
              type="button"
              disabled={offline}
              onClick={() => openBotHomeFileTab(bot, home, 'MEMORY.md')}
              className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-0.5 text-3xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
            >
              <FileText className="size-3 text-muted-foreground" />
              MEMORY.md
            </button>
            <button
              type="button"
              disabled={offline}
              onClick={() => openBotHomeFileTab(bot, home, 'SOUL.md')}
              className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-background/60 px-2 py-0.5 text-3xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
            >
              <FileText className="size-3 text-muted-foreground" />
              SOUL.md
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}

export function BotMissionBrainCard({
  bot,
  offline
}: {
  bot: Bot
  offline: boolean
}): React.JSX.Element | null {
  const home = useBotHome(bot)
  if (!home) {
    return null
  }
  return <BotMissionBrainBody bot={bot} home={home} offline={offline} />
}
