import { rm } from 'node:fs/promises'
import {
  hasProtectedBrainFiles,
  type BotCloneMergeResult
} from '../../../shared/bots/bot-clone-types'
import {
  assertConfinedClonePath,
  BOT_CLONE_BRANCH_PREFIX,
  listChangedFilesBetween,
  pathExists,
  readCloneRegistry,
  runGit,
  sanitizeCloneId,
  sanitizeCommitSha,
  writeCloneRegistry
} from './bot-brain-git-io'

async function cleanupCloneWorktreeAndBranch(
  homeDir: string,
  cloneId: string,
  forceDeleteBranch: boolean
): Promise<void> {
  const branch = `${BOT_CLONE_BRANCH_PREFIX}${cloneId}`
  const worktreePath = assertConfinedClonePath(homeDir, cloneId)
  if (await pathExists(worktreePath)) {
    await runGit(homeDir, ['worktree', 'remove', '--force', worktreePath]).catch(async () => {
      await rm(worktreePath, { recursive: true, force: true })
    })
  }
  await runGit(homeDir, ['worktree', 'prune']).catch(() => undefined)
  await runGit(homeDir, ['branch', forceDeleteBranch ? '-D' : '-d', branch]).catch(async () => {
    if (!forceDeleteBranch) {
      await runGit(homeDir, ['branch', '-D', branch]).catch(() => undefined)
    }
  })
  const registry = await readCloneRegistry(homeDir)
  if (cloneId in registry) {
    delete registry[cloneId]
    await writeCloneRegistry(homeDir, registry)
  }
}

export async function mergeBotClone(
  homeDir: string,
  rawCloneId: string,
  options: { allowProtected?: boolean; cleanupWorktree?: boolean } = {}
): Promise<BotCloneMergeResult> {
  const cloneId = sanitizeCloneId(rawCloneId)
  if (!cloneId) {
    throw new Error(`Invalid cloneId: ${rawCloneId}`)
  }
  const branch = `${BOT_CLONE_BRANCH_PREFIX}${cloneId}`
  const changedFiles = await listChangedFilesBetween(homeDir, 'main', branch)
  if (hasProtectedBrainFiles(changedFiles) && options.allowProtected !== true) {
    return {
      merged: false,
      blockedByProtected: true,
      mergeCommit: null,
      cleanedUp: false,
      changedFiles
    }
  }

  let mergeCommit: string | null = null
  if (changedFiles.length > 0) {
    try {
      await runGit(homeDir, [
        'merge',
        '--no-ff',
        branch,
        '-m',
        `learn(${cloneId}): merge specialist clone learnings`
      ])
      mergeCommit = (await runGit(homeDir, ['rev-parse', 'HEAD'])).trim()
    } catch (error) {
      await runGit(homeDir, ['merge', '--abort']).catch(() => undefined)
      throw new Error(
        `Git merge conflict merging ${branch} into main: ${error instanceof Error ? error.message : String(error)}`
      )
    }
  }

  let cleanedUp = false
  if (options.cleanupWorktree !== false) {
    await cleanupCloneWorktreeAndBranch(homeDir, cloneId, false)
    cleanedUp = true
  }

  return {
    merged: true,
    blockedByProtected: false,
    mergeCommit,
    cleanedUp,
    changedFiles
  }
}

export async function discardBotClone(homeDir: string, rawCloneId: string): Promise<void> {
  const cloneId = sanitizeCloneId(rawCloneId)
  if (!cloneId) {
    throw new Error(`Invalid cloneId: ${rawCloneId}`)
  }
  await cleanupCloneWorktreeAndBranch(homeDir, cloneId, true)
}

export async function revertBotBrainCommit(homeDir: string, rawSha: string): Promise<string> {
  const sha = sanitizeCommitSha(rawSha)
  if (!sha) {
    throw new Error(`Invalid commit SHA: ${rawSha}`)
  }
  const parentsLine = (await runGit(homeDir, ['rev-list', '--parents', '-n', '1', sha])).trim()
  const isMergeCommit = parentsLine.split(/\s+/).length > 2
  const args = isMergeCommit
    ? ['revert', '-m', '1', '--no-edit', sha]
    : ['revert', '--no-edit', sha]
  try {
    await runGit(homeDir, args)
    return (await runGit(homeDir, ['rev-parse', 'HEAD'])).trim()
  } catch (error) {
    await runGit(homeDir, ['revert', '--abort']).catch(() => undefined)
    throw new Error(
      `Git revert failed for ${sha}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}
