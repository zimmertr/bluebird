// Serialize the full set of analysis inputs to/from the URL query string so a
// Bluebird Forecast session can be copied out of the address bar and reopened later.
// These functions are intentionally pure (no React, no DOM) so they're trivial
// to unit-test. App.tsx and `useRunOnOpen` read location once at mount, and
// `useUrlSync` writes it.
import { DEFAULT_TRIP_HOURS, type TripHours } from '../score/windowScore'
import { GeoPolygon, DiscoveryType, SortBy } from '../../types'
import { DEFAULT_FAMILY_KEY, MetricFamily, RANKED_FAMILIES } from '../../metrics'
import { Constraints, hasConstraints } from '../constraints'
import { type GridStyle } from '../forecastGrid/forecastGrid'
import { ForecastSelection } from '../calendar/calendar'
import { Place } from '../geocode'
import { type CameraView } from '../mapView'
import { type SortKey } from '../tableColumns'
import type { ChartMetrics } from '../chart/chartData'
import {
  DEFAULT_LIMIT,
  DEFAULT_SORT,
  type LinkDrop,
  URL_PARAMS,
  chartDiffers,
  decodeSelection,
  escapeQueryText,
  hasCustomCsv,
  hasPolygon,
  unescapeQueryText,
} from './urlParams'
import { clamp } from '../numbers'

// The window classifiers read the calendar band and live beside it. The
// air-quality one is re-exported here because the panel imports it by this
// module's name.
export { classifyAqiCoverage } from '../calendar/calendar'
export type { LinkDrop } from './urlParams'

// Fields that fully describe an analysis. Results are deliberately excluded —
// they're re-fetched fresh so a shared link never replays stale forecasts.
export interface ShareableState {
  // Every area the reader drew, each a closed ring (record 0355). Empty when
  // none is drawn. The kinds below apply to all of them.
  areas: GeoPolygon[]
  // The name the reader gave each area, by index, '' for one with none
  // (record 0384). Absent from a link that names none.
  areaNames?: string[]
  // A set, not a value: the areas can look for several kinds at once, and
  // an empty set means they look for nothing.
  destinationTypes: DiscoveryType[]
  includeUnnamedPeaks: boolean
  // What the analysis asks about: the current hour, or a day/day-range with an
  // optional narrowing to a span of hours (#166). One value where there used to
  // be four — a mode plus three parallel sets of timestamps, two of them always
  // dormant — which is most of why the panel section shrank.
  selection: ForecastSelection
  // Which weather model answered. Part of the shared state because it is part
  // of what the numbers mean: the same window over the same peaks gives
  // different answers under different models, so a link that dropped it would
  // reopen showing something other than what was shared.
  forecastModel: string
  // The extra models the chart draws beside the ranking one (#232), in the
  // published order. Part of the shared state for the same reason
  // `forecastModel` is: the comparison is half of what a shared chart says.
  // Only the extras — the ranking model is always on the chart and already has
  // its own param, and a second spelling of it could disagree.
  compareModels: string[]
  sortBy: SortBy
  sortDesc: boolean // false = lowest first (the historical behavior)
  // Whether the score ranks the field in place of `sortBy` (record 0359).
  // Optional so a state built before the score existed still types; such a
  // state encodes exactly as it did.
  byScore?: boolean
  // Highest score first (record 0440); absent reads as true. The score's own,
  // since `sortDesc` keeps the metric's under it.
  scoreDesc?: boolean
  // The trip length the score reads at (record 0361); absent reads as the
  // default, for the reason `byScore` is optional.
  tripHours?: TripHours
  // Which aggregate each metric's ranking-row dropdown holds (#291), active
  // row included — its entry always equals `sortBy`. Carried whole because the
  // three inactive rows are real state a reload must not lose, per TJ's call
  // (2026-08-22) that every row's choice persists in the URL.
  rowKeys: Record<MetricFamily, SortBy>
  // The forecast bounds, as one value rather than eight fields, because every
  // surface that touches them treats them as a set (present.ts filters by the
  // whole shape, the panel clears the whole shape).
  constraints: Constraints
  limit: number
  // The reader's own coordinates, as typed or pasted. Ready-made lists are not
  // in here: they ride `presetLists` by id (record 0355).
  customCsv: string
  // The ready-made lists added, by `id` in the coordinate lists' manifest
  // (#864), in the order they were added. A link names them (`list=`) rather
  // than carrying their rows, which the page fetches once it opens
  // (`usePresetLists`).
  presetLists: string[]
  // The twelve live map overlays. Persisted so a shared link reproduces the
  // picture, and deliberately not part of the analysis request: an overlay is
  // drawn beside the ranking, never fed into it. That holds for the forecast
  // grid too, even though it is the one whose toggle costs upstream calls —
  // what it spends on is a picture, and the ranking never reads it.
  showWildfires: boolean
  showAreaClosures: boolean
  showTrailClosures: boolean
  showRadar: boolean
  showSmoke: boolean
  showAvalanche: boolean
  showSnow: boolean
  showCloud: boolean
  showGrid: boolean
  // The terrain and imagery layers (#799): the Topographic row's contours,
  // shaded relief and the aerial imagery.
  showContours: boolean
  showRelief: boolean
  // The slope angle shading (#799), from the same elevation as the relief.
  showSlope: boolean
  showSatellite: boolean
  // The satellite fire detections (#799).
  showFireActivity: boolean
  // Whether the map stands the ground up in 3D (#799). Not an overlay, since
  // it changes how the whole map is seen, but it rides the link for their
  // reason: a shared picture of a ridge in 3D should open in 3D.
  showTerrain: boolean
  // Which of the grid's two drawings. Rides the SAME param as the toggle
  // (`grid=blocks`, `grid=smooth`) rather than taking a second one: it is one
  // control's state, and two params for it would let a link say the layer is
  // off while still carrying a style for it.
  gridStyle: GridStyle
  // The grid's coverage slider position, in [0, 1] of the bar — the
  // kilometres derive from the model's pitch, so the POSITION is what a link
  // must carry to mean the same thing under any model. Its own param
  // (`reach=75`, in percent), written only while the layer is on AND the
  // value is not the default — a link stays as short as what it changed.
  gridReachFrac: number
  // Searched places pinned to the results table. Persisted so a refreshed or
  // shared link repopulates them (and refetches their forecasts). Only the
  // fields needed to recreate the pin and its identity link are stored.
  pins: Place[]
  // The rows the reader ×-removed, as `geoKey` coordinates (`utils/points.ts`),
  // the identity `useRemovals` keys them by. A coordinate survives the
  // refetch a shared link makes, where a row index would not.
  removed: string[]
  // The results table's header sort, or null while it follows the ranking.
  // The link carries it because the order on screen is part of what a shared
  // report says; `usePresentedReport` owns when it is set.
  tableSort: { key: SortKey; desc: boolean } | null
  // The chart's metric slots (#499), none to four, first panel first.
  // Written only when they are not the score alone, the chart a fresh session
  // draws (PR 1048).
  chart: ChartMetrics
  // The map camera, or null before the map has reported one. It is written
  // only in a link that exists: an app move never makes a link by itself, and
  // a reader's own move does through `EncodeOptions.cameraMoved`.
  view: CameraView | null
}

/** What the writer needs to know about the state that is not in it. */
export interface EncodeOptions {
  /** The reader has moved the camera themselves, so a camera alone makes a link. */
  cameraMoved?: boolean
}

// Control defaults: they must mirror the initial useState values in the hooks
// that hold the panel's state (`useRankingKnobs`, `useDestinationInputs`). Used to
// decide whether the user has changed anything worth persisting to the URL.
// The ranking and the results cap live beside the rows that write them.
export { DEFAULT_LIMIT, DEFAULT_SORT }
// Nothing is checked by default. Discovery is the expensive input and the
// one that needs a polygon, so a fresh session asks for none of it until the
// user says otherwise.
const DEFAULT_TYPES: DiscoveryType[] = []

// Hold a row count inside what the running service will accept. The ceiling is
// a deployment's answer, not this module's: /api/capabilities publishes it and
// useCapabilities carries it, so decodeState below deliberately has no opinion
// about how large a limit is too large (issue #191). Named rather than spelled
// inline so the restore path, the knob, and the capabilities sync cannot drift
// into three different ideas of the same clamp.
export function clampLimit(value: number, maxLimit: number): number {
  return clamp(value, 1, maxLimit)
}

/**
 * Build a query string ("?"-less) capturing the shareable state. Returns "" when
 * the user hasn't provided anything worth persisting, so the address bar stays
 * clean on a pristine load.
 *
 * A day selection is user intent and counts as such: someone had to click a day
 * to make one. That is the change the calendar brings to this gate, and it makes
 * it simpler rather than more complicated. The old window was two pre-filled
 * timestamps nobody had chosen, so a filled window could not be read as a
 * signal — treating it as one would have written dates into the address bar,
 * and rewritten them on every reload, before the user did anything at all. The
 * calendar's default is the When toggle's Current arm, which carries no dates
 * to write.
 */
// `defaultForecastModel` is passed in rather than named here because the
// default is the deployment's, published by /api/capabilities. Compiling a copy
// into this module would be the mirrored-constant problem issue #152 exists to
// stop, and it is only needed to answer one question: has the user moved off
// the default, and does this state therefore deserve a URL at all.
export function encodeState(
  state: ShareableState,
  defaultForecastModel: string,
  options: EncodeOptions = {},
): string {
  const hasConstraint = hasConstraints(state.constraints)
  const hasPins = state.pins.length > 0
  const nonDefaultControls =
    state.sortBy !== DEFAULT_SORT ||
    RANKED_FAMILIES.some((family) => state.rowKeys[family] !== DEFAULT_FAMILY_KEY[family]) ||
    state.sortDesc ||
    state.byScore === false ||
    state.scoreDesc === false ||
    (state.tripHours !== undefined && state.tripHours !== DEFAULT_TRIP_HOURS) ||
    state.limit !== DEFAULT_LIMIT ||
    state.destinationTypes.length !== DEFAULT_TYPES.length ||
    state.includeUnnamedPeaks ||
    state.showWildfires ||
    state.showAreaClosures ||
    state.showTrailClosures ||
    state.showRadar ||
    state.showSmoke ||
    state.showAvalanche ||
    state.showSnow ||
    state.showCloud ||
    state.showGrid ||
    state.showContours ||
    state.showRelief ||
    state.showSlope ||
    state.showSatellite ||
    state.showFireActivity ||
    state.showTerrain ||
    state.selection.kind !== 'now' ||
    state.forecastModel !== defaultForecastModel ||
    // Ticking a model onto the chart is a real edit, like choosing the model
    // beside it: the one thing that differs from a fresh session must not share
    // as a fresh session.
    state.compareModels.length > 0 ||
    state.removed.length > 0 ||
    state.tableSort !== null ||
    // A second panel, or a primary moved off the ranking, is the reader's own
    // choice of what the chart shows (#499).
    chartDiffers(state) ||
    // TJ's rule (2026-09-24): a pan or a zoom alone makes a link. Only the
    // reader's own move counts, or the opening camera of a fresh session would
    // write one before anyone touched the map.
    (options.cameraMoved === true && state.view !== null)
  if (!hasPolygon(state) && !hasCustomCsv(state) && !hasConstraint && !hasPins && !nonDefaultControls)
    return ''

  // Written by hand rather than by URLSearchParams, which would encode the
  // `,` `;` `:` `/` the readable fields are built from (`escapeQueryText`).
  const parts: string[] = []
  for (const { key, escaped, encode } of URL_PARAMS) {
    const value = encode?.(state) ?? null
    if (value !== null) parts.push(`${key}=${escaped ? value : escapeQueryText(value)}`)
  }
  return parts.join('&')
}

// Each key's first value as raw query text, before any percent-decoding, for
// the rows that split their value on delimiters an escaped field may also hold
// (`escaped` in `ParamCodec`). First, because that is the value
// URLSearchParams.get answers for every other row.
function rawQueryValues(query: string): Map<string, string> {
  const out = new Map<string, string>()
  for (const part of query.split('&')) {
    const eq = part.indexOf('=')
    const key = unescapeQueryText(eq < 0 ? part : part.slice(0, eq))
    if (key !== null && !out.has(key)) out.set(key, eq < 0 ? '' : part.slice(eq + 1))
  }
  return out
}

// The one param a link may carry that is a request rather than state: open
// the link and run its analysis (#511). It lives outside ShareableState on
// purpose. That type is what `encodeState` writes, so a field there would be a
// field the writer had to remember to skip, and the rule is that the writer can
// never emit it: a reader who edits the panel and copies the address bar must
// not pass on a link that spends on open. It is also why `decodeState` does not
// return it: that function answers null for a link with nothing to restore, and
// `?analyze=1` alone is exactly that.
const AUTO_ANALYZE_PARAM = 'analyze'

/** Whether a link asks for its analysis to run on open. Only `analyze=1` does. */
export function decodeAutoAnalyze(search: string): boolean {
  return new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
    .get(AUTO_ANALYZE_PARAM) === '1'
}

/**
 * The published limits a link is read against. The candidate cap bounds the
 * pasted list a link carries, which has to be refused before it enters state
 * rather than clamped afterwards the way `limit` is, because the cost is in
 * parsing it (#622). The ring cap drops a polygon the server would refuse
 * (#619). Passed in rather than imported, so each number is the deployment's
 * (`useCapabilities`) and never a compiled copy.
 */
export interface DecodeLimits {
  maxDestinations: number
  /** The most positions a ring may carry, its closing point included. */
  maxPolygonPoints: number
}

/**
 * Parse a location.search string back into a partial state. Tolerant by design:
 * unknown or malformed values are dropped rather than throwing, so a user
 * pasting a truncated or hand-edited link still gets whatever survived. Returns
 * null when nothing usable was found. `limits` are the published bounds a value
 * is held to; a ring over its cap is dropped like a malformed one.
 */
export function decodeState(search: string, limits: DecodeLimits): Partial<ShareableState> | null {
  return decodeLink(search, limits).state
}

/**
 * `decodeState`, plus what the link carried and could not restore (#803, M6):
 * a ring or a pasted list it could not read or that is over the published cap,
 * and a `model=` it could not read. Each is still dropped whole, as before, so
 * the rest of the link opens; the panel says which, so a reader whose ring or
 * list is missing knows the link carried one. A model the deployment does not
 * publish is the one case decided later, against the list (`useForecastSelection`).
 */
export function decodeLink(
  search: string,
  limits: DecodeLimits,
): { state: Partial<ShareableState> | null; dropped: LinkDrop[] } {
  const query = search.startsWith('?') ? search.slice(1) : search
  const params = new URLSearchParams(query)
  const rawValues = rawQueryValues(query)

  const out: Partial<ShareableState> = {}
  const dropped: LinkDrop[] = []
  const drop = (what: LinkDrop) => {
    if (!dropped.includes(what)) dropped.push(what)
  }
  for (const { key, escaped, decode } of URL_PARAMS) {
    const value = escaped ? rawValues.get(key) : params.get(key)
    if (value != null) decode?.(value, out, limits, drop)
  }
  const selection = decodeSelection(params)
  if (selection) out.selection = selection
  // A link written before the score named its ranking with `sort` and `desc`
  // alone, and opens on that ranking rather than on the score (record 0359).
  // A link that names neither opens on the score, which is the caller's
  // default.
  if (out.byScore === undefined && (out.sortBy !== undefined || out.sortDesc !== undefined)) out.byScore = false

  return { state: Object.keys(out).length > 0 ? out : null, dropped }
}
