import React, { Suspense, lazy, useEffect, useId, useMemo, useRef } from 'react'
import { AlertCircle, Code2, FileJson, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { NativeChatMarkdown } from '../../native-chat/markdown/NativeChatMarkdown'
import {
  NativeChatOpenUiActionContext,
  type NativeChatOpenUiActionBridge
} from '../../native-chat/openui/openui-action-context'
import {
  buildSandboxedPanelSrcDoc,
  parseBotPanelIframeMessage,
  type BotPanelOwnerMeta,
  type BotPanelRuntimeSnapshot
} from './bot-custom-panel-html-srcdoc'
import {
  interpolatePanelTemplate,
  isSafeExternalUrl,
  resolveBotCustomPanelIcon,
  type BotCustomPanelDescriptor
} from './bot-custom-panel-manifest'

const LazyNativeChatOpenUiRenderer = lazy(
  () => import('../../native-chat/openui/NativeChatOpenUiRenderer')
)

const TYPE_LABEL: Record<BotCustomPanelDescriptor['type'], string> = {
  openui: 'OpenUI',
  markdown: 'Markdown',
  html: 'HTML App'
}

export type BotCustomPanelViewProps = {
  descriptor: BotCustomPanelDescriptor
  content: string | null
  data: unknown
  runtime?: BotPanelRuntimeSnapshot | null
  loading: boolean
  refreshing?: boolean
  error: string | null
  theme: 'dark' | 'light'
  owner: BotPanelOwnerMeta
  onRefresh: () => void
  onEditEntry?: () => void
  onEditManifest?: () => void
  onSendPrompt: (text: string) => 'sent' | 'composed' | 'unavailable'
  onOpenFile?: (relativePath: string) => void
  onOpenUrl: (url: string) => void
}

function HtmlPanelFrame({
  html,
  data,
  runtime,
  theme,
  owner,
  title,
  onSendPrompt,
  onOpenFile,
  onOpenUrl,
  onRefresh
}: {
  html: string
  data: unknown
  runtime?: BotPanelRuntimeSnapshot | null
  theme: 'dark' | 'light'
  owner: BotPanelOwnerMeta
  title: string
  onSendPrompt: (text: string) => void
  onOpenFile?: (path: string) => void
  onOpenUrl: (url: string) => void
  onRefresh: () => void
}): React.JSX.Element {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const token = useId()
  const handlersRef = useRef({ onSendPrompt, onOpenFile, onOpenUrl, onRefresh })
  handlersRef.current = { onSendPrompt, onOpenFile, onOpenUrl, onRefresh }

  const initialDataRef = useRef(data)
  const initialRuntimeRef = useRef(runtime ?? null)
  const initialThemeRef = useRef(theme)
  const srcDoc = useMemo(
    () =>
      buildSandboxedPanelSrcDoc({
        html,
        theme: initialThemeRef.current,
        token,
        data: initialDataRef.current,
        runtime: initialRuntimeRef.current,
        owner
      }),
    // Rebuild iframe document when HTML source or owner identity changes.
    [html, token, owner]
  )

  useEffect(() => {
    initialDataRef.current = data
    initialRuntimeRef.current = runtime ?? null
    initialThemeRef.current = theme
    iframeRef.current?.contentWindow?.postMessage(
      {
        __orcaBotPanelHost: true,
        token,
        type: 'orca:update',
        data,
        runtime: runtime ?? null,
        theme
      },
      '*'
    )
  }, [data, runtime, theme, token])

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.source !== iframeRef.current?.contentWindow) {
        return
      }
      const parsed = parseBotPanelIframeMessage(event.data, token)
      if (!parsed) {
        return
      }
      switch (parsed.type) {
        case 'orca:send-prompt':
          handlersRef.current.onSendPrompt(parsed.text)
          break
        case 'orca:open-file':
          handlersRef.current.onOpenFile?.(parsed.path)
          break
        case 'orca:open-url':
          if (isSafeExternalUrl(parsed.url)) {
            handlersRef.current.onOpenUrl(parsed.url)
          }
          break
        case 'orca:refresh':
          handlersRef.current.onRefresh()
          break
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [token])

  return (
    <iframe
      ref={iframeRef}
      title={title}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      srcDoc={srcDoc}
      className="h-full w-full flex-1 border-0 bg-transparent"
      data-bot-custom-panel-iframe=""
    />
  )
}

export function BotCustomPanelView({
  descriptor,
  content,
  data,
  runtime,
  loading,
  refreshing = false,
  error,
  theme,
  owner,
  onRefresh,
  onEditEntry,
  onEditManifest,
  onSendPrompt,
  onOpenFile,
  onOpenUrl
}: BotCustomPanelViewProps): React.JSX.Element {
  const iconNode = React.createElement(resolveBotCustomPanelIcon(descriptor.icon), {
    size: 14,
    className: 'shrink-0 text-muted-foreground'
  })
  const actionBridge = useMemo<NativeChatOpenUiActionBridge>(
    () => ({
      sendMessage: onSendPrompt,
      openExternalUrl: (url: string) => {
        if (isSafeExternalUrl(url)) {
          onOpenUrl(url)
        }
      }
    }),
    [onSendPrompt, onOpenUrl]
  )

  const renderedText = useMemo(
    () => (content !== null ? interpolatePanelTemplate(content, data) : null),
    [content, data]
  )

  return (
    <div
      data-bot-custom-panel={descriptor.id}
      data-bot-custom-panel-type={descriptor.type}
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-app-canvas"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/60 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          {iconNode}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-foreground">
                {descriptor.title}
              </span>
              <span className="shrink-0 rounded bg-muted px-1.5 py-px font-mono text-3xs text-muted-foreground">
                {TYPE_LABEL[descriptor.type]}
              </span>
            </div>
            {descriptor.description ? (
              <p className="truncate text-3xs text-muted-foreground">{descriptor.description}</p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {onEditManifest ? (
            <button
              type="button"
              onClick={onEditManifest}
              title="编辑 panel.json"
              className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              <FileJson className="size-3.5" />
            </button>
          ) : null}
          {onEditEntry ? (
            <button
              type="button"
              onClick={onEditEntry}
              title={`编辑 ${descriptor.entryPath}`}
              className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              <Code2 className="size-3.5" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || refreshing}
            title="刷新插件面板"
            className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:opacity-40"
          >
            <RefreshCw className={cn('size-3.5', (loading || refreshing) && 'animate-spin')} />
          </button>
        </div>
      </div>

      {error ? (
        <div className="m-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 space-y-1">
            <p className="font-medium">面板加载失败</p>
            <p className="break-words text-3xs opacity-90">{error}</p>
          </div>
        </div>
      ) : loading && renderedText === null ? (
        <div className="flex flex-1 items-center justify-center gap-2 p-4 text-xs text-muted-foreground">
          <RefreshCw className="size-3.5 animate-spin" />
          <span>加载插件面板中…</span>
        </div>
      ) : renderedText === null ? (
        <div className="flex flex-1 items-center justify-center p-4 text-xs text-muted-foreground">
          暂无面板内容
        </div>
      ) : descriptor.type === 'html' ? (
        <HtmlPanelFrame
          html={renderedText}
          data={data}
          runtime={runtime}
          theme={theme}
          owner={owner}
          title={descriptor.title}
          onSendPrompt={(text) => {
            onSendPrompt(text)
          }}
          onOpenFile={onOpenFile}
          onOpenUrl={onOpenUrl}
          onRefresh={onRefresh}
        />
      ) : (
        <NativeChatOpenUiActionContext.Provider value={actionBridge}>
          <div className="scrollbar-sleek min-h-0 flex-1 overflow-y-auto px-3 py-3">
            {descriptor.type === 'openui' ? (
              <Suspense
                fallback={
                  <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                    <RefreshCw className="size-3.5 animate-spin" />
                    <span>加载 OpenUI 渲染器…</span>
                  </div>
                }
              >
                <LazyNativeChatOpenUiRenderer
                  code={renderedText}
                  streaming={false}
                  onShowCode={onEditEntry}
                />
              </Suspense>
            ) : (
              <NativeChatMarkdown
                content={renderedText}
                rowKey={`bot-custom-panel:${owner.id}:${descriptor.id}`}
              />
            )}
          </div>
        </NativeChatOpenUiActionContext.Provider>
      )}
    </div>
  )
}
