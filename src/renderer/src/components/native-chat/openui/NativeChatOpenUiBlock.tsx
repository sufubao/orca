import React, { Suspense, lazy, useCallback } from 'react'
import { WrapText } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { withoutRenderedCodeNewline } from '@/lib/clipboard/clipboard-line-endings'
import { NativeChatCopyButton } from '../messages/actions/NativeChatCopyButton'
import { useNativeChatDisclosure } from '../messages/disclosure/native-chat-disclosure-store'
import { NativeChatHighlightedCode } from '../markdown/code/NativeChatHighlightedCode'
import { useNativeChatFindInDrawnSource } from '../viewport/find/NativeChatFindDrawnSource'

const LazyNativeChatOpenUiRenderer = lazy(() => import('./NativeChatOpenUiRenderer'))

export function NativeChatOpenUiBlock({
  code,
  language,
  blockKey,
  streaming
}: {
  code: string
  language: string
  blockKey: string | undefined
  streaming: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const { open: showCode, setOpen: setShowCode } = useNativeChatDisclosure(
    blockKey && `code-openui-source:${blockKey}`,
    false
  )
  const { open: wrapped, setOpen: setWrapped } = useNativeChatDisclosure(
    blockKey && `code-wrap:${blockKey}`,
    false
  )
  const showingUi = !showCode
  // Keep Cmd+F matches visible when the OpenUI source is folded behind the UI canvas.
  const foundUnderUi = useNativeChatFindInDrawnSource(showingUi ? code : null)
  const sourceHidden = showingUi && !foundUnderUi
  const handleShowCode = useCallback(() => setShowCode(true), [setShowCode])

  const wrapLabel = wrapped
    ? t('components.native-chat.disableLineWrap', 'Disable line wrap')
    : t('components.native-chat.wrapLines', 'Wrap lines')

  return (
    <div
      dir="ltr"
      data-native-chat-code-block={code ? '' : undefined}
      data-native-chat-openui-block=""
      className="group/code relative my-3 min-w-0 max-w-full overflow-hidden rounded-lg border border-chat-code-border bg-chat-code-surface"
    >
      <div className="flex h-8.5 items-center justify-between gap-2 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <ToggleGroup
            type="single"
            variant="segmented-pill"
            spacing={0.5}
            value={showingUi ? 'ui' : 'code'}
            onValueChange={(value) => value && setShowCode(value === 'code')}
            aria-label={t('components.native-chat.openUiView', 'OpenUI view')}
          >
            <ToggleGroupItem value="ui">
              {t('components.native-chat.openUiViewUi', 'UI')}
            </ToggleGroupItem>
            <ToggleGroupItem value="code">
              {t('components.native-chat.htmlViewCode', 'Code')}
            </ToggleGroupItem>
          </ToggleGroup>
          <span
            data-code-language={language}
            data-native-chat-find-skip
            className="hidden truncate font-sans text-xs text-chat-foreground-faint sm:inline"
          >
            OpenUI
          </span>
          {streaming ? (
            <span
              data-native-chat-find-skip
              className="inline-flex items-center gap-1 font-sans text-2xs text-chat-foreground-faint"
            >
              <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
              {t('components.native-chat.openUiLive', 'Live')}
            </span>
          ) : null}
        </div>
        {code ? (
          <div className="flex shrink-0 items-center gap-0.5">
            {!sourceHidden ? (
              <button
                type="button"
                onClick={() => setWrapped(!wrapped)}
                aria-label={wrapLabel}
                aria-pressed={wrapped}
                title={wrapLabel}
                className="flex size-6 shrink-0 items-center justify-center rounded-md text-chat-foreground-faint transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
              >
                <WrapText className="size-3.5" />
              </button>
            ) : null}
            <NativeChatCopyButton
              platformLineEndings
              text={withoutRenderedCodeNewline(code)}
              label={t('components.native-chat.copyCode', 'Copy code')}
            />
          </div>
        ) : null}
      </div>

      {showingUi ? (
        <Suspense
          fallback={
            <div className="flex items-center gap-2 border-t border-chat-code-border bg-chat-canvas/60 px-3.5 py-4 text-xs text-chat-foreground-faint">
              <span className="size-1.5 animate-pulse rounded-full bg-chat-foreground-faint" />
              <span>{t('components.native-chat.openUiLoading', 'Loading OpenUI…')}</span>
            </div>
          }
        >
          <LazyNativeChatOpenUiRenderer
            code={code}
            streaming={streaming}
            onShowCode={handleShowCode}
          />
        </Suspense>
      ) : null}

      <pre
        data-native-chat-code-content
        hidden={sourceHidden}
        className={cn(
          'scrollbar-sleek m-0 max-w-full font-mono text-chat-code text-chat-code-foreground px-3 pb-3',
          wrapped ? 'whitespace-pre-wrap [overflow-wrap:anywhere]' : 'overflow-x-auto',
          foundUnderUi ? 'border-t border-chat-code-border pt-3' : 'pt-0.5'
        )}
      >
        <code>
          {!sourceHidden ? (
            <NativeChatHighlightedCode code={code} language="typescript" streaming={streaming} />
          ) : (
            code
          )}
        </code>
      </pre>
    </div>
  )
}
