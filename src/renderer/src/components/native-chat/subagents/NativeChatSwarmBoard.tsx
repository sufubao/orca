import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Loader2,
  Maximize2,
  Minimize2,
  Network,
  RefreshCw,
  Search,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { NativeChatSwarmPost } from '../../../../../shared/native-chat/swarm/native-chat-swarm'
import { NativeChatSubagentSheetHost } from './NativeChatSubagentSheetLayer'
import { openNativeChatSubagent } from './native-chat-open-subagent'
import { useNativeChatSwarm } from './use-native-chat-swarm'
import {
  sortSwarmMembers,
  SwarmMemberCard,
  SwarmMemberChip,
  SwarmPostRow
} from './NativeChatSwarmBoardParts'

const NO_POSTS: readonly NativeChatSwarmPost[] = []

function sheetStyle(expanded: boolean): React.CSSProperties {
  const height = expanded ? '94%' : '82%'
  return {
    height: `max(${height}, min(100%, calc((420px - 100%) * 1000)))`,
    minHeight: 'min(360px, 100%)'
  }
}

export function NativeChatSwarmBoard({
  sessionId,
  target,
  paneKey,
  isVisible,
  hasWork
}: {
  sessionId: string
  target: RuntimeClientTarget
  paneKey: string
  isVisible: boolean
  hasWork: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const host = useContext(NativeChatSubagentSheetHost)
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [membersExpanded, setMembersExpanded] = useState(false)
  const [newestFirst, setNewestFirst] = useState(true)
  const [authorFilter, setAuthorFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const feedTopRef = useRef<HTMLDivElement>(null)
  const feedEndRef = useRef<HTMLDivElement>(null)
  const { snapshot, refreshing, refresh } = useNativeChatSwarm({
    target,
    sessionId,
    enabled: isVisible && hasWork,
    open
  })

  const posts = snapshot?.exists ? snapshot.posts : NO_POSTS
  const sortedMembers = useMemo(
    () => (snapshot?.exists ? sortSwarmMembers(snapshot.members) : []),
    [snapshot]
  )
  const filteredPosts = useMemo(() => {
    const q = query.trim().toLocaleLowerCase()
    const matched = posts.filter((post) => {
      if (authorFilter !== 'all' && post.agent !== authorFilter) {
        return false
      }
      if (!q) {
        return true
      }
      return (
        post.text.toLocaleLowerCase().includes(q) ||
        post.agent.toLocaleLowerCase().includes(q) ||
        (post.kind ?? '').toLocaleLowerCase().includes(q) ||
        `#${post.seq}`.includes(q)
      )
    })
    return newestFirst ? matched.toReversed() : matched
  }, [authorFilter, newestFirst, posts, query])

  useEffect(() => {
    if (!open) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }
    if (newestFirst) {
      feedTopRef.current?.scrollIntoView({ block: 'start' })
    } else {
      feedEndRef.current?.scrollIntoView({ block: 'end' })
    }
  }, [open, newestFirst, authorFilter, filteredPosts.length])

  if (!snapshot?.exists) {
    return null
  }
  const workingCount = snapshot.members.filter((m) => m.state === 'working').length
  const authorNames = [...new Set(posts.map((post) => post.agent))]
  const showMembersGrid = membersExpanded || snapshot.members.length <= 4

  const drawer =
    open && host?.element
      ? createPortal(
          <>
            <div
              aria-hidden
              className="absolute inset-0 z-40 bg-black/40 animate-in fade-in-0 duration-150 motion-reduce:animate-none"
              onClick={() => setOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={snapshot.title ?? t('components.native-chat.swarm.title', 'Swarm Board')}
              style={sheetStyle(expanded)}
              className="absolute inset-x-0 bottom-0 z-40 flex max-h-full flex-col overflow-hidden rounded-t-[14px] border-t border-chat-composer-border bg-chat-sheet shadow-[0_-12px_36px_rgba(0,0,0,0.3)] animate-in slide-in-from-bottom duration-200 motion-reduce:animate-none"
            >
              <div className="flex shrink-0 items-center gap-2 border-b border-border/60 px-4 py-2">
                <Network aria-hidden className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 truncate text-sm font-semibold text-chat-foreground-strong">
                  {snapshot.title ?? t('components.native-chat.swarm.title', 'Swarm Board')}
                </span>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-2xs tabular-nums text-muted-foreground">
                  {t('components.native-chat.swarm.memberCount', '{{count}} members', {
                    count: snapshot.members.length
                  })}
                </span>
                {workingCount > 0 ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-success/15 px-2 py-0.5 text-2xs font-medium tabular-nums text-status-success">
                    <span className="size-1.5 rounded-full bg-status-success animate-pulse" />
                    {workingCount} 工作中
                  </span>
                ) : null}
                {snapshot.latestSeq > 0 ? (
                  <span className="shrink-0 font-mono text-2xs tabular-nums text-chat-foreground-faint">
                    #{snapshot.latestSeq}
                  </span>
                ) : null}
                <div className="ml-auto flex items-center gap-0.5">
                  {snapshot.members.length > 4 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 gap-1 px-2 text-2xs text-muted-foreground"
                      onClick={() => setMembersExpanded((prev) => !prev)}
                    >
                      {membersExpanded ? (
                        <ChevronUp className="size-3" aria-hidden />
                      ) : (
                        <ChevronDown className="size-3" aria-hidden />
                      )}
                      {membersExpanded ? '收起成员' : '展开成员'}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    title={expanded ? '恢复高度' : '放大看板'}
                    aria-label={expanded ? '恢复高度' : '放大看板'}
                    onClick={() => setExpanded((prev) => !prev)}
                  >
                    {expanded ? (
                      <Minimize2 className="size-3.5" aria-hidden />
                    ) : (
                      <Maximize2 className="size-3.5" aria-hidden />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('components.native-chat.swarm.refresh', 'Refresh board')}
                    onClick={refresh}
                  >
                    {refreshing ? (
                      <Loader2 className="size-3.5 motion-safe:animate-spin" />
                    ) : (
                      <RefreshCw className="size-3.5" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('common.close', 'Close')}
                    onClick={() => setOpen(false)}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="shrink-0 space-y-2 border-b border-border/50 px-4 py-2">
                {showMembersGrid ? (
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                    {sortedMembers.map((member) => (
                      <SwarmMemberCard
                        key={member.name}
                        member={member}
                        onOpenWorker={(id) => {
                          setOpen(false)
                          openNativeChatSubagent(paneKey, id)
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="scrollbar-sleek flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {sortedMembers.map((member) => (
                      <SwarmMemberChip
                        key={member.name}
                        member={member}
                        active={authorFilter === member.name}
                        onClick={() =>
                          setAuthorFilter((curr) => (curr === member.name ? 'all' : member.name))
                        }
                      />
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-44 flex-1">
                    <Search
                      className="pointer-events-none absolute left-2 top-1/2 size-3 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <Input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="搜索消息、@成员、#序号…"
                      className="h-7 pl-7 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1 px-2 text-2xs"
                    onClick={() => setNewestFirst((prev) => !prev)}
                  >
                    <ArrowDownUp className="size-3" aria-hidden />
                    {newestFirst ? '最新在前' : '最早在前'}
                  </Button>
                  {authorFilter !== 'all' || query ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-2xs text-muted-foreground"
                      onClick={() => {
                        setAuthorFilter('all')
                        setQuery('')
                      }}
                    >
                      清除筛选
                    </Button>
                  ) : null}
                  <span className="text-2xs tabular-nums text-chat-foreground-faint">
                    {filteredPosts.length} / {posts.length}
                  </span>
                </div>

                {authorNames.length > 1 && showMembersGrid ? (
                  <div className="scrollbar-sleek flex items-center gap-1 overflow-x-auto pb-0.5">
                    {['all', ...authorNames].map((author) => (
                      <button
                        key={author}
                        type="button"
                        onClick={() => setAuthorFilter(author)}
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-2xs transition-colors',
                          authorFilter === author
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted/70 text-muted-foreground hover:bg-accent hover:text-foreground'
                        )}
                      >
                        {author === 'all' ? t('common.all', 'All') : author}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="scrollbar-sleek min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
                <div ref={feedTopRef} />
                {filteredPosts.length === 0 ? (
                  <p className="py-12 text-center text-xs text-chat-foreground-faint">
                    {t('components.native-chat.swarm.emptyBoard', 'No board messages yet.')}
                  </p>
                ) : (
                  filteredPosts.map((post) => <SwarmPostRow key={post.seq} post={post} />)
                )}
                <div ref={feedEndRef} />
              </div>
            </div>
          </>,
          host.element
        )
      : null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-chat-sheet/95 px-2.5 text-xs font-medium text-chat-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-expanded={open}
      >
        <Network aria-hidden className="size-3.5 text-primary" />
        <span>{t('components.native-chat.swarm.button', 'Swarm')}</span>
        {workingCount > 0 ? (
          <span className="rounded-full bg-primary/15 px-1.5 text-3xs font-semibold tabular-nums text-primary">
            {workingCount}
          </span>
        ) : null}
        {snapshot.latestSeq > 0 ? (
          <span className="font-mono text-3xs tabular-nums text-chat-foreground-faint">
            #{snapshot.latestSeq}
          </span>
        ) : null}
      </button>
      {drawer}
    </>
  )
}
