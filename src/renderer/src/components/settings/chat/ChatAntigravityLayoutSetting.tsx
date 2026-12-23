import type { GlobalSettings } from '../../../../../shared/settings/global-settings-types'
import { nativeChatUsesAntigravityLayout } from '../../../../../shared/native-chat/settings/native-chat-appearance-settings'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStoreKey } from '@/store/use-app-store-keys'
import { matchesSettingsSearch } from '../search/settings-search'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { SettingsGroup } from '../section-layout/SettingsGroup'
import { SettingsSwitchRow } from '../form-controls/SettingsFormControls'

export function ChatAntigravityLayoutSetting({
  settings,
  updateSettings,
  forceVisible = false
}: {
  settings: GlobalSettings
  updateSettings: (updates: Partial<GlobalSettings>) => void
  forceVisible?: boolean
}): React.JSX.Element | null {
  const t = useTranslate()
  const query = useAppStoreKey('settingsSearchQuery')
  const title = t('settings.chat.antigravityLayout.title', 'Antigravity 1:1 chat layout')
  const description = t(
    'settings.chat.antigravityLayout.description',
    'Use Antigravity 2.x minimalist spacing, left-aligned user cards, vertical tool timelines, compact diff bars, and a floating rounded composer.'
  )
  const entry = {
    title,
    description,
    keywords: ['antigravity', 'layout', 'chat ui', 'minimal', 'agy', 'style'],
    targetSectionId: 'chat-antigravity-layout',
    category: 'chat'
  }
  if (!forceVisible && !matchesSettingsSearch(query, [entry])) {
    return null
  }
  const enabled = nativeChatUsesAntigravityLayout(settings)
  return (
    <SettingsGroup>
      <SearchableSetting
        {...entry}
        id={entry.targetSectionId}
        forceVisible={forceVisible}
        className="max-w-none"
      >
        <SettingsSwitchRow
          label={title}
          description={description}
          checked={enabled}
          ariaLabel={title}
          onChange={() => updateSettings({ nativeChatAntigravityLayout: !enabled })}
        />
      </SearchableSetting>
    </SettingsGroup>
  )
}
