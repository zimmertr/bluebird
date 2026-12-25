import { useEffect, useMemo, useState } from 'react'
import { type AvalancheProps, askAgainInMs, fetchAvalanche, levelForWindow, type DangerLevel, zoneAt } from '../utils/avalanche'
import type { FireProximityStatus } from '../utils/fireProximity'
import { geoKey } from '../utils/points'
import { type ProximityLookup, useProximityCheck } from './useProximityCheck'

/** The zone a row stands in and its rating, as the row's label and the CSV read them. */
export interface AvalancheRating {
  /** Null where the zone has no rating for the window. */
  level: DangerLevel | null
  zone: AvalancheProps
}

export interface AvalancheRatings {
  /** Whether the layer is on, which is what lets a rating into the Hazards column. */
  on: boolean
  status: FireProximityStatus
  /** By `geoKey`. A row with no entry stands in no center's zone. */
  ratings: ReadonlyMap<string, AvalancheRating>
}

type Point = { latitude: number; longitude: number }

const LOOKUP: ProximityLookup<AvalancheProps> = {
  label: 'avalanche lookup',
  marginMi: 0,
  async find(_bbox, points, signal) {
    const zones = await fetchAvalanche(signal)
    const warnings = new Map<string, AvalancheProps>()
    const uncovered = new Set<string>()
    for (const p of points) {
      const key = geoKey(p.latitude, p.longitude)
      const zone = zoneAt(zones, p.latitude, p.longitude)
      if (zone) warnings.set(key, zone.properties)
      else uncovered.add(key)
    }
    return { warnings, uncovered }
  },
}

const NO_POINTS: Point[] = []

/**
 * The danger rating of the zone each destination stands in, for the Hazards
 * column, the Summary and the CSV (#1062, #1155).
 *
 * The closure check's twin with two differences. It runs only while the layer
 * is on, because no rating reaches the screen before the reader has agreed to
 * the notice that stands in front of the layer. And a rating expires while the
 * page is open, so it asks again when the next one ends.
 */
export function useAvalancheRatings(
  field: Point[],
  seq: number,
  on: boolean,
  window: { startMs: number; endMs: number } | null,
): AvalancheRatings {
  const [expiries, setExpiries] = useState(0)
  // Both counters only climb, so their sum moves whenever either does.
  const check = useProximityCheck(LOOKUP, on ? field : NO_POINTS, seq + expiries, on)
  const { warnings: zones, status } = check

  useEffect(() => {
    if (status !== 'ready') return
    const wait = askAgainInMs([...zones.values()], Date.now())
    if (wait === null) return
    const timer = setTimeout(() => setExpiries((n) => n + 1), wait)
    return () => clearTimeout(timer)
  }, [zones, status])

  const startMs = window?.startMs
  const endMs = window?.endMs
  return useMemo(() => {
    const ratings = new Map<string, AvalancheRating>()
    if (on && startMs !== undefined && endMs !== undefined) {
      const now = Date.now()
      for (const [key, zone] of zones) {
        ratings.set(key, { level: levelForWindow(zone, { startMs, endMs }, now), zone })
      }
    }
    // Off is answered rather than idle: the table's clock ticks for an idle
    // check, which is one about to ask, and this one never will.
    return { on, status: on ? status : 'ready', ratings }
    // `expiries` is read for its change alone: the clock moved past an end.
  }, [on, status, zones, startMs, endMs, expiries]) // eslint-disable-line react-hooks/exhaustive-deps
}
