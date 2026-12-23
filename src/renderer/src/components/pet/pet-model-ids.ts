export const DEFAULT_PET_ID = 'claude-the-mage'
export const OPENCODE_PET_ID = 'opencode-the-rogue'
export const GREMLIN_PET_ID = 'gremlin-the-trickster'
export const PIXEL_CRAB_PET_ID = 'pixel-crab'
export const PIXEL_CAT_PET_ID = 'pixel-cat'
export const PIXEL_DRAGON_PET_ID = 'pixel-dragon'
export const PIXEL_WHALE_PET_ID = 'pixel-whale'

export type BundledPetId =
  | typeof DEFAULT_PET_ID
  | typeof OPENCODE_PET_ID
  | typeof GREMLIN_PET_ID
  | typeof PIXEL_CRAB_PET_ID
  | typeof PIXEL_CAT_PET_ID
  | typeof PIXEL_DRAGON_PET_ID
  | typeof PIXEL_WHALE_PET_ID

const BUNDLED_PET_IDS: ReadonlySet<string> = new Set([
  DEFAULT_PET_ID,
  OPENCODE_PET_ID,
  GREMLIN_PET_ID,
  PIXEL_CRAB_PET_ID,
  PIXEL_CAT_PET_ID,
  PIXEL_DRAGON_PET_ID,
  PIXEL_WHALE_PET_ID
])

export function isBundledPetId(id: string | undefined): boolean {
  return id !== undefined && BUNDLED_PET_IDS.has(id)
}
