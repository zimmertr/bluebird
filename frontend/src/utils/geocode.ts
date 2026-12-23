// Place lookup for the map search box. Coordinate pairs are parsed locally and
// never touch the network; free-text names resolve through Nominatim, OSM's
// geocoder — keyless like every other API this app calls, and covering every
// named OSM feature (peaks, cities, lakes, rivers, trails…), not just the
// destination types Bluebird Forecast can analyze. Nominatim is reached via the
// backend's /api/geocode proxy so queries appear in server logs and the
// request carries the identifying User-Agent Nominatim's policy asks for
// (browsers can't set one). The row→Place mapping stays here.
//
// Nominatim usage policy (operations.osmfoundation.org/policies/nominatim):
// no autocomplete and ≤1 req/s — both satisfied by searching only on Enter.

import { apiFetch } from './apiFetch'
import { FEET_PER_METER } from './basemapPoi'
import { onGlobe } from './points'

export interface Place {
  label: string // short name for the pin and input ("Mount Whitney")
  description: string // full disambiguation line from Nominatim
  kind: string // OSM feature type — "peak", "city", "river"… ("" when unknown)
  lat: number
  lon: number
  bbox?: [number, number, number, number] // feature extent as [W, S, E, N]
  // From the OSM `ele` tag (via Nominatim extratags) — the same source the
  // analysis rows use, so a pinned peak shows its true summit elevation.
  // Absent for features without the tag (cities, coordinates…).
  elevationFt?: number
  // OSM object ref in the backend's osm_id format ("node/944865772"), so a
  // pinned place can link to the same exact object page as an analyzed row.
  // Absent for locally parsed coordinates.
  osmId?: string
  // Set on a place added from a card a press on the map opened (#1129), which
  // the Source column reads as `Map`. A place added from the search bar, and
  // one a share link restored, carry none and read `Search`: a link's `pins`
  // keep no field for it, so the word lasts for this browser's session.
  origin?: 'map'
}

// Searched features that should link like an analyzed peak row — Peakbagger
// covers volcanos too. `kind` has already had underscores humanized away.
const PEAK_KINDS = new Set(['peak', 'volcano'])

export function isPeakKind(kind: string): boolean {
  return PEAK_KINDS.has(kind)
}

/**
 * The row type a searched or clicked place stands for. The geocoder's own
 * word for the thing, so the table's Type column says what a place is: a
 * searched city reads "City" rather than "Custom", which is a statement about
 * how it got here rather than about what it is. Peaks normalize (OSM says
 * "volcano" for several) because the Peakbagger link and the terrain-height
 * fallback key on that one value. "custom" stays the answer for a place with
 * no kind, which a pasted coordinate genuinely is.
 */
export function placeType(kind: string): string {
  return isPeakKind(kind) ? 'peak' : kind || 'custom'
}

// "36.57862, -118.29107" · "(36.57862, -118.29107)" · "36.57862 -118.29107"
const COORD_RE = /^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*(?:,|\s)\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/

export function parseCoordinates(input: string): { lat: number; lon: number } | null {
  const m = input.trim().match(COORD_RE)
  if (!m) return null
  const lat = parseFloat(m[1])
  const lon = parseFloat(m[2])
  if (!onGlobe(lat, lon)) return null
  return { lat, lon }
}

const MILES_PER_DEG_LAT = 69.05
const MILES_PER_DEG_LON_EQUATOR = 69.17

// Bounds guaranteeing at least `minDiameterMiles` of view around the place,
// grown to the feature's own bounding box when that's larger — so a peak gets
// the minimum view while a city, park, or river is framed whole.
export function boundsAround(
  place: Pick<Place, 'lat' | 'lon' | 'bbox'>,
  minDiameterMiles: number,
): [[number, number], [number, number]] {
  const dLat = minDiameterMiles / 2 / MILES_PER_DEG_LAT
  // cos(lat) clamped so polar coordinates can't blow the width up to infinity
  const latScale = Math.max(Math.cos((place.lat * Math.PI) / 180), 0.01)
  const dLon = minDiameterMiles / 2 / (MILES_PER_DEG_LON_EQUATOR * latScale)
  const [w, s, e, n] = place.bbox ?? [place.lon, place.lat, place.lon, place.lat]
  return [
    [Math.min(w, place.lon - dLon), Math.min(s, place.lat - dLat)],
    [Math.max(e, place.lon + dLon), Math.max(n, place.lat + dLat)],
  ]
}

// Bounds enveloping every point, with each axis grown (symmetrically, so the
// centroid stays put) to at least `minDiameterMiles` — a one-row CSV or a tight
// cluster frames a usable view instead of a max-zoom dive, while a spread-out
// list is simply shown whole. Longitude scaling and the polar cos() clamp match
// boundsAround. Returns null for an empty list. Assumes the points don't
// straddle the antimeridian; a list that does (Aleutians) merely over-zooms out.
export function boundsForPoints(
  points: { latitude: number; longitude: number }[],
  minDiameterMiles: number,
): [[number, number], [number, number]] | null {
  if (points.length === 0) return null
  let w = Infinity
  let s = Infinity
  let e = -Infinity
  let n = -Infinity
  for (const p of points) {
    if (p.longitude < w) w = p.longitude
    if (p.longitude > e) e = p.longitude
    if (p.latitude < s) s = p.latitude
    if (p.latitude > n) n = p.latitude
  }
  const minDLat = minDiameterMiles / MILES_PER_DEG_LAT
  const latScale = Math.max(Math.cos((((s + n) / 2) * Math.PI) / 180), 0.01)
  const minDLon = minDiameterMiles / (MILES_PER_DEG_LON_EQUATOR * latScale)
  if (n - s < minDLat) {
    const pad = (minDLat - (n - s)) / 2
    s -= pad
    n += pad
  }
  if (e - w < minDLon) {
    const pad = (minDLon - (e - w)) / 2
    w -= pad
    e += pad
  }
  return [
    [w, s],
    [e, n],
  ]
}

interface NominatimRow {
  name?: string
  display_name: string
  type?: string
  // Nominatim's own answer to "what kind of place", which is the useful
  // one for anywhere administered rather than mapped as a feature.
  addresstype?: string
  osm_type?: string // "node" | "way" | "relation"
  osm_id?: number
  lat: string
  lon: string
  boundingbox?: [string, string, string, string] // Nominatim order: [S, N, W, E]
  extratags?: Record<string, string> | null // raw OSM tags (extratags=1)
}

// OSM `ele` is meters; mirror osm/query.py's parsing (plain float times the
// server's factor, rounded) so a pinned peak and an Overpass row can't disagree.
function elevationFtFromEle(ele: string | undefined): number | undefined {
  if (!ele) return undefined
  const meters = Number(ele)
  return Number.isFinite(meters) ? Math.round(meters * FEET_PER_METER) : undefined
}

/**
 * What to call the thing a search found.
 *
 * Nominatim's `type` is the OSM tag value, which is the right word for a peak
 * or a lake and a bureaucratic one for anywhere people live: a town is a
 * `boundary`/`administrative` relation, so Issaquah came back as
 * "Administrative" once the results table started showing a Type column.
 * `addresstype` is the same row's answer to "what kind of place is this", and
 * for those rows it says "city". Preferred only where `type` is the unhelpful
 * one, so a peak stays a peak.
 *
 * `yes` is the other unhelpful one: OSM's bare "this is one" value, as in
 * `building=yes`, which names no kind at all and showed in the Type column as
 * the word "yes".
 */
const UNHELPFUL = new Set(['administrative', 'boundary', 'yes'])

function kindOf(row: NominatimRow): string {
  const raw = (row.type ?? '').trim()
  const better = UNHELPFUL.has(raw) ? (row.addresstype ?? '').trim() : ''
  return (better || raw).replace(/_/g, ' ')
}

// Exported for tests — the [S,N,W,E]→[W,S,E,N] bbox reorder is easy to get wrong.
export function placeFromNominatimRow(row: NominatimRow): Place {
  const bb = row.boundingbox
  return {
    label: row.name || row.display_name.split(',')[0].trim(),
    description: row.display_name,
    kind: kindOf(row),
    lat: parseFloat(row.lat),
    lon: parseFloat(row.lon),
    bbox: bb
      ? [parseFloat(bb[2]), parseFloat(bb[0]), parseFloat(bb[3]), parseFloat(bb[1])]
      : undefined,
    elevationFt: elevationFtFromEle(row.extratags?.ele),
    osmId:
      row.osm_type && row.osm_id != null ? `${row.osm_type}/${row.osm_id}` : undefined,
  }
}

/**
 * How many places one search asks for: the most `GET /api/geocode` accepts
 * (`le=10` on its `limit`, `routes/geocode.py`), which is a comment's mirror
 * and the root guide's table row 35. Nominatim's usage policy bounds how often
 * a client asks (one request a second, no autocomplete), not how many rows an
 * answer carries, and its API takes up to 40; ten is the pod's ceiling and
 * what a list a few options tall can show with a scroll (#696). It was 5,
 * which hid the place a reader meant behind four namesakes often enough to
 * matter.
 */
export const SEARCH_LIMIT = 10

/** The map's view as `[west, south, east, north]`, which a search prefers (PR 1048). */
export type SearchView = readonly [number, number, number, number]

/**
 * The view a search can send, from the box the map covers (`viewBoxOf`), or
 * null where it has none to send: a view over the antimeridian, or one so far
 * out it covers the world. The pod reads longitudes inside -180 to 180 and a
 * west edge west of the east one, as Nominatim's viewbox does, and a view
 * that wide prefers nothing anyway.
 */
export function searchView([west, south, east, north]: readonly [number, number, number, number]): SearchView | null {
  if (east - west >= 360) return null
  const shift = Math.floor((west + 180) / 360) * 360
  const w = west - shift
  const e = east - shift
  if (e > 180) return null
  return [w, Math.max(south, -90), e, Math.min(north, 90)]
}

function inView(place: Pick<Place, 'lat' | 'lon'>, [west, south, east, north]: SearchView): boolean {
  return place.lat >= south && place.lat <= north && place.lon >= west && place.lon <= east
}

/** Squared distance from the view's centre in degrees, the longitude scaled by the latitude, which is all an order needs. */
function fromCentre(place: Pick<Place, 'lat' | 'lon'>, [west, south, east, north]: SearchView): number {
  const lat = (south + north) / 2
  const dLon = (place.lon - (west + east) / 2) * Math.cos((lat * Math.PI) / 180)
  return dLon * dLon + (place.lat - lat) ** 2
}

/**
 * The places a search answered, the ones inside the map's view first and the
 * nearest its centre leading among those. Nominatim's viewbox only weights
 * its answer, and a namesake far away can still lead it; the reader is
 * looking at the map, so a place on it is almost always the one meant. The
 * rest keep Nominatim's order, which is its own relevance.
 */
export function orderByView<T extends Pick<Place, 'lat' | 'lon'>>(places: readonly T[], view: SearchView | null): T[] {
  if (view === null) return [...places]
  const inside = places.filter((p) => inView(p, view)).sort((a, b) => fromCentre(a, view) - fromCentre(b, view))
  return [...inside, ...places.filter((p) => !inView(p, view))]
}

/**
 * Ask the pod's Nominatim proxy about a place.
 *
 * `signal` before `limit`, because the caller that has a signal is the search
 * box and no caller has ever needed another limit. `view` is the map's, sent
 * as the route's `bbox` so Nominatim weighs the places in it, and used again
 * here to put them first (`orderByView`).
 */
export async function searchPlaces(
  query: string,
  signal?: AbortSignal,
  limit = SEARCH_LIMIT,
  view: SearchView | null = null,
): Promise<Place[]> {
  const box = view === null ? '' : `&bbox=${view.map((v) => v.toFixed(4)).join(',')}`
  const url = `/api/geocode?limit=${limit}&q=${encodeURIComponent(query)}${box}`
  const res = await apiFetch(url, { headers: { Accept: 'application/json' }, signal })
  if (!res.ok) throw new Error('Place search unavailable. Try again later.')
  const rows: NominatimRow[] = await res.json()
  return orderByView(rows.map(placeFromNominatimRow), view)
}
