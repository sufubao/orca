const COMPLETIONS_PATH = '/chat/completions'
const MODELS_PATH = '/models'

export function normalizeTranslationBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('Use an HTTP or HTTPS base URL without credentials, a query or a fragment.')
  }
  url.pathname = url.pathname.replace(/\/+$/, '')
  return url
}

export function translationCompletionsUrl(baseUrl: string): string {
  const url = normalizeTranslationBaseUrl(baseUrl)
  if (!url.pathname.endsWith(COMPLETIONS_PATH)) {
    url.pathname += COMPLETIONS_PATH
  }
  return url.href
}

export function translationModelsUrl(baseUrl: string): string {
  const url = normalizeTranslationBaseUrl(baseUrl)
  if (url.pathname.endsWith(COMPLETIONS_PATH)) {
    url.pathname = url.pathname.slice(0, -COMPLETIONS_PATH.length)
  }
  if (!url.pathname.endsWith(MODELS_PATH)) {
    url.pathname += MODELS_PATH
  }
  return url.href
}

// Hint reasoning-capable models to skip chain-of-thought so translation stays fast and avoids truncation.
export function buildNoThinkingParams(
  model: string,
  baseUrl: string
): Record<string, unknown> | null {
  const m = model.trim().toLowerCase()
  if (!m) {
    return null
  }
  const isOllama = /:11434(?:\/|$)/.test(baseUrl)
  if (/(?:^|[/:])glm-5(?:\.\d+)?(?:[-_.]|$)/i.test(m)) {
    return { reasoning_effort: 'low' }
  }
  if (/qwen3|qwq|qwen/i.test(m)) {
    return {
      enable_thinking: false,
      chat_template_kwargs: { enable_thinking: false },
      ...(isOllama ? { reasoning_effort: 'none' } : {})
    }
  }
  if (/glm|zhipu|deepseek|doubao|kimi|moonshot/i.test(m)) {
    return { thinking: { type: 'disabled' } }
  }
  if (/^(?:o[134](?:[-_.]|$)|gpt-5)/i.test(m) || /reasoning/i.test(m)) {
    return { reasoning_effort: 'low' }
  }
  if (isOllama && /r1|think|nemotron/i.test(m)) {
    return { reasoning_effort: 'none' }
  }
  return null
}

export function stripLeadingThinkTags(text: string): string {
  const cleaned = text.replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, '').trim()
  return cleaned || text.trim()
}
