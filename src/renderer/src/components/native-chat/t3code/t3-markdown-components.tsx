import { cn } from '@/lib/class-names'
import type { CommentMarkdownExtension } from '../../comment-markdown/CommentMarkdown'
import { markdownNodeDirection } from '../../comment-markdown/markdown-text-direction'

/**
 * Editorial T3 Code markdown components: replaces Orca's boxed spreadsheet table wrapper
 * with a borderless hairline table and softens blockquotes/dividers at the component level.
 */
export const T3_MARKDOWN_COMPONENTS: Partial<CommentMarkdownExtension['components']> = {
  table: ({ node, children }) => (
    <div className="my-4 max-w-full overflow-x-auto">
      <table
        dir={markdownNodeDirection(node)}
        className="w-full min-w-full border-collapse text-xs tabular-nums"
      >
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => <thead>{children}</thead>,
  tbody: ({ children }) => <tbody>{children}</tbody>,
  tr: ({ children }) => (
    <tr className="border-b border-[var(--t3-hairline)] last:border-b-0">{children}</tr>
  ),
  th: ({ node, style, colSpan, rowSpan, children }) => (
    <th
      dir={markdownNodeDirection(node)}
      style={style}
      colSpan={colSpan}
      rowSpan={rowSpan}
      className={cn(
        'border-b border-[var(--t3-hairline-strong)] px-3.5 py-2.5 text-start font-semibold text-[var(--chat-foreground-strong)] first:ps-0 last:pe-0'
      )}
    >
      {children}
    </th>
  ),
  td: ({ node, style, colSpan, rowSpan, children }) => (
    <td
      dir={markdownNodeDirection(node)}
      style={style}
      colSpan={colSpan}
      rowSpan={rowSpan}
      className="px-3.5 py-2.5 text-start align-top text-[var(--chat-source-foreground)] first:ps-0 last:pe-0"
    >
      {children}
    </td>
  ),
  blockquote: ({ node, children }) => (
    <blockquote
      dir={markdownNodeDirection(node)}
      className="my-3 border-s-2 border-[var(--t3-hairline-strong)] ps-3.5 text-[var(--chat-foreground-muted)]"
    >
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-5 border-0 border-t border-[var(--t3-hairline)]" />
}
