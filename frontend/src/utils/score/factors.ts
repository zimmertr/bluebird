/**
 * What each factor takes from an hour, in points out of the hour's 100, or
 * null where the forecast has nothing to say, which costs the hour nothing
 * rather than guessing.
 *
 * Every curve is piecewise linear through the points written beside it. Each
 * takes 70 where its problem turns serious and all 100 where it turns
 * dangerous, and those marks are the rule the maintainer approved with the
 * score (record 0361), so a change here is a change to that table and to
 * `docs/BLUEBIRD_SCORE.md`, whose worked examples `scoreDoc.test.ts` runs
 * through this code.
 */
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'

/** The five things an hour loses points for, in the order a card lists them. */
export type Factor = 'visibility' | 'wind' | 'temperature' | 'precipitation' | 'air'

export const FACTORS: readonly Factor[] = ['visibility', 'wind', 'temperature', 'precipitation', 'air']

/** Ascending `[reading, points lost]` pairs. */
export type Curve = readonly (readonly [number, number])[]

/** A piecewise-linear curve through ascending points, clamped at both ends. */
export function ramp(points: Curve, x: number): number {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return 0
  if (x <= first[0]) return first[1]
  if (x >= last[0]) return last[1]
  for (let k = 1; k < points.length; k++) {
    const [x1, y1] = points[k]
    const [x0, y0] = points[k - 1]
    // A point is its own value exactly, never a sum that rounds beside it.
    if (x === x1) return y1
    if (x < x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)
  }
  return last[1]
}

/** What a serious problem takes from an hour, and a dangerous one. */
export const SERIOUS_LOSS = 70
export const DANGEROUS_LOSS = 100

/**
 * The four curves, each in the unit its column prints, keyed by factor in one
 * table because a preset by activity would swap the table whole (#1055).
 *
 * Up to their 70 the wind, precipitation and air curves are the ones the
 * first score read (record 0359), restated as points lost. The run from 70 to
 * 100 exists because a reading far past the serious mark used to cost no more
 * than the mark itself: -80 °F scored what a calm hour in cloud did (the
 * maintainer, 2026-12-09). 0.3 in/hr is where US weather stations report rain
 * as heavy, and an AQI of 301 begins the EPA's Hazardous category; the wind
 * and temperature marks are judgment.
 */
export const LOSS_CURVES: Readonly<Record<Exclude<Factor, 'visibility'>, Curve>> = {
  // mph
  wind: [
    [10, 0],
    [20, 21],
    [30, 49],
    [40, SERIOUS_LOSS],
    [50, DANGEROUS_LOSS],
  ],
  // Inches in the hour.
  precipitation: [
    [0, 0],
    [0.01, 21],
    [0.05, 49],
    [0.1, SERIOUS_LOSS],
    [0.3, DANGEROUS_LOSS],
  ],
  // US AQI.
  air: [
    [50, 0],
    [100, 28],
    [150, 56],
    [200, SERIOUS_LOSS],
    [300, DANGEROUS_LOSS],
  ],
  // °F. Flat from 40 to 75, the range a day out feels neither cold nor hot,
  // and as costly at its two ends as any other factor (the maintainer,
  // 2026-12-09, over a curve that took 30 points at -10 °F).
  temperature: [
    [-20, DANGEROUS_LOSS],
    [-10, SERIOUS_LOSS],
    [0, 50],
    [10, 30],
    [20, 15],
    [32, 5],
    [40, 0],
    [75, 0],
    [85, 15],
    [95, 45],
    [100, SERIOUS_LOSS],
    [105, DANGEROUS_LOSS],
  ],
}

/** How far above a destination a deck's base must stand before it costs nothing. */
export const SKY_CLEARANCE_FT = 5000

/** What a deck resting just above the destination takes, falling to nothing at `SKY_CLEARANCE_FT` over it. */
export const UNDER_DECK_LOSS = 35

/**
 * What the cloud takes: whether the destination is in it, above it, or under
 * a deck above it.
 *
 * A dry column, or a destination above the layer's top, is a clear sky from
 * where the reader stands: nothing. A deck above the destination is a grey
 * sky that gets brighter the higher it stands, from `UNDER_DECK_LOSS` just
 * overhead to nothing at `SKY_CLEARANCE_FT` over it. A destination between
 * the base and the top is in the cloud: `SERIOUS_LOSS`, and never more, so a
 * calm hour in cloud still outranks a storm in it. With no elevation known
 * there is no telling which, so a deck anywhere reads as one just overhead.
 */
export function visibilityLoss(
  elevationFt: number | null,
  deckFt: number | null | undefined,
  topFt: number | null | undefined,
): number | null {
  if (deckFt == null) return null
  if (deckFt >= CLOUD_DECK_CEILING_FT) return 0
  if (elevationFt == null) return UNDER_DECK_LOSS
  if (topFt != null && elevationFt > topFt) return 0
  if (deckFt > elevationFt) return UNDER_DECK_LOSS * (1 - Math.min(1, (deckFt - elevationFt) / SKY_CLEARANCE_FT))
  return SERIOUS_LOSS
}
