// Every Layers row with an opacity slider (#799, records 0250 and 0446): what a
// level is, its default, and the one rule every surface reads it by. Apart
// from the hook that holds them and the storage that keeps them, because both
// of those and the map's own modules need the same names and the same
// default, and none of them owns the others.
import { clamp } from './numbers'

/** The rows that carry an opacity slider: the four Base map rows by their link flag, and the three pictures of the weather. */
export type OpacityLayer = 'satellite' | 'topo' | 'relief' | 'slope' | 'radar' | 'snow' | 'cloud'

/** All of them, in the menu's order. */
export const OPACITY_LAYERS: readonly OpacityLayer[] = ['satellite', 'topo', 'relief', 'slope', 'radar', 'snow', 'cloud']

/** Each layer's level, a whole percent from 0 to 100. */
export type LayerOpacity = Readonly<Record<OpacityLayer, number>>

/**
 * Where every slider starts, the maintainer's (2026-10-29): half. For the four
 * base layers it is the strength each drew at before it had a slider. The
 * radar drew at 65%, the snow at 55% and the cloud whole, which hid the map
 * under them, and all three start at half too (the maintainer, 2026-12-15).
 */
export const OPACITY_DEFAULT = 50

export const DEFAULT_LAYER_OPACITY: LayerOpacity = {
  satellite: OPACITY_DEFAULT,
  topo: OPACITY_DEFAULT,
  relief: OPACITY_DEFAULT,
  slope: OPACITY_DEFAULT,
  radar: OPACITY_DEFAULT,
  snow: OPACITY_DEFAULT,
  cloud: OPACITY_DEFAULT,
}

/** A level as the slider and the link hold it: a whole percent, 0 to 100. */
export function clampOpacity(level: number): number {
  return clamp(Math.round(level), 0, 100)
}

/**
 * A level as the map draws it, 0 to 1. Every layer draws at exactly this but
 * the contours and the relief, which read it as a multiple of their own look
 * at the default (`overDefault`).
 */
export function opacityOf(level: number): number {
  return clampOpacity(level) / 100
}

/**
 * How many times its own default look a layer draws at, 0 to 2: 1 at the
 * default level, 2 at 100. For the two layers whose look at the default was
 * tuned by eye before the slider existed, the contours and the relief, so the
 * default keeps that look and 100 doubles it.
 */
export function overDefault(opacity: number): number {
  return opacity / (OPACITY_DEFAULT / 100)
}
