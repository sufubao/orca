import type { Website } from './website-registry'
import { PUBLIC_39_WEBSITES } from './website-registry-public'
import { H39_LOCAL_WEBSITES } from './website-registry-h39'

/** Snapshot verified on 2026-12-21 against 39.107.124.47 and H39 (no secrets included). */
export const H39_WEBSITES: readonly Website[] = [...PUBLIC_39_WEBSITES, ...H39_LOCAL_WEBSITES]
