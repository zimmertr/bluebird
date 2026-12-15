/**
 * One hour's score: 100 minus what its factors take, never below 0.
 *
 * A sum of deductions rather than the weighted product the first score was
 * (record 0359), because a card has to show its own arithmetic: five lines
 * that add up to the number in the badge (the maintainer, 2026-12-09, who
 * could not get from a card's five bars to its score). The deductions are
 * large enough that one serious problem cannot be averaged away, which is
 * what the product was for.
 *
 * A factor with no answer (null) takes nothing, so an hour past the
 * air-quality horizon is scored on what the forecast does say. An hour none
 * of them answered has no score.
 */
import { FACTORS, type Factor } from './factors'

export type Losses = Readonly<Partial<Record<Factor, number | null>>>

export interface HourScore {
  /** 0 to 100, unrounded. */
  score: number
  /** Everything the factors would take, which passes 100 in a storm: what ranks two hours that both score 0. */
  raw: number
  /**
   * Each factor's share of the points the hour lost, null where it had no
   * answer. They add up to 100 minus the score exactly: where the factors
   * would take more than 100 between them, each keeps its proportion of the
   * 100 there is.
   */
  lost: Record<Factor, number | null>
}

export function hourScore(losses: Losses): HourScore | null {
  let raw = 0
  let answered = false
  for (const name of FACTORS) {
    const loss = losses[name]
    if (loss == null) continue
    answered = true
    raw += loss
  }
  if (!answered) return null
  const scale = raw > 100 ? 100 / raw : 1
  const lost = {} as Record<Factor, number | null>
  for (const name of FACTORS) {
    const loss = losses[name]
    lost[name] = loss == null ? null : loss * scale
  }
  return { score: Math.max(0, 100 - raw), raw, lost }
}
