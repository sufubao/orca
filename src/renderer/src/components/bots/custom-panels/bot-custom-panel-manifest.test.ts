import { describe, expect, it } from 'vitest'
import { isPluginPanelTabKey } from '../../../../../shared/plugins/frames/plugin-tab-key'
import { normalizeRightSidebarRoute } from '@/store/slices/right-sidebar/right-sidebar-route'
import {
  botCustomPanelIdFromTab,
  botCustomPanelTabId,
  interpolatePanelTemplate,
  isBotCustomPanelTab,
  isSafeExternalUrl,
  parseBotCustomPanelManifest,
  parseSingleFilePanelDescriptor,
  sanitizeBotPanelRelativePath
} from './bot-custom-panel-manifest'
import {
  buildSandboxedPanelSrcDoc,
  parseBotPanelIframeMessage
} from './bot-custom-panel-html-srcdoc'

describe('bot custom panel manifest & security boundaries', () => {
  it('rejects path traversal, absolute paths, drive prefixes, and control chars', () => {
    expect(sanitizeBotPanelRelativePath('../SOUL.md')).toBeNull()
    expect(sanitizeBotPanelRelativePath('sub/../../MEMORY.md')).toBeNull()
    expect(sanitizeBotPanelRelativePath('/etc/passwd')).toBeNull()
    expect(sanitizeBotPanelRelativePath('\\\\server\\share\\x')).toBeNull()
    expect(sanitizeBotPanelRelativePath('C:\\Users\\secret')).toBeNull()
    expect(sanitizeBotPanelRelativePath('panel.openui\u0000.txt')).toBeNull()
    expect(sanitizeBotPanelRelativePath('./views/index.openui')).toBe('views/index.openui')
  })

  it('parses valid panel.json manifests and rejects traversal entries or data files', () => {
    const parsed = parseBotCustomPanelManifest(
      'pr-storyboard',
      JSON.stringify({
        title: 'PR 故事板',
        icon: 'git-pull-request',
        entry: 'view.openui',
        dataFile: 'data.json',
        badge: 4,
        refreshSeconds: 30,
        order: 1
      })
    )
    expect(parsed).toEqual({
      id: 'pr-storyboard',
      title: 'PR 故事板',
      icon: 'git-pull-request',
      type: 'openui',
      entryPath: 'panels/pr-storyboard/view.openui',
      manifestPath: 'panels/pr-storyboard/panel.json',
      dataPath: 'panels/pr-storyboard/data.json',
      description: undefined,
      order: 1,
      badge: 4,
      refreshSeconds: 30
    })

    expect(
      parseBotCustomPanelManifest('evil', JSON.stringify({ title: 'Evil', entry: '../../SOUL.md' }))
    ).toBeNull()
    expect(
      parseBotCustomPanelManifest(
        'evil-data',
        JSON.stringify({ title: 'Evil', entry: 'index.html', dataFile: '../secret.json' })
      )
    ).toBeNull()
  })

  it('supports single-file shorthand panels and tab ID round-trips', () => {
    const single = parseSingleFilePanelDescriptor('ceo-radar.openui')
    expect(single?.id).toBe('ceo-radar')
    expect(single?.type).toBe('openui')
    expect(single?.entryPath).toBe('panels/ceo-radar.openui')
    expect(single?.manifestPath).toBeNull()

    const tab = botCustomPanelTabId('ceo-radar')
    expect(isBotCustomPanelTab(tab)).toBe(true)
    expect(isPluginPanelTabKey(tab)).toBe(true)
    expect(
      normalizeRightSidebarRoute(tab, { installedPluginTabKeys: new Set() }).rightSidebarTab
    ).toBe(tab)
    expect(botCustomPanelIdFromTab(tab)).toBe('ceo-radar')
    expect(botCustomPanelIdFromTab('plugin:orca.bot-panel/../escape')).toBeNull()
  })

  it('prevents prototype traversal in template interpolation and script breakout in HTML srcDoc', () => {
    const rendered = interpolatePanelTemplate(
      'PR #{{data.pr.number}} ({{data.__proto__.polluted}})',
      { pr: { number: 2419 } }
    )
    expect(rendered).toBe('PR #2419 ({{data.__proto__.polluted}})')

    const srcDoc = buildSandboxedPanelSrcDoc({
      html: '<div>Hello</div>',
      theme: 'dark',
      token: 'tok-123',
      data: { attack: '</script><script>alert(1)</script>' },
      owner: { kind: 'group', id: 'g1', name: 'PR Factory' }
    })
    expect(srcDoc).toContain('Content-Security-Policy')
    expect(srcDoc).not.toContain('</script><script>alert(1)')
    expect(srcDoc).toContain('\\u003c/script\\u003e')
  })

  it('enforces postMessage token matching and safe external URL schemes', () => {
    expect(
      parseBotPanelIframeMessage(
        { __orcaBotPanel: true, token: 'wrong', type: 'orca:send-prompt', text: 'hi' },
        'expected'
      )
    ).toBeNull()
    expect(
      parseBotPanelIframeMessage(
        { __orcaBotPanel: true, token: 'expected', type: 'orca:send-prompt', text: 'approve' },
        'expected'
      )
    ).toEqual({ type: 'orca:send-prompt', text: 'approve' })

    expect(isSafeExternalUrl('https://github.com/ModelTC/lightllm')).toBe(true)
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeExternalUrl('file:///etc/passwd')).toBe(false)
  })
})
