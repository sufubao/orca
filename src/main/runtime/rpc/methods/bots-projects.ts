import {
  BotProjectCreateParams,
  BotProjectDissolveParams,
  BotProjectDissolvePreviewParams,
  BotProjectReopenParams,
  BotProjectSyncFromMainParams,
  BotProjectUpdateMetaParams,
  BotProjectsListParams
} from '../../../../shared/rpc-contract/bot-project-params'
import {
  createProjectRoom,
  dissolveProjectRoom,
  listProjectRooms,
  previewProjectRoomDissolve,
  reopenProjectRoom,
  syncProjectRoomFromMain,
  updateProjectRoomMeta
} from '../../../bots/project-rooms/project-room-service'
import { assertBotGroupOwner } from './bot-groups'
import { defineMethod, notShared, type RpcContext } from '../core'

function shouldOpenTabOnHost(
  context: Pick<RpcContext, 'caller'>,
  requested: boolean | undefined
): boolean {
  return requested ?? context.caller?.kind === 'paired-device'
}

export const BOT_PROJECT_METHODS = [
  defineMethod({
    name: 'bots.projects.list',
    ...notShared('workspace'),
    params: BotProjectsListParams,
    handler: async (params, { runtime }) => ({
      projects: await listProjectRooms(runtime, {
        includeArchived: params?.includeArchived
      })
    })
  }),
  defineMethod({
    name: 'bots.projects.create',
    ...notShared('workspace'),
    params: BotProjectCreateParams,
    handler: async (params, context) => {
      assertBotGroupOwner(context)
      return createProjectRoom(context.runtime, params, {
        openTab: shouldOpenTabOnHost(context, params.openTab)
      })
    }
  }),
  defineMethod({
    name: 'bots.projects.updateMeta',
    ...notShared('workspace'),
    params: BotProjectUpdateMetaParams,
    handler: async (params, context) => {
      assertBotGroupOwner(context)
      return { project: await updateProjectRoomMeta(context.runtime, params) }
    }
  }),
  defineMethod({
    name: 'bots.projects.syncFromMain',
    ...notShared('workspace'),
    params: BotProjectSyncFromMainParams,
    handler: async (params, context) => {
      assertBotGroupOwner(context)
      return { results: await syncProjectRoomFromMain(context.runtime, params) }
    }
  }),
  defineMethod({
    name: 'bots.projects.dissolvePreview',
    ...notShared('workspace'),
    params: BotProjectDissolvePreviewParams,
    handler: async (params, context) => {
      assertBotGroupOwner(context)
      return { preview: await previewProjectRoomDissolve(context.runtime, params.groupId) }
    }
  }),
  defineMethod({
    name: 'bots.projects.dissolve',
    ...notShared('workspace'),
    params: BotProjectDissolveParams,
    handler: async (params, context) => {
      assertBotGroupOwner(context)
      return dissolveProjectRoom(context.runtime, params)
    }
  }),
  defineMethod({
    name: 'bots.projects.reopen',
    ...notShared('workspace'),
    params: BotProjectReopenParams,
    handler: async (params, context) => {
      assertBotGroupOwner(context)
      return reopenProjectRoom(context.runtime, params, {
        openTab: shouldOpenTabOnHost(context, params.openTab)
      })
    }
  })
]
