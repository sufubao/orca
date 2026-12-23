import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Network, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type {
  NativeChatSwarmMember,
  NativeChatSwarmPost
} from '../../../../../shared/native-chat/swarm/native-chat-swarm'
import { NativeChatSubagentSheetHost } from './NativeChatSubagentSheetLayer'
import { NativeChatSubagentStatusIcon } from './NativeChatSubagentStatusIcon'
import { openNativeChatSubagent } from './native-chat-open-subagent'
import { useNativeChatSwarm } from './use-native-chat-swarm'

const NO_POSTS: readonly NativeChatSwarmPost[] = []

const SHEET_STYLE: React.CSSProperties = {
  height: 'max(78%, min(100%, calc((400px - 100%) * 1000)))',
  minHeight: 'min(320px, 100%)'
}

function formatPostTime(time: string | null): string {
  if (!time) {
    return ''
  }
  const date = new Date(time)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function renderMentionText(text: string): React.ReactNode[] {
  const parts = text.split(/(@[a-z0-9_-]+)/gi)
  return parts.map((part, index) =>
    /^@[a-z0-9_-]+$/i.test(part) ? (
      <span
        key={index}
        className="rounded bg-primary/12 px-1 py-0.5 font-mono text-2xs font-medium text-primary"
      >
        {part}
      </span>
    ) : (
      <span key={index}>{part}</span>
    )
  )
}

function MemberCard({
  member,
  onOpenWorker
}: {
  member: NativeChatSwarmMember
  onOpenWorker: (conversationId: string) => void
}): React.JSX.Element {
  const isCoordinator = member.role === 'coordinator' || member.name === 'coordinator'
  const canOpen = !isCoordinator && member.conversationId !== null
  const seqLabel =
    member.waitSince !== null
      ? `wait #${member.waitSince}`
      : member.lastReadSeq !== null
        ? `read #${member.lastReadSeq}`
        : null
  return (
    <button
      type="button"
      disabled={!canOpen}
      onClick={() => canOpen && onOpenWorker(member.conversationId!)}
      className={cn(
        'flex min-w-0 items-center gap-1.5 rounded-lg border border-border/70 bg-background/60 px-2 py-1 text-left text-xs transition-colors',
        canOpen
          ? 'cursor-pointer hover:border-ring/50 hover:bg-accent/60'
          : 'cursor-default opacity-90'
      )}
    >
      <NativeChatSubagentStatusIcon state={member.state} />
      <span className="min-w-0 truncate font-medium text-chat-foreground-strong">
        {member.name}
      </span>
      {member.model ? (
        <span className="hidden shrink-0 rounded bg-muted/70 px-1 font-mono text-3xs text-muted-foreground sm:inline">
          {member.model.replace(/^Gemini\s+/i, '').slice(0, 18)}
        </span>
      ) : null}
      {seqLabel ? (
        <span className="ml-auto shrink-0 font-mono text-3xs tabular-nums text-chat-foreground-faint">
          {seqLabel}
        </span>
      ) : null}
    </button>
  )
}

function PostRow({ post }: { post: NativeChatSwarmPost }): React.JSX.Element {
  const isCoordinator = post.agent === 'coordinator'
  const clock = formatPostTime(post.time)
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 px-3 py-2 text-sm">
      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-2xs">
        <span className="rounded bg-muted px-1.5 py-0.5 font-mono font-medium tabular-nums text-muted-foreground">
          #{post.seq}
        </span>
        <span
          className={cn(
            'font-semibold',
            isCoordinator ? 'text-primary' : 'text-chat-foreground-strong'
          )}
        >
          {post.agent}
        </span>
        {post.kind ? (
          <span className="rounded-full border border-border/70 px-1.5 text-3xs text-chat-foreground-faint">
            {post.kind}
          </span>
        ) : null}
        {clock ? (
          <span className="ml-auto font-mono text-3xs tabular-nums text-chat-foreground-faint">
            {clock}
          </span>
        ) : null}
      </div>
      <div className="whitespace-pre-wrap break-words text-xs leading-relaxed text-chat-foreground">
        {renderMentionText(post.text)}
      </div>
    </div>
  )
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
  const [authorFilter, setAuthorFilter] = useState<string>('all')
  const feedEndRef = useRef<HTMLDivElement>(null)
  const { snapshot, refreshing, refresh } = useNativeChatSwarm({
    target,
    sessionId,
    enabled: isVisible && hasWork,
    open
  })
  const posts = snapshot?.exists ? snapshot.posts : NO_POSTS
  const filteredPosts = useMemo(
    () => (authorFilter === 'all' ? posts : posts.filter((post) => post.agent === authorFilter)),
    [authorFilter, posts]
  )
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
    if (open) {
      feedEndRef.current?.scrollIntoView({ block: 'end' })
    }
  }, [open, filteredPosts.length])

  if (!snapshot?.exists) {
    return null
  }
  const workingCount = snapshot.members.filter((m) => m.state === 'working').length
  const authorNames = [...new Set(posts.map((post) => post.agent))]
  const drawer =
    open && host?.element
      ? createPortal(
          <>
            <div
              aria-hidden
              className="absolute inset-0 z-40 bg-black/35 animate-in fade-in-0 duration-150 motion-reduce:animate-none"
              onClick={() => setOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={snapshot.title ?? t('components.native-chat.swarm.title', 'Swarm Board')}
              style={SHEET_STYLE}
              className="absolute inset-x-0 bottom-0 z-40 flex max-h-full flex-col overflow-hidden rounded-t-[14px] border-t border-chat-composer-border bg-chat-sheet shadow-[0_-10px_30px_rgba(0,0,0,0.25)] animate-in slide-in-from-bottom duration-200 motion-reduce:animate-none"
            >
              <div className="flex items-center gap-2 border-b border-border/60 px-4 py-2.5">
                <Network aria-hidden className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 truncate text-sm font-semibold text-chat-foreground-strong">
                  {snapshot.title ?? t('components.native-chat.swarm.title', 'Swarm Board')}
                </span>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-2xs tabular-nums text-muted-foreground">
                  {t('components.native-chat.swarm.memberCount', '{{count}} members', {
                    count: snapshot.members.length
                  })}
                </span>
                {snapshot.latestSeq > 0 ? (
                  <span className="shrink-0 font-mono text-2xs tabular-nums text-chat-foreground-faint">
                    #{snapshot.latestSeq}
                  </span>
                ) : null}
                <div className="ml-auto flex items-center gap-1">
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
              <div className="border-b border-border/50 px-4 py-2">
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {snapshot.members.map((member) => (
                    <MemberCard
                      key={member.name}
                      member={member}
                      onOpenWorker={(id) => {
                        setOpen(false)
                        openNativeChatSubagent(paneKey, id)
                      }}
                    />
                  ))}
                </div>
                {authorNames.length > 1 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {['all', ...authorNames].map((author) => (
                      <button
                        key={author}
                        type="button"
                        onClick={() => setAuthorFilter(author)}
                        className={cn(
                          'rounded-full px-2 py-0.5 text-2xs transition-colors',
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
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3 scrollbar-sleek">
                {filteredPosts.length === 0 ? (
                  <p className="py-8 text-center text-xs text-chat-foreground-faint">
                    {t('components.native-chat.swarm.emptyBoard', 'No board messages yet.')}
                  </p>
                ) : (
                  filteredPosts.map((post) => <PostRow key={post.seq} post={post} />)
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
