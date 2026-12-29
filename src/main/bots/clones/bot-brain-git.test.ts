import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import {
  createBotCloneWorktree,
  discardBotClone,
  getBotBrainStatus,
  initBotBrainRepo,
  inspectBotCloneDiff,
  mergeBotClone,
  revertBotBrainCommit,
  sanitizeCloneId,
  sanitizeCommitSha
} from './bot-brain-git'

const execFileAsync = promisify(execFile)

const tempDirs: string[] = []

async function makeTempBotHome(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'orca-bot-brain-test-'))
  tempDirs.push(dir)
  await mkdir(join(dir, 'skills', 'pr-review'), { recursive: true })
  await writeFile(join(dir, 'SOUL.md'), '# Specialist Bot\nRule 1: Keep code minimal.\n', 'utf8')
  await writeFile(join(dir, 'MEMORY.md'), '# Memory\n- 2026-12-28 Baseline fact\n', 'utf8')
  await writeFile(join(dir, 'skills', 'pr-review', 'SKILL.md'), '# PR Review Skill\n', 'utf8')
  await writeFile(join(dir, '.env'), 'SECRET_TOKEN=must-never-be-committed\n', 'utf8')
  return dir
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('bot git brain & specialist clone worktree engine', () => {
  it('initializes git brain ignoring secrets/clones and spawns concurrent clones inheriting SOUL+MEMORY+skills', async () => {
    const home = await makeTempBotHome()
    const status = await initBotBrainRepo(home, 'LightLLM PR')
    expect(status.initialized).toBe(true)
    expect(status.branch).toBe('main')
    expect(status.headCommit).toMatch(/^[0-9a-f]{40}$/)

    // Verify .env is excluded from git tracking.
    const { stdout: tracked } = await execFileAsync('git', ['ls-files'], { cwd: home })
    expect(tracked).toContain('SOUL.md')
    expect(tracked).toContain('MEMORY.md')
    expect(tracked).toContain('skills/pr-review/SKILL.md')
    expect(tracked).not.toContain('.env')

    // Spawn two concurrent specialist clones.
    const c1 = await createBotCloneWorktree(home, {
      botName: 'LightLLM PR',
      task: 'Optimize Triton decode pad',
      cloneName: 'pr-2419',
      agent: 'codex'
    })
    const c2 = await createBotCloneWorktree(home, {
      botName: 'LightLLM PR',
      task: 'Red-team review PR 2419',
      cloneName: 'redteam-2419',
      agent: 'antigravity'
    })

    // Both clones inherit the exact SOUL, MEMORY, and skills snapshot independently.
    expect(await readFile(join(c1.clone.worktreePath, 'SOUL.md'), 'utf8')).toContain('Rule 1')
    expect(
      await readFile(join(c2.clone.worktreePath, 'skills', 'pr-review', 'SKILL.md'), 'utf8')
    ).toContain('PR Review Skill')

    // Clone 1 commits a pure MEMORY learning delta -> auto-merge succeeds.
    await writeFile(
      join(c1.clone.worktreePath, 'MEMORY.md'),
      '# Memory\n- 2026-12-28 Baseline fact\n- 2026-12-29 Guard int64 stride for batch=1\n',
      'utf8'
    )
    await execFileAsync('git', ['add', 'MEMORY.md'], { cwd: c1.clone.worktreePath })
    await execFileAsync('git', ['commit', '-m', 'learn(pr-2419): guard int64 stride'], {
      cwd: c1.clone.worktreePath
    })

    const diff1 = await inspectBotCloneDiff(home, c1.clone.cloneId)
    expect(diff1.hasProtectedChanges).toBe(false)
    expect(diff1.diff).toContain('Guard int64 stride for batch=1')

    const merge1 = await mergeBotClone(home, c1.clone.cloneId)
    expect(merge1.merged).toBe(true)
    expect(merge1.blockedByProtected).toBe(false)
    expect(merge1.cleanedUp).toBe(true)
    expect(await readFile(join(home, 'MEMORY.md'), 'utf8')).toContain('Guard int64 stride')

    // Clone 2 edits protected SOUL.md -> blocked unless allowProtected: true.
    await writeFile(
      join(c2.clone.worktreePath, 'SOUL.md'),
      '# Specialist Bot\nRule 1: Keep code minimal.\nRule 2: Check batch=1 stride.\n',
      'utf8'
    )
    await execFileAsync('git', ['add', 'SOUL.md'], { cwd: c2.clone.worktreePath })
    await execFileAsync('git', ['commit', '-m', 'soul(redteam): add batch=1 rule'], {
      cwd: c2.clone.worktreePath
    })

    const blocked = await mergeBotClone(home, c2.clone.cloneId)
    expect(blocked.merged).toBe(false)
    expect(blocked.blockedByProtected).toBe(true)

    const approved = await mergeBotClone(home, c2.clone.cloneId, { allowProtected: true })
    expect(approved.merged).toBe(true)
    expect(await readFile(join(home, 'SOUL.md'), 'utf8')).toContain('Rule 2: Check batch=1 stride.')

    // Revert the protected SOUL.md merge commit cleanly on main.
    const latest = await getBotBrainStatus(home)
    expect(latest.clones).toHaveLength(0)
    const soulCommit = latest.recentCommits.find((c) => c.subject.includes('redteam-2419'))
    expect(soulCommit).toBeTruthy()
    await revertBotBrainCommit(home, soulCommit!.sha)
    expect(await readFile(join(home, 'SOUL.md'), 'utf8')).not.toContain('Rule 2: Check batch=1')
  })

  it('discards unwanted clone worktrees and rejects git ref/option injection inputs', async () => {
    const home = await makeTempBotHome()
    const spawned = await createBotCloneWorktree(home, {
      botName: 'CEO',
      task: 'Throwaway experiment',
      cloneName: 'exp-1'
    })
    await discardBotClone(home, spawned.clone.cloneId)
    const status = await getBotBrainStatus(home)
    expect(status.clones).toHaveLength(0)

    expect(sanitizeCloneId('--exec=rm')).toBe('exec-rm')
    expect(sanitizeCloneId('---')).toBeNull()
    expect(sanitizeCommitSha('--all')).toBeNull()
    expect(sanitizeCommitSha('abc1234')).toBe('abc1234')
  })
})
