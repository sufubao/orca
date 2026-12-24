import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import CommentMarkdown from '@/components/comment-markdown/CommentMarkdown'
import { cn } from '@/lib/class-names'
import type {
  NativeChatSwarmMember,
  NativeChatSwarmPost
} from '../../../../../shared/native-chat/swarm/native-chat-swarm'
import { NativeChatSubagentStatusIcon } from './NativeChatSubagentStatusIcon'

export function formatSwarmPostTime(time: string | null): string {
  if (!time) {
    return ''
  }
  const date = new Date(time)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function shortModelLabel(model: string): string {
  return model
    .replace(/^Gemini\s+/i, '')
    .replace(/-medium$/i, '-med')
    .replace(/-high$/i, '-hi')
    .replace(/^gemini-/i, '')
    .slice(0, 14)
}

function stateRank(member: NativeChatSwarmMember): number {
  if (member.state === 'working') {
    return 0
  }
  if (member.role === 'coordinator' || member.name === 'coordinator') {
    return 1
  }
  if (member.state === 'failed') {
    return 2
  }
  if (member.state === 'idle' || member.waitSince !== null) {
    return 3
  }
  return 4
}

export function sortSwarmMembers(
  members: readonly NativeChatSwarmMember[]
): NativeChatSwarmMember[] {
  return [...members].sort((a, b) => stateRank(a) - stateRank(b) || a.name.localeCompare(b.name))
}

function memberDotClass(state: NativeChatSwarmMember['state']): string {
  if (state === 'working') {
    return 'bg-status-success shadow-[0_0_6px_var(--status-success)]'
  }
  if (state === 'failed') {
    return 'bg-destructive'
  }
  if (state === 'idle') {
    return 'bg-muted-foreground/50'
  }
  return 'bg-border'
}

export function SwarmMemberChip({
  member,
  active,
  onClick
}: {
  member: NativeChatSwarmMember
  active: boolean
  onClick: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs transition-colors',
        active
          ? 'border-primary/60 bg-primary/15 text-primary'
          : 'border-border/70 bg-background/60 text-chat-foreground hover:border-ring/50 hover:bg-accent/60'
      )}
    >
      <span
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          memberDotClass(member.state),
          member.state === 'working' && 'animate-pulse'
        )}
        aria-hidden
      />
      <span className="max-w-32 truncate font-medium">{member.name}</span>
      {member.waitSince !== null ? (
        <span className="font-mono text-3xs tabular-nums opacity-65">#{member.waitSince}</span>
      ) : null}
    </button>
  )
}

export function SwarmMemberCard({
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
        'flex min-w-0 items-center gap-1.5 rounded-md border px-2 py-1 text-left text-xs transition-colors',
        member.state === 'working'
          ? 'border-status-success/40 bg-status-success/5'
          : isCoordinator
            ? 'border-primary/35 bg-primary/5'
            : 'border-border/60 bg-background/50',
        canOpen
          ? 'cursor-pointer hover:border-ring/50 hover:bg-accent/60'
          : 'cursor-default opacity-90'
      )}
    >
      <NativeChatSubagentStatusIcon state={member.state} />
      <span className="min-w-0 flex-1 truncate font-medium text-chat-foreground-strong">
        {member.name}
      </span>
      {member.model ? (
        <span className="hidden shrink-0 rounded bg-muted/70 px-1 font-mono text-3xs text-muted-foreground xl:inline">
          {shortModelLabel(member.model)}
        </span>
      ) : null}
      {seqLabel ? (
        <span className="shrink-0 font-mono text-3xs tabular-nums text-chat-foreground-faint">
          {seqLabel}
        </span>
      ) : null}
    </button>
  )
}

function kindBadgeClass(kind: string): string {
  const lower = kind.toLowerCase()
  if (lower.includes('done') || lower.includes('pass') || lower.includes('ok')) {
    return 'border-status-success/40 bg-status-success/10 text-status-success'
  }
  if (lower.includes('fail') || lower.includes('error') || lower.includes('block')) {
    return 'border-destructive/40 bg-destructive/10 text-destructive'
  }
  if (lower.includes('warn') || lower.includes('review') || lower.includes('wait')) {
    return 'border-status-warning-text/40 bg-status-warning-text/10 text-status-warning-text'
  }
  return 'border-border/70 bg-muted/50 text-chat-foreground-faint'
}

export function SwarmPostRow({ post }: { post: NativeChatSwarmPost }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const isCoordinator = post.agent === 'coordinator'
  const clock = formatSwarmPostTime(post.time)

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(post.text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    } catch {
      // Ignore clipboard failures.
    }
  }

  return (
    <article
      className={cn(
        'group rounded-lg border bg-background/45 px-3.5 py-2.5 text-xs transition-colors',
        isCoordinator
          ? 'border-border/70 border-l-2 border-l-primary/75 bg-primary/[0.03]'
          : 'border-border/55 hover:border-border/80'
      )}
    >
      <header className="mb-1.5 flex flex-wrap items-center gap-1.5 text-2xs">
        <span className="rounded bg-muted/80 px-1.5 py-0.5 font-mono font-medium tabular-nums text-muted-foreground">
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
          <span
            className={cn(
              'rounded-full border px-1.5 py-px text-3xs font-medium leading-tight',
              kindBadgeClass(post.kind)
            )}
          >
            {post.kind}
          </span>
        ) : null}
        <div className="ml-auto flex items-center gap-1.5">
          {clock ? (
            <span className="font-mono text-3xs tabular-nums text-chat-foreground-faint">
              {clock}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => void handleCopy()}
            title="复制消息"
            aria-label="复制消息"
            className="inline-flex size-5 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
          >
            {copied ? (
              <Check className="size-3 text-status-success" aria-hidden />
            ) : (
              <Copy className="size-3" aria-hidden />
            )}
          </button>
        </div>
      </header>
      <div className="min-w-0 break-words leading-relaxed text-chat-foreground [&_code]:rounded [&_code]:bg-muted/70 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-2xs [&_li]:my-0.5 [&_p]:my-1 [&_ul]:my-1 [&_ul]:pl-4">
        <CommentMarkdown content={post.text} />
      </div>
    </article>
  )
}
