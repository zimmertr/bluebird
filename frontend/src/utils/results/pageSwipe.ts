/**
 * Which way a swipe over the Summary's one card turns it (record 0482): a
 * quarter of the card's width on its own, or a flick of a thumb that goes far
 * enough to be meant. A finger that comes back before it lifts turns nothing.
 * Pure, so the rule is tested off the pointer (`hooks/usePageSwipe.ts`).
 */
import { FLICK_WINDOW_MS } from '../sheetDrag'

/** One pointer position on the way: when, and how far right of where it began, in px. */
export interface SwipeSample {
  at: number
  px: number
}

const TURN_SHARE = 0.25
const FLICK_PX_PER_MS = 0.3
const FLICK_MIN_PX = 24

/** 1 for the next card, which a swipe to the left brings in, -1 for the one before, or 0. */
export function swipeTurn(samples: readonly SwipeSample[], widthPx: number): -1 | 0 | 1 {
  const end = samples[samples.length - 1]
  if (end === undefined || end.px === 0) return 0
  const way = end.px < 0 ? 1 : -1
  const recent = samples.filter((s) => s.at >= end.at - FLICK_WINDOW_MS)
  /** A flick from `from` to where the finger lifted, toward the turn (1) or back from it (-1). */
  const flicked = (from: SwipeSample, sense: 1 | -1) => {
    const px = (from.px - end.px) * way * sense
    return px >= FLICK_MIN_PX && px >= (end.at - from.at) * FLICK_PX_PER_MS
  }
  // Measured from the furthest the finger got: over the whole window, the way
  // out of a quick out-and-back hides the way back.
  const furthest = recent.reduce((a, b) => (b.px * way < a.px * way ? b : a))
  if (flicked(furthest, -1)) return 0
  if (Math.abs(end.px) >= widthPx * TURN_SHARE) return way
  return Math.abs(end.px) >= FLICK_MIN_PX && flicked(recent[0], 1) ? way : 0
}
