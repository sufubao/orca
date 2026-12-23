export type PixelPetId = 'pixel-crab' | 'pixel-cat' | 'pixel-dragon' | 'pixel-whale'

export type PixelPetSpec = {
  id: PixelPetId
  accent: string
  palette: Record<string, string>
  base: readonly string[]
  alt: readonly string[]
  blink: readonly string[]
}

const PIXEL_CRAB_BASE = [
  '................',
  '................',
  '................',
  '................',
  '...oo......oo...',
  '..oAAo....oAAo..',
  '..oAA.oooo.AAo..',
  '...oABBBBBBAo...',
  '..oBBoBBBBBoBo..',
  '..oBBBBBBBBBB...',
  '...oBBCCCCBBo...',
  '...oBBBBBBBBo...',
  '....o.o..o.o....',
  '...o..o..o..o...',
  '................',
  '................'
]

const PIXEL_CRAB_ALT = [
  '................',
  '................',
  '................',
  '..oo........oo..',
  '.oAAo......oAAo.',
  '..oAA.oooo.AAo..',
  '...oABBBBBBAo...',
  '..oBBoBBBBBoBo..',
  '..oBBBBBBBBBB...',
  '...oBBCCCCBBo...',
  '...oBBBBBBBBo...',
  '..o..o.oo.o..o..',
  '.....o....o.....',
  '................',
  '................',
  '................'
]

const PIXEL_CRAB_BLINK = [
  '................',
  '................',
  '................',
  '................',
  '...oo......oo...',
  '..oAAo....oAAo..',
  '..oAA.oooo.AAo..',
  '...oABBBBBBAo...',
  '..oBBBBBBBBBB...',
  '..oBBooBBooBBo..',
  '...oBBCCCCBBo...',
  '...oBBBBBBBBo...',
  '....o.o..o.o....',
  '...o..o..o..o...',
  '................',
  '................'
]

const PIXEL_CAT_BASE = [
  '................',
  '................',
  '....oo....oo....',
  '...oAAo..oAAo...',
  '...oABooooBAo...',
  '...oBBBBBBBBo...',
  '...oBoBBBBoBo...',
  '...oBBBCBBBo....',
  '....oBBBBBBoo...',
  '...oBBBBBBBBoo..',
  '...oBCCCCCCB.o..',
  '...oBBBBBBBB.o..',
  '...oBBBBBBBBoo..',
  '....oo....oo....',
  '................',
  '................'
]

const PIXEL_CAT_ALT = [
  '................',
  '....oo....oo....',
  '...oAAo..oAAo...',
  '...oABooooBAo...',
  '...oBBBBBBBBo...',
  '...oBoBBBBoBo...',
  '...oBBBCBBBo....',
  '....oBBBBBBoo...',
  '...oBBBBBBBB.o..',
  '...oBCCCCCCB.o..',
  '...oBBBBBBBBoo..',
  '...oBBBBBBBBo...',
  '....o.o..o.o....',
  '................',
  '................',
  '................'
]

const PIXEL_CAT_BLINK = [
  '................',
  '................',
  '....oo....oo....',
  '...oAAo..oAAo...',
  '...oABooooBAo...',
  '...oBBBBBBBBo...',
  '...oBooBBooBo...',
  '...oBBBCBBBo....',
  '....oBBBBBBoo...',
  '...oBBBBBBBBoo..',
  '...oBCCCCCCB.o..',
  '...oBBBBBBBB.o..',
  '...oBBBBBBBBoo..',
  '....oo....oo....',
  '................',
  '................'
]

const PIXEL_DRAGON_BASE = [
  '................',
  '................',
  '....oo..oo......',
  '...oCCooCCo.....',
  '...oBBBBBBoo....',
  '..oBBoBBBoBBoo..',
  '..oBBBBCCBBBAo..',
  '.oAooBBBBBBAAo..',
  '.oAAoBCCCCBBo...',
  '..oo.BBBBBBBo...',
  '....oBBBBBBoo...',
  '....oBBBBBB.o...',
  '....oo....oo....',
  '................',
  '................',
  '................'
]

const PIXEL_DRAGON_ALT = [
  '................',
  '....oo..oo......',
  '...oCCooCCo.....',
  '...oBBBBBBoo....',
  '..oBBoBBBoBBoo..',
  '.oA.BBBBCCBBAAo.',
  '.oAAoBBBBBBAAo..',
  '..oo.BCCCCBBo...',
  '....oBBBBBBBo...',
  '....oBBBBBBoo...',
  '....oBBBBBB.o...',
  '.....o....o.....',
  '................',
  '................',
  '................',
  '................'
]

const PIXEL_DRAGON_BLINK = [
  '................',
  '................',
  '....oo..oo......',
  '...oCCooCCo.....',
  '...oBBBBBBoo....',
  '..oBBooBBooBoo..',
  '..oBBBBCCBBBAo..',
  '.oAooBBBBBBAAo..',
  '.oAAoBCCCCBBo...',
  '..oo.BBBBBBBo...',
  '....oBBBBBBoo...',
  '....oBBBBBB.o...',
  '....oo....oo....',
  '................',
  '................',
  '................'
]

const PIXEL_WHALE_BASE = [
  '................',
  '................',
  '.......C.C......',
  '........C.......',
  '.....oooooo.....',
  '...ooBBBBBBoo...',
  '..oBBBBBBBBBBoo.',
  '..oBBBoBBBBBBBo.',
  '..oBBBBBBBBBBAAo',
  '..oBCCCCCCCCBBo.',
  '...ooCCCCCCooo..',
  '.....oooooo.....',
  '................',
  '................',
  '................',
  '................'
]

const PIXEL_WHALE_ALT = [
  '................',
  '......C...C.....',
  '.......C.C......',
  '........C.......',
  '.....oooooo.....',
  '...ooBBBBBBoo...',
  '..oBBBBBBBBBBoo.',
  '..oBBBoBBBBBBBo.',
  '..oBBBBBBBBBBAAo',
  '..oBCCCCCCCCBBo.',
  '...ooCCCCCCooo..',
  '.....oooooo.....',
  '................',
  '................',
  '................',
  '................'
]

const PIXEL_WHALE_BLINK = [
  '................',
  '................',
  '................',
  '................',
  '.....oooooo.....',
  '...ooBBBBBBoo...',
  '..oBBBBBBBBBBoo.',
  '..oBBBooBBBBBBo.',
  '..oBBBBBBBBBBAAo',
  '..oBCCCCCCCCBBo.',
  '...ooCCCCCCooo..',
  '.....oooooo.....',
  '................',
  '................',
  '................',
  '................'
]

export const PIXEL_PET_SPECS: readonly PixelPetSpec[] = [
  {
    id: 'pixel-crab',
    accent: '#f97316',
    palette: { o: '#2d160c', A: '#fb923c', B: '#ea580c', C: '#fed7aa' },
    base: PIXEL_CRAB_BASE,
    alt: PIXEL_CRAB_ALT,
    blink: PIXEL_CRAB_BLINK
  },
  {
    id: 'pixel-cat',
    accent: '#8b5cf6',
    palette: { o: '#1f1635', A: '#a78bfa', B: '#6d28d9', C: '#f5d0fe' },
    base: PIXEL_CAT_BASE,
    alt: PIXEL_CAT_ALT,
    blink: PIXEL_CAT_BLINK
  },
  {
    id: 'pixel-dragon',
    accent: '#2dd4bf',
    palette: { o: '#0f2926', A: '#5eead4', B: '#14b8a6', C: '#fef3c7' },
    base: PIXEL_DRAGON_BASE,
    alt: PIXEL_DRAGON_ALT,
    blink: PIXEL_DRAGON_BLINK
  },
  {
    id: 'pixel-whale',
    accent: '#38bdf8',
    palette: { o: '#0c2238', A: '#7dd3fc', B: '#2563eb', C: '#e0f2fe' },
    base: PIXEL_WHALE_BASE,
    alt: PIXEL_WHALE_ALT,
    blink: PIXEL_WHALE_BLINK
  }
]
