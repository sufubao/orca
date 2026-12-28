import type { ActionEvent } from '@openuidev/react-lang'

const OPENUI_FENCE_LANGUAGES = new Set(['openui', 'openui-lang', 'openui_lang'])

export function isOpenUiFenceLanguage(language: string | undefined): boolean {
  if (!language) {
    return false
  }
  return OPENUI_FENCE_LANGUAGES.has(language.trim().toLowerCase())
}

export function resolveSafeOpenUiUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') {
    return null
  }
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return null
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null
  } catch {
    return null
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function unwrapFormValue(entry: unknown): unknown {
  if (isPlainRecord(entry) && 'value' in entry && 'componentType' in entry) {
    return entry.value
  }
  return entry
}

function collectFormValues(
  formState: Record<string, unknown> | undefined,
  formName: string | undefined
): Record<string, unknown> | null {
  if (!formState) {
    return null
  }
  const source =
    formName && isPlainRecord(formState[formName])
      ? (formState[formName] as Record<string, unknown>)
      : formState
  const normalized: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(source)) {
    if (key.startsWith('$')) {
      continue
    }
    const unwrapped = unwrapFormValue(raw)
    if (isPlainRecord(unwrapped)) {
      const nested: Record<string, unknown> = {}
      for (const [nestedKey, nestedRaw] of Object.entries(unwrapped)) {
        const nestedVal = unwrapFormValue(nestedRaw)
        if (nestedVal !== undefined && nestedVal !== '') {
          nested[nestedKey] = nestedVal
        }
      }
      if (Object.keys(nested).length > 0) {
        normalized[key] = nested
      }
    } else if (unwrapped !== undefined && unwrapped !== '') {
      normalized[key] = unwrapped
    }
  }
  return Object.keys(normalized).length > 0 ? normalized : null
}

function formatValueInline(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  return JSON.stringify(value)
}

export function formatOpenUiActionPrompt(event: ActionEvent): string {
  const headline = event.humanFriendlyMessage?.trim() || event.type
  const lines: string[] = [headline]
  const values = collectFormValues(event.formState, event.formName)
  if (values) {
    lines.push('')
    for (const [key, value] of Object.entries(values)) {
      lines.push(`- ${key}: ${formatValueInline(value)}`)
    }
  }
  const context = event.params?.context
  if (context !== undefined && context !== null && context !== '') {
    lines.push('')
    lines.push(
      typeof context === 'string'
        ? context
        : `\`\`\`json\n${JSON.stringify(context, null, 2)}\n\`\`\``
    )
  }
  return lines.join('\n')
}
