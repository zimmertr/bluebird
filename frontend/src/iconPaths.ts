// The shapes of the glyphs the app draws in more than one place: the link-out
// arrow, the chevron, the (i), a card's resize grip and the avalanche danger
// badge. `components/icons.tsx` draws each of them (#386) and is the one module
// that does; the shapes stand below it so a test can hold a drawn glyph to its
// geometry without rendering one.

/**
 * The mark on a link that leaves the app: a card with an arrow leaving its
 * open corner.
 *
 * The geometry AND the stroke, because a copy that drew the same path at a
 * different weight would be the same drift under a thinner disguise.
 */
export const EXTERNAL_LINK = {
  viewBox: '0 0 24 24',
  strokeWidth: 2,
  linecap: 'round',
  linejoin: 'round',
  /** The card, open at the corner the arrow leaves through. */
  frame: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  /** The arrowhead, in the corner it points out of. */
  head: '15 3 21 3 21 9',
  /** The shaft, from inside the card to the head. */
  shaft: { x1: 10, y1: 14, x2: 21, y2: 3 },
} as const

/**
 * The chevron that says "this opens" or "this folds": the results panels'
 * collapse, every menu trigger's cue (`IconChevron`), and since #832 the fold
 * on each section of a card on the map. Each is the polyline's points. On everything that opens in place or drops a menu, a
 * card's section included (record 0420), down says shut and up says open; the
 * results bar's collapse points where its sheet goes.
 */
export const CHEVRON = {
  viewBox: '0 0 24 24',
  strokeWidth: 2,
  linecap: 'round',
  linejoin: 'round',
  up: '18 15 12 9 6 15',
  down: '6 9 12 15 18 9',
} as const

/**
 * The grip on a card's resize handle (#832, TJ 2026-11-03): two strokes
 * across the bottom-right corner, parallel to the card's rounded edge there,
 * the mark a window's resizable corner has long carried.
 */
export const GRIP = {
  viewBox: '0 0 24 24',
  strokeWidth: 2,
  linecap: 'round',
  /** The long stroke, then the short one nearer the corner. */
  lines: [
    { x1: 21, y1: 11, x2: 11, y2: 21 },
    { x1: 21, y1: 17, x2: 17, y2: 21 },
  ],
} as const

/**
 * The (i) that opens what the Bluebird score is (record 0366): a ring, its
 * stem and its dot, on a card's score heading and wherever else the app
 * explains itself.
 */
export const INFO = {
  viewBox: '0 0 24 24',
  strokeWidth: 2,
  linecap: 'round',
  ring: { cx: 12, cy: 12, r: 9 },
  stem: { x1: 12, y1: 11, x2: 12, y2: 16.5 },
  dot: { x1: 12, y1: 7.5, x2: 12, y2: 7.5 },
} as const

/**
 * An avalanche danger level's badge (#1062): its number on a rounded square,
 * or on a warning triangle where the level is one. Drawn before the level's
 * name in the results table (`IconDangerLevel`) and on a card's heading, so
 * the two say a level with one mark. Each shape carries the baseline that
 * centres the number in it. The colours are the scale's, handed in.
 */
export const DANGER_BADGE = {
  viewBox: '0 0 20 18',
  square: { d: 'M6.5 1.5h7a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4v-7a4 4 0 0 1 4-4z', y: 12.6 },
  triangle: { d: 'M10 1 19 17H1Z', y: 15.3 },
} as const

/**
 * The warning a wildfire or a closure carries (#1120): the danger badge's
 * triangle with an exclamation mark where the level's number stands, so the
 * two are one size on a card and in the results table. A `⚠️` was the size
 * and the drawing of whatever font the device had. Yellow in both themes, as
 * the danger scale's colours are, with the ink it sets on its light levels.
 */
export const WARNING_BADGE = {
  viewBox: DANGER_BADGE.viewBox,
  d: DANGER_BADGE.triangle.d,
  fill: '#ffd02e',
  ink: '#141b21',
  strokeWidth: 1.8,
  stem: { x1: 10, y1: 7, x2: 10, y2: 11 },
  dot: { x1: 10, y1: 14, x2: 10, y2: 14 },
} as const
