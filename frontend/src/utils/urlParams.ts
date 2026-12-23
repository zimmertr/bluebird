// Every query parameter a share link carries, as one table: the key, how the
// state writes it, and how a link's value reads back. Apart from `urlState.ts`
// so that the parameter set is something a reader can scan top to bottom, and
// so that a new parameter is one row rather than an edit in two long functions
// that must agree with each other. `urlState.ts` keeps what is not about any
// one parameter: whether a state deserves a URL at all, and the two loops.
import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string'
import type { DiscoveryType, GeoPolygon, SortBy } from '../types'
import {
  DEFAULT_FAMILY_KEY,
  FAMILY_KEYS,
  type MetricFamily,
  RANKED_FAMILIES,
  RANKING_KEYS,
  aggregateToken,
  familyOf,
} from '../metrics'
import { type Constraints, NO_CONSTRAINTS } from './constraints'
import { GRID_REACH_DEFAULT_FRAC, isGridStyle } from './forecastGrid/forecastGrid'
import { type ForecastSelection, isDayKey, isTimeOfDay, orderDays } from './calendar/calendar'
import type { Place } from './geocode'
import { decodeView, encodeView } from './mapView'
import { coordinateLabel, geoKey, onGlobe } from './points'
import { isSortKey } from './tableColumns'
import { parseCustomCsv } from './customDestinations'
import type { DecodeLimits, ShareableState } from './urlState'
import { clamp, roundTo } from './numbers'
import { MAX_CHART_PANELS, isChartMetric, rankedChartMetric } from './chart/chartData'
import { presetListById } from './presetLists'
import { AREA_NAME_MAX, MAX_AREAS } from './drawGeometry'
import { DEFAULT_TRIP_HOURS, TRIP_HOURS, type TripHours } from './score/windowScore'

/**
 * One query parameter.
 *
 * `encode` answers the value to write, or null to leave the key out. `decode`
 * runs only when the link carries the key, and folds its value into the state
 * being built; it may read what an EARLIER row decoded, which is why the table's
 * order is a contract for reading as well as for writing. The window's keys
 * have no `decode`: they are written here but read together by
 * `decodeSelection`.
 *
 * `escaped` marks a row that does its own escaping: `encode` answers query text
 * the writer copies as it is, and `decode` is handed the raw query text rather
 * than the percent-decoded value. Every other row deals in plain text and the
 * writer escapes it with `escapeQueryText`.
 *
 * `limits` are the deployment's published ones, for the rows whose value is
 * only bounded by a cap the server sets (`customz`, `poly`).
 *
 * `drop` is how a row says the link carried its value and it could not be
 * restored (#803, M6), for the three a reader would otherwise miss without a
 * word: a ring, a pasted list and the ranking model are each what a link is
 * shared for, and losing one changes the answer. Every other row drops a bad
 * value quietly, because what it held (a sort, a limit, a bound) shows in the
 * panel as the default it fell back to.
 */
export interface ParamCodec {
  key: string
  escaped?: true
  encode?: (state: ShareableState) => string | null
  decode?: (raw: string, out: Partial<ShareableState>, limits: DecodeLimits, drop: (what: LinkDrop) => void) => void
}

/** What a link carried that could not be restored, and the panel says so (#803, M6). */
export type LinkDrop = 'ring' | 'list' | 'model'

// Control defaults: they must mirror the initial useState values in the hooks
// that hold the panel's state (`useRankingKnobs`). The two rows below write
// only off them, and `urlState.ts` re-exports both under the names the panel
// already imports.
//
// The ranking opens on the FIRST row of the Metrics table, so the selected
// radio is the one a reader's eye lands on rather than one four rows down
// (TJ, 2026-09-14). The table is alphabetical, which is what puts AQI there.
export const DEFAULT_SORT: SortBy = 'aqi_avg'
// Exported because the panel now shows it as a PLACEHOLDER rather than a
// value, so three files needed the same number and two of them were spelling
// it themselves.
export const DEFAULT_LIMIT = 200

// What a query value may carry as itself: the unreserved characters, plus the
// four delimiters the readable fields are built from (`type=peak,lake`,
// `poly=lng,lat;lng,lat`, `h1=06:00`, an OSM id's `node/123`). RFC 3986 allows
// all of them in a query, and a browser keeps them as written, so the address
// bar shows the link this module wrote. `URLSearchParams` would encode all
// four, which is why the writer does not use it.
const QUERY_SAFE = /%(2C|3B|3A|2F)/g
const QUERY_SAFE_CHARS: Record<string, string> = { '2C': ',', '3B': ';', '3A': ':', '2F': '/' }
// encodeURIComponent leaves these raw. A browser encodes `'` in a query itself,
// which would leave the address bar different from what was written, and the
// brackets end a link early in some chat and Markdown renderers.
const QUERY_UNSAFE_MARKS = /[!'()*]/g
// encodeURIComponent throws on half a surrogate pair. URLSearchParams writes
// U+FFFD for one, and so does this.
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g

/**
 * Escape plain text for a query value: a space as `+`, the readable delimiters
 * as themselves, and everything else percent-encoded once. `&`, `=`, `#`, `%`
 * and a literal `+` are always encoded, so the value cannot end early or read
 * back as something else.
 */
export function escapeQueryText(text: string): string {
  return encodeURIComponent(text.replace(LONE_SURROGATE, '\uFFFD'))
    .replace(QUERY_UNSAFE_MARKS, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+')
    .replace(QUERY_SAFE, (_, hex: string) => QUERY_SAFE_CHARS[hex])
}

/**
 * Read a query value back to plain text: `+` as a space, then one layer of
 * percent-decoding. Null for a malformed escape, so the caller drops the value
 * rather than throwing.
 */
export function unescapeQueryText(raw: string): string | null {
  try {
    return decodeURIComponent(raw.replace(/\+/g, ' '))
  } catch {
    return null
  }
}

const DISCOVERY_TYPES: DiscoveryType[] = ['peak', 'trailhead', 'lake', 'crag']

// The shape of an Open-Meteo model id, which `model` and `compare` both check.
// Membership is the caller's to judge, since only it holds the published list.
const MODEL_ID = /^[a-z0-9_]+$/

const POLY_PRECISION = 5 // ~1 m; keeps the URL short without visible drift

// An OSM id in the shape the app writes one (`node/349018340`): the popup's
// link-out puts it in the path of an openstreetmap.org url, so an id from a
// link's text is held to what discovery and the geocoder produce (#621).
const OSM_ID = /^(node|way|relation)\/\d+$/

// A place kind as the geocoder's word for a feature, underscores already
// humanized (`mountain pass`), or the app's own (`coordinates`). Open-ended,
// because Nominatim names thousands of kinds, so this holds the shape rather
// than a list: letters, digits and spaces. Anything else reads as no kind,
// which the row's type shows as `custom`.
const PLACE_KIND = /^[\p{L}\p{N} ]*$/u

// A link's coordinates, at the precision it writes them.
const round = (n: number): number => roundTo(n, POLY_PRECISION)

/**
 * Whether the chart shows something other than a fresh session's (#499): any
 * list but the ranking's chart alone, as production writes it, so a link
 * ranked by a metric and charting only that metric names no chart.
 */
export function chartDiffers(state: ShareableState): boolean {
  return state.chart.length > 1 || state.chart[0] !== rankedChartMetric(state.sortBy, state.byScore !== false)
}

/** Whether a ring is worth writing: three corners at least. */
function ringWritable(polygon: GeoPolygon): boolean {
  return (polygon.coordinates[0]?.length ?? 0) >= 3
}

/** Whether the state holds an area worth writing. */
export function hasPolygon(state: ShareableState): boolean {
  return state.areas.some(ringWritable)
}

/** Whether the state holds a list worth writing: rows in the box, or a ready-made list. */
export function hasCustomCsv(state: ShareableState): boolean {
  return state.customCsv.trim() !== '' || state.presetLists.length > 0
}

// Encode a polygon's ring as "lng,lat;lng,lat;..." matching GeoJSON [lng,lat]
// order. The closing vertex (equal to the first) is dropped and re-added on
// decode, so it never bloats the URL. Several areas join with `_`
// (`AREA_SEPARATOR`), which no coordinate holds and the query escape leaves
// as it is.
const AREA_SEPARATOR = '_'

function encodePolygon(polygon: GeoPolygon): string {
  const ring = polygon.coordinates[0] ?? []
  const pts = ring.slice()
  if (pts.length > 1) {
    const first = pts[0]
    const last = pts[pts.length - 1]
    if (first[0] === last[0] && first[1] === last[1]) pts.pop()
  }
  return pts.map(([lng, lat]) => `${round(lng)},${round(lat)}`).join(';')
}

// A ring over the cap is dropped like any malformed one rather than cut short:
// the server would refuse it, and the first N points of a ring are not the
// area its author drew.
function decodePolygon(raw: string, maxPoints: number): GeoPolygon | null {
  const pairs = raw.split(';')
  // The link leaves out the closing point and decoding adds it back.
  if (pairs.length + 1 > maxPoints) return null
  const pts: [number, number][] = []
  for (const pair of pairs) {
    const [lngStr, latStr] = pair.split(',')
    const lng = Number(lngStr)
    const lat = Number(latStr)
    // A vertex off the globe drops the ring, as a malformed one does: dropping
    // the vertex alone would restore a different shape than the one shared.
    if (lngStr === undefined || latStr === undefined || !onGlobe(lat, lng)) return null
    pts.push([lng, lat])
  }
  if (pts.length < 3) return null
  return { type: 'Polygon', coordinates: [[...pts, pts[0]]] }
}

// Escape one pin field. On top of the value escape, a field encodes the two
// delimiters the list is built from, so a label holding `,` or `;` cannot split
// a pin. That is still the ONE layer of encoding: `East+Tiger+Mountain` and
// `node/349018340` read in the address bar as they are.
function escapePinField(field: string): string {
  return escapeQueryText(field).replace(/,/g, '%2C').replace(/;/g, '%3B')
}

// Encode pinned places as "lon,lat,kind,elev,osmId,label" per pin, ';'-joined,
// as query text (the row is `escaped`). Coords are rounded like the polygon
// ring to keep the URL short. Missing elevation/osmId encode as empty.
function encodePins(places: Place[]): string {
  return places
    .map((p) => {
      const fields = [
        String(round(p.lon)),
        String(round(p.lat)),
        p.kind,
        p.elevationFt === undefined ? '' : String(p.elevationFt),
        p.osmId ?? '',
        p.label,
      ]
      return fields.map(escapePinField).join(',')
    })
    .join(';')
}

// Parse the pins param back into Places. It reads the RAW query text: the
// delimiters are split first, while a label's own `,` and `;` are still
// escaped, and each field is then decoded once. Tolerant like the rest of
// decodeState: an entry without a lon/lat on the globe, or with a malformed
// escape, is skipped rather than failing the whole list. An id or a kind that
// is not in the shape the app writes is dropped and the pin kept, since the
// place is still where the link says it is. A restored pin has no
// `description` or `bbox`: it needs neither the disambiguation line nor the
// fly-to extent, so a link does not carry them.
//
// A mail or chat client can re-encode the delimiters (`,` as `%2C`), and the
// raw split then finds one field and no pin. When it finds none, the list is
// read again with those two escapes taken as delimiters. Only those two, so a
// `+` or a `%` in a label is still decoded once. A label's own comma then
// splits it, and since the label is the last field, every field past the
// fifth is joined back into it (`decodePinList`).
function decodePins(raw: string): Place[] {
  const pins = decodePinList(raw)
  return pins.length > 0 ? pins : decodePinList(raw.replace(/%2C/gi, ',').replace(/%3B/gi, ';'))
}

function decodePinList(raw: string): Place[] {
  const out: Place[] = []
  for (const entry of raw.split(';')) {
    const parts = entry.split(',').map(unescapeQueryText)
    if (parts.length < 6 || parts.some((f) => f === null)) continue
    // The label is last, so every field past the fifth is the label's: a
    // comma in it that reached the link unescaped, as a pasted or re-encoded
    // link can carry, cut the label at the comma and dropped the rest, and a
    // dropped spot's `48.56248, -121.23742` came back named `48.56248`
    // (TJ, 2026-11-04).
    const [lonStr, latStr, kind, elevStr, osmId] = parts as string[]
    const label = (parts as string[]).slice(5).join(',')
    const lon = Number(lonStr)
    const lat = Number(latStr)
    if (!onGlobe(lat, lon)) continue
    const elev = Number(elevStr)
    out.push({
      label: label || coordinateLabel(lat, lon),
      description: '',
      kind: PLACE_KIND.test(kind) ? kind : '',
      lat,
      lon,
      ...(elevStr !== '' && Number.isFinite(elev) ? { elevationFt: elev } : {}),
      ...(OSM_ID.test(osmId) ? { osmId } : {}),
    })
  }
  return out
}

// A flag that is on or absent: written as `1` while on, and read as on only
// from `1`, so a hand-typed `true` or `0` leaves the default in place.
function flag(
  key: string,
  field:
    | 'sortDesc'
    | 'showWildfires'
    | 'showAreaClosures'
    | 'showTrailClosures'
    | 'showRadar'
    | 'showSmoke'
    | 'showAvalanche'
    | 'showSnow'
    | 'showCloud'
    | 'showContours'
    | 'showRelief'
    | 'showSlope'
    | 'showSatellite'
    | 'showTerrain'
    | 'showFireActivity'
    | 'includeUnnamedPeaks',
): ParamCodec {
  return {
    key,
    encode: (state) => (state[field] ? '1' : null),
    decode: (raw, out) => {
      if (raw === '1') out[field] = true
    },
  }
}

/**
 * The param that carries a family's aggregate: the family's name with no
 * underscore, so `cloud_deck` writes `clouddeck` beside its own bounds,
 * `minclouddeck` and `maxclouddeck`. No link key carries an underscore (#864).
 * Snow depth is the exception: `snowdepth` is the snow layer's switch, so its
 * aggregate rides `depth` (#849).
 */
export function aggregateParam(family: MetricFamily): string {
  return family === 'snow_depth' ? 'depth' : family.replace(/_/g, '')
}

// A ranking key a link from before #849 carries for snow depth: today's one
// number then, read now as the deepest day, the reading the family defaults to.
const RENAMED_SORT_KEYS: Readonly<Record<string, SortBy>> = { snow_depth_in: 'snow_depth_max_in' }

// An aggregate dropdown (#291): one param per metric family, valued by the
// aggregate token its keys already spell (`wind=max`), written only off the
// default so a link stays as short as what was changed. The active family is
// skipped on write: `sort` already carries its whole key, and a second spelling
// of the same fact is a chance for the two to disagree. On read `sort` wins
// over its own family's param for the same reason, and because `sort` is the
// one that names the ranking on screen; the two can only disagree in a
// hand-edited link. That is why `sort` sits above these rows.
function aggregateRow(family: MetricFamily): ParamCodec {
  return {
    key: aggregateParam(family),
    encode: (state) => {
      if (family === familyOf(state.sortBy)) return null
      const key = state.rowKeys[family]
      return key !== DEFAULT_FAMILY_KEY[family] ? aggregateToken(key) : null
    },
    decode: (raw, out) => {
      const key = FAMILY_KEYS[family].find((k) => aggregateToken(k) === raw)
      if (key === undefined || key === DEFAULT_FAMILY_KEY[family]) return
      // No `sort` means the default ranking, since `sort` is written only off
      // it, so the default's family is the active one then.
      const sortBy = out.sortBy ?? DEFAULT_SORT
      const active = familyOf(sortBy) === family
      out.rowKeys = { ...(out.rowKeys ?? DEFAULT_FAMILY_KEY), [family]: active ? sortBy : key }
    },
  }
}

// A forecast bound. The param name reads as the control's label, not as the
// result field it compares: `maxaqi` is the AQI ceiling, and which aggregate it
// reads is the app's answer, not something a link should have to encode. The
// state carries `constraints` only once a bound survived, so a link carrying
// none leaves it undefined and App keeps its own default rather than being
// handed an all-null object that means the same thing.
function bound(key: string, field: keyof Constraints): ParamCodec {
  return {
    key,
    encode: (state) => {
      const value = state.constraints[field]
      return value !== null ? String(value) : null
    },
    decode: (raw, out) => {
      const n = Number(raw)
      if (Number.isFinite(n)) out.constraints = { ...(out.constraints ?? NO_CONSTRAINTS), [field]: n }
    },
  }
}

// A `geoKey` (`lat,lon`, five decimals) as the link writes it: `lng,lat`,
// with the trailing zeros `toFixed` padded dropped.
function removedPair(key: string): string {
  const [lat, lon] = key.split(',')
  return `${Number(lon)},${Number(lat)}`
}

/**
 * The longest `customz` value a link may carry, in characters, checked before
 * it is inflated.
 *
 * lz-string inflates with no output limit, and a run of one character is the
 * input it inflates most (n codes become about n^2/2 characters), so the work
 * an inflation can cost is set by this number and nothing else. Measured
 * 2026-10-06 with this repo's lz-string 1.5.0 on node 26: a 15,978-character
 * value of that shape inflates to 32,000,000 characters in 14 ms and 66 MB of
 * heap. 16 KiB is about the edge's URL limit as issue #622 states it (not
 * measured here), so a longer value could not reach the page through
 * bluebirdforecast.com anyway; a synthetic 1,500-row list with short names
 * already compresses to 20,943 characters (measured the same day).
 */
/** LAB (#1129): the lab page builds its frames' link with the app's own encoders. */
export const LAB_ENCODE = { polygon: (p: GeoPolygon) => encodePolygon(p), pins: (p: Place[]) => encodePins(p), csv: (t: string) => escapeQueryText(compressCsv(t)) }

export const MAX_CUSTOMZ_CHARS = 16_384

// The last pasted list compressed, kept because two readers ask for the same
// text in one render: the row that writes it and the message that says it is
// too long. A list near the cap is about 16 KiB of text to compress, which is
// not worth doing twice a keystroke.
let compressed: { text: string; value: string } | null = null
function compressCsv(text: string): string {
  if (compressed?.text !== text) compressed = { text, value: compressToEncodedURIComponent(text) }
  return compressed.value
}

/**
 * Whether the pasted list is too long for a link to carry (#864): its
 * compressed text passes `MAX_CUSTOMZ_CHARS`, which the reader of a link
 * refuses. The writer leaves such a list out rather than write a link its own
 * reload would drop, and the panel says so. A ready-made list is never too
 * long, since the link names it (`list`) and its rows are never in the box.
 */
export function customCsvTooLong(state: Pick<ShareableState, 'customCsv'>): boolean {
  return state.customCsv.trim() !== '' && compressCsv(state.customCsv).length > MAX_CUSTOMZ_CHARS
}

/**
 * Characters one row of the pasted list may take once inflated: the 255 the
 * API allows a custom destination's name, two coordinates and their commas,
 * with room to spare. Multiplied by the candidate cap it bounds the inflated
 * text before anything splits it, so a value that inflated past what its cap
 * of rows could fill is refused without being parsed.
 */
const CUSTOM_ROW_CHARS = 512

/**
 * Every parameter, in the order a link writes them. The order is part of the
 * link's text, so moving a row changes every link shared after the move.
 */
export const URL_PARAMS: readonly ParamCodec[] = [
  // `type=peak,lake`, comma-joined and left unencoded: the param stays
  // something you can read and edit in the address bar, which is the
  // convention every readable field here follows. Unknown names are dropped
  // rather than failing the whole link: an old `type=custom` link, or a type a
  // future deployment stopped publishing, restores as "no types checked" and
  // the rest of the link still works.
  {
    key: 'type',
    encode: (state) => (state.destinationTypes.length > 0 ? state.destinationTypes.join(',') : null),
    decode: (raw, out) => {
      const types = raw
        .split(',')
        .map((t) => t.trim())
        .filter((t): t is DiscoveryType => DISCOVERY_TYPES.includes(t as DiscoveryType))
      if (types.length > 0) out.destinationTypes = [...new Set(types)]
    },
  },
  // Written only off the default, so a link carries what the reader changed and
  // an absent key reads as the default. No legacy sort map: the aggregate keys
  // it used to fold into their metric's representative one (`wind_max_mph` to
  // `wind_avg_mph`) are first-class RANKING_KEYS since #291, so an old link
  // restores as exactly the ranking it named. The active family's dropdown
  // rides this param too, so a key off its family's default is also a row
  // choice a reload must keep.
  {
    key: 'sort',
    encode: (state) => (state.sortBy !== DEFAULT_SORT ? state.sortBy : null),
    decode: (given, out) => {
      const raw = RENAMED_SORT_KEYS[given] ?? given
      if (!(RANKING_KEYS as readonly string[]).includes(raw)) return
      const sortBy = raw as SortBy
      out.sortBy = sortBy
      const family = familyOf(sortBy)
      if (sortBy !== DEFAULT_FAMILY_KEY[family]) {
        out.rowKeys = { ...DEFAULT_FAMILY_KEY, [family]: sortBy }
      }
    },
  },
  flag('desc', 'sortDesc'),
  // What ranks the field (record 0359): `metric` for a ranking by `sort`, and
  // `score` only where `sort` or `desc` is written too, so a link from after
  // the score is never read as one from before it, which named its metric
  // ranking with those alone. A score ranking with neither writes nothing,
  // and so does a state with no `byScore` at all, as before. A score ranking
  // turned over says `score-lowest` (record 0440): `desc` is the metric's, and
  // links that carry it beside `rank=score` are already shared.
  {
    key: 'rank',
    encode: (state) => {
      if (state.byScore === undefined) return null
      if (!state.byScore) return 'metric'
      if (state.scoreDesc === false) return 'score-lowest'
      return state.sortBy !== DEFAULT_SORT || state.sortDesc ? 'score' : null
    },
    decode: (raw, out) => {
      if (raw === 'metric') out.byScore = false
      else if (raw === 'score') out.byScore = true
      else if (raw === 'score-lowest') {
        out.byScore = true
        out.scoreDesc = false
      }
    },
  },
  // The trip length the score reads its best stretch at (record 0361), in
  // hours and written only off the default, so a shared score ranking opens
  // as the sender saw it. Anything that is not one of the offered lengths
  // reads as nothing.
  {
    key: 'trip',
    encode: (state) =>
      state.tripHours !== undefined && state.tripHours !== DEFAULT_TRIP_HOURS ? String(state.tripHours) : null,
    decode: (raw, out) => {
      const hours = Number(raw)
      if ((TRIP_HOURS as readonly number[]).includes(hours)) out.tripHours = hours as TripHours
    },
  },
  ...RANKED_FAMILIES.map(aggregateRow),
  // Shape only, no ceiling: a link asking for more rows than this deployment
  // allows gets clamped down by the caller, never discarded. Dropping it here
  // is what made a shared `limit=500` open silently at the default instead of
  // at the maximum (issue #191), and the 200 that used to live here was a copy
  // of a cap that moved in #181. Written only off the default, like `sort`.
  {
    key: 'limit',
    encode: (state) => (state.limit !== DEFAULT_LIMIT ? String(state.limit) : null),
    decode: (raw, out) => {
      const n = Number(raw)
      if (Number.isInteger(n) && n >= 1) out.limit = n
    },
  },
  // Always written once the link exists at all, for the same reason `mode` is:
  // the model is part of what the numbers mean, so a link that left it to the
  // reader's default would show something other than what was shared the moment
  // that default moved. The id is Open-Meteo's own (`ecmwf_ifs025`,
  // `gfs_hrrr`), which keeps the param as hand-editable as the rest.
  //
  // Read for shape only, no membership check: the accepted set is the
  // deployment's, from /api/capabilities, and this module has no access to it.
  // A link naming a model this deployment does not offer is settled by the
  // caller, which has the list. Absent is the interesting case and it means one
  // thing: every link shared before the picker existed was computed under
  // Open-Meteo's `best_match` blend, and inherits the current default instead,
  // which is a release note rather than a migration.
  {
    key: 'model',
    encode: (state) => state.forecastModel,
    decode: (raw, out, _limits, drop) => {
      if (raw && MODEL_ID.test(raw)) out.forecastModel = raw
      else if (raw) drop('model')
    },
  },
  // Written only when something is selected, so an ordinary link carries
  // nothing for a chart nobody is comparing on. Comma-joined ids in the
  // published order, which is the order the picker's chips read, so the param
  // is as hand-editable as `model` beside it.
  //
  // Read with the shape `model` accepts and deduplicated, so a hand-edited link
  // cannot smuggle a second copy of one model onto the chart. Membership is the
  // caller's to judge, exactly as it is for `model`, so an id this deployment
  // does not publish survives here and is simply never drawn. An empty result
  // leaves the field undefined rather than handing back an empty array, so App
  // keeps its own default.
  {
    key: 'compare',
    encode: (state) => (state.compareModels.length > 0 ? state.compareModels.join(',') : null),
    decode: (raw, out) => {
      const ids = raw.split(',').filter((id) => MODEL_ID.test(id))
      const unique = ids.filter((id, i) => ids.indexOf(id) === i)
      if (unique.length > 0) out.compareModels = unique
    },
  },
  // The chart's metrics (#499): every panel's, first panel first, comma
  // joined, `chart=precip,temp,wind,aqi`, `chart=temp` for one panel. A
  // chart always has one (record 0390). Written only when it differs from
  // the chart a fresh session draws, the score alone. Read tolerantly: an
  // unknown name is dropped, a repeat is dropped, a name past the fourth is
  // ignored, since the chart has four slots, and a list with no name left
  // opens on the score.
  {
    key: 'chart',
    encode: (state) => (chartDiffers(state) ? state.chart.join(',') : null),
    decode: (raw, out) => {
      const names = raw.split(',').filter(isChartMetric)
      const unique = names.filter((m, i) => names.indexOf(m) === i)
      if (unique.length > 0) out.chart = unique.slice(0, MAX_CHART_PANELS)
    },
  },
  // The window's five keys are read together by `decodeSelection`, because
  // what `h1` means depends on `mode` and `d1`.
  //
  // `mode` is always written, even at its default. Links used to leave it out
  // for the then-default window mode and let the reader infer it; that made
  // every shared link hostage to the app's current default. Spelling it out
  // costs one param and makes the link self-describing, which is also why it
  // survives the calendar even though `d1` alone would imply a day selection: a
  // reader should not have to know that.
  { key: 'mode', encode: (state) => state.selection.kind },
  // A dateless Dates arm writes mode=days alone: the link reopens on the empty
  // calendar rather than inventing a day the user never picked.
  {
    key: 'd1',
    encode: ({ selection }) => (selection.kind === 'days' ? selection.startDate : null),
  },
  // Omitted for a single day, so the common link stays as short as the shape
  // it describes.
  {
    key: 'd2',
    encode: ({ selection }) =>
      selection.kind === 'days' && selection.endDate !== null && selection.endDate !== selection.startDate
        ? selection.endDate
        : null,
  },
  // Written whenever the narrow-hours control is open, defaults included: the
  // pair is the control's state, not only its effect, and a link that dropped
  // 00:00/23:59 would reopen with the disclosure closed.
  {
    key: 'h1',
    encode: ({ selection }) => (selection.kind === 'days' && selection.hours ? selection.hours.start : null),
  },
  {
    key: 'h2',
    encode: ({ selection }) => (selection.kind === 'days' && selection.hours ? selection.hours.end : null),
  },
  // The forecast bounds, spelled out rather than abbreviated the way
  // `minel`/`maxel` were: sixteen terse keys would be sixteen guesses in the
  // address bar, and readability is what the URL convention buys (#210).
  // `minel` and `maxel` have no row, so they are deliberately not read. They
  // carried the elevation band the panel dropped in #341, which chose what was
  // fetched, so an old link still parses and shows the whole range, the
  // reading every other retired parameter gets. The elevation bound of #1095
  // is `minelevation` and `maxelevation`. `mincloudbase`, `maxcloudbase`, `mincloudcover`
  // and `maxcloudcover` are retired the same way, with the `cloud_base` and
  // `cloud_cover` aggregate params: the cloud deck replaced both families
  // (#670), and a bound on a number the app no longer computes is no bound.
  // `minsnow` and `maxsnow` bound snow depth, retired when snowfall replaced
  // it (#678) and read again since it came back beside snowfall (#849), so a
  // link from before the retirement opens on its bound once more.
  bound('minprecip', 'minPrecipTotalIn'),
  bound('maxprecip', 'maxPrecipTotalIn'),
  bound('mintemp', 'minTempF'),
  bound('maxtemp', 'maxTempF'),
  bound('minwind', 'minWindMph'),
  bound('maxwind', 'maxWindMph'),
  bound('minfreeze', 'minFreezeFt'),
  bound('maxfreeze', 'maxFreezeFt'),
  bound('minsnowfall', 'minSnowfallTotalIn'),
  bound('maxsnowfall', 'maxSnowfallTotalIn'),
  bound('minsnow', 'minSnowDepthIn'),
  bound('maxsnow', 'maxSnowDepthIn'),
  bound('minaqi', 'minAqi'),
  bound('maxaqi', 'maxAqi'),
  bound('minclouddeck', 'minCloudDeckFt'),
  bound('maxclouddeck', 'maxCloudDeckFt'),
  // The Bluebird score's two (PR 1048), named as the others are.
  bound('minscore', 'minScore'),
  bound('maxscore', 'maxScore'),
  // The elevation's two (#1095).
  bound('minelevation', 'minElevationFt'),
  bound('maxelevation', 'maxElevationFt'),
  // The areas' names (record 0384), one per ring `poly` writes and in its
  // order, `,`-joined, an unnamed area an empty field: `polyname=Foobar,`.
  // Each name escapes `,` on top of the value escape, as a pin's label does,
  // and nothing else, so `Snoqualmie+Ridge` reads in the address bar as it
  // is. Before `poly`, which reads them to drop the name of a ring it drops,
  // so a name never lands on another area. Left out while no area has one,
  // so a link that names none is the link it always was.
  {
    key: 'polyname',
    escaped: true,
    encode: (state) => {
      const names = state.areas.flatMap((area, i) => (ringWritable(area) ? [(state.areaNames?.[i] ?? '').trim()] : []))
      return names.some((name) => name !== '') ? names.map(escapePinField).join(',') : null
    },
    decode: (raw, out) => {
      if (!raw) return
      out.areaNames = raw.split(',').map((field) => (unescapeQueryText(field) ?? '').trim().slice(0, AREA_NAME_MAX))
    },
  },
  // Every area, in the order drawn, joined by `_` (record 0355); a link from
  // before several areas carries one and opens the same. Each ring is read on
  // its own, so a malformed one is dropped and said while the rest open, and
  // rings past `MAX_AREAS` are dropped the same way, each with its name.
  {
    key: 'poly',
    encode: (state) =>
      hasPolygon(state) ? state.areas.filter(ringWritable).map(encodePolygon).join(AREA_SEPARATOR) : null,
    decode: (raw, out, limits, drop) => {
      const names = out.areaNames
      delete out.areaNames
      if (!raw) return
      const rings = raw.split(AREA_SEPARATOR)
      const kept = rings
        .slice(0, MAX_AREAS)
        .map((ring, i) => ({ area: decodePolygon(ring, limits.maxPolygonPoints), name: names?.[i] ?? '' }))
        .filter((k): k is { area: GeoPolygon; name: string } => k.area !== null)
      if (kept.length > 0) {
        out.areas = kept.map((k) => k.area)
        if (kept.some((k) => k.name !== '')) out.areaNames = kept.map((k) => k.name)
      }
      if (kept.length < rings.length) drop('ring')
    },
  },
  // A 100-row CSV is ~13 KB raw; compressing keeps the shared link ~1-2 KB (and
  // off Firefox's address-bar / ingress limits). Only this field is opaque:
  // every other param stays plain text and hand-editable. decompress returns
  // null on a garbled value, which is dropped.
  //
  // Bounded three times, because inflation has no limit of its own (#622): the
  // value before it is inflated, the text it inflated to before anything
  // splits it, and then its rows, against the candidate cap the deployment
  // publishes. Over any of them the list is dropped whole rather than cut,
  // for the reason `removed` gives: a link that dropped some rows would share
  // a different list. A list over the cap could not be analyzed as it stands
  // anyway, since the cap counts every row.
  //
  // Written as lz-string's own output, six bits a character from
  // `A-Za-z0-9+-`, all legal in a query. The `+` is the one an escape would
  // touch: escaped it costs two bytes more, and read back unescaped it arrives
  // as a space, which decompressFromEncodedURIComponent turns back into `+`
  // before it decodes. Read through the ordinary unescape, so a link written
  // with `%2B` opens the same.
  //
  // Left out while the compressed text is over the cap the reader above holds
  // it to (#864): the app writes no link that drops its own list on a reload,
  // and the panel says the list is too long (`customCsvTooLong`). Ready-made
  // lists are never in it: `list` below names them.
  {
    key: 'customz',
    escaped: true,
    encode: (state) =>
      state.customCsv.trim() !== '' && !customCsvTooLong(state) ? compressCsv(state.customCsv) : null,
    decode: (raw, out, { maxDestinations }, drop) => {
      if (!raw) return
      const text = unescapeQueryText(raw)
      if (!text || text.length > MAX_CUSTOMZ_CHARS) return drop('list')
      const decoded = decompressFromEncodedURIComponent(text)
      if (!decoded || decoded.length > maxDestinations * CUSTOM_ROW_CHARS) return drop('list')
      if (parseCustomCsv(decoded).length > maxDestinations) return drop('list')
      out.customCsv = decoded
    },
  },
  // Ready-made lists by name (#864): `list=wa-bulger-list,co-14ers`, each
  // the list's `id` in `coordinate-lists/lists.json`, a slug that never
  // changes once shipped and holds no comma. About twenty readable bytes a
  // list, where one list's rows compressed to 2.5 KB. The row only names the
  // lists: the page fetches their rows after it opens (`usePresetLists`). An
  // id this build does not ship is a list the link carried and lost, said
  // like a `customz` that could not be read, while the rest open. A link from
  // before several lists names one and opens the same (record 0355).
  {
    key: 'list',
    encode: (state) => (state.presetLists.length > 0 ? state.presetLists.join(',') : null),
    decode: (raw, out, _limits, drop) => {
      if (!raw) return
      const ids = raw.split(',')
      const known = [...new Set(ids.filter((id) => presetListById(id) !== undefined))]
      if (known.length > 0) out.presetLists = known
      if (ids.some((id) => presetListById(id) === undefined)) drop('list')
    },
  },
  flag('wildfires', 'showWildfires'),
  flag('closedareas', 'showAreaClosures'),
  flag('closedtrails', 'showTrailClosures'),
  flag('radar', 'showRadar'),
  flag('smoke', 'showSmoke'),
  // That the layer was asked for, and never that its notice was agreed to: the
  // reader who opens the link is asked for themselves (`useMapOverlays`).
  flag('avalanche', 'showAvalanche'),
  flag('snowdepth', 'showSnow'),
  flag('cloudlayer', 'showCloud'),
  flag('topo', 'showContours'),
  flag('relief', 'showRelief'),
  flag('slope', 'showSlope'),
  flag('satellite', 'showSatellite'),
  flag('terrain', 'showTerrain'),
  flag('fireactivity', 'showFireActivity'),
  // The value names the style rather than being a bare `1`, which keeps the
  // link hand-editable and self-describing: `grid=smooth` says what it will
  // draw. One param rather than two, because a layer that is off has no style
  // to carry and a link should not be able to say otherwise.
  {
    key: 'grid',
    encode: (state) => (state.showGrid ? state.gridStyle : null),
    decode: (raw, out) => {
      if (!isGridStyle(raw)) return
      out.showGrid = true
      out.gridStyle = raw
    },
  },
  // In percent of the bar, written only while the layer is on AND the value is
  // not the default. Read only beside a valid `grid` above, and clamped to the
  // bar rather than trusted: the param is hand-editable, and a position outside
  // it would draw a control that cannot show the value it is applying. An empty
  // value reads as 0, a legal position here.
  {
    key: 'reach',
    encode: (state) =>
      state.showGrid && state.gridReachFrac !== GRID_REACH_DEFAULT_FRAC
        ? String(Math.round(state.gridReachFrac * 100))
        : null,
    decode: (raw, out) => {
      if (out.gridStyle === undefined) return
      const reach = Number(raw)
      if (Number.isFinite(reach)) out.gridReachFrac = clamp(reach, 0, 100) / 100
    },
  },
  flag('unnamed', 'includeUnnamedPeaks'),
  {
    key: 'pins',
    escaped: true,
    encode: (state) => (state.pins.length > 0 ? encodePins(state.pins) : null),
    decode: (raw, out) => {
      if (!raw) return
      const decoded = decodePins(raw)
      if (decoded.length > 0) out.pins = decoded
    },
  },
  // `lng,lat` per removed row, `;`-joined, in the order they were removed:
  // the `geoKey` identity `useRemovals` holds, written in GeoJSON order like
  // `poly`. No cap: a long list is a long report pruned by hand, and a link
  // that dropped some would share a different report.
  {
    key: 'removed',
    encode: (state) => (state.removed.length > 0 ? state.removed.map(removedPair).join(';') : null),
    decode: (raw, out) => {
      const keys: string[] = []
      for (const pair of raw.split(';')) {
        const [lngStr, latStr, extra] = pair.split(',')
        if (extra !== undefined || !lngStr || !latStr) continue
        const lng = Number(lngStr)
        const lat = Number(latStr)
        if (!onGlobe(lat, lng)) continue
        const key = geoKey(lat, lng)
        if (!keys.includes(key)) keys.push(key)
      }
      if (keys.length > 0) out.removed = keys
    },
  },
  // The table's header sort, in the shape `sort`/`desc` use: the column key,
  // and `1` for highest first. Written only while it differs from the
  // ranking, which is what the table shows when nobody clicked a header.
  {
    key: 'tsort',
    encode: (state) => state.tableSort?.key ?? null,
    decode: (raw, out) => {
      if (isSortKey(raw)) out.tableSort = { key: raw, desc: false }
    },
  },
  {
    key: 'tdesc',
    encode: (state) => (state.tableSort?.desc ? '1' : null),
    decode: (raw, out) => {
      if (raw === '1' && out.tableSort) out.tableSort = { ...out.tableSort, desc: true }
    },
  },
  // Last, because it is the value that changes most: every pan rewrites it.
  {
    key: 'view',
    encode: (state) => (state.view ? encodeView(state.view) : null),
    decode: (raw, out) => {
      const view = decodeView(raw)
      if (view) out.view = view
    },
  },
]

// Which params carry each field of the shared state. Typed against every key
// of `ShareableState`, so a new field fails the typecheck here until someone
// decides which param carries it: a field with no param is a session that a
// shared link silently drops, and nothing else would notice. Each list must be
// non-empty, or `[]` would satisfy the type while claiming nothing. The
// suite checks that each key named here is a row of the table.
export const FIELD_PARAMS = {
  areas: ['poly'],
  areaNames: ['polyname'],
  destinationTypes: ['type'],
  includeUnnamedPeaks: ['unnamed'],
  // Read back together by `decodeSelection`.
  selection: ['mode', 'd1', 'd2', 'h1', 'h2'],
  forecastModel: ['model'],
  compareModels: ['compare'],
  sortBy: ['sort'],
  sortDesc: ['desc'],
  byScore: ['rank'],
  scoreDesc: ['rank'],
  tripHours: ['trip'],
  rowKeys: ['sort', ...RANKED_FAMILIES.map(aggregateParam)],
  constraints: [
    'minprecip', 'maxprecip', 'mintemp', 'maxtemp', 'minwind', 'maxwind',
    'minfreeze', 'maxfreeze', 'minsnowfall', 'maxsnowfall', 'minsnow', 'maxsnow', 'minaqi', 'maxaqi',
    'minclouddeck', 'maxclouddeck', 'minscore', 'maxscore',
    'minelevation', 'maxelevation',
  ],
  limit: ['limit'],
  customCsv: ['customz'],
  presetLists: ['list'],
  showWildfires: ['wildfires'],
  showAreaClosures: ['closedareas'],
  showTrailClosures: ['closedtrails'],
  showRadar: ['radar'],
  showSmoke: ['smoke'],
  showAvalanche: ['avalanche'],
  showSnow: ['snowdepth'],
  showCloud: ['cloudlayer'],
  showContours: ['topo'],
  showRelief: ['relief'],
  showSlope: ['slope'],
  showSatellite: ['satellite'],
  showTerrain: ['terrain'],
  showFireActivity: ['fireactivity'],
  showGrid: ['grid'],
  // The style rides the toggle's own param rather than one of its own.
  gridStyle: ['grid'],
  gridReachFrac: ['reach'],
  pins: ['pins'],
  removed: ['removed'],
  tableSort: ['tsort', 'tdesc'],
  chart: ['chart'],
  view: ['view'],
} satisfies Record<keyof ShareableState, readonly [string, ...string[]]>

/**
 * Read the forecast selection out of a query string: `mode=now`, or a day
 * selection from `d1`/`d2` with an optional `h1`/`h2` narrowing. A link that
 * carries neither shape restores no selection, and the panel keeps its own.
 */
export function decodeSelection(params: URLSearchParams): ForecastSelection | undefined {
  const mode = params.get('mode')
  if (mode === 'now') return { kind: 'now' }

  const d1 = params.get('d1')
  if (d1 && isDayKey(d1)) {
    const d2 = params.get('d2')
    const days = orderDays(d1, d2 && isDayKey(d2) ? d2 : d1)
    const h1 = params.get('h1')
    const h2 = params.get('h2')
    // Both or neither: one hour without the other describes no window, and
    // filling the missing end from a default would invent a span.
    const narrowed = h1 !== null && h2 !== null && isTimeOfDay(h1) && isTimeOfDay(h2)
    return { kind: 'days', ...days, ...(narrowed ? { hours: { start: h1, end: h2 } } : {}) }
  }

  // mode=days with no valid d1: the empty Dates arm, hours refinement kept.
  if (mode === 'days') {
    const h1 = params.get('h1')
    const h2 = params.get('h2')
    const narrowed = h1 !== null && h2 !== null && isTimeOfDay(h1) && isTimeOfDay(h2)
    return {
      kind: 'days',
      startDate: null,
      endDate: null,
      ...(narrowed ? { hours: { start: h1, end: h2 } } : {}),
    }
  }

  return undefined
}
