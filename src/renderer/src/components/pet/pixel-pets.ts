import type { CustomPet, SpriteAnimation } from '../../../../shared/pets/pet-types'
import { PIXEL_PET_SPECS, type PixelPetId, type PixelPetSpec } from './pixel-pet-sprites'

const FRAME_SIZE = 16
const FRAMES_PER_ROW = 4
const TOTAL_ROWS = 7

const ANIMATIONS: Record<string, SpriteAnimation> = {
  idle: { row: 0, frames: 4 },
  running: { row: 1, frames: 4 },
  waiting: { row: 2, frames: 4 },
  review: { row: 3, frames: 4 },
  jumping: { row: 4, frames: 4 },
  'running-right': { row: 5, frames: 4 },
  'running-left': { row: 6, frames: 4 }
}

// Merge horizontal same-color runs so each pose SVG stays tiny.
function gridRects(grid: readonly string[], palette: Record<string, string>): string {
  const parts: string[] = []
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y]!
    let x = 0
    while (x < row.length) {
      const ch = row[x]!
      const color = palette[ch]
      if (!color) {
        x++
        continue
      }
      let end = x + 1
      while (end < row.length && row[end] === ch) {
        end++
      }
      parts.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${color}"/>`)
      x = end
    }
  }
  return parts.join('')
}

function badgeGlyph(
  kind: 'waiting' | 'review',
  offsetX: number,
  offsetY: number,
  frame: number
): string {
  const y = offsetY + 1 + (frame % 2)
  if (kind === 'waiting') {
    const fill = '#f59e0b'
    return [
      `<rect x="${offsetX + 12}" y="${y}" width="2" height="1" fill="${fill}"/>`,
      `<rect x="${offsetX + 14}" y="${y + 1}" width="1" height="1" fill="${fill}"/>`,
      `<rect x="${offsetX + 13}" y="${y + 2}" width="1" height="1" fill="${fill}"/>`,
      `<rect x="${offsetX + 13}" y="${y + 4}" width="1" height="1" fill="${fill}"/>`
    ].join('')
  }
  const fill = frame % 2 === 0 ? '#fde047' : '#38bdf8'
  return [
    `<rect x="${offsetX + 13}" y="${y}" width="1" height="3" fill="${fill}"/>`,
    `<rect x="${offsetX + 12}" y="${y + 1}" width="3" height="1" fill="${fill}"/>`
  ].join('')
}

function buildSvgDataUri(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`
}

function buildSpriteSheet(spec: PixelPetSpec): {
  url: string
  previewUrl: string
  sprite: NonNullable<CustomPet['sprite']>
} {
  const sheetWidth = FRAME_SIZE * FRAMES_PER_ROW
  const sheetHeight = FRAME_SIZE * TOTAL_ROWS
  const defs = [
    `<g id="b">${gridRects(spec.base, spec.palette)}</g>`,
    `<g id="a">${gridRects(spec.alt, spec.palette)}</g>`,
    `<g id="k">${gridRects(spec.blink, spec.palette)}</g>`
  ].join('')
  const body: string[] = []

  for (let row = 0; row < TOTAL_ROWS; row++) {
    for (let frame = 0; frame < FRAMES_PER_ROW; frame++) {
      const ox = frame * FRAME_SIZE
      const oy = row * FRAME_SIZE
      let pose = 'b'
      let dy = 0
      let flipX = false
      let overlay = ''

      if (row === 0) {
        pose = frame === 3 ? 'k' : frame === 1 ? 'a' : 'b'
        dy = frame === 2 ? -1 : 0
      } else if (row === 1) {
        pose = frame % 2 === 0 ? 'b' : 'a'
        dy = frame % 2 === 0 ? 0 : -1
      } else if (row === 2) {
        pose = frame === 2 ? 'k' : 'b'
        overlay = badgeGlyph('waiting', ox, oy, frame)
      } else if (row === 3) {
        pose = frame % 2 === 0 ? 'a' : 'b'
        dy = frame === 1 ? -1 : 0
        overlay = badgeGlyph('review', ox, oy, frame)
      } else if (row === 4) {
        pose = frame === 1 || frame === 2 ? 'a' : 'b'
        dy = frame === 0 || frame === 3 ? 0 : -2
      } else if (row === 5 || row === 6) {
        pose = frame % 2 === 0 ? 'b' : 'a'
        dy = frame % 2 === 0 ? 0 : -1
        flipX = row === 6
      }

      const transform = flipX
        ? `translate(${ox + FRAME_SIZE},${oy + dy}) scale(-1,1)`
        : `translate(${ox},${oy + dy})`
      body.push(`<use href="#${pose}" transform="${transform}"/>`)
      if (overlay) {
        body.push(overlay)
      }
    }
  }

  const sheetSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetWidth}" height="${sheetHeight}" viewBox="0 0 ${sheetWidth} ${sheetHeight}" shape-rendering="crispEdges"><defs>${defs}</defs>${body.join('')}</svg>`
  const previewSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${FRAME_SIZE}" height="${FRAME_SIZE}" viewBox="0 0 ${FRAME_SIZE} ${FRAME_SIZE}" shape-rendering="crispEdges">${gridRects(spec.base, spec.palette)}</svg>`

  return {
    url: buildSvgDataUri(sheetSvg),
    previewUrl: buildSvgDataUri(previewSvg),
    sprite: {
      frameWidth: FRAME_SIZE,
      frameHeight: FRAME_SIZE,
      columns: FRAMES_PER_ROW,
      rows: TOTAL_ROWS,
      sheetWidth,
      sheetHeight,
      fps: 5,
      defaultAnimation: 'idle',
      animations: ANIMATIONS
    }
  }
}

export type BundledPixelPetAsset = {
  id: PixelPetId
  accent: string
  url: string
  previewUrl: string
  sprite: NonNullable<CustomPet['sprite']>
}

let cachedAssets: readonly BundledPixelPetAsset[] | null = null

export function getBundledPixelPetAssets(): readonly BundledPixelPetAsset[] {
  if (!cachedAssets) {
    cachedAssets = PIXEL_PET_SPECS.map((spec) => ({
      id: spec.id,
      accent: spec.accent,
      ...buildSpriteSheet(spec)
    }))
  }
  return cachedAssets
}

export function findBundledPixelPetAsset(id: string | undefined): BundledPixelPetAsset | undefined {
  return getBundledPixelPetAssets().find((asset) => asset.id === id)
}
