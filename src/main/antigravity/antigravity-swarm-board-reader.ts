import { readdir, readFile, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import { lazyZodSchema } from '../../shared/schema/lazy-zod-schema'
import type { NativeChatSubagentState } from '../../shared/native-chat/native-chat-types'
import type {
  NativeChatSwarmMember,
  NativeChatSwarmPost,
  NativeChatSwarmSnapshot
} from '../../shared/native-chat/swarm/native-chat-swarm'
import { ANTIGRAVITY_ACP_HOME } from '../../shared/agent-session/lifecycle/provider-handles/antigravity-session-origin'
import { getProfileUserDataPath } from '../orca-profiles/profile-storage-paths'
import { antigravitySessionSlotDir } from './antigravity-session-store'
import { isSafeAntigravityConversationId } from './antigravity-brain-paths'

const MAX_META_BYTES = 256 * 1024
const MAX_BOARD_BYTES = 1024 * 1024
const MAX_POSTS_RETURNED = 200

const swarmMetaSchema = lazyZodSchema(() =>
  z.looseObject({
    swarm_id: z.string().optional(),
    backend: z.string().optional(),
    created_at: z.string().optional()
  })
)

const rawMemberSchema = lazyZodSchema(() =>
  z.looseObject({
    conversation_id: z.string().optional(),
    role: z.string().optional(),
    desired_state: z.string().optional(),
    phase: z.string().optional(),
    wake_mode: z.string().optional(),
    workspace_mode: z.string().optional(),
    wait_since: z.number().optional(),
    last_read_seq: z.number().optional(),
    killed: z.boolean().optional(),
    model: z.string().optional(),
    applied_model: z.string().optional(),
    desired_model: z.string().optional()
  })
)

const membersFileSchema = lazyZodSchema(() =>
  z.looseObject({
    title: z.string().optional(),
    members: z.record(z.string(), rawMemberSchema).optional()
  })
)

const boardPostSchema = lazyZodSchema(() =>
  z.looseObject({
    seq: z.number(),
    agent: z.string(),
    text: z.string(),
    time: z.string().optional(),
    kind: z.string().optional()
  })
)

function deriveMemberState(raw: z.infer<typeof rawMemberSchema>): NativeChatSubagentState {
  const phase = (raw.phase ?? '').toUpperCase()
  const desired = (raw.desired_state ?? '').toUpperCase()
  const wakeMode = (raw.wake_mode ?? '').toLowerCase()
  if (
    raw.killed === true ||
    phase === 'KILLED' ||
    desired === 'KILLED' ||
    phase === 'STOPPED' ||
    desired === 'STOPPED'
  ) {
    return 'stopped'
  }
  return wakeMode === 'mentions' ||
    wakeMode === 'anything' ||
    wakeMode === 'all' ||
    wakeMode === 'any'
    ? 'idle'
    : 'working'
}

function memberSortRank(member: NativeChatSwarmMember): number {
  if (member.role === 'coordinator' || member.name === 'coordinator') {
    return 0
  }
  return member.state === 'working' ? 1 : member.state === 'idle' ? 2 : 3
}

async function readJsonFile(path: string): Promise<unknown | null> {
  try {
    const info = await stat(path)
    if (!info.isFile() || info.size > MAX_META_BYTES) {
      return null
    }
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return null
  }
}

async function readBoardPosts(
  boardPath: string,
  afterSeq: number | undefined
): Promise<{
  posts: NativeChatSwarmPost[]
  latestSeq: number
  totalPosts: number
  hasMore: boolean
}> {
  let raw = ''
  try {
    const info = await stat(boardPath)
    if (!info.isFile()) {
      return { posts: [], latestSeq: 0, totalPosts: 0, hasMore: false }
    }
    const text = await readFile(boardPath, 'utf8')
    raw = text.length > MAX_BOARD_BYTES ? text.slice(-MAX_BOARD_BYTES) : text
  } catch {
    return { posts: [], latestSeq: 0, totalPosts: 0, hasMore: false }
  }
  const all: NativeChatSwarmPost[] = []
  let latestSeq = 0
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) {
      continue
    }
    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(trimmed)
    } catch {
      continue
    }
    const parsed = boardPostSchema.safeParse(parsedJson)
    if (!parsed.success) {
      continue
    }
    const entry = parsed.data
    latestSeq = Math.max(latestSeq, entry.seq)
    if (afterSeq !== undefined && entry.seq <= afterSeq) {
      continue
    }
    all.push({
      seq: entry.seq,
      agent: entry.agent,
      text: entry.text,
      time: entry.time ?? null,
      kind: entry.kind ?? null
    })
  }
  const hasMore = all.length > MAX_POSTS_RETURNED
  return {
    posts: hasMore ? all.slice(-MAX_POSTS_RETURNED) : all,
    latestSeq,
    totalPosts: all.length,
    hasMore
  }
}

async function resolveSwarmDir(
  sessionId: string,
  providerSessionId: string,
  accountHomePath: string | null
): Promise<string | null> {
  const candidates: string[] = []
  const slotDir = antigravitySessionSlotDir(getProfileUserDataPath(), sessionId)
  if (isSafeAntigravityConversationId(providerSessionId)) {
    const push = (root: string, appDir: string) =>
      candidates.push(join(root, appDir, 'brain', providerSessionId, '.system_generated', 'swarm'))
    candidates.push(join(slotDir, 'brain', providerSessionId, '.system_generated', 'swarm'))
    if (accountHomePath) {
      push(accountHomePath, ANTIGRAVITY_ACP_HOME)
      push(accountHomePath, 'antigravity-cli')
    }
    const geminiDir = join(homedir(), '.gemini')
    push(geminiDir, 'antigravity')
    push(geminiDir, 'antigravity-cli')
  }
  for (const dir of new Set(candidates)) {
    const info = await stat(join(dir, 'members.json')).catch(() => null)
    if (info?.isFile()) {
      return dir
    }
  }
  // Structured sessions keep their single conversation under agy-sessions/<sessionId>/brain/.
  const brainDir = join(slotDir, 'brain')
  const entries = await readdir(brainDir, { withFileTypes: true }).catch(() => [])
  let newest: { dir: string; mtimeMs: number } | null = null
  for (const entry of entries) {
    if (!entry.isDirectory() || !isSafeAntigravityConversationId(entry.name)) {
      continue
    }
    const swarmDir = join(brainDir, entry.name, '.system_generated', 'swarm')
    const info = await stat(join(swarmDir, 'members.json')).catch(() => null)
    if (info?.isFile() && (!newest || info.mtimeMs > newest.mtimeMs)) {
      newest = { dir: swarmDir, mtimeMs: info.mtimeMs }
    }
  }
  return newest?.dir ?? null
}

/** Read an Antigravity session's live Swarm metadata, members and board posts; Electron-free for orcad. */
export async function readAntigravitySwarmBoard({
  sessionId,
  providerSessionId,
  accountHomePath,
  afterSeq
}: {
  sessionId: string
  providerSessionId: string | null | undefined
  accountHomePath?: string | null
  afterSeq?: number
}): Promise<NativeChatSwarmSnapshot> {
  if (!providerSessionId) {
    return { exists: false }
  }
  const swarmDir = await resolveSwarmDir(sessionId, providerSessionId, accountHomePath ?? null)
  if (!swarmDir) {
    return { exists: false }
  }
  const [metaRaw, membersRaw, board] = await Promise.all([
    readJsonFile(join(swarmDir, 'swarm.json')),
    readJsonFile(join(swarmDir, 'members.json')),
    readBoardPosts(join(swarmDir, 'board.jsonl'), afterSeq)
  ])
  const meta = swarmMetaSchema.safeParse(metaRaw)
  const membersParsed = membersFileSchema.safeParse(membersRaw)
  if (!membersParsed.success) {
    return { exists: false }
  }
  const members: NativeChatSwarmMember[] = Object.entries(membersParsed.data.members ?? {}).map(
    ([name, raw]) => ({
      name,
      conversationId: raw.conversation_id?.trim() || null,
      role: raw.role?.trim() || (name === 'coordinator' ? 'coordinator' : 'worker'),
      model: (raw.applied_model || raw.model || raw.desired_model || '').trim() || null,
      state: deriveMemberState(raw),
      phase: raw.phase?.trim() || null,
      wakeMode: raw.wake_mode?.trim() || null,
      workspaceMode: raw.workspace_mode?.trim() || null,
      waitSince: typeof raw.wait_since === 'number' ? raw.wait_since : null,
      lastReadSeq: typeof raw.last_read_seq === 'number' ? raw.last_read_seq : null,
      killed: raw.killed === true
    })
  )
  members.sort((a, b) => memberSortRank(a) - memberSortRank(b) || a.name.localeCompare(b.name))
  return {
    exists: true,
    title: membersParsed.data.title?.trim() || null,
    swarmId: meta.success ? (meta.data.swarm_id?.trim() ?? null) : null,
    backend: meta.success ? (meta.data.backend?.trim() ?? null) : null,
    createdAt: meta.success ? (meta.data.created_at?.trim() ?? null) : null,
    members,
    posts: board.posts,
    latestSeq: board.latestSeq,
    totalPosts: board.totalPosts,
    hasMore: board.hasMore
  }
}
