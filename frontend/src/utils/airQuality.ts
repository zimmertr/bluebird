import type { DestinationResult, SortBy } from '../types'

/**
 * The AQI a destination is warned above (#1134, record 0489): past 150 the
 * EPA's category is Unhealthy, for everyone and not for sensitive groups
 * alone, so the triangle means what a fire's or a closure's does (the
 * maintainer, 2026-12-22). The one boundary every surface reads: the table's
 * cell, the marker's card and the Summary's label.
 */
export const AQI_WARN_ABOVE = 150

/**
 * Whether a window's air warns: its worst hour, `aqi_max`, over the boundary,
 * the way the AQI bounds read it, since an average hides a bad afternoon. No
 * AQI is no warning and never a clear reading: past the air quality horizon,
 * or after a failed fetch, nothing was checked.
 */
export function aqiWarns(aqiMax: number | null | undefined): aqiMax is number {
  return aqiMax != null && aqiMax > AQI_WARN_ABOVE
}

// The EPA's categories from Unhealthy up, each by the AQI it starts above.
const CATEGORIES = [
  [300, 'Hazardous'],
  [200, 'Very unhealthy'],
  [AQI_WARN_ABOVE, 'Unhealthy'],
] as const

/**
 * The EPA's category for a warned AQI, or null for one that does not warn. It
 * is the Summary popup's one line, and the hidden word a screen reader hears
 * beside a warned number in the table and on a marker's card, where the
 * triangle stands before a bare number.
 */
export function aqiCategory(aqiMax: number | null | undefined): string | null {
  if (!aqiWarns(aqiMax)) return null
  return CATEGORIES.find(([above]) => aqiMax > above)![1]
}

/**
 * The one AQI column whose number wears the triangle: Max over a window, and
 * the single AQI column of a one-hour report, which is the average's key
 * (`pointModeColumns`). No other column takes it, so a reader who hides Max
 * sees no triangle rather than one on a number that is not the worst hour's.
 */
export const aqiWarnKey = (pointSample: boolean): SortBy => (pointSample ? 'aqi_avg' : 'aqi_max')

/** The category to say beside a column's number in a row, or null where that cell carries no warning. */
export function aqiCellWarning(
  key: string,
  row: Pick<DestinationResult, 'aqi_max'>,
  pointSample: boolean,
): string | null {
  return key === aqiWarnKey(pointSample) ? aqiCategory(row.aqi_max) : null
}
