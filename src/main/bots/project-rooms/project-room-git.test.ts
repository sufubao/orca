import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  executeProjectCloneDissolve,
  previewProjectCloneDissolve,
  provisionProjectCloneWorktree,
  readProjectCloneLiveStatus,
  syncProjectCloneFromMain
} from './project-room-git'
import {
  buildProjectCloneTurnDirective,
  readProjectRoomRecord,
  writeProjectRoomRecord
} from './project-room-store'
import { initBotBrainRepo } from '../clones/bot-brain-git'
import { pathExists, runGit } from '../clones/bot-brain-git-io'

const tempDirs: string[] = []

async function createTempBotHome(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'orca-project-room-git-'))
  tempDirs.push(dir)
  await writeFile(join(dir, 'SOUL.md'), '# Main CTO\n\nBaseline rules.\n', 'utf8')
  await writeFile(join(dir, 'MEMORY.md'), '# Memory\n\n- baseline fact\n', 'utf8')
  await initBotBrainRepo(dir, 'Main CTO')
  return dir
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    await rm(dir, { recursive: true, force: true })
  }
})

describe('project-room-git real worktree lifecycle', () => {
  it('provisions isolated worktree, syncs main updates, gates protected edits, and merges memory back cleanly', async () => {
    const homeDir = await createTempBotHome()

    // 1. Provision project clone worktree
    const binding = await provisionProjectCloneWorktree(homeDir, {
      botId: 'bot-cto',
      botName: 'Main CTO',
      projectSlug: '1-paddeck',
      projectName: '#1 PadDeck'
    })
    expect(binding.branch).toMatch(/^clone\/proj-1-paddeck-/)
    expect(await pathExists(binding.worktreePath)).toBe(true)

    // 2. Main brain evolves independently; sync brings new main rule into clone
    await writeFile(
      join(homeDir, 'SOUL.md'),
      '# Main CTO\n\nBaseline rules.\nSOP v3.0 rule.\n',
      'utf8'
    )
    await runGit(homeDir, ['add', 'SOUL.md'])
    await runGit(homeDir, ['commit', '-m', 'chore: add SOP v3.0'])

    const synced = await syncProjectCloneFromMain(homeDir, binding)
    expect(synced.synced).toBe(true)
    expect(synced.upToDate).toBe(false)
    expect(await readFile(join(binding.worktreePath, 'SOUL.md'), 'utf8')).toContain(
      'SOP v3.0 rule.'
    )

    // 3. Clone discovers new learning in MEMORY.md (left dirty to verify autoCommitDirty)
    await writeFile(
      join(binding.worktreePath, 'MEMORY.md'),
      '# Memory\n\n- baseline fact\n- creem webhook needs raw body\n',
      'utf8'
    )

    const liveStatus = await readProjectCloneLiveStatus(homeDir, binding)
    expect(liveStatus.dirty).toBe(true)
    expect(liveStatus.worktreeExists).toBe(true)

    const preview = await previewProjectCloneDissolve(homeDir, binding)
    expect(preview.dirty).toBe(true)
    expect(preview.dirtyFiles).toContain('MEMORY.md')
    expect(preview.hasProtectedChanges).toBe(false)

    // 4. Dissolve with autoCommitDirty + merge -> main absorbs learning & worktree is destroyed
    const outcome = await executeProjectCloneDissolve(homeDir, binding, {
      botId: 'bot-cto',
      action: 'merge',
      autoCommitDirty: true,
      allowProtected: false
    })
    expect(outcome.merged).toBe(true)
    expect(outcome.blockedByProtected).toBe(false)
    expect(outcome.cleanedUp).toBe(true)
    expect(await pathExists(binding.worktreePath)).toBe(false)
    expect(await readFile(join(homeDir, 'MEMORY.md'), 'utf8')).toContain(
      'creem webhook needs raw body'
    )
  })

  it('blocks protected SOUL.md merge unless allowProtected=true and cleans up on discard', async () => {
    const homeDir = await createTempBotHome()
    const binding = await provisionProjectCloneWorktree(homeDir, {
      botId: 'bot-cto',
      botName: 'Main CTO',
      projectSlug: '29-devbench',
      projectName: '#29 DevBench'
    })

    await writeFile(
      join(binding.worktreePath, 'SOUL.md'),
      '# Main CTO\n\nModified in clone.\n',
      'utf8'
    )
    await runGit(binding.worktreePath, ['add', 'SOUL.md'])
    await runGit(binding.worktreePath, ['commit', '-m', 'learn: tweak soul'])

    const preview = await previewProjectCloneDissolve(homeDir, binding)
    expect(preview.hasProtectedChanges).toBe(true)
    expect(preview.diff).toContain('Modified in clone.')

    const blocked = await executeProjectCloneDissolve(homeDir, binding, {
      botId: 'bot-cto',
      action: 'merge',
      allowProtected: false
    })
    expect(blocked.merged).toBe(false)
    expect(blocked.blockedByProtected).toBe(true)
    expect(await pathExists(binding.worktreePath)).toBe(true)

    const discarded = await executeProjectCloneDissolve(homeDir, binding, {
      botId: 'bot-cto',
      action: 'discard'
    })
    expect(discarded.cleanedUp).toBe(true)
    expect(await pathExists(binding.worktreePath)).toBe(false)
    expect(await readFile(join(homeDir, 'SOUL.md'), 'utf8')).not.toContain('Modified in clone.')
  })

  it('persists project-room.json sidecar and renders clone directive', async () => {
    const botsRoot = await mkdtemp(join(tmpdir(), 'orca-project-store-'))
    tempDirs.push(botsRoot)
    const now = Date.now()
    await writeProjectRoomRecord(
      'group-test',
      {
        schemaVersion: 1,
        groupId: 'grp-1',
        slug: 'paddeck',
        category: '碳基生命',
        tags: ['MVP'],
        status: 'active',
        summary: 'PadDeck launch',
        memberClones: {},
        createdAt: now,
        updatedAt: now
      },
      botsRoot
    )
    const loaded = await readProjectRoomRecord('group-test', botsRoot)
    expect(loaded?.slug).toBe('paddeck')
    expect(loaded?.category).toBe('碳基生命')

    const directive = buildProjectCloneTurnDirective({
      projectName: '#1 PadDeck',
      slug: 'paddeck',
      botName: 'Main CTO',
      branch: 'clone/proj-paddeck',
      worktreePath: '/tmp/wt',
      mainHomeDir: '/tmp/main'
    })
    expect(directive).toContain('/tmp/wt')
    expect(directive).toContain('Never modify the parent main brain directory')
  })
})
