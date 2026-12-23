import type { AvalancheRating } from '../../hooks/useAvalancheRatings'
import type { ClosureWarning } from '../closureProximity'
import type { FireWarning } from '../fireProximity'
import { avalancheSection } from '../hazardSections'
import { MAP_TARGETS, type MapTarget } from '../mapClick'
import type { PointSection } from '../pointReadout'

/** What the table's checks found, each by `geoKey`. */
export interface DangerChecks {
  fireWarnings: ReadonlyMap<string, FireWarning>
  closureWarnings: ReadonlyMap<string, ClosureWarning>
  /** Empty while the Avalanche danger layer is off, which no rating is shown without (record 0469). */
  avalancheRatings: ReadonlyMap<string, AvalancheRating>
}

/**
 * What the results' Summary has to warn of at a destination (#956):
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

/**
 * How grave the worst of a card's warnings is, which its header is coloured
 * by: High and Extreme avalanche danger, when travel in avalanche terrain is
 * advised against, stand apart from everything else the app warns of.
 */
export function severityOf(warnings: readonly PointSection[]): 'grave' | 'warning' | null {
  if (warnings.length === 0) return null
  return warnings.some((s) => s.danger !== undefined && s.danger >= 4) ? 'grave' : 'warning'
}

/** A kind of danger in the fewest words that say it, so three fit a card. */
const SHORT: Partial<Record<MapTarget, string>> = { fire: 'Wildfire', 'closure-area': 'Closure', avalanche: 'Avalanche' }

/**
 * What a warning's label says: the danger, and how far a fire is where the
 * fire is the card's only warning (`alone`), since beside another the distance
 * costs the card a line (the maintainer, 2026-12-18). What a label leaves out
 * of sight a screen reader still hears (`unseen`): that distance, and the name
 * of the avalanche level, which is the number on its triangle. A closure's
 * order is too long for either.
 */
export function warningWords(
  { kind, layer, title }: PointSection,
  alone: boolean,
): { word: string; detail: string | null; unseen: string | null } {
  const name = kind !== 'closure-area' && typeof title === 'string' ? title : null
  const shown = kind === 'fire' && alone
  return { word: SHORT[kind] ?? layer, detail: shown ? name : null, unseen: shown ? null : name }
}
