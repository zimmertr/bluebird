import type { AvalancheRating } from '../../hooks/useAvalancheRatings'
import type { DestinationResult } from '../../types'
import { metricLabel } from '../../metrics'
import { aqiCategory, aqiWarns } from '../airQuality'
import type { ClosureWarning } from '../closureProximity'
import type { FireWarning } from '../fireProximity'
import { avalancheSection } from '../hazardSections'
import { MAP_TARGETS, type MapTarget } from '../mapClick'
import type { PointSection } from '../pointReadout'
import { geoKey } from '../points'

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
 * The kind of the one warning no check finds: the forecast's own air (#1134).
 * It is no layer of the map, so it has no target to be the kind of.
 */
export const AIR_KIND = 'aqi'

/** A warning a Summary card labels: a check's section, or the forecast's air. */
export type PickSection = Omit<PointSection, 'kind'> & { kind: MapTarget | typeof AIR_KIND }

/**
 * An unhealthy worst hour of air as a Summary warning (#1134, record 0489):
 * headed by the metric's name and that hour's AQI, over one line that names
 * the EPA's category. A warning at every level, never the gravest: the red
 * edge stays avalanche danger's alone (`severityOf`).
 */
export function airSection(aqiMax: number): PickSection {
  return {
    kind: AIR_KIND,
    layer: metricLabel('aqi'),
    title: aqiMax.toFixed(0),
    warning: true,
    source: '',
    rows: [aqiCategory(aqiMax) ?? ''],
  }
}

/**
 * Everything a Summary card warns of at a destination: what the checks found,
 * in the marker card's order, and then the air, which comes from the forecast
 * the row already holds and so asks for nothing.
 */
export function pickWarnings(
  row: Pick<DestinationResult, 'latitude' | 'longitude' | 'aqi_max'>,
  checks: DangerChecks,
  nowMs: number,
): PickSection[] {
  const warnings: PickSection[] = dangerSections(geoKey(row.latitude, row.longitude), checks, nowMs).filter((s) => s.warning)
  if (aqiWarns(row.aqi_max)) warnings.push(airSection(row.aqi_max))
  return warnings
}

/**
 * How grave the worst of a card's warnings is, which its header is coloured
 * by: High and Extreme avalanche danger, when travel in avalanche terrain is
 * advised against, stand apart from everything else the app warns of.
 */
export function severityOf(warnings: readonly Pick<PointSection, 'danger'>[]): 'grave' | 'warning' | null {
  if (warnings.length === 0) return null
  return warnings.some((s) => s.danger !== undefined && s.danger >= 4) ? 'grave' : 'warning'
}

/** A kind of danger in the fewest words that say it, so three fit a card. */
const SHORT: Partial<Record<PickSection['kind'], string>> = { fire: 'Wildfire', 'closure-area': 'Closure', avalanche: 'Avalanche' }

/**
 * What a warning's label says: the danger, and how far a fire is where the
 * fire is the card's only warning (`alone`), since beside another the distance
 * costs the card a line (the maintainer, 2026-12-18). The air's label always
 * carries its number, `AQI 162`, which is the whole of what it warns of. What
 * a label leaves out of sight a screen reader still hears (`unseen`): that
 * distance, and the name of the avalanche level, which is the number on its
 * triangle. A closure's order is too long for either.
 */
export function warningWords(
  { kind, layer, title }: PickSection,
  alone: boolean,
): { word: string; detail: string | null; unseen: string | null } {
  const name = kind !== 'closure-area' && typeof title === 'string' ? title : null
  const shown = kind === AIR_KIND || (kind === 'fire' && alone)
  return { word: SHORT[kind] ?? layer, detail: shown ? name : null, unseen: shown ? null : name }
}
