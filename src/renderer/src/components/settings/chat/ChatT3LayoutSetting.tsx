import { useTranslate } from '@/i18n/use-translate'
import { Switch } from '@/components/ui/switch'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { nativeChatUsesT3Layout } from '../../../../../shared/native-chat/settings/native-chat-appearance-settings'

export function ChatT3LayoutSetting({
  settings,
  updateSettings,
  forceVisible
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void | Promise<void>
  forceVisible?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  if (forceVisible === false) {
    return null
  }
  const enabled = nativeChatUsesT3Layout(settings)
  return (
    <SettingsGroup id="chat-t3-layout" title={t('settings.chat.t3Layout.group', 'Chat theme')}>
      <SettingsRow
        label={t('settings.chat.t3Layout.label', 'T3 Code layout')}
        description={t(
          'settings.chat.t3Layout.description',
          'Uses the neutral T3 Code obsidian palette, borderless hairline tables, compact bubbles and calm inline code.'
        )}
        control={
          <Switch
            checked={enabled}
            onCheckedChange={(checked) =>
              void updateSettings({ nativeChatLayout: checked ? 't3code' : 'default' })
            }
            aria-label={t('settings.chat.t3Layout.label', 'T3 Code layout')}
          />
        }
      />
    </SettingsGroup>
  )
}
