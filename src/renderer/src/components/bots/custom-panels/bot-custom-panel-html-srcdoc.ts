export type BotPanelOwnerMeta = {
  kind: 'bot' | 'group'
  id: string
  name: string
}

export type BotPanelRuntimeSnapshot = {
  activeWorkerCount: number
  runningWorkers: { id: string; title: string; at: number; tool?: string }[]
  automationsCount: number
  latestWorkerAt: number | null
}

export type BotPanelHtmlBuildInput = {
  html: string
  theme: 'dark' | 'light'
  token: string
  data: unknown
  runtime?: BotPanelRuntimeSnapshot | null
  owner: BotPanelOwnerMeta
}

export type BotPanelHostMessage =
  | { type: 'orca:send-prompt'; text: string }
  | { type: 'orca:open-file'; path: string }
  | { type: 'orca:open-url'; url: string }
  | { type: 'orca:refresh' }

const SANDBOX_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: https: http:; font-src data:;"

function serializeForInlineScript(value: unknown): string {
  return JSON.stringify(value ?? null)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029')
}

function buildBridgeHead(input: BotPanelHtmlBuildInput): string {
  const payload = serializeForInlineScript({
    theme: input.theme,
    token: input.token,
    data: input.data ?? null,
    runtime: input.runtime ?? null,
    owner: input.owner
  })
  return `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">
<style>
:root {
  color-scheme: ${input.theme};
  --orca-bg: ${input.theme === 'dark' ? '#141519' : '#ffffff'};
  --orca-surface: ${input.theme === 'dark' ? '#1b1d24' : '#f7f7f8'};
  --orca-fg: ${input.theme === 'dark' ? '#eceef2' : '#18181b'};
  --orca-muted: ${input.theme === 'dark' ? '#9aa0ae' : '#646873'};
  --orca-border: ${input.theme === 'dark' ? 'rgba(255,255,255,0.10)' : 'rgba(24,24,27,0.12)'};
  --orca-accent: ${input.theme === 'dark' ? '#60a5fa' : '#2563eb'};
}
html, body {
  margin: 0;
  padding: 0;
  background: var(--orca-bg);
  color: var(--orca-fg);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif;
  font-size: 13px;
  line-height: 1.5;
}
</style>
<script>
(function () {
  var boot = ${payload};
  var listeners = [];
  function post(kind, extra) {
    var msg = Object.assign({ __orcaBotPanel: true, token: boot.token, type: kind }, extra || {});
    window.parent.postMessage(msg, '*');
  }
  var api = {
    theme: boot.theme,
    data: boot.data,
    runtime: boot.runtime,
    owner: boot.owner,
    sendPrompt: function (text) {
      if (typeof text === 'string' && text.trim()) post('orca:send-prompt', { text: text });
    },
    openFile: function (path) {
      if (typeof path === 'string' && path.trim()) post('orca:open-file', { path: path });
    },
    openUrl: function (url) {
      if (typeof url === 'string' && url.trim()) post('orca:open-url', { url: url });
    },
    refresh: function () { post('orca:refresh'); },
    onUpdate: function (cb) {
      if (typeof cb === 'function') listeners.push(cb);
    }
  };
  window.orcaPanel = api;
  window.addEventListener('message', function (event) {
    var msg = event.data;
    if (!msg || msg.__orcaBotPanelHost !== true || msg.token !== boot.token) return;
    if (msg.type === 'orca:update') {
      api.data = msg.data;
      if (msg.runtime !== undefined) {
        api.runtime = msg.runtime;
      }
      if (msg.theme === 'dark' || msg.theme === 'light') {
        api.theme = msg.theme;
        document.documentElement.dataset.theme = msg.theme;
      }
      listeners.forEach(function (fn) { try { fn(api); } catch (e) {} });
    }
  });
  document.documentElement.dataset.theme = boot.theme;
})();
</script>`
}

/** Wraps author HTML in a CSP-protected document with the `window.orcaPanel` bridge. */
export function buildSandboxedPanelSrcDoc(input: BotPanelHtmlBuildInput): string {
  const headInjection = buildBridgeHead(input)
  const raw = input.html.trim()
  if (/<head[\s>]/i.test(raw)) {
    return raw.replace(/<head([^>]*)>/i, `<head$1>\n${headInjection}\n`)
  }
  if (/<html[\s>]/i.test(raw)) {
    return raw.replace(/<html([^>]*)>/i, `<html$1><head>${headInjection}</head>`)
  }
  return `<!doctype html>
<html data-theme="${input.theme}">
<head><meta charset="utf-8">${headInjection}</head>
<body>${raw}</body>
</html>`
}

export function parseBotPanelIframeMessage(
  raw: unknown,
  expectedToken: string
): BotPanelHostMessage | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }
  const msg = raw as Record<string, unknown>
  if (msg.__orcaBotPanel !== true || msg.token !== expectedToken) {
    return null
  }
  if (msg.type === 'orca:send-prompt' && typeof msg.text === 'string') {
    return { type: 'orca:send-prompt', text: msg.text }
  }
  if (msg.type === 'orca:open-file' && typeof msg.path === 'string') {
    return { type: 'orca:open-file', path: msg.path }
  }
  if (msg.type === 'orca:open-url' && typeof msg.url === 'string') {
    return { type: 'orca:open-url', url: msg.url }
  }
  if (msg.type === 'orca:refresh') {
    return { type: 'orca:refresh' }
  }
  return null
}
