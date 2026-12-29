import type { ActiveRightSidebarTab } from '../../../../../shared/ui-chrome/ui-chrome-types'
import { resolvePluginIconGlyph } from '../../plugins/plugin-icon-glyphs'
import { Puzzle, type LucideIcon } from 'lucide-react'

export const BOT_CUSTOM_PANEL_TAB_PREFIX = 'plugin:orca.bot-panel/'
export const BOT_CUSTOM_PANELS_DIR = 'panels'
export const BOT_CUSTOM_PANEL_MIN_REFRESH_SECONDS = 5
export const BOT_CUSTOM_PANEL_MAX_REFRESH_SECONDS = 3600

export type BotCustomPanelType = 'openui' | 'markdown' | 'html'

export type BotCustomPanelDescriptor = {
  id: string
  title: string
  icon?: string
  type: BotCustomPanelType
  /** Path relative to the bot/group home folder (e.g. `panels/pr-board/panel.openui`). */
  entryPath: string
  /** Path to `panel.json` relative to the bot/group home folder, if manifest-backed. */
  manifestPath: string | null
  /** Optional JSON data file relative to the bot/group home folder. */
  dataPath: string | null
  description?: string
  order: number
  badge?: number
  refreshSeconds?: number
}

const PANEL_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const WINDOWS_DRIVE_PATTERN = /^[a-zA-Z]:/

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) {
      return true
    }
  }
  return false
}

const ICON_ALIASES: Record<string, string> = {
  dashboard: 'gauge',
  'layout-dashboard': 'gauge',
  chart: 'bar-chart-3',
  'bar-chart': 'bar-chart-3',
  analytics: 'bar-chart-3',
  pr: 'branch',
  'git-pull-request': 'branch',
  'git-branch': 'branch',
  sparkles: 'star',
  kanban: 'layers',
  board: 'layers',
  radar: 'activity',
  monitor: 'activity',
  shield: 'check',
  'shield-check': 'check',
  'book-open': 'book',
  docs: 'book',
  compass: 'globe',
  flame: 'zap',
  tool: 'wrench',
  console: 'terminal'
}

export function isBotCustomPanelTab(tab: string | null | undefined): boolean {
  return typeof tab === 'string' && tab.startsWith(BOT_CUSTOM_PANEL_TAB_PREFIX)
}

export function botCustomPanelTabId(panelId: string): ActiveRightSidebarTab {
  return `${BOT_CUSTOM_PANEL_TAB_PREFIX}${panelId}` as ActiveRightSidebarTab
}

export function botCustomPanelIdFromTab(tab: string | null | undefined): string | null {
  if (!isBotCustomPanelTab(tab)) {
    return null
  }
  const id = tab!.slice(BOT_CUSTOM_PANEL_TAB_PREFIX.length)
  return sanitizeBotPanelId(id)
}

export function sanitizeBotPanelId(raw: string): string | null {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replaceAll('_', '-')
    .replaceAll(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return normalized.length <= 64 && PANEL_ID_PATTERN.test(normalized) ? normalized : null
}

/** Validates a relative path stays strictly inside its owning directory without traversal. */
export function sanitizeBotPanelRelativePath(input: string): string | null {
  if (typeof input !== 'string') {
    return null
  }
  const trimmed = input.trim()
  if (!trimmed || hasControlChar(trimmed)) {
    return null
  }
  const posix = trimmed.replaceAll('\\', '/')
  if (posix.startsWith('/') || WINDOWS_DRIVE_PATTERN.test(posix)) {
    return null
  }
  const segments = posix.split('/')
  const cleaned: string[] = []
  for (const segment of segments) {
    if (!segment || segment === '.') {
      continue
    }
    if (segment === '..') {
      return null
    }
    cleaned.push(segment)
  }
  return cleaned.length > 0 ? cleaned.join('/') : null
}

export function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function resolveBotCustomPanelIcon(iconName: string | undefined): LucideIcon {
  if (!iconName) {
    return Puzzle
  }
  const normalized = iconName.trim().toLowerCase()
  const mapped = ICON_ALIASES[normalized] ?? iconName
  return resolvePluginIconGlyph(mapped, Puzzle)
}

export function inferPanelTypeFromPath(filePath: string): BotCustomPanelType | null {
  const lower = filePath.toLowerCase()
  if (lower.endsWith('.openui')) {
    return 'openui'
  }
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) {
    return 'markdown'
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return 'html'
  }
  return null
}

function defaultEntryForType(type: BotCustomPanelType): string {
  switch (type) {
    case 'openui':
      return 'panel.openui'
    case 'markdown':
      return 'index.md'
    case 'html':
      return 'index.html'
  }
}

function humanizePanelTitle(id: string): string {
  return id
    .replaceAll(/[-_]+/g, ' ')
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase())
    .trim()
}

function parsePositiveInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined
  }
  const rounded = Math.round(value)
  if (rounded < min) {
    return undefined
  }
  return Math.min(rounded, max)
}

/** Parses `<home>/panels/<dirName>/panel.json` into a validated panel descriptor. */
export function parseBotCustomPanelManifest(
  dirName: string,
  rawJson: string
): BotCustomPanelDescriptor | null {
  const safeDir = sanitizeBotPanelRelativePath(dirName)
  if (!safeDir || safeDir.includes('/')) {
    return null
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null
  }
  const record = parsed as Record<string, unknown>
  const id = sanitizeBotPanelId(typeof record.id === 'string' ? record.id : safeDir)
  if (!id) {
    return null
  }
  const explicitType =
    record.type === 'openui' || record.type === 'markdown' || record.type === 'html'
      ? record.type
      : null
  const rawEntry = typeof record.entry === 'string' ? record.entry : null
  const inferredType = rawEntry ? inferPanelTypeFromPath(rawEntry) : null
  const type: BotCustomPanelType = explicitType ?? inferredType ?? 'openui'
  const safeEntry = sanitizeBotPanelRelativePath(rawEntry ?? defaultEntryForType(type))
  if (!safeEntry) {
    return null
  }
  const safeData =
    typeof record.dataFile === 'string' && record.dataFile.trim()
      ? sanitizeBotPanelRelativePath(record.dataFile)
      : null
  if (typeof record.dataFile === 'string' && record.dataFile.trim() && !safeData) {
    return null
  }
  const title =
    typeof record.title === 'string' && record.title.trim()
      ? record.title.trim().slice(0, 48)
      : humanizePanelTitle(id)
  const description =
    typeof record.description === 'string' && record.description.trim()
      ? record.description.trim().slice(0, 180)
      : undefined
  const icon =
    typeof record.icon === 'string' && record.icon.trim() ? record.icon.trim() : undefined
  const order =
    typeof record.order === 'number' && Number.isFinite(record.order) ? record.order : 100
  const badge = parsePositiveInt(record.badge, 1, 999)
  const refreshSeconds = parsePositiveInt(
    record.refreshSeconds,
    BOT_CUSTOM_PANEL_MIN_REFRESH_SECONDS,
    BOT_CUSTOM_PANEL_MAX_REFRESH_SECONDS
  )
  const base = `${BOT_CUSTOM_PANELS_DIR}/${safeDir}`
  return {
    id,
    title,
    icon,
    type,
    entryPath: `${base}/${safeEntry}`,
    manifestPath: `${base}/panel.json`,
    dataPath: safeData ? `${base}/${safeData}` : null,
    description,
    order,
    badge,
    refreshSeconds
  }
}

/** Builds a descriptor for a single-file shorthand panel directly under `<home>/panels/<file>`. */
export function parseSingleFilePanelDescriptor(fileName: string): BotCustomPanelDescriptor | null {
  const safeName = sanitizeBotPanelRelativePath(fileName)
  if (!safeName || safeName.includes('/')) {
    return null
  }
  const type = inferPanelTypeFromPath(safeName)
  if (!type) {
    return null
  }
  const stem = safeName.replace(/\.[^.]+$/, '')
  const id = sanitizeBotPanelId(stem)
  if (!id) {
    return null
  }
  return {
    id,
    title: humanizePanelTitle(id),
    type,
    entryPath: `${BOT_CUSTOM_PANELS_DIR}/${safeName}`,
    manifestPath: null,
    dataPath: null,
    order: 200
  }
}

function readDataPath(root: unknown, path: string): unknown {
  let current: unknown = root
  for (const segment of path.split('.')) {
    if (current === null || typeof current !== 'object') {
      return undefined
    }
    if (segment === '__proto__' || segment === 'constructor' || segment === 'prototype') {
      return undefined
    }
    current = (current as Record<string, unknown>)[segment]
  }
  return current
}

/** Replaces `{{data.foo.bar}}` placeholders using loaded JSON data without code evaluation. */
export function interpolatePanelTemplate(source: string, data: unknown): string {
  if (data === null || data === undefined || !source.includes('{{data.')) {
    return source
  }
  return source.replaceAll(/\{\{\s*data\.([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, keyPath: string) => {
    const value = readDataPath(data, keyPath)
    if (value === undefined || value === null) {
      return match
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  })
}
