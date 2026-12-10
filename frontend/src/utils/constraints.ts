// The forecast bounds, as one value: the shape the panel edits, the table of
// which result field each bound compares, and the filter `present.ts` runs
// over the held field. Apart from the analysis pipeline because none of it
// fetches anything: every bound re-reads rows already in hand, which is what
// makes each one a live knob rather than another Analyze.

import type { MetricFamily } from '../metrics'
import type { AnalyzeRequest, DestinationResult } from '../types'

/**
 * The forecast bounds an analysis is narrowed by, mirroring the sixteen optional
 * fields on `AnalyzeRequest`, and the Bluebird score's two (PR 1048), which
 * the browser alone holds: the score is worked out here and the API returns
 * none, so they never ride a request (`constraintFields`).
 *
 * Elevation is deliberately NOT in here, and the app sends no elevation bound
 * at all. It is the one bound known before any forecast exists, so it gates
 * what gets fetched and widening it needs a new analysis; the API still
 * accepts it for direct callers. Nothing in this shape can gate a fetch — a
 * destination's precipitation is unknowable until it has been fetched — which
 * is exactly what makes every one of these live.
 */
export interface Constraints {
  minPrecipTotalIn: number | null
  maxPrecipTotalIn: number | null
  minTempF: number | null
  maxTempF: number | null
  minWindMph: number | null
  maxWindMph: number | null
  minFreezeFt: number | null
  maxFreezeFt: number | null
  minSnowfallTotalIn: number | null
  maxSnowfallTotalIn: number | null
  minSnowDepthIn: number | null
  maxSnowDepthIn: number | null
  minAqi: number | null
  maxAqi: number | null
  minCloudDeckFt: number | null
  maxCloudDeckFt: number | null
  minScore: number | null
  maxScore: number | null
}

export const NO_CONSTRAINTS: Constraints = {
  minPrecipTotalIn: null,
  maxPrecipTotalIn: null,
  minTempF: null,
  maxTempF: null,
  minWindMph: null,
  maxWindMph: null,
  minFreezeFt: null,
  maxFreezeFt: null,
  minSnowfallTotalIn: null,
  maxSnowfallTotalIn: null,
  minSnowDepthIn: null,
  maxSnowDepthIn: null,
  minAqi: null,
  maxAqi: null,
  minCloudDeckFt: null,
  maxCloudDeckFt: null,
  minScore: null,
  maxScore: null,
}

// Which result field each bound compares — the port of _LOWER_BOUNDS and
// _UPPER_BOUNDS in the backend's services/ranking.py, and the whole of the
// design.
//
// A ceiling reads the window's worst hour and a floor its best, so a bound is
// a promise about every hour rather than about an average that can hide a bad
// afternoon: a 20 mph ceiling admits no destination that blows 45 at noon.
// The freezing level reads the same way, in the one family where neither end
// is the bad one: its floor asks that the level never dropped below the value
// and its ceiling that it never rose above it.
// Precipitation, snowfall and AQI have no minimum aggregate worth reading — a
// per-hour precipitation floor would be 0.000 almost everywhere — so both of
// their bounds compare one field, and the panel labels those rows with the
// table column they compare so the screen says which. Snow depth's two ends
// also read one field, and for a third reason: it is today's single number
// rather than a reduction over hours, so there is no best or worst hour to
// choose.
const LOWER_BOUNDS = [
  ['minPrecipTotalIn', 'precip_total_in'],
  ['minTempF', 'temp_min_f'],
  ['minWindMph', 'wind_min_mph'],
  ['minFreezeFt', 'freeze_min_ft'],
  ['minSnowfallTotalIn', 'snowfall_total_in'],
  ['minSnowDepthIn', 'snow_depth_min_in'],
  ['minAqi', 'aqi_max'],
  ['minCloudDeckFt', 'cloud_deck_min_ft'],
  // The score is one number for the window, so both ends read it (PR 1048).
  ['minScore', 'score'],
] as const satisfies readonly (readonly [keyof Constraints, keyof DestinationResult])[]

const UPPER_BOUNDS = [
  ['maxPrecipTotalIn', 'precip_total_in'],
  ['maxTempF', 'temp_max_f'],
  ['maxWindMph', 'wind_max_mph'],
  ['maxFreezeFt', 'freeze_max_ft'],
  ['maxSnowfallTotalIn', 'snowfall_total_in'],
  ['maxSnowDepthIn', 'snow_depth_max_in'],
  ['maxAqi', 'aqi_max'],
  ['maxCloudDeckFt', 'cloud_deck_max_ft'],
  ['maxScore', 'score'],
] as const satisfies readonly (readonly [keyof Constraints, keyof DestinationResult])[]

/** A row of the Metrics table that takes bounds: every metric, and the score's row (PR 1048). */
export type BoundRow = MetricFamily | 'score'

/**
 * Each row's floor and ceiling, as the Metrics table's row for it edits
 * them. One table, read by the row and by `invertedFamilies`, so the boxes the
 * table marks and the pair the gate refuses are the same two.
 */
export const FAMILY_BOUNDS: Record<BoundRow, readonly [lower: keyof Constraints, upper: keyof Constraints]> = {
  precip: ['minPrecipTotalIn', 'maxPrecipTotalIn'],
  temp: ['minTempF', 'maxTempF'],
  wind: ['minWindMph', 'maxWindMph'],
  freeze: ['minFreezeFt', 'maxFreezeFt'],
  snowfall: ['minSnowfallTotalIn', 'maxSnowfallTotalIn'],
  snow_depth: ['minSnowDepthIn', 'maxSnowDepthIn'],
  aqi: ['minAqi', 'maxAqi'],
  cloud_deck: ['minCloudDeckFt', 'maxCloudDeckFt'],
  score: ['minScore', 'maxScore'],
}

/**
 * The metrics whose floor is above their ceiling (#803, W7), which admit no
 * row at all: every row fails one end or the other, nulls aside. A panel or a
 * link (`?mintemp=50&maxtemp=20`) can set one, and the table then read `No
 * destinations match these filters`, as if the weather had answered. The gate
 * holds Analyze on one instead, the misreading #563 fixed on the API. Equal
 * ends are a bound on one value, not a contradiction.
 */
export function invertedFamilies(c: Constraints): BoundRow[] {
  return (Object.keys(FAMILY_BOUNDS) as BoundRow[]).filter((family) => {
    const [lower, upper] = FAMILY_BOUNDS[family]
    const lo = c[lower]
    const hi = c[upper]
    return lo !== null && hi !== null && lo > hi
  })
}

/** Is any bound set? Decides whether the count line mentions matching at all. */
export function hasConstraints(c: Constraints): boolean {
  return Object.values(c).some((v) => v !== null)
}

/** The bounds a request carries, as the panel and `present.ts` name them. */
export function constraintsFromRequest(request: AnalyzeRequest): Constraints {
  return {
    minPrecipTotalIn: request.min_precip_total_in ?? null,
    maxPrecipTotalIn: request.max_precip_total_in ?? null,
    minTempF: request.min_temp_f ?? null,
    maxTempF: request.max_temp_f ?? null,
    minWindMph: request.min_wind_mph ?? null,
    maxWindMph: request.max_wind_mph ?? null,
    minFreezeFt: request.min_freeze_ft ?? null,
    maxFreezeFt: request.max_freeze_ft ?? null,
    minSnowfallTotalIn: request.min_snowfall_total_in ?? null,
    maxSnowfallTotalIn: request.max_snowfall_total_in ?? null,
    minSnowDepthIn: request.min_snow_depth_in ?? null,
    maxSnowDepthIn: request.max_snow_depth_in ?? null,
    minAqi: request.min_aqi ?? null,
    maxAqi: request.max_aqi ?? null,
    minCloudDeckFt: request.min_cloud_deck_ft ?? null,
    maxCloudDeckFt: request.max_cloud_deck_ft ?? null,
    minScore: null,
    maxScore: null,
  }
}

/** The bounds as the wire fields `AnalyzeRequest` names them. */
export function constraintFields(c: Constraints) {
  return {
    min_precip_total_in: c.minPrecipTotalIn,
    max_precip_total_in: c.maxPrecipTotalIn,
    min_temp_f: c.minTempF,
    max_temp_f: c.maxTempF,
    min_wind_mph: c.minWindMph,
    max_wind_mph: c.maxWindMph,
    min_freeze_ft: c.minFreezeFt,
    max_freeze_ft: c.maxFreezeFt,
    min_snowfall_total_in: c.minSnowfallTotalIn,
    max_snowfall_total_in: c.maxSnowfallTotalIn,
    min_snow_depth_in: c.minSnowDepthIn,
    max_snow_depth_in: c.maxSnowDepthIn,
    min_aqi: c.minAqi,
    max_aqi: c.maxAqi,
    min_cloud_deck_ft: c.minCloudDeckFt,
    max_cloud_deck_ft: c.maxCloudDeckFt,
  }
}

/**
 * Port of _filter_constraints: drop rows outside the forecast bounds.
 *
 * A null value passes every bound, and no absence is evidence of anything. A
 * missing AQI means the window outran the ~5-day air-quality horizon or a
 * best-effort fetch failed; a missing freezing level means the chosen model
 * publishes none at all, which is five of the eight, so dropping those rows
 * would empty the table outright for anyone who set the bound under the wrong
 * model; a missing snowfall means the forecast left those hours blank (HRRR
 * past its hour 45, #678); a missing snow depth means the destination is
 * outside the grid, or the pod holds no grid yet. It is the same call
 * `rankComparator` makes for a nullable ranking key.
 */
export function filterConstraints(
  rows: readonly DestinationResult[],
  c: Constraints,
): readonly DestinationResult[] {
  const lower = LOWER_BOUNDS.filter(([k]) => c[k] !== null)
  const upper = UPPER_BOUNDS.filter(([k]) => c[k] !== null)
  if (lower.length === 0 && upper.length === 0) return rows
  return rows.filter((r) => {
    for (const [k, field] of lower) {
      const v = r[field] as number | null
      if (v != null && v < (c[k] as number)) return false
    }
    for (const [k, field] of upper) {
      const v = r[field] as number | null
      if (v != null && v > (c[k] as number)) return false
    }
    return true
  })
}
