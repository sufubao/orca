import { folderWorkspaceKey } from '../../shared/workspace/identity/workspace-scope'
import { botHomeActsFor } from '../../shared/bots/bot-home-of'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import { botHomeOfChat } from './bot-conversation-acts-for'
import {
  closeReplacedBotChat,
  dropReplacedChatMail,
  handOverReplacedBotChatRuns,
  isBotSessionThreadLinked
} from './bot-chat-replacement'
import { showBotSessionTab, syncBotSessionTabSnapshot } from './bot-session-tab-show'
import { requireStructuredHost } from './bot-structured-host'
import { botChatSessions, startBotSession } from './bot-chat-session'
import { createRuntimeBotWorkHooks } from './bot-work-session'

export function buildRuntimeBotChats(runtime: OrcaRuntimeService) {
  return botChatSessions({
    bots: runtime.bots,
    host: () => requireStructuredHost(runtime),
    moveRunChat: (run, from, to) => runtime.moveAutomationRunChat(run, from, to),
    createChat: async (bot, sessionId, of) => {
      await startBotSession(runtime, bot, {
        sessionId,
        actsFor: { actsFor: botHomeActsFor(bot, of) }
      })
    },
    workHooks: createRuntimeBotWorkHooks(runtime, (bot, sessionId) =>
      startBotSession(runtime, bot, {
        sessionId,
        background: true,
        actsFor: { actsFor: botHomeActsFor(bot, 'owner') },
        userConversationName: 'Work'
      })
    ),
    showTab: (bot, sessionId) => showBotSessionTab(runtime, bot, sessionId),
    isTabActive: (bot, sessionId) =>
      runtime.isActiveStructuredAgentSessionTab(
        folderWorkspaceKey(bot.folderWorkspaceId),
        sessionId
      ),
    activateTab: async (bot, sessionId) => {
      await showBotSessionTab(runtime, bot, sessionId, { activate: true })
      runtime.focusLaunchedChatInHostWindow(folderWorkspaceKey(bot.folderWorkspaceId), sessionId, {
        inPlace: true
      })
    },
    syncVisibleTab: (host, bot, sessionId) =>
      syncBotSessionTabSnapshot(runtime, host, bot, sessionId),
    closeChat: (sessionId) => closeReplacedBotChat(runtime, sessionId),
    handOverRuns: (bot, of, replaced, next) =>
      handOverReplacedBotChatRuns(runtime, bot, replaced, next, of),
    dropUnreadMail: (bot, replaced) => dropReplacedChatMail(runtime, bot.id, replaced),
    isThreadLinked: (sessionId) => isBotSessionThreadLinked(runtime, sessionId),
    homeOfChat: (bot, sessionId) => botHomeOfChat(runtime, bot, sessionId)
  })
}
