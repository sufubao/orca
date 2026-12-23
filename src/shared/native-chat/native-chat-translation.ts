import { getMarkdownFenceRanges } from '../markdown/markdown-fence-scanner'
import { createMarkdownCodeSpanScanner } from '../markdown/markdown-code-span-scanner'
import { NATIVE_CHAT_QUOTED_FILE_REFERENCE } from './input/composer/agent-image-paste'

export const CHAT_TRANSLATION_FAILED = { error: 'failed' } as const
export const CHAT_TRANSLATION_HOST_UPDATE_REQUIRED = { error: 'host-update-required' } as const

export type ChatTranslationLanguage = 'en' | 'zh'
export type ChatTranslationPurpose = 'reply' | 'reasoning'
export type ChatTranslationDisplayMode = 'replace' | 'bilingual'
export type ChatTranslationResult =
  | { text: string }
  | { error: 'not-configured' | 'host-update-required' | 'failed' }
export type ChatTranslationProvider = { baseUrl: string; model: string; hasApiKey: boolean }
export type ChatTranslationModelsResult =
  | { ok: true; models: string[] }
  | { ok: false; error: 'invalid-url' | 'auth' | 'http' | 'network'; status?: number }
export type ChatTranslationTestResult =
  | { ok: true; latencyMs: number; sample: string }
  | {
      ok: false
      error: 'not-configured' | 'invalid-url' | 'auth' | 'http' | 'network'
      status?: number
    }
export type ChatTranslationCacheClearResult = { cleared: number }

export const CHAT_TRANSLATION_SEGMENT_LIMIT = 2400
export const CHAT_TRANSLATION_TEXT_LIMIT = 1_000_000
export const CHAT_TRANSLATION_SETTINGS_ID = 'chat-translation'

const INLINE_SYNTAX = new RegExp(
  [
    /`+/.source,
    /\[(?:[^\]\n]|\\.)+\]\((?:orca-(?:image|paste)|bot(?:-chat)?):[\w.@:/-]+\)/.source,
    /@[^@\n]+ \(Orca agent [^\s)]+\)/.source,
    NATIVE_CHAT_QUOTED_FILE_REFERENCE.source,
    /@[\p{L}\w.@/-]+|(?:https?:\/\/|(?:\.{1,2}|~)?\/|[A-Za-z]:[\\/])[^\s<>`"'()[\]]+|\b[\w.@+-]+(?:[\\/][\w.@+-]+)+/u
      .source
  ].join('|'),
  'gu'
)

export function chatTranslationSpans(text: string): { text: string; protected: boolean }[] {
  const spans: { text: string; protected: boolean }[] = []
  const append = (value: string, protect: boolean): void => {
    if (value) {
      spans.push({ text: value, protected: protect })
    }
  }
  const appendProse = (value: string): void => {
    if (!value) {
      return
    }
    const code = createMarkdownCodeSpanScanner(value)
    const syntax = new RegExp(INLINE_SYNTAX)
    let start = 0
    for (let match = syntax.exec(value); match; match = syntax.exec(value)) {
      if (match[0].startsWith('`')) {
        const end = code.findSpanEnd(match.index)
        if (end === null) {
          continue
        }
        syntax.lastIndex = end
      }
      append(value.slice(start, match.index), false)
      append(value.slice(match.index, syntax.lastIndex), true)
      start = syntax.lastIndex
    }
    append(value.slice(start), false)
  }
  let offset = 0
  for (const [start, end] of getMarkdownFenceRanges(text)) {
    appendProse(text.slice(offset, start))
    append(text.slice(start, end), true)
    offset = end
  }
  appendProse(text.slice(offset))
  return spans
}

export async function translateChatText(
  text: string,
  translate: (segment: string) => Promise<ChatTranslationResult>,
  signal: AbortSignal,
  onProgress: (completed: number, total: number) => void
): Promise<ChatTranslationResult> {
  if (text.length > CHAT_TRANSLATION_TEXT_LIMIT) {
    return { error: 'failed' }
  }
  const segments: { text: string; translate: boolean }[] = []
  let pending = ''
  const append = (value: string, translate: boolean): void => {
    if (value) {
      segments.push({ text: value, translate: translate && /\p{L}/u.test(value) })
    }
  }
  const flush = (): void => {
    append(pending, true)
    pending = ''
  }
  for (const span of chatTranslationSpans(text)) {
    if (span.protected) {
      if (span.text.includes('\n') || span.text.length > CHAT_TRANSLATION_SEGMENT_LIMIT) {
        flush()
        append(span.text, false)
      } else {
        if (pending.length + span.text.length > CHAT_TRANSLATION_SEGMENT_LIMIT) {
          flush()
        }
        pending += span.text
      }
      continue
    }
    let remaining = span.text
    while (pending.length + remaining.length > CHAT_TRANSLATION_SEGMENT_LIMIT) {
      const room = CHAT_TRANSLATION_SEGMENT_LIMIT - pending.length
      const window = remaining.slice(0, room)
      const boundary = [/\n[ \t]*\n/g, /\n/g, /[。！？.!?]\s*/gu, /\s+/g]
        .map((pattern) => [...window.matchAll(pattern)].at(-1))
        .find((match) => match && match.index >= room / 2)
      let end = boundary ? boundary.index + boundary[0].length : room
      if (/[\uD800-\uDBFF]/.test(remaining.charAt(end - 1))) {
        end--
      }
      pending += remaining.slice(0, end)
      remaining = remaining.slice(end)
      flush()
    }
    pending += remaining
  }
  flush()

  const total = segments.filter((segment) => segment.translate).length
  let completed = 0
  const result: string[] = []
  for (const segment of segments) {
    signal.throwIfAborted()
    if (!segment.translate) {
      result.push(segment.text)
      continue
    }
    const leading = segment.text.match(/^\s*/u)![0]
    const trailing = segment.text.match(/\s*$/u)![0]
    const translated = await translate(segment.text.trim())
    signal.throwIfAborted()
    if ('error' in translated) {
      return translated
    }
    result.push(leading + translated.text.trim() + trailing)
    onProgress(++completed, total)
  }
  return { text: result.join('') }
}
