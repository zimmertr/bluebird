/**
 * A row's Bluebird score over the window (record 0361): its hours scored, the
 * best stretch of daylight as long as the trip, and the average of that
 * stretch, which is the score.
 *
 * The stretch alone, where the first score blended it with the mean of every
 * daylight hour (record 0359): a day out is one stretch of hours, and a card
 * can only show its arithmetic for the hours its number was made from. A
 * longer good stretch still scores higher, since a bad hour inside it pulls
 * the average down.
 *
 * The dark hours are left out because nobody plans a day out by them. A
 * window with no daylight hour at all (a night sample) is scored on every
 * hour instead, so it still ranks.
 */
import type { DestinationResult } from '../../types'
import { HOUR_MS } from '../forecastWindow'
import { litHours, solarDay } from './daylight'
import { FACTORS, type Factor, LOSS_CURVES, ramp, visibilityLoss } from './factors'
import { type HourScore, type Losses, hourScore } from './hourScore'

/** The trip lengths a reader can pick, in hours, and the one a new visit opens on. */
export const TRIP_HOURS = [4, 8, 12, 16] as const
export type TripHours = (typeof TRIP_HOURS)[number]
export const DEFAULT_TRIP_HOURS: TripHours = 8

/** `value` as a trip length, or the default for anything that is not one. */
export function tripHoursOf(value: unknown): TripHours {
  return TRIP_HOURS.includes(value as TripHours) ? (value as TripHours) : DEFAULT_TRIP_HOURS
}

export type FactorPoints = Record<Factor, number | null>

export interface RowScore {
  // The score, a whole number from 0 to 100, or null for a row with no hour
  // the forecast answered.
  score: number | null
  // The stretch's average before rounding, and everything its factors would
  // have taken an hour on average, which passes 100 in a storm: what ranks
  // two rows the rounding or the floor at 0 leaves level.
  exact: number | null
  rawLost: number | null
  // The best stretch's first hour and the instant after its last, or null.
  bestStartMs: number | null
  bestEndMs: number | null
  // Every hour's score on the window's grid, unrounded, null where no factor
  // answered; and which of those hours are the ones the score could read.
  hours: (number | null)[]
  lit: boolean[]
  // The best stretch as indexes on the grid, its first hour and the one past
  // its last, or null.
  best: [number, number] | null
  // What each factor took over the best stretch, in whole points that add up
  // to 100 minus the score, or null where the forecast never answered it
  // there: the lines of a card.
  lost: FactorPoints
}

/** The factors in the order a card lists them. */
export const SCORE_PARTS: readonly Factor[] = FACTORS

const NO_POINTS: FactorPoints = { visibility: null, wind: null, temperature: null, precipitation: null, air: null }

function at<T>(arr: readonly T[] | null | undefined, i: number): T | null {
  return arr ? (arr[i] ?? null) : null
}

/** What one hour of a row loses to each factor, by index on its series. */
function hourLosses(row: DestinationResult, i: number): Losses {
  const s = row.series
  if (!s) return {}
  const temp = at(s.temp_f, i)
  const wind = at(s.wind_mph, i)
  const precip = at(s.precip_in, i)
  const aqi = at(s.aqi, i)
  return {
    visibility: visibilityLoss(
      row.elevation_ft ?? row.terrain_ft ?? null,
      at(s.cloud_deck_ft, i),
      at(s.cloud_top_ft, i),
    ),
    wind: wind == null ? null : ramp(LOSS_CURVES.wind, wind),
    temperature: temp == null ? null : ramp(LOSS_CURVES.temperature, temp),
    precipitation: precip == null ? null : ramp(LOSS_CURVES.precipitation, precip),
    air: aqi == null ? null : ramp(LOSS_CURVES.air, aqi),
  }
}

interface Stretch {
  mean: number
  raw: number
  start: number
  end: number
}

/**
 * The best run of `tripHours` consecutive scored hours in one day, or of the
 * longest run there is where no day holds that many, so a short winter day is
 * scored whole and a remnant of a day at the window's edge cannot outrank a
 * full one. Level averages fall to the run that lost less, then the earlier.
 */
function bestStretch(
  times: readonly number[],
  hours: readonly (HourScore | null)[],
  read: readonly boolean[],
  lonDeg: number,
  tripHours: number,
): Stretch | null {
  // Maximal runs first: consecutive on the clock, all read, all scored, one day.
  const runs: [number, number][] = []
  let start = -1
  for (let i = 0; i <= times.length; i++) {
    const ok = i < times.length && read[i] && hours[i] != null
    const joins =
      ok &&
      start !== -1 &&
      times[i] - times[i - 1] === HOUR_MS &&
      solarDay(times[i], lonDeg) === solarDay(times[start], lonDeg)
    if (ok && start === -1) start = i
    else if (ok && !joins) {
      runs.push([start, i])
      start = i
    } else if (!ok && start !== -1) {
      runs.push([start, i])
      start = -1
    }
  }
  if (runs.length === 0) return null
  const longest = Math.max(...runs.map(([a, b]) => b - a))
  const size = Math.min(tripHours, longest)
  let best: Stretch | null = null
  for (const [a, b] of runs) {
    for (let k = a; k + size <= b; k++) {
      let sum = 0
      let raw = 0
      for (let j = k; j < k + size; j++) {
        sum += hours[j]?.score ?? 0
        raw += hours[j]?.raw ?? 0
      }
      const mean = sum / size
      const rawMean = raw / size
      if (best === null || mean > best.mean || (mean === best.mean && rawMean < best.raw)) {
        best = { mean, raw: rawMean, start: k, end: k + size }
      }
    }
  }
  return best
}

/**
 * What each factor took over a stretch, as whole points that add up to
 * `total`: every share rounded down, then the points still owed handed out by
 * largest remainder, so a card's lines sum to exactly what its badge lost.
 */
function wholePoints(hours: readonly (HourScore | null)[], stretch: Stretch, total: number): FactorPoints {
  const size = stretch.end - stretch.start
  const exact = {} as Record<Factor, number | null>
  for (const name of FACTORS) {
    let sum = 0
    let answered = false
    for (let i = stretch.start; i < stretch.end; i++) {
      const share = hours[i]?.lost[name]
      if (share == null) continue
      answered = true
      sum += share
    }
    // An hour the factor did not answer took nothing, so the divisor is the
    // stretch: the shares then add up to what the stretch lost.
    exact[name] = answered ? sum / size : null
  }
  const out = {} as FactorPoints
  let given = 0
  for (const name of FACTORS) {
    const value = exact[name]
    out[name] = value === null ? null : Math.floor(value)
    given += out[name] ?? 0
  }
  const owed = [...FACTORS]
    .filter((name) => exact[name] !== null)
    .sort((a, b) => ((exact[b] as number) % 1) - ((exact[a] as number) % 1))
  for (let k = 0; given < total && k < owed.length; k++, given++) {
    out[owed[k]] = (out[owed[k]] as number) + 1
  }
  return out
}

export function scoreRow(
  row: DestinationResult,
  times: readonly number[],
  tripHours: number = DEFAULT_TRIP_HOURS,
): RowScore {
  const grid = row.series_times ?? times
  const scored = grid.map((_, i) => hourScore(hourLosses(row, i)))
  const hours = scored.map((h) => (h === null ? null : h.score))
  const daylight = litHours(row.latitude, row.longitude, grid)
  const anyLit = daylight.some((d, i) => d && scored[i] != null)
  const lit = anyLit ? daylight : grid.map(() => true)

  const best = bestStretch(grid, scored, lit, row.longitude, tripHours)
  if (best === null) {
    return {
      score: null,
      exact: null,
      rawLost: null,
      bestStartMs: null,
      bestEndMs: null,
      hours,
      lit,
      best: null,
      lost: NO_POINTS,
    }
  }
  const score = Math.round(best.mean)
  return {
    score,
    exact: best.mean,
    rawLost: best.raw,
    bestStartMs: grid[best.start],
    bestEndMs: grid[best.end - 1] + HOUR_MS,
    hours,
    lit,
    best: [best.start, best.end],
    lost: wholePoints(scored, best, 100 - score),
  }
}

/**
 * The scored copy of each row a run has already drawn, so a row that arrives
 * is scored once rather than at every batch after it (record 0362). Good for
 * one grid of hours and one trip length: `scoreCache` hands out a new one
 * whenever either changes.
 */
export interface ScoreCache {
  times: readonly number[]
  tripHours: number
  rows: WeakMap<DestinationResult, DestinationResult>
}

/** `held` if it still fits the grid and the trip, or a fresh cache that does. */
export function scoreCache(held: ScoreCache | null, times: readonly number[], tripHours: number): ScoreCache {
  if (held && held.times === times && held.tripHours === tripHours) return held
  return { times, tripHours, rows: new WeakMap() }
}

/**
 * The field with each row's score, best stretch and hours laid on it, for
 * `presentResults` to rank by. A new array of new rows, since a row is shared
 * with the held field. With a cache, a row already scored on the same grid
 * and trip length comes back as the same scored object.
 */
export function scoreRows(
  rows: readonly DestinationResult[],
  times: readonly number[],
  tripHours: number = DEFAULT_TRIP_HOURS,
  cache?: ScoreCache,
): DestinationResult[] {
  return rows.map((row) => {
    const hit = cache?.rows.get(row)
    if (hit) return hit
    const s = scoreRow(row, times, tripHours)
    const scored: DestinationResult = {
      ...row,
      // The hours on the series too, so the chart draws the score like any
      // other hourly line (PR 1048).
      series: row.series ? { ...row.series, score: s.hours } : row.series,
      score: s.score,
      score_exact: s.exact,
      score_raw_lost: s.rawLost,
      best_start_ms: s.bestStartMs,
      best_end_ms: s.bestEndMs,
      score_hours: s.hours,
      score_lit: s.lit,
      score_lost: s.lost,
    }
    cache?.rows.set(row, scored)
    return scored
  })
}

/**
 * Best score first: the stretch's average before rounding, then the row that
 * lost less where two are level, which is what ranks a field of zeros. A row
 * with no score goes last.
 */
export function byScore(a: DestinationResult, b: DestinationResult): number {
  const av = a.score_exact ?? a.score
  const bv = b.score_exact ?? b.score
  if (av == null || bv == null) return av == null ? (bv == null ? 0 : 1) : -1
  if (av !== bv) return bv - av
  return (a.score_raw_lost ?? 0) - (b.score_raw_lost ?? 0)
}

/** `byScore` in either direction (record 0440): a row with no score is last in both. */
export function scoreComparator(desc: boolean): (a: DestinationResult, b: DestinationResult) => number {
  if (desc) return byScore
  const scored = (r: DestinationResult) => (r.score_exact ?? r.score) != null
  return (a, b) => (scored(a) && scored(b) ? byScore(b, a) : byScore(a, b))
}
