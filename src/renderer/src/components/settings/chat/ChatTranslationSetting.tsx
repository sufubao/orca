import { useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { isChatTranslationHostUpdateRequired } from '../../native-chat/translation/chat-translation-rpc-error'
import { useAppStore } from '../../../store/index'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import type { SettingsHostScope } from '../host-scope/settings-host-scope'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { matchesSettingsSearch } from '../search/settings-search'
import {
  CHAT_TRANSLATION_SETTINGS_ID,
  type ChatTranslationProvider
} from '../../../../../shared/native-chat/native-chat-translation'

export function getChatTranslationSearchEntry(t: Translate) {
  return {
    title: t('settings.chat.translation.title', 'Translation'),
    description: t(
      'settings.chat.translation.description',
      'Translate drafts to English and replies to Chinese on demand.'
    ),
    targetSectionId: CHAT_TRANSLATION_SETTINGS_ID
  }
}

function TranslationProviderForm({ target }: Pick<SettingsHostScope, 'target'>) {
  const t = useTranslate()
  const id = useId()
  const [provider, setProvider] = useState<ChatTranslationProvider | null>(null)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'unsupported'>('loading')
  const [notice, setNotice] = useState<string | null>(null)
  const environmentId = target.kind === 'environment' ? target.environmentId : undefined

  function apply(next: ChatTranslationProvider | null): void {
    setProvider(next)
    setBaseUrl(next?.baseUrl ?? '')
    setModel(next?.model ?? '')
    setApiKey('')
  }

  useEffect(() => {
    const controller = new AbortController()
    void callRuntimeRpc<ChatTranslationProvider | null>(
      environmentId ? { kind: 'environment', environmentId } : { kind: 'local' },
      'nativeChat.translationProvider.status',
      undefined,
      { signal: controller.signal }
    )
      .then((next) => {
        if (!controller.signal.aborted) {
          apply(next)
          setStatus('ready')
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setStatus(isChatTranslationHostUpdateRequired(error) ? 'unsupported' : 'ready')
        }
      })
    return () => controller.abort()
  }, [environmentId])

  const save = async (clear: boolean): Promise<void> => {
    setStatus('saving')
    setNotice(null)
    try {
      const next = await callRuntimeRpc<ChatTranslationProvider | null>(
        target,
        clear ? 'nativeChat.translationProvider.clear' : 'nativeChat.translationProvider.save',
        clear ? undefined : { baseUrl, model, apiKey }
      )
      apply(next)
      setNotice(t('settings.chat.translation.saved', 'Translation settings saved.'))
    } catch {
      setNotice(
        t('settings.chat.translation.saveFailed', 'Check the provider settings and try again.')
      )
    } finally {
      setStatus('ready')
    }
  }

  if (status === 'unsupported') {
    return (
      <SettingsRow
        label={t(
          'settings.chat.translation.updateHost',
          'Update Orca on this host to configure translation.'
        )}
        control={null}
      />
    )
  }
  const disabled = status !== 'ready'
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save(false)
      }}
    >
      <SettingsRow
        label={t('settings.chat.translation.baseUrl', 'Provider base URL')}
        description={t(
          'settings.chat.translation.providerDetails',
          'Use an OpenAI-compatible endpoint. Orca sends text here when you click Translate.'
        )}
        htmlFor={`${id}-url`}
        control={
          <Input
            id={`${id}-url`}
            className="w-60 max-w-full"
            type="url"
            value={baseUrl}
            spellCheck={false}
            required
            maxLength={2048}
            disabled={disabled}
            onChange={(event) => setBaseUrl(event.target.value)}
          />
        }
      />
      <SettingsRow
        label={t('settings.chat.translation.model', 'Model')}
        htmlFor={`${id}-model`}
        control={
          <Input
            id={`${id}-model`}
            className="w-60 max-w-full"
            value={model}
            spellCheck={false}
            required
            maxLength={256}
            disabled={disabled}
            onChange={(event) => setModel(event.target.value)}
          />
        }
      />
      <SettingsRow
        label={t('settings.chat.translation.apiKey', 'API key')}
        htmlFor={`${id}-key`}
        control={
          <Input
            id={`${id}-key`}
            className="w-60 max-w-full"
            value={apiKey}
            type="password"
            autoComplete="off"
            maxLength={4096}
            placeholder={
              provider?.hasApiKey && provider.baseUrl === baseUrl.trim()
                ? t('settings.chat.translation.keepKey', 'Keep saved key')
                : t('settings.chat.translation.optional', 'Optional')
            }
            disabled={disabled}
            onChange={(event) => setApiKey(event.target.value)}
          />
        }
      />
      <SettingsRow
        label={
          notice ? (
            <span role="status" className="text-muted-foreground">
              {notice}
            </span>
          ) : null
        }
        control={
          <div className="flex gap-2">
            {provider ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => void save(true)}
              >
                {t('settings.chat.translation.remove', 'Remove')}
              </Button>
            ) : null}
            <Button type="submit" size="sm" disabled={disabled || !baseUrl.trim() || !model.trim()}>
              {t('settings.chat.translation.save', 'Save')}
            </Button>
          </div>
        }
      />
    </form>
  )
}

export function ChatTranslationSetting({
  hostScope,
  forceVisible
}: {
  hostScope: SettingsHostScope
  forceVisible: boolean
}) {
  const t = useTranslate()
  const query = useAppStore((state) => state.settingsSearchQuery)
  const entry = getChatTranslationSearchEntry(t)
  if (!hostScope.available || (!forceVisible && !matchesSettingsSearch(query, [entry]))) {
    return null
  }
  return (
    <SettingsGroup id={entry.targetSectionId} title={entry.title} description={entry.description}>
      <TranslationProviderForm
        key={hostScope.target.kind === 'local' ? 'local' : hostScope.target.environmentId}
        target={hostScope.target}
      />
    </SettingsGroup>
  )
}
