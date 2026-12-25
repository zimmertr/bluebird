/**
 * The AQI a destination is warned above (#1134, record 0489): past 150 the
 * EPA's category is Unhealthy, for everyone and not for sensitive groups
 * alone, so the triangle means what a fire's or a closure's does (the
 * maintainer, 2026-12-22). The one boundary the Summary reads: its card's
 * label and its sentence's word for the air.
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
 * The EPA's category for a warned AQI, or null for one that does not warn:
 * the one line of the popup a Summary card's label opens.
 */
export function aqiCategory(aqiMax: number | null | undefined): string | null {
  if (!aqiWarns(aqiMax)) return null
  return CATEGORIES.find(([above]) => aqiMax > above)![1]
}
