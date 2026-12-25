import { getRuntimePathBasename } from '../../file-access/cross-platform-path'
import { firstMarkdownPlainLine } from '../../markdown/markdown-plain-line'
import { sliceAtCodeUnitLimit } from '../../text/surrogate-safe-text-slice'
import { extractString } from '../../text/trimmed-string'

const OPENING_SCAN_LIMIT = 1_000
const STRUCTURE_LINE = /^\s*(?:`{3,}|~{3,}|<|\||(?:[-*_]\s*){3,}$)/

function shortId(value: string): string {
  const base = getRuntimePathBasename(value) || value
  return base.length > 12 ? `${base.slice(0, 8)}…` : base
}

function firstTextField(input: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = extractString(input[key])
    if (value) {
      return firstMarkdownPlainLine(sliceAtCodeUnitLimit(value, OPENING_SCAN_LIMIT), {
        skipLine: STRUCTURE_LINE
      })
    }
  }
  return null
}

function swarmSinceTarget(prefix: 'wait' | 'read') {
  return (input: Record<string, unknown>): string => {
    const since = input.since ?? input.after ?? input.cursor
    return typeof since === 'number' && Number.isFinite(since) ? `${prefix} (#${since})` : prefix
  }
}

export const ANTIGRAVITY_AGENT_TARGETS: ReadonlyMap<
  string,
  (input: Record<string, unknown>) => string | null
> = new Map([
  [
    'invoke_subagent',
    (input) =>
      extractString(input.Role) ??
      extractString(input.TypeName) ??
      firstTextField(input, ['Prompt'])
  ],
  ['define_subagent', (input) => extractString(input.Name) ?? extractString(input.Description)],
  [
    'manage_subagents',
    (input) => {
      const action = extractString(input.Action)
      const count = Array.isArray(input.ConversationIds) ? input.ConversationIds.length : 0
      return action && count > 0 ? `${action} (${count})` : action
    }
  ],
  [
    'send_message',
    (input) => {
      const recipient = extractString(input.Recipient)
      const preview = firstTextField(input, ['Message'])
      if (recipient && preview) {
        return `→ ${shortId(recipient)}: ${preview}`
      }
      return recipient ? `→ ${shortId(recipient)}` : preview
    }
  ],
  [
    'swarm',
    (input) => {
      const action = extractString(input.action)
      if (!action) {
        return null
      }
      const name = extractString(input.name)
      if (action === 'title') {
        const title = extractString(input.title)
        return title ? `title: ${title}` : 'title'
      }
      if (action === 'model' && name) {
        const model = extractString(input.model)
        return model ? `model ${name} → ${model}` : `model ${name}`
      }
      if (name) {
        return `${action} ${name}`
      }
      if (action === 'add' && Array.isArray(input.tasks) && input.tasks.length > 0) {
        return `add (${input.tasks.length})`
      }
      return action
    }
  ],
  ['swarm_wait', swarmSinceTarget('wait')],
  ['swarm_read', swarmSinceTarget('read')],
  ['swarm_post', (input) => firstTextField(input, ['text', 'message', 'body', 'content'])],
  [
    'run_workflow',
    (input) => {
      const desc = extractString(input.Description) ?? extractString(input.description)
      if (desc) {
        return desc
      }
      const scriptPath = extractString(input.ScriptPath)
      return scriptPath ? getRuntimePathBasename(scriptPath) || scriptPath : null
    }
  ]
])

export const ANTIGRAVITY_AGENT_TASK_ROWS: readonly [
  string,
  {
    running: 'subagent'
    completed: 'subagent'
    target: (input: Record<string, unknown>) => string | null
  }
][] = [...ANTIGRAVITY_AGENT_TARGETS.entries()].map(([name, target]) => [
  name,
  { running: 'subagent', completed: 'subagent', target }
])
