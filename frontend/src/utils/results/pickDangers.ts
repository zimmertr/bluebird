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

/** What the checks found at one destination: each check's entry for its `geoKey`, or none. */
export interface RowDangers {
  fire?: FireWarning
  closure?: ClosureWarning
  /** None while the Avalanche danger layer is off (record 0469). */
  avalanche?: AvalancheRating
}

/** One destination's entries in each check, by its `geoKey`. */
export function rowDangers(key: string, checks: DangerChecks): RowDangers {
  return {
    fire: checks.fireWarnings.get(key),
    closure: checks.closureWarnings.get(key),
    avalanche: checks.avalancheRatings.get(key),
  }
}

/**
 * What the results have to warn of at a destination (#956): the wildfire,
 * the closure and the avalanche danger the checks look for, as the marker's
 * card says them and in its order.
 *
 * Read off the checks and not off the map's layers, as a marker's card is,
 * because the checks run on every analysis whether a layer is on or not. So a
 * hotspot, a smoke plume and the radar, which no check covers, stay on the
 * marker's card.
 */
export function dangerSections(dangers: RowDangers, nowMs: number): PointSection[] {
  const zone = dangers.avalanche?.zone
  return [dangers.fire?.section?.() ?? null, dangers.closure?.section?.() ?? null, zone ? avalancheSection(zone, nowMs) : null]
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
 * Everything a destination is warned of: what the checks found, in the marker
 * card's order, and then the air, which comes from the forecast the row
 * already holds and so asks for nothing. The one derivation a Summary card's
 * labels and the table's Hazards cell both read (#1155), so the two cannot
 * disagree about a row.
 */
export function rowWarnings(aqiMax: number | null | undefined, dangers: RowDangers, nowMs: number): PickSection[] {
  const warnings: PickSection[] = dangerSections(dangers, nowMs).filter((s) => s.warning)
  if (aqiWarns(aqiMax)) warnings.push(airSection(aqiMax))
  return warnings
}

/** `rowWarnings` for a row, looked up in the checks by its coordinate. */
export function pickWarnings(
  row: Pick<DestinationResult, 'latitude' | 'longitude' | 'aqi_max'>,
  checks: DangerChecks,
  nowMs: number,
): PickSection[] {
  return rowWarnings(row.aqi_max, rowDangers(geoKey(row.latitude, row.longitude), checks), nowMs)
}

/** More than a row can be warned of, so a grave row stands ahead of any count. */
const GRAVE_FIRST = 100

/**
 * Where a row's warnings put it when the Hazards header sorts (#1155): the
 * gravest first, High and Extreme avalanche danger, then the rows warned of
 * the most, and a row warned of nothing null, which every sort puts last.
 * Negative, so the header's first press, which runs ascending, reads from the
 * gravest down, as the Wildfire column's first press read from the nearest
 * fire.
 */
export function hazardOrder(warnings: readonly PickSection[]): number | null {
  if (warnings.length === 0) return null
  return -((severityOf(warnings) === 'grave' ? GRAVE_FIRST : 0) + warnings.length)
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
