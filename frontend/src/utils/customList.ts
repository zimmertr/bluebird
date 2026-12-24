import { CustomDestination, DestinationResult, DiscoveredDestination } from '../types'
import { type Place, placeType } from './geocode'
import { geoKey } from './points'
import { PRESET_LIST_KIND } from './presetLists'
import type { IdentityMap } from './elevationLookup'

// A custom destination plus the bits only the UI needs: where it came from
// (a CSV row is removed by editing the textarea, so it gets no × ) and the
// geocoded identity a searched place carries. A `polygon` row is one a ring's
// search found whose forecast has not landed (#782): no × either, since its
// truth is the ring, and its `kind` is the row type discovery gave it.
//
// A row from a ready-made list keeps the list's id (#1129): its `kind` is the
// one the manifest gives every list's rows, so it reads `Peak` before and
// after its forecast, and the Source column names the list by it.
export interface PendingDestination extends ListedRow {
  kind?: string
  osmId?: string
  source: 'csv' | 'search' | 'polygon'
}

/**
 * A row of the reader's list as the browser holds it. `list` is the id of the
 * ready-made list it came from, which a pasted row has none of. It never
 * reaches the wire: `buildCustomList` sends a row's four fields and no more.
 */
export interface ListedRow extends CustomDestination {
  list?: string
}

/** A destination a ring's search found, as the pending row it shows as until its forecast lands. */
export function foundAsPending(d: DiscoveredDestination): PendingDestination {
  return {
    name: d.name,
    latitude: d.latitude,
    longitude: d.longitude,
    elevation_ft: d.elevation_ft ?? undefined,
    kind: d.type,
    osmId: d.osm_id ?? undefined,
    source: 'polygon',
  }
}

/**
 * The pasted rows with each coordinate kept once, as first written (#579).
 *
 * Two lines at one point are one destination: kept twice, its forecast was
 * bought twice and the place ranked against itself. The count under the
 * coordinates box reads the same answer, so it says how many destinations the
 * list is rather than how many lines it has. `_merge_custom` in
 * backend/app/services/candidates.py applies the same rule to every list the
 * pod is sent.
 */
export function distinctRows<T extends { latitude: number; longitude: number }>(rows: readonly T[]): T[] {
  const seen = new Set<string>()
  return rows.filter((r) => {
    const key = geoKey(r.latitude, r.longitude)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// The custom side of an analysis: pasted CSV rows ∪ searched places, deduped by
// coordinate. A searched place wins a collision — it carries identity (kind,
// OSM id) and often an elevation the CSV line lacks. A row the browser has
// already looked up (#673) carries what the lookup said, so a pending row
// shows its elevation before any analysis and the request sends it, which
// is what lets the pod skip the map server for that row.
//
// A list's row takes the kind the manifest gives every list's rows (#1129),
// so `pendingAsResult` types it as `knownTypes` types its ranked twin.
function mergeCustom(csvRows: ListedRow[], places: Place[], identity?: IdentityMap): PendingDestination[] {
  const placeKeys = new Set(places.map((p) => geoKey(p.lat, p.lon)))
  const fromCsv: PendingDestination[] = distinctRows(csvRows)
    .filter((r) => !placeKeys.has(geoKey(r.latitude, r.longitude)))
    .map((r) => (r.list ? { ...r, kind: PRESET_LIST_KIND, source: 'csv' } : { ...r, source: 'csv' }))
  const fromPlaces: PendingDestination[] = places.map((p) => ({
    name: p.label,
    latitude: p.lat,
    longitude: p.lon,
    elevation_ft: p.elevationFt,
    kind: p.kind,
    osmId: p.osmId,
    source: 'search',
  }))
  const merged = [...fromCsv, ...fromPlaces]
  if (!identity?.size) return merged
  return merged.map((d) => {
    const known = identity.get(geoKey(d.latitude, d.longitude))
    if (!known) return d
    return {
      ...d,
      elevation_ft: d.elevation_ft ?? known.elevation_ft ?? undefined,
      osmId: d.osmId ?? known.osm_id ?? undefined,
    }
  })
}

// The same list narrowed to the wire shape. Deliberately re-projected rather
// than passed through: this is the `custom_destinations` request body, and the
// OpenAPI contract shouldn't quietly grow the UI-only fields above.
export function buildCustomList(
  csvRows: ListedRow[],
  places: Place[],
  identity?: IdentityMap,
): CustomDestination[] {
  return mergeCustom(csvRows, places, identity).map(({ name, latitude, longitude, elevation_ft }) => ({
    name,
    latitude,
    longitude,
    elevation_ft,
  }))
}

/**
 * How many destinations the pasted list and the pins come to, counted the way
 * a run sends them (`buildCustomList`): a coordinate once, a pin over a pasted
 * row at its point. The Analyze gate holds a list over the cap with it before
 * any request (#803), and the refused run's list is compared by it.
 */
export function customListSize(csvRows: ListedRow[], places: Place[]): number {
  return mergeCustom(csvRows, places).length
}

// Custom destinations no analysis has covered yet — freshly pasted, freshly
// searched, or waiting on the first run. Drawn as neutral pending dots and
// un-forecasted table rows so pasting a CSV gives the same immediate feedback a
// search does, instead of leaving the map empty until an analysis returns.
//
// `analyzed` is the custom set the last completed analysis covered, NOT the
// rows on screen. Keying off the rows was the #205 bug: they are the top-`limit`
// cut, so every added destination that ranked below the cut came back as an
// un-forecasted row claiming it had never been fetched, while its forecast sat
// in the held field the whole time. `limit` trims what is shown, never what is
// analyzed, and pending has to mean the same thing or the two disagree on
// screen. A destination the analysis covered but the display drops — below the
// cut, outside the elevation band — is simply not shown, like any other row the
// knobs exclude.
// A pending destination as the row shape the display surfaces read: the table
// draws these above the ranked rows and the chart tracks them as series-less
// pseudo-rows. Identity columns filled, every metric absent.
//
// The cast says what that is. `DestinationResult` describes a row that HAS
// been forecast, and inventing zeros to satisfy it would be a number the
// sorter and the colour scale would both believe. One spelling for both
// surfaces, or a pending row ends up drawn differently on each.
export function pendingAsResult(d: PendingDestination): DestinationResult {
  return {
    name: d.name,
    // A searched place knows its kind and a list's row has the manifest's; a
    // pasted coordinate has none, and neither has a place a link carried
    // without one. `placeType` answers all four as it answers the ranked row.
    type: placeType(d.kind ?? ''),
    elevation_ft: d.elevation_ft ?? null,
    latitude: d.latitude,
    longitude: d.longitude,
  } as DestinationResult
}

export function pendingDestinations(
  csvRows: ListedRow[],
  places: Place[],
  analyzed: ReadonlySet<string>,
  removed: ReadonlySet<string>,
  identity?: IdentityMap,
): PendingDestination[] {
  return mergeCustom(csvRows, places, identity).filter((d) => {
    const key = geoKey(d.latitude, d.longitude)
    // `removed` carries the weight for CSV rows: × on a searched place also
    // deregisters it, but a CSV row's text stays in the textarea, so without
    // this it would reappear as a dot the moment it left the report. It is the
    // ACTIVE removals (`activeRemovals`), not the whole map: a removal speaks
    // for the list it was made against, and this preview is live over a list
    // the user is still typing.
    return !analyzed.has(key) && !removed.has(key)
  })
}
