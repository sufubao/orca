import { defineFixture } from '../../../component-fixtures/component-fixture'
import { SyntaxColorSchemeContext } from '@/lib/syntax-highlighting/syntax-color-scheme'
import { BotCustomPanelView } from './BotCustomPanelView'
import type { BotCustomPanelDescriptor } from './bot-custom-panel-manifest'

const SAMPLE_DESCRIPTOR: BotCustomPanelDescriptor = {
  id: 'pr-storyboard',
  title: 'PR 故事板',
  icon: 'git-pull-request',
  type: 'openui',
  entryPath: 'panels/pr-storyboard/panel.openui',
  manifestPath: 'panels/pr-storyboard/panel.json',
  dataPath: 'panels/pr-storyboard/data.json',
  description: 'LightLLM PR 工厂 · 专属代码设计与放行台',
  order: 1,
  badge: 2
}

const SAMPLE_OPENUI = `root = Stack([header, kpis, summary, actions], "column", "m")
header = CardHeader("PR #{{data.prNumber}} · Speculative Decode KV Reuse", "LightLLM PR 工厂 · Red-Team 通过")
kpis = Stack([k1, k2], "row", "s")
k1 = Card([TextContent("H100 吞吐提升", "small"), TextContent("+18.4%", "large-heavy")])
k2 = Card([TextContent("红队风险项", "small"), TextContent("0 阻断 / 1 建议", "large-heavy")])
summary = Callout("info", "设计一句话", "复用 draft/verify 阶段公共前缀 KV block，避免重复拷贝；已加单测覆盖边界回退路径。")
actions = Buttons([b1, b2], "row")
b1 = Button("放行并触发 Merge", Action([@ToAssistant("确认放行 PR #2419，执行最终合入检查")]), "primary")
b2 = Button("展开完整 Diff 讲解", Action([@ToAssistant("请逐模块讲解 PR #2419 的核心改动与回退方案")]), "secondary")`

const SAMPLE_HTML_DESCRIPTOR: BotCustomPanelDescriptor = {
  id: 'ceo-radar',
  title: '营收雷达',
  icon: 'gauge',
  type: 'html',
  entryPath: 'panels/ceo-radar/index.html',
  manifestPath: 'panels/ceo-radar/panel.json',
  dataPath: 'panels/ceo-radar/data.json',
  description: '碳基生命-CEO · 独立产品孵化看板',
  order: 1
}

const SAMPLE_HTML = `<!doctype html>
<html>
<head>
<style>
  body { padding: 12px; }
  .card { border: 1px solid var(--orca-border); background: var(--orca-surface); border-radius: 10px; padding: 12px; margin-bottom: 10px; }
  .label { font-size: 11px; color: var(--orca-muted); }
  .val { font-size: 20px; font-weight: 700; margin-top: 4px; }
  .btn { border: 1px solid var(--orca-border); background: var(--orca-accent); color: #fff; border-radius: 7px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <div class="label">1 号产品 · WP AI SEO 插件 MVP</div>
    <div class="val">研发进度 72%</div>
  </div>
  <button class="btn" onclick="window.orcaPanel.sendPrompt('汇报当前 2 个 Worker 实时进度')">询问 CEO 最新进度</button>
</body>
</html>`

export const botCustomPanelShowcase = defineFixture({
  width: 820,
  interact: async (root) => {
    const deadline = Date.now() + 8_000
    while (Date.now() < deadline) {
      if (
        root.querySelector('[data-openui-renderer-ready]') ||
        root.textContent?.includes('+18.4%')
      ) {
        break
      }
      await new Promise((resolve) => setTimeout(resolve, 120))
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  },
  render: () => {
    const isDark =
      typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    const theme = isDark ? 'dark' : 'light'
    return (
      <SyntaxColorSchemeContext.Provider value={theme}>
        <div className="grid h-[520px] grid-cols-2 gap-4 bg-background p-4 text-foreground">
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border">
            <BotCustomPanelView
              descriptor={SAMPLE_DESCRIPTOR}
              content={SAMPLE_OPENUI}
              data={{ prNumber: 2419 }}
              loading={false}
              error={null}
              theme={theme}
              owner={{ kind: 'group', id: 'g-lightllm', name: 'lightllm PR 工厂' }}
              onRefresh={() => undefined}
              onEditEntry={() => undefined}
              onEditManifest={() => undefined}
              onSendPrompt={() => 'sent'}
              onOpenUrl={() => undefined}
            />
          </div>
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border">
            <BotCustomPanelView
              descriptor={SAMPLE_HTML_DESCRIPTOR}
              content={SAMPLE_HTML}
              data={{ progress: 72 }}
              loading={false}
              error={null}
              theme={theme}
              owner={{ kind: 'bot', id: 'b-ceo', name: '碳基生命-CEO' }}
              onRefresh={() => undefined}
              onEditEntry={() => undefined}
              onEditManifest={() => undefined}
              onSendPrompt={() => 'sent'}
              onOpenUrl={() => undefined}
            />
          </div>
        </div>
      </SyntaxColorSchemeContext.Provider>
    )
  }
})
