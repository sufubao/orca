import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { BotAgent } from '../../../shared/bot-types'
import {
  hasProtectedBrainFiles,
  type BotBrainStatus,
  type BotCloneDiffResult,
  type BotCloneRecord
} from '../../../shared/bots/bot-clone-types'
import {
  assertConfinedClonePath,
  BOT_CLONE_BRANCH_PREFIX,
  BOT_CLONES_DIR_NAME,
  CLONE_BRIEF_FILE,
  commitAllIfDirty,
  ensureBrainGitignore,
  ensureRepoIdentity,
  isBotBrainGitRepo,
  listChangedFilesBetween,
  pathExists,
  readCloneRegistry,
  readGitLog,
  runGit,
  sanitizeCloneId,
  type StoredCloneMeta,
  writeCloneRegistry
} from './bot-brain-git-io'

export { sanitizeCloneId, sanitizeCommitSha, setCloneSessionId } from './bot-brain-git-io'
export { discardBotClone, mergeBotClone, revertBotBrainCommit } from './bot-brain-git-merge'

const MAX_DIFF_BYTES = 64 * 1024

/** Initializes `<bot-home>/` as a Git-controlled brain repo on branch `main`. */
export async function initBotBrainRepo(homeDir: string, botName: string): Promise<BotBrainStatus> {
  await mkdir(homeDir, { recursive: true })
  if (!(await isBotBrainGitRepo(homeDir))) {
    await runGit(homeDir, ['init', '-b', 'main'])
  }
  await ensureRepoIdentity(homeDir, botName)
  await ensureBrainGitignore(homeDir)
  const hasHead = await runGit(homeDir, ['rev-parse', '--verify', 'HEAD'])
    .then(() => true)
    .catch(() => false)
  if (!hasHead) {
    const committed = await commitAllIfDirty(
      homeDir,
      'init(brain): baseline SOUL + MEMORY + skills'
    )
    if (!committed) {
      await runGit(homeDir, [
        'commit',
        '--allow-empty',
        '-m',
        'init(brain): baseline SOUL + MEMORY + skills'
      ])
    }
  } else {
    await commitAllIfDirty(homeDir, 'chore(brain): update .gitignore and snapshot')
  }
  return getBotBrainStatus(homeDir)
}

export async function getBotBrainStatus(homeDir: string): Promise<BotBrainStatus> {
  if (!(await isBotBrainGitRepo(homeDir))) {
    return {
      initialized: false,
      branch: null,
      headCommit: null,
      headShortSha: null,
      dirtyFiles: [],
      clones: [],
      recentCommits: []
    }
  }
  const [branchRaw, headRaw, shortRaw, porcelainRaw, branchesRaw, registry, recentCommits] =
    await Promise.all([
      runGit(homeDir, ['rev-parse', '--abbrev-ref', 'HEAD']).catch(() => 'main'),
      runGit(homeDir, ['rev-parse', 'HEAD']).catch(() => ''),
      runGit(homeDir, ['rev-parse', '--short', 'HEAD']).catch(() => ''),
      runGit(homeDir, ['status', '--porcelain']).catch(() => ''),
      runGit(homeDir, ['for-each-ref', '--format=%(refname:short)', 'refs/heads/clone/*']).catch(
        () => ''
      ),
      readCloneRegistry(homeDir),
      readGitLog(homeDir, 'HEAD', 12)
    ])

  const dirtyFiles = porcelainRaw
    .split('\n')
    .map((line) => line.slice(3).trim())
    .filter(Boolean)

  const liveBranches = branchesRaw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith(BOT_CLONE_BRANCH_PREFIX))

  const clones = await Promise.all(
    liveBranches.map(async (branch): Promise<BotCloneRecord> => {
      const cloneId = branch.slice(BOT_CLONE_BRANCH_PREFIX.length)
      const meta = registry[cloneId]
      const worktreePath = meta?.worktreePath ?? join(homeDir, BOT_CLONES_DIR_NAME, cloneId)
      const [aheadRaw, changedFiles, worktreeDirty] = await Promise.all([
        runGit(homeDir, ['rev-list', '--count', `main..${branch}`]).catch(() => '0'),
        listChangedFilesBetween(homeDir, 'main', branch),
        pathExists(worktreePath).then((exists) =>
          exists
            ? runGit(worktreePath, ['status', '--porcelain'])
                .then((out) => out.trim().length > 0)
                .catch(() => false)
            : false
        )
      ])
      return {
        cloneId,
        branch,
        worktreePath,
        baseCommit: meta?.baseCommit ?? headRaw.trim(),
        task: meta?.task ?? cloneId,
        agent: meta?.agent ?? null,
        sessionId: meta?.sessionId ?? null,
        createdAt: meta?.createdAt ?? Date.now(),
        aheadCommits: Number(aheadRaw.trim() || '0'),
        changedFiles,
        hasProtectedChanges: hasProtectedBrainFiles(changedFiles),
        dirty: worktreeDirty
      }
    })
  )

  clones.sort((a, b) => b.createdAt - a.createdAt)

  return {
    initialized: true,
    branch: branchRaw.trim() || 'main',
    headCommit: headRaw.trim() || null,
    headShortSha: shortRaw.trim() || null,
    dirtyFiles,
    clones,
    recentCommits
  }
}

export async function createBotCloneWorktree(
  homeDir: string,
  options: {
    botName: string
    task: string
    cloneName?: string
    agent?: BotAgent | null
  }
): Promise<{ clone: BotCloneRecord; briefPath: string }> {
  await initBotBrainRepo(homeDir, options.botName)
  await commitAllIfDirty(homeDir, 'sync(brain): capture latest main before clone')
  const baseCommit = (await runGit(homeDir, ['rev-parse', 'HEAD'])).trim()
  const baseShort = baseCommit.slice(0, 7)

  const stamp = Date.now().toString(36).slice(-5)
  const rawSlug = options.cloneName?.trim() || options.task.slice(0, 24)
  const slug = sanitizeCloneId(rawSlug) ?? 'task'
  const cloneId = sanitizeCloneId(`${slug}-${stamp}`) ?? `clone-${stamp}`
  const branch = `${BOT_CLONE_BRANCH_PREFIX}${cloneId}`
  const worktreePath = assertConfinedClonePath(homeDir, cloneId)

  await mkdir(join(homeDir, BOT_CLONES_DIR_NAME), { recursive: true })
  await runGit(homeDir, ['worktree', 'add', '-b', branch, worktreePath, 'main'])

  const briefPath = join(worktreePath, CLONE_BRIEF_FILE)
  const brief = [
    `# Specialist Clone Brief: ${options.botName} (${cloneId})`,
    '',
    `- **Clone ID**: \`${cloneId}\``,
    `- **Git Branch**: \`${branch}\` (forked from \`main@${baseShort}\`)`,
    `- **Clone Brain Directory**: \`${worktreePath}\``,
    `- **Task**: ${options.task}`,
    '',
    '## Specialist Clone Rules',
    `1. Read \`SOUL.md\`, \`MEMORY.md\`, \`memory/*.md\`, and \`skills/\` inside **your clone brain directory** (\`${worktreePath}\`). You inherit this Bot's full domain expertise.`,
    '2. Execute the assigned task independently in parallel without blocking the mothership.',
    `3. **Git Experience Delta**: When you discover reusable domain facts, pitfalls, baselines, or skill improvements, edit \`MEMORY.md\`, \`memory/*.md\`, or \`skills/\` inside \`${worktreePath}\` ONLY (never mutate the parent mothership directory directly), then run:`,
    `   \`git -C "${worktreePath}" add -A && git -C "${worktreePath}" commit -m "learn(${cloneId}): <concise summary>"\``,
    '   Pure `MEMORY.md`/`memory/*` commits auto-merge cleanly into `main`; edits to `SOUL.md`/`skills/`/`panels/` are gated for owner Git Diff review.',
    ''
  ].join('\n')
  await writeFile(briefPath, brief, 'utf8')

  const meta: StoredCloneMeta = {
    cloneId,
    branch,
    worktreePath,
    baseCommit,
    task: options.task,
    agent: options.agent ?? null,
    sessionId: null,
    createdAt: Date.now()
  }
  const registry = await readCloneRegistry(homeDir)
  registry[cloneId] = meta
  await writeCloneRegistry(homeDir, registry)

  return {
    briefPath,
    clone: {
      ...meta,
      aheadCommits: 0,
      changedFiles: [],
      hasProtectedChanges: false,
      dirty: false
    }
  }
}

export async function inspectBotCloneDiff(
  homeDir: string,
  rawCloneId: string
): Promise<BotCloneDiffResult> {
  const cloneId = sanitizeCloneId(rawCloneId)
  if (!cloneId) {
    throw new Error(`Invalid cloneId: ${rawCloneId}`)
  }
  const branch = `${BOT_CLONE_BRANCH_PREFIX}${cloneId}`
  const [commits, changedFiles, rawDiff, baseCommit] = await Promise.all([
    readGitLog(homeDir, `main..${branch}`, 20),
    listChangedFilesBetween(homeDir, 'main', branch),
    runGit(homeDir, ['diff', `main...${branch}`]).catch(() => ''),
    runGit(homeDir, ['merge-base', 'main', branch])
      .then((s) => s.trim())
      .catch(() => '')
  ])
  const truncated = Buffer.byteLength(rawDiff, 'utf8') > MAX_DIFF_BYTES
  const diff = truncated ? `${rawDiff.slice(0, MAX_DIFF_BYTES)}\n... (diff truncated)` : rawDiff
  return {
    cloneId,
    branch,
    baseCommit,
    commits,
    changedFiles,
    hasProtectedChanges: hasProtectedBrainFiles(changedFiles),
    diff,
    truncated
  }
}
