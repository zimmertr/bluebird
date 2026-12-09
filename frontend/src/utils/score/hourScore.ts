/**
 * One hour's score: 100 times the weighted geometric mean of its factors.
 *
 * Geometric rather than arithmetic so one bad factor sinks the hour: a calm,
 * dry hour with the summit in the cloud is not a good hour two thirds of the
 * way. Each factor is floored at `FACTOR_FLOOR` first, because a zero would
 * make every such hour score exactly 0 and leave nothing to rank among the
 * bad ones. A factor with no answer (null) drops out and the weights of the
 * rest are renormalized, so an hour past the air-quality horizon is scored on
 * what the forecast does say.
 */
export type Factor = 'sky' | 'wind' | 'comfort' | 'dry' | 'air'

export type Weights = Readonly<Record<Factor, number>>

/**
 * What each factor weighs, summing to one (record 0359). The sky leads
 * because a clear summit is the day the app is named for; wind and
 * precipitation can each spoil that day, so they follow; temperature and air
 * quality matter least on most days and sink an hour only when they are bad.
 */
export const SCORE_WEIGHTS: Weights = { sky: 0.4, wind: 0.2, comfort: 0.1, dry: 0.2, air: 0.1 }

export const FACTOR_FLOOR = 0.05

/** Every factor, in the order the weights name them. */
export const FACTORS: readonly Factor[] = ['sky', 'wind', 'comfort', 'dry', 'air']

export function hourScore(
  factors: Readonly<Partial<Record<Factor, number | null>>>,
  weights: Weights = SCORE_WEIGHTS,
): number | null {
  let logSum = 0
  let weightSum = 0
  // Over the names rather than the weights' entries: this runs once an hour
  // of every row, and an entries array apiece was a third of its cost.
  for (const name of FACTORS) {
    const weight = weights[name]
    if (!weight) continue
    const value = factors[name]
    if (value == null) continue
    logSum += weight * Math.log(Math.max(FACTOR_FLOOR, value))
    weightSum += weight
  }
  if (weightSum === 0) return null
  return 100 * Math.exp(logSum / weightSum)
}
