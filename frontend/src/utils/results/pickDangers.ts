import type { AvalancheRating } from '../../hooks/useAvalancheRatings'
import type { ClosureWarning } from '../closureProximity'
import type { FireWarning } from '../fireProximity'
import { avalancheSection } from '../hazardSections'
import { MAP_TARGETS } from '../mapClick'
import type { PointSection } from '../pointReadout'

/** What the table's checks found, each by `geoKey`. */
export interface DangerChecks {
  fireWarnings: ReadonlyMap<string, FireWarning>
  closureWarnings: ReadonlyMap<string, ClosureWarning>
  /** Empty while the Avalanche danger layer is off, which no rating is shown without (record 0469). */
  avalancheRatings: ReadonlyMap<string, AvalancheRating>
}

/**
 * The danger sections of a destination's card in the results' Summary (#956):
 * the wildfire, the closure and the avalanche danger the table's columns are
 * checked for, as the marker's card says them and in its order.
 *
 * Read off the checks and not off the map's layers, as a marker's card is,
 * because the checks run on every analysis whether a layer is on or not. So a
 * hotspot, a smoke plume and the radar, which no check covers, stay on the
 * marker's card.
 */
export function dangerSections(key: string, checks: DangerChecks, nowMs: number): PointSection[] {
  const zone = checks.avalancheRatings.get(key)?.zone
  return [
    checks.fireWarnings.get(key)?.section?.() ?? null,
    checks.closureWarnings.get(key)?.section?.() ?? null,
    zone ? avalancheSection(zone, nowMs) : null,
  ]
    .filter((s): s is PointSection => s !== null)
    .sort((a, b) => MAP_TARGETS.indexOf(a.kind) - MAP_TARGETS.indexOf(b.kind))
}
