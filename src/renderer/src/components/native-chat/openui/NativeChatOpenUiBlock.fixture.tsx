import { defineFixture } from '../../../component-fixtures/component-fixture'
import { NativeChatMarkdown } from '../markdown/NativeChatMarkdown'
import { NativeChatCodeBlock } from '../markdown/code/NativeChatCodeBlock'

const DEMO_MARKDOWN = `Here is the live interactive **OpenUI** dashboard rendered inside Orca Native Chat:

\`\`\`openui
root = Stack([header, kpis, chartCard, tableCard, actions])
header = CardHeader("Q4 Release Health", "Live service metrics & interactive triage")
kpis = Stack([
  Card([TextContent("Uptime", "small"), TextContent("99.98%", "large-heavy"), Tag("Healthy", null, "sm", "success")]),
  Card([TextContent("P95 Latency", "small"), TextContent("142 ms", "large-heavy"), Tag("-18% WoW", null, "sm", "info")]),
  Card([TextContent("Open Errors", "small"), TextContent("3", "large-heavy"), Tag("Watch", null, "sm", "warning")])
], "row", "m")
chartCard = Card([
  CardHeader("Weekly Throughput (k req/s)"),
  BarChart(["Mon", "Tue", "Wed", "Thu", "Fri"], [Series("API", [42, 51, 48, 63, 70]), Series("WS", [19, 24, 29, 31, 38])])
])
tableCard = Card([
  CardHeader("Services"),
  Table([
    Col("Service", ["orca-gateway", "agent-relay", "ws-turbo"]),
    Col("Region", ["us-west-2", "ap-east-1", "eu-central-1"]),
    Col("Latency (ms)", [42, 68, 310], "number"),
    Col("Status", [
      Tag("Healthy", null, "sm", "success"),
      Tag("Healthy", null, "sm", "success"),
      Tag("Degraded", null, "sm", "warning")
    ])
  ])
])
actions = FollowUpBlock([
  FollowUpItem("Inspect ws-turbo degraded logs"),
  FollowUpItem("Compare against last week's baseline")
])
\`\`\`
`

async function waitForOpenUiCanvas(frame: HTMLElement): Promise<void> {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    if (frame.querySelector('[data-openui-canvas]')) {
      await new Promise((resolve) => setTimeout(resolve, 250))
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

export const openUiDashboard = defineFixture({
  width: 780,
  interact: waitForOpenUiCanvas,
  render: () => (
    <div className="bg-chat-canvas p-5 text-chat-foreground">
      <div className="max-w-[720px]">
        <NativeChatMarkdown
          content={DEMO_MARKDOWN}
          variant="document"
          renderCodeBlock={NativeChatCodeBlock}
        />
      </div>
    </div>
  )
})
