import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import type { RuntimeClientTarget } from '../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import {
  CHAT_TRANSLATION_SETTINGS_ID,
  type ChatTranslationResult
} from '../../../../../shared/native-chat/native-chat-translation'

export function ChatTranslationError({
  error,
  target,
  onRetry
}: {
  error: Extract<ChatTranslationResult, { error: string }>['error'] | null
  target: RuntimeClientTarget | undefined
  onRetry?: () => void
}): React.JSX.Element | null {
  const t = useTranslate()
  if (!error) {
    return null
  }
  const configure = (): void => {
    const { openSettingsTarget, openSettingsPage } = useAppStore.getState()
    openSettingsTarget({
      pane: 'chat',
      repoId: null,
      sectionId: CHAT_TRANSLATION_SETTINGS_ID,
      hostScope: target
    })
    openSettingsPage()
  }
  return (
    <div
      role="status"
      className="mt-1 flex flex-wrap items-center gap-2 text-xs text-chat-foreground-faint"
    >
      {error === 'not-configured' ? (
        <>
          <span>
            {t(
              'components.native-chat.translation.notConfigured',
              'Set up a translation provider on this host.'
            )}
          </span>
          <Button type="button" variant="link-underlined" size="inlineText" onClick={configure}>
            {t('components.native-chat.translation.configure', 'Open translation settings')}
          </Button>
        </>
      ) : error === 'host-update-required' ? (
        t(
          'settings.chat.translation.updateHost',
          'Update Orca on this host to configure translation.'
        )
      ) : (
        <>
          <span>
            {t('components.native-chat.translation.failed', 'Translation failed. Try again.')}
          </span>
          {onRetry ? (
            <Button type="button" variant="link-underlined" size="inlineText" onClick={onRetry}>
              {t('components.native-chat.translation.retry', 'Retry')}
            </Button>
          ) : null}
        </>
      )}
    </div>
  )
}
