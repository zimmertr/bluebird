// A destination named twice is one row (#1129, record 0496).
//
// The pod makes a reader's row and a found row one only where they stand at
// the same coordinate to five decimals. A ready-made list carries one
// source's point for a summit and an area's search answers OpenStreetMap's,
// so a list's Mount Rainier and an area's Mount Rainier came back as two rows
// of one name. The pod already says what one place is for the rows an area
// finds: one kind and one name within 300 m (`rules.merge_neighbours`). This
// is that rule between a reader's row and a found one, applied in the browser
// once the pod has answered, because only the browser knows a list's row is a
// peak: `custom_destinations` carries no kind, and the pod's own merge is the
// contract API callers read (`docs/API.md`).
//
// Pure. `runAnalysisPipeline` hands it the field, typed, and notes each claim
// for the Source column.

import type { DiscoveredDestination } from '../../types'
import { geoKey } from '../points'

/**
 * How far apart two rows of one name may stand and still be one place, in
 * metres: the pod's `rules.MERGE_RADIUS_M`, which `mirroredConstants.test.ts`
 * holds this to.
 */
export const MERGE_RADIUS_M = 300

const EARTH_RADIUS_M = 6_371_000

/** Great-circle metres between two points: the pod's `rules._distance_m`, a haversine on the same sphere. */
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (deg: number) => (deg * Math.PI) / 180
  const p1 = rad(lat1)
  const p2 = rad(lat2)
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(rad(lon2 - lon1) / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a))
}

// A summit OSM knows only by its height is named by the app, `Peak 5961`
// (`osm/mirrors.py`, `basemapPoi.ts`). Two of those are two summits, so the
// pod never merges one by its name, and neither does this.
const MADE_UP_NAME = /^Peak \d+$/

/** One merge: the reader's row as it now stands, and the found row it stands for. */
export interface Claim {
  reader: DiscoveredDestination
  found: DiscoveredDestination
}

/**
 * The field with each of the reader's rows made one with the found row of its
 * name that stands within `MERGE_RADIUS_M` of it.
 *
 * `mine` is the reader's rows by `geoKey`: every other row is one an area
 * found. A reader's row that knows its kind (a list's row, a searched place)
 * claims only a found row of that kind, as the pod merges one kind with
 * itself. A pasted row knows none, so it claims the nearest found row of its
 * name and takes that row's kind. The nearest wins where several stand in
 * reach, and a found row is claimed once.
 *
 * The reader's row stands, at its own coordinate and in its own place in the
 * field, since it is the point they asked about; it takes the found row's OSM
 * id and elevation where it had none. The found row leaves the field.
 */
export function claimNamesakes(
  candidates: readonly DiscoveredDestination[],
  mine: ReadonlySet<string>,
): { candidates: DiscoveredDestination[]; claims: Claim[] } {
  const readers: number[] = []
  const foundByName = new Map<string, number[]>()
  candidates.forEach((c, i) => {
    if (mine.has(geoKey(c.latitude, c.longitude))) {
      readers.push(i)
    } else if (!MADE_UP_NAME.test(c.name)) {
      const held = foundByName.get(c.name)
      if (held) held.push(i)
      else foundByName.set(c.name, [i])
    }
  })
  const taken = new Set<number>()
  const merged = new Map<number, DiscoveredDestination>()
  const claims: Claim[] = []
  for (const i of readers) {
    const reader = candidates[i]
    let nearest = -1
    let reach = MERGE_RADIUS_M
    for (const j of foundByName.get(reader.name) ?? []) {
      const found = candidates[j]
      if (taken.has(j) || (reader.type !== 'custom' && found.type !== reader.type)) continue
      const apart = distanceM(reader.latitude, reader.longitude, found.latitude, found.longitude)
      // The first within reach stands on a tie, as the field orders them.
      if (apart <= reach && (nearest === -1 || apart < reach)) {
        nearest = j
        reach = apart
      }
    }
    if (nearest === -1) continue
    const found = candidates[nearest]
    const row: DiscoveredDestination = {
      ...reader,
      type: reader.type === 'custom' ? found.type : reader.type,
      elevation_ft: reader.elevation_ft ?? found.elevation_ft,
      osm_id: reader.osm_id ?? found.osm_id,
    }
    taken.add(nearest)
    merged.set(i, row)
    claims.push({ reader: row, found })
  }
  return {
    candidates: candidates.flatMap((c, i) => (taken.has(i) ? [] : [merged.get(i) ?? c])),
    claims,
  }
}
