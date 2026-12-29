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
import { defineMethod, InvalidArgumentError, notShared, type RpcContext } from '../core'

/** Allows desktop, paired devices, and local host bots/CLI (e.g. CEO orchestrator) to manage project rooms. */
function assertProjectRoomCaller(context: Pick<RpcContext, 'caller'>): void {
  const kind = context.caller?.kind
  if (kind === 'desktop' || kind === 'paired-device' || kind === 'local-cli') {
    return
  }
  throw new Error('Project room orchestration requires the host owner or a local bot caller.')
}

function isLocalBotCaller(context: Pick<RpcContext, 'caller'>): boolean {
  return context.caller?.kind === 'local-cli'
}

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
      assertProjectRoomCaller(context)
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
      assertProjectRoomCaller(context)
      return { project: await updateProjectRoomMeta(context.runtime, params) }
    }
  }),
  defineMethod({
    name: 'bots.projects.syncFromMain',
    ...notShared('workspace'),
    params: BotProjectSyncFromMainParams,
    handler: async (params, context) => {
      assertProjectRoomCaller(context)
      return { results: await syncProjectRoomFromMain(context.runtime, params) }
    }
  }),
  defineMethod({
    name: 'bots.projects.dissolvePreview',
    ...notShared('workspace'),
    params: BotProjectDissolvePreviewParams,
    handler: async (params, context) => {
      assertProjectRoomCaller(context)
      return { preview: await previewProjectRoomDissolve(context.runtime, params.groupId) }
    }
  }),
  defineMethod({
    name: 'bots.projects.dissolve',
    ...notShared('workspace'),
    params: BotProjectDissolveParams,
    handler: async (params, context) => {
      assertProjectRoomCaller(context)
      if (isLocalBotCaller(context)) {
        if (params.mode === 'delete') {
          throw new InvalidArgumentError(
            'Bots may archive project rooms, but permanent deletion requires the human owner.'
          )
        }
        if (params.decisions.some((decision) => decision.allowProtected === true)) {
          throw new InvalidArgumentError(
            'Merging protected brain files (SOUL.md / skills / panels) requires human owner approval in Orca.'
          )
        }
      }
      return dissolveProjectRoom(context.runtime, params)
    }
  }),
  defineMethod({
    name: 'bots.projects.reopen',
    ...notShared('workspace'),
    params: BotProjectReopenParams,
    handler: async (params, context) => {
      assertProjectRoomCaller(context)
      return reopenProjectRoom(context.runtime, params, {
        openTab: shouldOpenTabOnHost(context, params.openTab)
      })
    }
  })
]
