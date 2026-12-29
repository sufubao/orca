import { randomUUID } from 'node:crypto'
import { OWNER_ACTS_FOR } from '../../../../shared/bots/bot-acts-for'
import {
  BotBrainDiffParams,
  BotBrainDiscardParams,
  BotBrainInitParams,
  BotBrainMergeParams,
  BotBrainRevertParams,
  BotBrainStatusParams,
  BotCloneSpawnParams
} from '../../../../shared/rpc-contract/bot-clone-params'
import {
  createBotCloneWorktree,
  discardBotClone,
  getBotBrainStatus,
  initBotBrainRepo,
  inspectBotCloneDiff,
  mergeBotClone,
  revertBotBrainCommit,
  setCloneSessionId
} from '../../../bots/clones/bot-brain-git'
import { botOnAgent, startBotSession } from '../../../bots/bot-chat-session'
import { botHomeFolder } from '../../../bots/bot-home'
import { defineMethod, InvalidArgumentError, notShared } from '../core'
import type { OrcaRuntimeService } from '../../orca-runtime'
import type { Bot } from '../../../../shared/bot-types'

function requireBot(runtime: OrcaRuntimeService, botId: string): Bot {
  runtime.bots.assertEnabled()
  const bot = runtime.bots.list().find((entry) => entry.id === botId)
  if (!bot) {
    throw new InvalidArgumentError(`Bot not found: ${botId}`)
  }
  return bot
}

function buildCloneDirective(options: {
  botName: string
  cloneId: string
  branch: string
  worktreePath: string
  baseCommit: string
  task: string
}): string {
  return [
    `[专项分身启动 · ${options.botName} / ${options.cloneId}]`,
    `你现在是「${options.botName}」复制出的独立并发专项分身（Git 分支 \`${options.branch}\`，继承自 \`main@${options.baseCommit.slice(0, 7)}\`）。`,
    `你的独立大脑快照目录是：\`${options.worktreePath}\`（包含完整 SOUL.md、MEMORY.md、memory/ 与 skills/）。`,
    '',
    '### 本次专项任务',
    options.task,
    '',
    '### 分身执行与经验回流铁律',
    `1. 先阅读 \`${options.worktreePath}/SOUL.md\` 与 \`MEMORY.md\`，严格按本体专业标准和技能独立完成任务。`,
    `2. 严禁直接修改父级本体目录里的 SOUL.md / MEMORY.md。`,
    `3. 任务完成时，如果沉淀了可复用的新经验、踩坑规律、基线数据或技能改进，请写入 \`${options.worktreePath}\` 内对应文件，并在该目录执行：`,
    `   \`git -C "${options.worktreePath}" add -A && git -C "${options.worktreePath}" commit -m "learn(${options.cloneId}): <一句话总结>"\``,
    '4. 纯 MEMORY.md / memory/* 提交可自动合并回本体 main；SOUL.md / skills / panels 改动会进入主人 Git Diff 审核门禁。'
  ].join('\n')
}

export const BOT_CLONE_METHODS = [
  defineMethod({
    name: 'bots.brain.status',
    ...notShared('workspace'),
    params: BotBrainStatusParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      return { status: await getBotBrainStatus(botHomeFolder(bot)) }
    }
  }),
  defineMethod({
    name: 'bots.brain.init',
    ...notShared('workspace'),
    params: BotBrainInitParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      return { status: await initBotBrainRepo(botHomeFolder(bot), bot.name) }
    }
  }),
  defineMethod({
    name: 'bots.brain.diff',
    ...notShared('workspace'),
    params: BotBrainDiffParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      return { diff: await inspectBotCloneDiff(botHomeFolder(bot), params.cloneId) }
    }
  }),
  defineMethod({
    name: 'bots.brain.merge',
    ...notShared('workspace'),
    params: BotBrainMergeParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      const result = await mergeBotClone(botHomeFolder(bot), params.cloneId, {
        allowProtected: params.allowProtected,
        cleanupWorktree: params.cleanupWorktree
      })
      return { result }
    }
  }),
  defineMethod({
    name: 'bots.brain.discard',
    ...notShared('workspace'),
    params: BotBrainDiscardParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      await discardBotClone(botHomeFolder(bot), params.cloneId)
      return { discarded: true }
    }
  }),
  defineMethod({
    name: 'bots.brain.revert',
    ...notShared('workspace'),
    params: BotBrainRevertParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      const revertCommit = await revertBotBrainCommit(botHomeFolder(bot), params.sha)
      return { revertCommit }
    }
  }),
  defineMethod({
    name: 'bots.clones.spawn',
    ...notShared('workspace'),
    params: BotCloneSpawnParams,
    handler: async (params, { runtime }) => {
      const bot = requireBot(runtime, params.botId)
      const homeDir = botHomeFolder(bot)
      const onAgent = botOnAgent(bot, params.agent)
      const { clone } = await createBotCloneWorktree(homeDir, {
        botName: bot.name,
        task: params.task,
        cloneName: params.cloneName,
        agent: onAgent.agent
      })

      let sessionId: string | null = null
      if (params.startSession !== false) {
        const shortTitle =
          params.task.length > 28 ? `${params.task.slice(0, 28).trim()}…` : params.task
        sessionId = await startBotSession(runtime, onAgent, {
          actsFor: { actsFor: [...OWNER_ACTS_FOR] },
          hostLaunchDirectory: clone.worktreePath,
          userConversationName: `分身 · ${shortTitle}`,
          message: {
            clientMessageId: randomUUID(),
            text: buildCloneDirective({
              botName: bot.name,
              cloneId: clone.cloneId,
              branch: clone.branch,
              worktreePath: clone.worktreePath,
              baseCommit: clone.baseCommit,
              task: params.task
            })
          }
        })
        await setCloneSessionId(homeDir, clone.cloneId, sessionId)
      }

      return {
        clone: { ...clone, sessionId },
        sessionId
      }
    }
  })
]
