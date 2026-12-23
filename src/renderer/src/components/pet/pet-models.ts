import type { CustomPet } from '../../../../shared/pets/pet-types'
import { translate } from '@/i18n/i18n'
import {
  DEFAULT_PET_ID,
  GREMLIN_PET_ID,
  OPENCODE_PET_ID,
  PIXEL_CAT_PET_ID,
  PIXEL_CRAB_PET_ID,
  PIXEL_DRAGON_PET_ID,
  PIXEL_WHALE_PET_ID,
  isBundledPetId,
  type BundledPetId
} from './pet-model-ids'
import { BUNDLED_PET_URLS } from './pet-model-urls'
import { findBundledPixelPetAsset } from './pixel-pets'

export {
  DEFAULT_PET_ID,
  GREMLIN_PET_ID,
  OPENCODE_PET_ID,
  PIXEL_CAT_PET_ID,
  PIXEL_CRAB_PET_ID,
  PIXEL_DRAGON_PET_ID,
  PIXEL_WHALE_PET_ID,
  isBundledPetId,
  type BundledPetId
}

export type BundledPet = {
  id: BundledPetId
  label: string
  url: string
  previewUrl?: string
  pixel?: true
  accent?: string
  sprite?: NonNullable<CustomPet['sprite']>
}

function makePixelPet(id: BundledPetId, labelKey: string, fallback: string): BundledPet {
  const asset = findBundledPixelPetAsset(id)!
  return {
    id,
    get label() {
      return translate(labelKey, fallback)
    },
    url: asset.url,
    previewUrl: asset.previewUrl,
    pixel: true,
    accent: asset.accent,
    sprite: asset.sprite
  }
}

export const BUNDLED_PETS: readonly BundledPet[] = [
  {
    id: DEFAULT_PET_ID,
    get label() {
      return translate('auto.components.pet.pet.models.2528586aa7', 'Claudino')
    },
    url: BUNDLED_PET_URLS[DEFAULT_PET_ID]
  },
  {
    id: OPENCODE_PET_ID,
    get label() {
      return translate('auto.components.pet.pet.models.a84d5677ff', 'OpenCode')
    },
    url: BUNDLED_PET_URLS[OPENCODE_PET_ID]
  },
  {
    id: GREMLIN_PET_ID,
    get label() {
      return translate('auto.components.pet.pet.models.7433516faf', 'Gremlin')
    },
    url: BUNDLED_PET_URLS[GREMLIN_PET_ID]
  },
  makePixelPet(PIXEL_CRAB_PET_ID, 'pet.pixel.crab', 'Pixel Crab'),
  makePixelPet(PIXEL_CAT_PET_ID, 'pet.pixel.cat', 'Pixel Cat'),
  makePixelPet(PIXEL_DRAGON_PET_ID, 'pet.pixel.dragon', 'Pixel Dragon'),
  makePixelPet(PIXEL_WHALE_PET_ID, 'pet.pixel.whale', 'Pixel Whale')
] as const

export const BUNDLED_PET: BundledPet = BUNDLED_PETS[0]

export function findBundledPet(id: string | undefined): BundledPet | undefined {
  return BUNDLED_PETS.find((s) => s.id === id)
}
