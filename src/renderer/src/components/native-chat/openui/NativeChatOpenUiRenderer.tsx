import React, { Component, useCallback, useId, useState, type ReactNode } from 'react'
import {
  BuiltinActionType,
  Renderer,
  type ActionEvent,
  type OpenUIError,
  type ParseResult
} from '@openuidev/react-lang'
import { ThemeProvider } from '@openuidev/react-ui'
import { AlertCircle } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { useSyntaxColorScheme } from '@/lib/syntax-highlighting/syntax-color-scheme'
import { openValidatedExternalUrl, useNativeChatOpenUiActions } from './openui-action-context'
import { formatOpenUiActionPrompt, resolveSafeOpenUiUrl } from './openui-fence'
import {
  ORCA_OPENUI_DARK_THEME,
  ORCA_OPENUI_LIGHT_THEME,
  orcaOpenUiLibrary
} from './openui-library'
import './openui-surface.css'

type OpenUiErrorBoundaryProps = {
  resetKey: string
  fallback: (error: Error) => ReactNode
  children: ReactNode
}

type OpenUiErrorBoundaryState = {
  error: Error | null
  failedKey: string | null
}

class OpenUiErrorBoundary extends Component<OpenUiErrorBoundaryProps, OpenUiErrorBoundaryState> {
  state: OpenUiErrorBoundaryState = { error: null, failedKey: null }

  static getDerivedStateFromError(error: Error): Partial<OpenUiErrorBoundaryState> {
    return { error }
  }

  static getDerivedStateFromProps(
    props: OpenUiErrorBoundaryProps,
    state: OpenUiErrorBoundaryState
  ): Partial<OpenUiErrorBoundaryState> | null {
    if (state.error !== null && state.failedKey !== null && state.failedKey !== props.resetKey) {
      return { error: null, failedKey: null }
    }
    if (state.error !== null && state.failedKey === null) {
      return { failedKey: props.resetKey }
    }
    return null
  }

  render(): ReactNode {
    if (this.state.error) {
      return this.props.fallback(this.state.error)
    }
    return this.props.children
  }
}

export type NativeChatOpenUiRendererProps = {
  code: string
  streaming: boolean
  onShowCode?: () => void
}

function sanitizeScopeId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9-_]/g, '')
}

export default function NativeChatOpenUiRenderer({
  code,
  streaming,
  onShowCode
}: NativeChatOpenUiRendererProps): React.JSX.Element {
  const t = useTranslate()
  const scheme = useSyntaxColorScheme()
  const actions = useNativeChatOpenUiActions()
  const scopeId = sanitizeScopeId(useId())
  const [hasRoot, setHasRoot] = useState(false)
  const [parseErrors, setParseErrors] = useState<readonly OpenUIError[]>([])
  const [feedback, setFeedback] = useState<string | null>(null)

  const handleParseResult = useCallback((result: ParseResult | null) => {
    setHasRoot(Boolean(result?.root))
  }, [])

  const handleError = useCallback((errors: OpenUIError[]) => {
    setParseErrors(errors)
  }, [])

  const showTransientFeedback = useCallback((message: string) => {
    setFeedback(message)
    window.setTimeout(() => {
      setFeedback((current) => (current === message ? null : current))
    }, 2400)
  }, [])

  const handleAction = useCallback(
    (event: ActionEvent) => {
      if (event.type === BuiltinActionType.OpenUrl) {
        const safeUrl = resolveSafeOpenUiUrl(event.params?.url)
        if (!safeUrl) {
          return
        }
        if (actions) {
          actions.openExternalUrl(safeUrl)
        } else {
          openValidatedExternalUrl(safeUrl)
        }
        return
      }

      const prompt = formatOpenUiActionPrompt(event)
      const outcome = actions?.sendMessage(prompt) ?? 'unavailable'
      if (outcome === 'composed') {
        showTransientFeedback(
          t('components.native-chat.openUiInsertedDraft', 'Added to message draft')
        )
        return
      }
      if (outcome === 'unavailable' && typeof navigator !== 'undefined' && navigator.clipboard) {
        void navigator.clipboard.writeText(prompt).catch(() => undefined)
        showTransientFeedback(
          t('components.native-chat.openUiCopiedAction', 'Action copied to clipboard')
        )
      }
    },
    [actions, showTransientFeedback, t]
  )

  const renderCrashFallback = useCallback(
    (error: Error) => (
      <OpenUiFailureBanner
        message={
          error.message ||
          t('components.native-chat.openUiRenderError', 'Unable to render OpenUI block.')
        }
        onShowCode={onShowCode}
      />
    ),
    [onShowCode, t]
  )

  const settledWithFailure = !streaming && !hasRoot && code.trim().length > 0
  const firstErrorMessage =
    parseErrors[0]?.message ??
    t('components.native-chat.openUiInvalidSource', 'Could not parse this OpenUI block.')

  return (
    <div
      data-openui-canvas=""
      data-openui-scope={scopeId}
      className="relative min-w-0 max-w-full border-t border-chat-code-border bg-chat-canvas/60 px-3.5 py-3"
    >
      <ThemeProvider
        mode={scheme}
        cssSelector={`[data-openui-scope="${scopeId}"]`}
        lightTheme={ORCA_OPENUI_LIGHT_THEME}
        darkTheme={ORCA_OPENUI_DARK_THEME}
      >
        <OpenUiErrorBoundary resetKey={code} fallback={renderCrashFallback}>
          <Renderer
            response={code}
            library={orcaOpenUiLibrary}
            isStreaming={streaming}
            onAction={handleAction}
            onParseResult={handleParseResult}
            onError={handleError}
          />
        </OpenUiErrorBoundary>
      </ThemeProvider>
      {streaming && !hasRoot ? (
        <div className="flex items-center gap-2 py-2 text-xs text-chat-foreground-faint">
          <span className="size-1.5 animate-pulse rounded-full bg-chat-foreground-faint" />
          <span>{t('components.native-chat.openUiStreaming', 'Building interface…')}</span>
        </div>
      ) : null}
      {settledWithFailure ? (
        <OpenUiFailureBanner message={firstErrorMessage} onShowCode={onShowCode} />
      ) : null}
      {feedback ? (
        <div
          role="status"
          className="mt-2 inline-flex items-center rounded-md border border-chat-code-border bg-chat-code-surface px-2 py-1 text-xs text-chat-foreground-faint"
        >
          {feedback}
        </div>
      ) : null}
    </div>
  )
}

function OpenUiFailureBanner({
  message,
  onShowCode
}: {
  message: string
  onShowCode?: () => void
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div className="flex items-start justify-between gap-3 rounded-md border border-chat-code-border bg-chat-code-surface px-3 py-2 text-xs text-chat-foreground-faint">
      <div className="flex min-w-0 items-start gap-2">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
        <span className="min-w-0 break-words">{message}</span>
      </div>
      {onShowCode ? (
        <button
          type="button"
          onClick={onShowCode}
          className="shrink-0 rounded px-1.5 py-0.5 font-medium text-chat-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          {t('components.native-chat.openUiViewCode', 'View code')}
        </button>
      ) : null}
    </div>
  )
}
