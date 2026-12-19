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
  const recent = samples.find((s) => s.at >= end.at - FLICK_WINDOW_MS) ?? end
  const speed = end.at > recent.at ? (end.px - recent.px) / (end.at - recent.at) : 0
  const way = end.px < 0 ? 1 : -1
  // Moving back toward where it began when it was let go.
  if (speed * end.px < 0 && Math.abs(speed) >= FLICK_PX_PER_MS) return 0
  if (Math.abs(end.px) >= widthPx * TURN_SHARE) return way
  return Math.abs(end.px) >= FLICK_MIN_PX && Math.abs(speed) >= FLICK_PX_PER_MS ? way : 0
}
