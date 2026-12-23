import type { NativeChatSubagentState } from '../native-chat-types'

export type NativeChatSwarmMember = {
  name: string
  conversationId: string | null
  role: string
  model: string | null
  state: NativeChatSubagentState
  phase: string | null
  wakeMode: string | null
  workspaceMode: string | null
  waitSince: number | null
  lastReadSeq: number | null
  killed: boolean
}

export type NativeChatSwarmPost = {
  seq: number
  agent: string
  text: string
  time: string | null
  kind: string | null
}

export type NativeChatSwarmSnapshot =
  | { exists: false }
  | {
      exists: true
      title: string | null
      swarmId: string | null
      backend: string | null
      createdAt: string | null
      members: NativeChatSwarmMember[]
      posts: NativeChatSwarmPost[]
      latestSeq: number
      totalPosts: number
      hasMore: boolean
    }
