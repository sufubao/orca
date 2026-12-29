import {
  classifyBotBrainPath,
  hasProtectedBrainFiles,
  type BotBrainChangedFile
} from '../../../shared/bots/bot-clone-types'
import {
  sanitizeProjectSlug,
  type ProjectCloneDissolveDecision,
  type ProjectCloneDissolveOutcome,
  type ProjectCloneDissolvePreviewItem,
  type ProjectCloneSyncResult,
  type ProjectMemberCloneBinding,
  type ProjectMemberCloneLiveStatus
} from '../../../shared/bots/project-rooms/project-room-types'
import {
  createBotCloneWorktree,
  discardBotClone,
  inspectBotCloneDiff,
  mergeBotClone
} from '../clones/bot-brain-git'
import {
  commitAllIfDirty,
  listChangedFilesBetween,
  pathExists,
  runGit
} from '../clones/bot-brain-git-io'

async function listWorktreeDirtyFiles(worktreePath: string): Promise<string[]> {
  if (!(await pathExists(worktreePath))) {
    return []
  }
  const porcelain = await runGit(worktreePath, ['status', '--porcelain']).catch(() => '')
  return porcelain
    .split('\n')
    .map((line) => line.slice(3).trim())
    .filter(Boolean)
}

export async function provisionProjectCloneWorktree(
  homeDir: string,
  options: {
    botId: string
    botName: string
    projectSlug: string
    projectName: string
  }
): Promise<ProjectMemberCloneBinding> {
  const safeSlug = sanitizeProjectSlug(options.projectSlug)
  const { clone } = await createBotCloneWorktree(homeDir, {
    botName: options.botName,
    cloneName: `proj-${safeSlug}`,
    task: `Project Room: ${options.projectName} (${safeSlug})`
  })
  return {
    botId: options.botId,
    botName: options.botName,
    cloneId: clone.cloneId,
    branch: clone.branch,
    worktreePath: clone.worktreePath,
    baseCommit: clone.baseCommit,
    syncedAt: Date.now(),
    state: 'live'
  }
}

export async function readProjectCloneLiveStatus(
  homeDir: string,
  binding: ProjectMemberCloneBinding
): Promise<ProjectMemberCloneLiveStatus> {
  const worktreeExists = binding.state === 'live' && (await pathExists(binding.worktreePath))
  if (!worktreeExists) {
    return {
      ...binding,
      aheadCommits: 0,
      changedFiles: [],
      hasProtectedChanges: false,
      dirty: false,
      worktreeExists: false
    }
  }
  const [aheadRaw, changedFiles, dirtyFiles] = await Promise.all([
    runGit(homeDir, ['rev-list', '--count', `main..${binding.branch}`]).catch(() => '0'),
    listChangedFilesBetween(homeDir, 'main', binding.branch),
    listWorktreeDirtyFiles(binding.worktreePath)
  ])
  return {
    ...binding,
    aheadCommits: Number(aheadRaw.trim() || '0'),
    changedFiles,
    hasProtectedChanges: hasProtectedBrainFiles(changedFiles),
    dirty: dirtyFiles.length > 0,
    worktreeExists: true
  }
}

function syncResult(
  binding: ProjectMemberCloneBinding,
  patch: Partial<ProjectCloneSyncResult>
): ProjectCloneSyncResult {
  return {
    botId: binding.botId,
    botName: binding.botName,
    cloneId: binding.cloneId,
    synced: false,
    upToDate: false,
    conflicts: [],
    ...patch
  }
}

export async function syncProjectCloneFromMain(
  homeDir: string,
  binding: ProjectMemberCloneBinding
): Promise<ProjectCloneSyncResult> {
  if (binding.state !== 'live' || !(await pathExists(binding.worktreePath))) {
    return syncResult(binding, { error: 'Clone worktree is no longer active.' })
  }
  const dirtyFiles = await listWorktreeDirtyFiles(binding.worktreePath)
  if (dirtyFiles.length > 0) {
    return syncResult(binding, {
      conflicts: dirtyFiles,
      error: 'Clone worktree has uncommitted changes. Commit or clean them before syncing main.'
    })
  }
  await commitAllIfDirty(homeDir, 'sync(brain): capture latest main before project sync')
  const mainHead = (await runGit(homeDir, ['rev-parse', 'main'])).trim()
  const behindRaw = await runGit(binding.worktreePath, ['rev-list', '--count', 'HEAD..main']).catch(
    () => '0'
  )
  if (Number(behindRaw.trim() || '0') === 0) {
    return syncResult(binding, { synced: true, upToDate: true, headCommit: mainHead })
  }
  try {
    await runGit(binding.worktreePath, [
      'merge',
      '--no-edit',
      '-m',
      `sync(${binding.cloneId}): merge latest main`,
      'main'
    ])
    return syncResult(binding, { synced: true, headCommit: mainHead })
  } catch (error) {
    const conflictsRaw = await runGit(binding.worktreePath, [
      'diff',
      '--name-only',
      '--diff-filter=U'
    ]).catch(() => '')
    const conflicts = conflictsRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    await runGit(binding.worktreePath, ['merge', '--abort']).catch(() => undefined)
    return syncResult(binding, {
      conflicts,
      error: error instanceof Error ? error.message : String(error)
    })
  }
}

export async function previewProjectCloneDissolve(
  homeDir: string,
  binding: ProjectMemberCloneBinding
): Promise<ProjectCloneDissolvePreviewItem> {
  const worktreeExists = binding.state === 'live' && (await pathExists(binding.worktreePath))
  if (!worktreeExists) {
    return {
      botId: binding.botId,
      botName: binding.botName,
      cloneId: binding.cloneId,
      branch: binding.branch,
      worktreePath: binding.worktreePath,
      baseCommit: binding.baseCommit,
      worktreeExists: false,
      dirty: false,
      dirtyFiles: [],
      aheadCommits: 0,
      commits: [],
      changedFiles: [],
      hasProtectedChanges: false,
      diff: '',
      truncated: false
    }
  }
  const [dirtyFiles, diffResult] = await Promise.all([
    listWorktreeDirtyFiles(binding.worktreePath),
    inspectBotCloneDiff(homeDir, binding.cloneId)
  ])
  const dirtyOnlyChanged: BotBrainChangedFile[] =
    diffResult.changedFiles.length === 0 && dirtyFiles.length > 0
      ? dirtyFiles.map((path) => ({ path, classification: classifyBotBrainPath(path) }))
      : []
  const changedFiles = dirtyOnlyChanged.length > 0 ? dirtyOnlyChanged : diffResult.changedFiles
  return {
    botId: binding.botId,
    botName: binding.botName,
    cloneId: binding.cloneId,
    branch: binding.branch,
    worktreePath: binding.worktreePath,
    baseCommit: diffResult.baseCommit || binding.baseCommit,
    worktreeExists: true,
    dirty: dirtyFiles.length > 0,
    dirtyFiles,
    aheadCommits: diffResult.commits.length,
    commits: diffResult.commits,
    changedFiles,
    hasProtectedChanges: diffResult.hasProtectedChanges || hasProtectedBrainFiles(dirtyOnlyChanged),
    diff: diffResult.diff,
    truncated: diffResult.truncated
  }
}

export async function executeProjectCloneDissolve(
  homeDir: string,
  binding: ProjectMemberCloneBinding,
  decision: ProjectCloneDissolveDecision
): Promise<ProjectCloneDissolveOutcome> {
  if (binding.state !== 'live') {
    return {
      botId: binding.botId,
      botName: binding.botName,
      cloneId: binding.cloneId,
      action: decision.action,
      merged: false,
      blockedByProtected: false,
      mergeCommit: binding.mergeCommit ?? null,
      cleanedUp: true
    }
  }
  try {
    if (decision.action === 'merge') {
      if (decision.autoCommitDirty && (await pathExists(binding.worktreePath))) {
        await commitAllIfDirty(
          binding.worktreePath,
          `learn(${binding.cloneId}): project wrap-up learnings`
        )
      }
      const res = await mergeBotClone(homeDir, binding.cloneId, {
        allowProtected: decision.allowProtected,
        cleanupWorktree: true
      })
      return {
        botId: binding.botId,
        botName: binding.botName,
        cloneId: binding.cloneId,
        action: 'merge',
        merged: res.merged,
        blockedByProtected: res.blockedByProtected,
        mergeCommit: res.mergeCommit,
        cleanedUp: res.cleanedUp
      }
    }
    await discardBotClone(homeDir, binding.cloneId)
    return {
      botId: binding.botId,
      botName: binding.botName,
      cloneId: binding.cloneId,
      action: 'discard',
      merged: false,
      blockedByProtected: false,
      mergeCommit: null,
      cleanedUp: true
    }
  } catch (error) {
    return {
      botId: binding.botId,
      botName: binding.botName,
      cloneId: binding.cloneId,
      action: decision.action,
      merged: false,
      blockedByProtected: false,
      mergeCommit: null,
      cleanedUp: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
}
