import {
  completePluginAppThemeTokens,
  type PluginThemeTokenColorRule
} from '../plugins/artifacts/plugin-theme-artifact'
import { createT3ObsidianTheme } from './t3-obsidian-theme'

export type BuiltinAppThemeId =
  | 'builtin:t3-obsidian'
  | 'builtin:obsidian-dark'
  | 'builtin:warm-charcoal'
  | 'builtin:daylight-crystal'
  | 'builtin:warm-alabaster'

export type BuiltinAppTheme = {
  id: BuiltinAppThemeId
  revision: string
  base: 'light' | 'dark'
  label: string
  labelKey: string
  background: string
  accent: string
  tokens: Record<string, string>
  tokenColors: PluginThemeTokenColorRule[]
}

const DARK_SYNTAX: PluginThemeTokenColorRule[] = [
  { scope: ['comment'], settings: { foreground: '#6b7280' } },
  { scope: ['string'], settings: { foreground: '#7dd3a8' } },
  { scope: ['keyword', 'storage'], settings: { foreground: '#c4b5fd' } },
  { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#7dd3fc' } },
  { scope: ['entity.name.function', 'support.function'], settings: { foreground: '#93c5fd' } },
  { scope: ['entity.name.type', 'support.type'], settings: { foreground: '#fcd34d' } },
  { scope: ['entity.name.tag'], settings: { foreground: '#fda4af' } }
]

const WARM_DARK_SYNTAX: PluginThemeTokenColorRule[] = [
  { scope: ['comment'], settings: { foreground: '#8c7f72' } },
  { scope: ['string'], settings: { foreground: '#a3c98d' } },
  { scope: ['keyword', 'storage'], settings: { foreground: '#e59a7a' } },
  { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#7ec4cf' } },
  { scope: ['entity.name.function', 'support.function'], settings: { foreground: '#e0b068' } },
  { scope: ['entity.name.type', 'support.type'], settings: { foreground: '#f0cb83' } },
  { scope: ['entity.name.tag'], settings: { foreground: '#e08383' } }
]

const LIGHT_SYNTAX: PluginThemeTokenColorRule[] = [
  { scope: ['comment'], settings: { foreground: '#64748b' } },
  { scope: ['string'], settings: { foreground: '#15803d' } },
  { scope: ['keyword', 'storage'], settings: { foreground: '#6d28d9' } },
  { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#0369a1' } },
  { scope: ['entity.name.function', 'support.function'], settings: { foreground: '#1d4ed8' } },
  { scope: ['entity.name.type', 'support.type'], settings: { foreground: '#b45309' } },
  { scope: ['entity.name.tag'], settings: { foreground: '#be123c' } }
]

const WARM_LIGHT_SYNTAX: PluginThemeTokenColorRule[] = [
  { scope: ['comment'], settings: { foreground: '#786b5d' } },
  { scope: ['string'], settings: { foreground: '#3f6212' } },
  { scope: ['keyword', 'storage'], settings: { foreground: '#9a3412' } },
  { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#0e7490' } },
  { scope: ['entity.name.function', 'support.function'], settings: { foreground: '#b45309' } },
  { scope: ['entity.name.type', 'support.type'], settings: { foreground: '#a16207' } },
  { scope: ['entity.name.tag'], settings: { foreground: '#b91c1c' } }
]

export const BUILTIN_APP_THEMES: readonly BuiltinAppTheme[] = [
  createT3ObsidianTheme(DARK_SYNTAX),
  {
    id: 'builtin:obsidian-dark',
    revision: '1',
    base: 'dark',
    label: 'Obsidian Dark',
    labelKey: 'settings.appearance.presets.obsidianDark',
    background: '#0b0d12',
    accent: '#5b8def',
    tokens: completePluginAppThemeTokens({
      '--background': '#0b0d12',
      '--editor-surface': '#0d1016',
      '--foreground': '#e6eaf2',
      '--card': '#12151d',
      '--card-foreground': '#e6eaf2',
      '--popover': '#141822',
      '--popover-foreground': '#e6eaf2',
      '--primary': '#5b8def',
      '--primary-foreground': '#080c14',
      '--secondary': '#181d28',
      '--secondary-foreground': '#dde3ee',
      '--muted': '#151923',
      '--muted-foreground': '#94a0b8',
      '--accent': '#1d2433',
      '--accent-foreground': '#edf1f8',
      '--border': '#242b3a',
      '--floating-border': '#2c3548',
      '--input': '#242b3a',
      '--ring': '#5b8def',
      '--sidebar': '#0f1219',
      '--sidebar-foreground': '#dde3ee',
      '--sidebar-accent': '#1a2030',
      '--sidebar-accent-foreground': '#edf1f8',
      '--sidebar-border': '#1e2432',
      '--tab-bar': '#0a0c11',
      '--tab-active': '#141822',
      '--tab-active-foreground': '#f0f3f9',
      '--tab-inactive': '#0a0c11',
      '--tab-inactive-foreground': '#8b96ad',
      '--chat-user-message': '#181f2e',
      '--chat-code-block': '#0f131b',
      '--chat-inline-code': '#1a2130',
      '--chat-inline-code-foreground': '#c8d8f8',
      '--chat-inline-code-border': '#263044',
      '--text-link': '#7ba5f7',
      '--editor-selection': '#264070',
      '--chart-1': '#5b8def',
      '--chart-2': '#4ade80',
      '--chart-3': '#fbbf24',
      '--chart-4': '#a78bfa',
      '--chart-5': '#38bdf8'
    }),
    tokenColors: DARK_SYNTAX
  },
  {
    id: 'builtin:warm-charcoal',
    revision: '1',
    base: 'dark',
    label: 'Warm Charcoal',
    labelKey: 'settings.appearance.presets.warmCharcoal',
    background: '#141110',
    accent: '#e0a458',
    tokens: completePluginAppThemeTokens({
      '--background': '#141110',
      '--editor-surface': '#171312',
      '--foreground': '#efe6db',
      '--card': '#1c1816',
      '--card-foreground': '#efe6db',
      '--popover': '#211c19',
      '--popover-foreground': '#efe6db',
      '--primary': '#e0a458',
      '--primary-foreground': '#1a1208',
      '--secondary': '#26201c',
      '--secondary-foreground': '#ebe0d3',
      '--muted': '#201b18',
      '--muted-foreground': '#b3a394',
      '--accent': '#2d2621',
      '--accent-foreground': '#f5ede3',
      '--border': '#352c26',
      '--floating-border': '#41362e',
      '--input': '#352c26',
      '--ring': '#e0a458',
      '--sidebar': '#181412',
      '--sidebar-foreground': '#e8ddd0',
      '--sidebar-accent': '#29221d',
      '--sidebar-accent-foreground': '#f5ede3',
      '--sidebar-border': '#2b241f',
      '--tab-bar': '#110e0d',
      '--tab-active': '#1f1a17',
      '--tab-active-foreground': '#f6efe6',
      '--tab-inactive': '#110e0d',
      '--tab-inactive-foreground': '#9f8f80',
      '--chat-user-message': '#261f1a',
      '--chat-code-block': '#191513',
      '--chat-inline-code': '#2a221c',
      '--chat-inline-code-foreground': '#f0d5b0',
      '--chat-inline-code-border': '#3d322a',
      '--text-link': '#eab56f',
      '--editor-selection': '#4a3721',
      '--chart-1': '#e0a458',
      '--chart-2': '#8fbc8f',
      '--chart-3': '#f0cb83',
      '--chart-4': '#d48d9e',
      '--chart-5': '#7ec4cf'
    }),
    tokenColors: WARM_DARK_SYNTAX
  },
  {
    id: 'builtin:daylight-crystal',
    revision: '1',
    base: 'light',
    label: 'Daylight Crystal',
    labelKey: 'settings.appearance.presets.daylightCrystal',
    background: '#f6f8fc',
    accent: '#2563eb',
    tokens: completePluginAppThemeTokens({
      '--background': '#f6f8fc',
      '--editor-surface': '#fbfcfe',
      '--foreground': '#141923',
      '--card': '#ffffff',
      '--card-foreground': '#141923',
      '--popover': '#ffffff',
      '--popover-foreground': '#141923',
      '--primary': '#2563eb',
      '--primary-foreground': '#ffffff',
      '--secondary': '#eaf0f8',
      '--secondary-foreground': '#1d2433',
      '--muted': '#eef2f9',
      '--muted-foreground': '#516078',
      '--accent': '#e2e9f5',
      '--accent-foreground': '#0f172a',
      '--border': '#d3dceb',
      '--floating-border': '#c6d1e3',
      '--input': '#d3dceb',
      '--ring': '#2563eb',
      '--sidebar': '#eef2f8',
      '--sidebar-foreground': '#1d2433',
      '--sidebar-accent': '#dfe7f4',
      '--sidebar-accent-foreground': '#0f172a',
      '--sidebar-border': '#d5deec',
      '--tab-bar': '#e8edf6',
      '--tab-active': '#f8fafd',
      '--tab-active-foreground': '#0f172a',
      '--tab-inactive': '#e8edf6',
      '--tab-inactive-foreground': '#55657d',
      '--chat-user-message': '#e8effb',
      '--chat-code-block': '#eef2f8',
      '--chat-inline-code': '#e5ecf7',
      '--chat-inline-code-foreground': '#1e3a8a',
      '--chat-inline-code-border': '#cfdaec',
      '--text-link': '#1d4ed8',
      '--editor-selection': '#cfe0ff',
      '--chart-1': '#2563eb',
      '--chart-2': '#16a34a',
      '--chart-3': '#d97706',
      '--chart-4': '#7c3aed',
      '--chart-5': '#0284c7'
    }),
    tokenColors: LIGHT_SYNTAX
  },
  {
    id: 'builtin:warm-alabaster',
    revision: '1',
    base: 'light',
    label: 'Warm Alabaster',
    labelKey: 'settings.appearance.presets.warmAlabaster',
    background: '#f7f3eb',
    accent: '#b45309',
    tokens: completePluginAppThemeTokens({
      '--background': '#f7f3eb',
      '--editor-surface': '#fcf9f4',
      '--foreground': '#261e16',
      '--card': '#fdfaf5',
      '--card-foreground': '#261e16',
      '--popover': '#fdfaf5',
      '--popover-foreground': '#261e16',
      '--primary': '#b45309',
      '--primary-foreground': '#fffaf2',
      '--secondary': '#ece5d7',
      '--secondary-foreground': '#2e241b',
      '--muted': '#f0e9dd',
      '--muted-foreground': '#695848',
      '--accent': '#e5dccb',
      '--accent-foreground': '#1f1710',
      '--border': '#d8cebc',
      '--floating-border': '#cbc0ab',
      '--input': '#d8cebc',
      '--ring': '#b45309',
      '--sidebar': '#efe8db',
      '--sidebar-foreground': '#2e241b',
      '--sidebar-accent': '#e2d8c6',
      '--sidebar-accent-foreground': '#1f1710',
      '--sidebar-border': '#d9cfbe',
      '--tab-bar': '#e9e1d2',
      '--tab-active': '#f9f5ee',
      '--tab-active-foreground': '#1f1710',
      '--tab-inactive': '#e9e1d2',
      '--tab-inactive-foreground': '#665645',
      '--chat-user-message': '#ebe2d3',
      '--chat-code-block': '#efe8dc',
      '--chat-inline-code': '#e8dfd0',
      '--chat-inline-code-foreground': '#78350f',
      '--chat-inline-code-border': '#d5cab6',
      '--text-link': '#9a3412',
      '--editor-selection': '#f3dfc2',
      '--chart-1': '#b45309',
      '--chart-2': '#4d7c0f',
      '--chart-3': '#ca8a04',
      '--chart-4': '#9f1239',
      '--chart-5': '#0f766e'
    }),
    tokenColors: WARM_LIGHT_SYNTAX
  }
]

const BUILTIN_THEME_BY_ID = new Map<string, BuiltinAppTheme>(
  BUILTIN_APP_THEMES.map((theme) => [theme.id, theme])
)

export function isBuiltinAppThemeId(value: unknown): value is BuiltinAppThemeId {
  return typeof value === 'string' && BUILTIN_THEME_BY_ID.has(value)
}

export function listBuiltinAppThemes(base: 'light' | 'dark'): readonly BuiltinAppTheme[] {
  return BUILTIN_APP_THEMES.filter((theme) => theme.base === base)
}

export function findBuiltinAppTheme(
  id: string | null | undefined,
  base?: 'light' | 'dark'
): BuiltinAppTheme | null {
  if (!id) {
    return null
  }
  const found = BUILTIN_THEME_BY_ID.get(id) ?? null
  if (!found || (base && found.base !== base)) {
    return null
  }
  return found
}
