import { useMemo } from 'react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import {
  isToolCallBlock,
  isToolResultBlock,
  type NativeChatBlock,
  type NativeChatToolResultBlock
} from '../../../../../../shared/native-chat/native-chat-types'
import {
  NativeChatCommandMetadata,
  NativeChatSearchResults,
  NativeChatToolName
} from './NativeChatToolAnnotations'
import { NativeChatToolIcon } from './NativeChatToolIcon'
import { NativeChatToolFileTarget } from './NativeChatToolFileTarget'
import { NativeChatDiffView } from '../diffs/NativeChatDiffView'
import { NativeChatHighlightedCode } from '../../markdown/code/NativeChatHighlightedCode'
import { truncateToolDetail } from '../../../../../../shared/native-chat/tools/native-chat-tool-summary'
import { useNativeChatCommandFind } from '../../viewport/find/use-native-chat-command-find'
import { NativeChatCopyButton } from '../../messages/actions/NativeChatCopyButton'
import { nativeChatToolRowVerb } from './native-chat-tool-line-label'
import { NATIVE_CHAT_TOOL_ACTIVITY_COPY } from '../../../../../../shared/native-chat/tools/native-chat-tool-activity'
import { nativeChatToolLineView } from '../../../../../../shared/native-chat/tools/native-chat-tool-line-view'
import type { NativeChatWebSearchResult } from '../../../../../../shared/native-chat/tools/native-chat-tool-identity'
import {
  diffFromText,
  diffFromToolCall
} from '../../../../../../shared/native-chat/tools/native-chat-diff'
import { NativeChatExpandable } from '../../messages/disclosure/NativeChatExpandable'
import { useNativeChatDisclosure } from '../../messages/disclosure/native-chat-disclosure-store'
import { NativeChatTimelineRightSlot } from '../../messages/events/native-chat-timeline-row'
import { NativeChatToolOutput } from './NativeChatToolOutput'

const TARGET_CLASS =
  'min-w-0 truncate text-chat-foreground transition-colors group-hover/tool-line:text-chat-foreground-strong'

/** Mount detail separately so collapsed rows do no diff work. */
function ToolLineDetail({
  block,
  body,
  fullCommand,
  commandLanguage,
  results
}: {
  block: NativeChatBlock
  body: NativeChatToolResultBlock | undefined
  fullCommand: string | null
  commandLanguage: string | null
  results: NativeChatWebSearchResult[]
}): React.JSX.Element {
  const diff = isToolCallBlock(block)
    ? diffFromToolCall(block.name, block.input)
    : isToolResultBlock(block)
      ? diffFromText(block.output)
      : null
  return (
    <div className="ml-5 space-y-1.5 py-1">
      {results.length > 0 ? <NativeChatSearchResults results={results} /> : null}
      {diff ? <NativeChatDiffView lines={diff} /> : null}
      {!diff && fullCommand ? (
        <div className="overflow-hidden rounded-lg border border-chat-code-border bg-chat-code-surface">
          <div className="flex items-center justify-between gap-2 border-b border-chat-code-border/70 px-2.5 py-1 text-2xs text-chat-foreground-faint">
            <span className="font-medium uppercase tracking-wide">
              {commandLanguage ?? 'command'}
            </span>
            <NativeChatCopyButton text={fullCommand} className="size-5" />
          </div>
          <pre
            data-native-chat-code-content
            className="max-h-64 overflow-auto whitespace-pre-wrap break-words p-2.5 font-mono text-chat-code text-chat-foreground scrollbar-sleek"
          >
            {commandLanguage ? (
              <NativeChatHighlightedCode code={fullCommand} language={commandLanguage} />
            ) : (
              fullCommand
            )}
          </pre>
        </div>
      ) : null}
      {body ? <NativeChatToolOutput body={body} /> : null}
    </div>
  )
}

/** A tool sentence with its output behind its own remembered disclosure. */
export function NativeChatToolLine({
  block,
  result,
  disclosureKey,
  defaultOpen = false
}: {
  block: NativeChatBlock
  /** Pair output with its call instead of adding a separate Result row. */
  result?: NativeChatToolResultBlock
  /** Identity this line's open state is remembered under while it is unmounted. */
  disclosureKey?: string
  defaultOpen?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const { open: expanded, setOpen: setExpanded } = useNativeChatDisclosure(
    disclosureKey,
    defaultOpen
  )

  const view = useMemo(
    () =>
      isToolCallBlock(block) || isToolResultBlock(block)
        ? nativeChatToolLineView(block, result)
        : null,
    [block, result]
  )
  const command = view?.label?.fullCommand ?? null
  const words = view?.label?.target ?? null
  const found = useNativeChatCommandFind(
    words,
    expanded && view?.label?.commandDetail ? words : command
  )
  const isCall = isToolCallBlock(block)
  if (!view) {
    return null
  }
  const name = isCall
    ? block.name
    : t('components.native-chat.tool.result', NATIVE_CHAT_TOOL_ACTIVITY_COPY.result)
  const { label: sharedLabel, body, resultPreview, failed, results, hasDetail } = view
  const label = sharedLabel && {
    ...sharedLabel,
    verb: sharedLabel.verb === null ? null : nativeChatToolRowVerb(sharedLabel.verb, t)
  }
  // A call opens to its output; its arguments are the row's own words, bar a shortened command.
  const fullCommand = label?.commandDetail ?? null
  const commandAlone =
    label?.command === true && (label.verb !== null || label.described) && label.target.length > 0

  return (
    <div>
      <button
        type="button"
        onClick={() => hasDetail && setExpanded(!expanded)}
        className={cn(
          'group/tool-line group/timeline-row -mx-1.5 flex min-h-6.5 w-[calc(100%+0.75rem)] items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left font-sans text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
          hasDetail ? 'cursor-pointer hover:bg-accent/50' : 'cursor-default',
          failed && 'bg-destructive/8 hover:bg-destructive/12'
        )}
        aria-expanded={hasDetail ? expanded : undefined}
        // Hover text, which screen readers read after the row's words.
        title={command === null ? undefined : truncateToolDetail(command)}
      >
        {isCall ? (
          <NativeChatToolIcon
            mcpIdentity={block.mcpIdentity}
            rowWord={name}
            input={block.input}
            className={failed ? 'text-destructive' : 'text-chat-foreground-faint'}
          />
        ) : (
          /* Translated result labels identify no tool category; reserve an empty slot for alignment. */
          <span aria-hidden className="size-3.5 shrink-0" />
        )}
        <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
          {label?.verb && label.verb !== name ? <span className="sr-only">{name} </span> : null}
          {commandAlone ? (
            // The run's header already says these ran; the row is the command itself, or what it was for.
            label?.described ? null : (
              <span className="sr-only">{label?.verb} </span>
            )
          ) : (
            <span
              className={cn(
                'transition-colors',
                failed
                  ? 'text-destructive'
                  : 'text-chat-foreground-faint group-hover/tool-line:text-chat-foreground',
                label?.verb ? 'shrink-0' : 'min-w-0 truncate'
              )}
            >
              {label?.verb ??
                (isCall ? (
                  <NativeChatToolName name={name} mcpIdentity={block.mcpIdentity} />
                ) : (
                  name
                ))}
            </span>
          )}
          {label?.filePath ? (
            <NativeChatToolFileTarget
              path={label.filePath}
              label={label.target}
              className={TARGET_CLASS}
            />
          ) : (label?.target ?? resultPreview) ? (
            <span
              dir={command === null ? undefined : 'auto'}
              className={cn(
                TARGET_CLASS,
                failed && 'text-destructive/90',
                (found !== null || (expanded && command !== null && fullCommand === null)) &&
                  'whitespace-normal break-words'
              )}
              title={command === null ? (label?.title ?? resultPreview) : undefined}
            >
              {found ?? label?.target ?? resultPreview}
            </span>
          ) : null}
          {isCall ? <NativeChatCommandMetadata block={block} /> : null}
        </span>
        {failed ? (
          <span className="shrink-0 rounded bg-destructive/15 px-1.5 py-0.5 text-2xs font-medium leading-none text-destructive">
            {t('components.native-chat.tool.failedBadge', 'Failed')}
          </span>
        ) : null}
        {hasDetail ? (
          <NativeChatTimelineRightSlot kind="chevron" open={expanded} className="ms-0 size-3.5" />
        ) : null}
      </button>
      {hasDetail ? (
        <NativeChatExpandable open={expanded}>
          <ToolLineDetail
            block={block}
            body={body}
            fullCommand={fullCommand}
            commandLanguage={label?.commandLanguage ?? null}
            results={results}
          />
        </NativeChatExpandable>
      ) : null}
    </div>
  )
}
