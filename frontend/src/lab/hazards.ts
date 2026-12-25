// Lab only (#1155): a row's hazards for the one column, read from the same
// checks the three columns read and through the Summary card's derivation,
// so the column and the card cannot disagree.
import type { AvalancheRating } from '../hooks/useAvalancheRatings'
import type { DestinationResult } from '../types'
import type { ClosureWarning } from '../utils/closureProximity'
import type { FireWarning } from '../utils/fireProximity'
import { geoKey } from '../utils/points'
import { AIR_KIND, type PickSection, pickWarnings } from '../utils/results/pickDangers'
import type { Knobs } from './state'

export const HAZARDS_KEY = 'hazards'

export function rowHazards(
  row: Pick<DestinationResult, 'latitude' | 'longitude' | 'aqi_max'>,
  fire: FireWarning | undefined,
  closure: ClosureWarning | undefined,
  avalanche: AvalancheRating | undefined,
  air: Knobs['air'],
  nowMs: number,
): PickSection[] {
  const key = geoKey(row.latitude, row.longitude)
  const one = <T,>(v: T | undefined) => new Map<string, T>(v === undefined ? [] : [[key, v]])
  const all = pickWarnings(row, { fireWarnings: one(fire), closureWarnings: one(closure), avalancheRatings: one(avalanche) }, nowMs)
  return air === 'in' ? all : all.filter((s) => s.kind !== AIR_KIND)
}

/** The column's sort: High and Extreme avalanche danger first, then the most hazards, none last. */
export function hazardRank(sections: readonly PickSection[]): number | null {
  if (sections.length === 0) return null
  const grave = sections.some((s) => s.danger !== undefined && s.danger >= 4)
  return (grave ? 100 : 0) + sections.length
}
