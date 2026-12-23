import { useEffect, useId, useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { callRuntimeRpc } from '@/runtime/rpc/calls/runtime-rpc-call'
import { isChatTranslationHostUpdateRequired } from '../../native-chat/translation/chat-translation-rpc-error'
import {
  setChatTranslationDisplayMode,
  useChatTranslationDisplayMode
} from '../../native-chat/translation/chat-translation-preferences'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { SettingsRow, SettingsSegmentedControl } from '../form-controls/SettingsFormControls'
import type { SettingsHostScope } from '../host-scope/settings-host-scope'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { matchesSettingsSearch } from '../search/settings-search'
import { ChatTranslationFormActions } from './ChatTranslationFormActions'
import {
  CHAT_TRANSLATION_SETTINGS_ID,
  type ChatTranslationCacheClearResult,
  type ChatTranslationDisplayMode,
  type ChatTranslationModelsResult,
  type ChatTranslationProvider,
  type ChatTranslationTestResult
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
  const displayMode = useChatTranslationDisplayMode()
  const [provider, setProvider] = useState<ChatTranslationProvider | null>(null)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [models, setModels] = useState<string[]>([])
  const [busy, setBusy] = useState<null | 'saving' | 'models' | 'testing' | 'clearing'>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'unsupported'>('loading')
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
    setBusy('saving')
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
      setBusy(null)
    }
  }

  const formatError = (
    error: 'auth' | 'invalid-url' | 'http' | 'network' | 'not-configured',
    fallbackKey: string,
    fallbackText: string
  ): string =>
    error === 'auth'
      ? t('settings.chat.translation.authFailed', 'Authentication failed. Check the API key.')
      : error === 'invalid-url'
        ? t('settings.chat.translation.invalidUrl', 'Enter a valid HTTP or HTTPS base URL.')
        : t(fallbackKey, fallbackText)

  const handleActionError = (error: unknown, fallbackKey: string, fallbackText: string): string =>
    isChatTranslationHostUpdateRequired(error)
      ? t(
          'settings.chat.translation.updateHost',
          'Update Orca on this host to configure translation.'
        )
      : t(fallbackKey, fallbackText)

  const fetchModels = async (): Promise<void> => {
    if (!baseUrl.trim()) {
      return
    }
    setBusy('models')
    setNotice(null)
    try {
      const result = await callRuntimeRpc<ChatTranslationModelsResult>(
        target,
        'nativeChat.translationProvider.listModels',
        { baseUrl, apiKey }
      )
      if (result.ok) {
        setModels(result.models)
        if (result.models.length > 0 && !model.trim()) {
          setModel(result.models[0]!)
        }
        setNotice(
          result.models.length > 0
            ? t('settings.chat.translation.modelsLoaded', 'Loaded {{count}} models.', {
                count: result.models.length
              })
            : t('settings.chat.translation.noModels', 'Endpoint returned no models.')
        )
      } else {
        setNotice(
          formatError(
            result.error,
            'settings.chat.translation.modelsFailed',
            'Could not load models from endpoint.'
          )
        )
      }
    } catch (error) {
      setNotice(
        handleActionError(
          error,
          'settings.chat.translation.modelsFailed',
          'Could not load models from endpoint.'
        )
      )
    } finally {
      setBusy(null)
    }
  }

  const testConnection = async (): Promise<void> => {
    if (!baseUrl.trim() || !model.trim()) {
      return
    }
    setBusy('testing')
    setNotice(null)
    try {
      const result = await callRuntimeRpc<ChatTranslationTestResult>(
        target,
        'nativeChat.translationProvider.test',
        { baseUrl, model, apiKey }
      )
      setNotice(
        result.ok
          ? t('settings.chat.translation.testOk', 'Connected in {{ms}} ms: “{{sample}}”', {
              ms: result.latencyMs,
              sample: result.sample
            })
          : formatError(
              result.error,
              'settings.chat.translation.testFailed',
              'Connection test failed.'
            )
      )
    } catch (error) {
      setNotice(
        handleActionError(error, 'settings.chat.translation.testFailed', 'Connection test failed.')
      )
    } finally {
      setBusy(null)
    }
  }

  const clearCache = async (): Promise<void> => {
    setBusy('clearing')
    setNotice(null)
    try {
      const result = await callRuntimeRpc<ChatTranslationCacheClearResult>(
        target,
        'nativeChat.translationProvider.clearCache',
        undefined
      )
      setNotice(
        t('settings.chat.translation.cacheCleared', 'Cleared {{count}} cached entries.', {
          count: result.cleared
        })
      )
    } catch {
      setNotice(t('settings.chat.translation.cacheClearFailed', 'Could not clear cache.'))
    } finally {
      setBusy(null)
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
  const disabled = status !== 'ready' || busy !== null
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
          <div className="flex items-center gap-1.5">
            <Input
              id={`${id}-model`}
              list={`${id}-models`}
              className="w-60 max-w-full"
              value={model}
              spellCheck={false}
              required
              maxLength={256}
              disabled={disabled}
              onChange={(event) => setModel(event.target.value)}
            />
            {models.length > 0 ? (
              <datalist id={`${id}-models`}>
                {models.map((entry) => (
                  <option key={entry} value={entry} />
                ))}
              </datalist>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t('settings.chat.translation.fetchModels', 'Fetch models')}
              title={t('settings.chat.translation.fetchModels', 'Fetch models')}
              disabled={disabled || !baseUrl.trim()}
              onClick={() => void fetchModels()}
            >
              {busy === 'models' ? (
                <Loader2 className="size-3.5 motion-safe:animate-spin" />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
            </Button>
          </div>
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
        label={t('settings.chat.translation.displayMode', 'Display mode')}
        description={t(
          'settings.chat.translation.displayModeDescription',
          'Show only the translation or stack it below the original text.'
        )}
        control={
          <SettingsSegmentedControl<ChatTranslationDisplayMode>
            ariaLabel={t('settings.chat.translation.displayMode', 'Display mode')}
            value={displayMode}
            onChange={setChatTranslationDisplayMode}
            options={[
              {
                value: 'replace',
                label: t('settings.chat.translation.modeReplace', 'Replace')
              },
              {
                value: 'bilingual',
                label: t('settings.chat.translation.modeBilingual', 'Bilingual')
              }
            ]}
          />
        }
      />
      <ChatTranslationFormActions
        busy={busy}
        disabled={disabled}
        canSubmit={Boolean(baseUrl.trim() && model.trim())}
        hasProvider={Boolean(provider)}
        notice={notice}
        onClearCache={() => void clearCache()}
        onTest={() => void testConnection()}
        onRemove={() => void save(true)}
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
  const query = useAppStoreKey('settingsSearchQuery')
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
