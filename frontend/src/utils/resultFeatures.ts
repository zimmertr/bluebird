import type { FeatureCollection } from 'geojson'
import { DestinationResult, SortBy } from '../types'
import { SCORE_SCALE, colorOnScale, hourlyScale, markerColor } from './colors'
import { valueAt } from './chart/chartData'
import { familyOf } from '../metrics'
import { isFiniteNumber } from './numbers'
import { geoKey } from './points'

// Sorting by AQI can hit rows with no AQI data (beyond its ~5-day horizon), and
// scrubbing playback past that horizon hits the same gap an hour at a time.
// Both get the neutral gray rather than a metric color, so "no answer" never
// looks like a good one. A freezing-level ranking reaches the same gap from the
// other direction: five of the eight models publish no freezing level, so a row
// carries no number to score.
//
// Exported so the forecast grid can recognise it: a cell has no such duty to
// stay on screen, and drops out entirely rather than painting a grey block over
// terrain it knows nothing about (#246).
export const NO_VALUE = '#64748b'

/**
 * A marker's fill: the ranked window value, or one hour of it during playback.
 *
 * Shared with the forecast grid (#246), which is the whole of why the cells
 * under the markers and the markers themselves cannot be scored differently.
 *
 * The two read different scales, and must. A ranking bins a window — a total
 * for precipitation and snowfall, an average for the rest — while a playback
 * tick is one hour, and for those two they are different quantities (see
 * `hourlyScale`). `valueAt` is the chart's own reader, so the hour a marker is
 * colored for is the hour the chart draws at the same playhead.
 */
export function fillColor(
  row: DestinationResult,
  sortBy: SortBy,
  hourIndex: number | null,
  // The score ranks the field (record 0359): the marker wears its score, or
  // that hour's during playback, on the score's own scale.
  byScore = false,
): string {
  if (byScore) {
    const value = hourIndex !== null ? row.score_hours?.[hourIndex] : row.score
    return value == null ? NO_VALUE : colorOnScale(value, SCORE_SCALE)
  }
  if (hourIndex !== null) {
    const scale = hourlyScale(sortBy)
    const family = familyOf(sortBy)
    const value = family === 'snow_depth' ? heldDepthAt(row, hourIndex) : valueAt(row, family, hourIndex)
    return value == null || scale === null ? NO_VALUE : colorOnScale(value, scale)
  }
  // Every metric carries a scale now, so the null branch is the type's rather
  // than a metric's. A row with no number still lands here and takes the
  // neutral fill: the marker must stay on the map, and a band invented for the
  // occasion would say a height was measured that never was.
  return row[sortBy] == null ? NO_VALUE : markerColor(row[sortBy] as number, sortBy) ?? NO_VALUE
}

/**
 * Snow depth at an hour, holding the newest depth past the newest day
 * analyzed (TJ, 2026-11-12), so a marker scrubbed into next week keeps the
 * colour the column ranks it by. The series itself stops there, so the chart
 * draws only what was measured.
 */
export function heldDepthAt(row: DestinationResult, hourIndex: number): number | null {
  const depths = row.series?.snow_depth_in
  if (!depths) return null
  for (let i = Math.min(hourIndex, depths.length - 1); i >= 0; i--) {
    const v = depths[i]
    if (v != null) return v
  }
  return null
}

/**
 * The arrow's rotation for one hour, or no property at all.
 *
 * Open-Meteo reports the direction the wind blows FROM; the arrow points the
 * way it is going, which is the reading a person brings to an arrow on a map.
 * Hence the half turn.
 *
 * Omitted rather than defaulted when the hour has no bearing — a row from the
 * SSE fallback, which never fetched direction, or a gap in the series. The
 * arrow layer filters on the property's presence, so an absent key is what
 * draws nothing; a 0 would draw a confident arrow pointing north.
 *
 * Shared with the forecast grid's per-cell arrows (#246), so both layers get
 * the half turn and the omission from one place.
 */
export function bearingAt(row: DestinationResult, hourIndex: number): { bearing?: number } {
  const from = row.series?.wind_dir_deg?.[hourIndex]
  if (!isFiniteNumber(from)) return {}
  return { bearing: (from + 180) % 360 }
}

// GeoJSON for the results markers. Exact coordinates live in BOTH places on
// purpose: the geometry positions the marker, but geometry read back from a
// *clicked* feature is snapped to the vector-tile grid (tens of metres when
// zoomed out), so it can't be trusted for the coordinate readout or — the bug
// this guards — the geoKey lookup that matches a marker to its fire warning.
// The popup therefore reads lat/lon from properties, which pass through intact.
export function resultsFeatureCollection(
  results: DestinationResult[],
  sortBy: SortBy,
  // Ranked results carry a 1-based rank (shown in the marker and popup title).
  // Searched destinations are unranked (outside the sort/limit) — pass false so
  // their markers and popups omit the "#N" entirely.
  ranked = true,
  // The forecast hour the markers are colored for, or null for the window
  // aggregate the ranking used (#121). An index into the report's own hourly
  // grid, so the map and the chart's playhead read the same column.
  hourIndex: number | null = null,
  byScore = false,
): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: results.map((r, i) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [r.longitude, r.latitude] },
      properties: {
        // The place, as its row in the table is keyed: the feature's id, which
        // the hover ring is set by (record 0434).
        key: geoKey(r.latitude, r.longitude),
        name: r.name,
        rank: ranked ? String(i + 1) : '',
        // Carried through so the popup's external link (destinationUrl) can be
        // built on a marker click, matching the table's name-cell link.
        type: r.type,
        ...(r.osm_id != null ? { osm_id: r.osm_id } : {}),
        // Exact coordinates for the readout and the geoKey warning lookup —
        // see the note above on why geometry can't be used for those.
        lat: r.latitude,
        lon: r.longitude,
        color: fillColor(r, sortBy, hourIndex, byScore),
        // Where the arrow layer points during wind playback, and the reason it
        // is a feature property rather than feature-state: `icon-rotate` is a
        // LAYOUT property, and layout properties cannot read feature-state at
        // all — the same class of silent MapLibre refusal as the point-placed
        // symbol on a line geometry that cost #229 an afternoon. Setting the
        // source is what already re-ranks the markers, so a rotation rides on
        // it for free.
        ...(hourIndex !== null ? bearingAt(r, hourIndex) : {}),
        precip: r.precip_total_in,
        elevation_ft: r.elevation_ft,
        // Raw numbers; the card's `cardModel` formats them (and the click handler reads
        // them straight back from the feature, so they must stay numeric).
        wind_avg: r.wind_avg_mph,
        temp_avg: r.temp_avg_f,
        // Spread only when it exists, like the air-quality pair: an absent
        // property reads back as undefined, which is the null the popup needs
        // to draw its mark, and a property explicitly set to null is a value
        // MapLibre and the popup would then have to tell apart.
        ...(r.freeze_min_ft != null ? { freeze_min: r.freeze_min_ft } : {}),
        ...(r.aqi_avg != null ? { aqi_avg: r.aqi_avg, aqi_max: r.aqi_max } : {}),
      },
    })),
  }
}

/**
 * Whether the wind arrows are drawn: on a wind ranking, while the playhead is
 * on an hour.
 *
 * Any wind ranking, minimum and maximum as well as average: the arrows read the
 * hour's bearing, which no reduction changes, so tying them to one key hid the
 * direction under the two rankings a reader picks to find the calm or the windy
 * summit.
 *
 * On any other metric an arrow would be a second variable nobody asked about,
 * drawn over the one they did. The markers' arrows and the forecast grid's both
 * read this one rule, so the two can never disagree about whether wind has a
 * direction worth drawing.
 */
export function windArrowsShowing(sortBy: SortBy, hourIndex: number | null): boolean {
  return hourIndex !== null && familyOf(sortBy) === 'wind'
}

/**
 * Whether the markers wear NOHRSC's snow depth, so the map's credits card
 * names NOHRSC with the snow layer off (record 0453): a snow depth ranking with
 * rows to colour, and not under the score, whose colours are its own.
 */
export function snowRankCredited(sortBy: SortBy, byScore: boolean, rows: number): boolean {
  return !byScore && rows > 0 && familyOf(sortBy) === 'snow_depth'
}
