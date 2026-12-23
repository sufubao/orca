import { defineMethod } from '../../core'
import { NativeChatSwarmReadParams } from '../../../../../shared/rpc-contract/native-chat/native-chat-swarm-params'
import { readAntigravitySwarmBoard } from '../../../../antigravity/antigravity-swarm-board-reader'
import type { NativeChatSwarmSnapshot } from '../../../../../shared/native-chat/swarm/native-chat-swarm'

export const NATIVE_CHAT_SWARM_METHODS = [
  defineMethod({
    name: 'nativeChat.swarm.read',
    permission: 'workspace',
    share: 'not-shared',
    params: NativeChatSwarmReadParams,
    handler: async (params, { runtime }): Promise<NativeChatSwarmSnapshot> => {
      const rows = runtime.getAgentProviderSessionRows()
      const row = rows.find(
        (entry) =>
          entry.providerSession?.id === params.sessionId ||
          ('orcaSessionId' in entry && entry.orcaSessionId === params.sessionId)
      )
      return readAntigravitySwarmBoard({
        sessionId: params.sessionId,
        providerSessionId: row?.providerSession?.id ?? params.sessionId,
        afterSeq: params.afterSeq
      })
    }
  })
]
