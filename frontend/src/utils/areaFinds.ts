// What each area's own search found (#1129, record 0494), kept for this
// browser's session.
//
// The Source column names an area on a row only when that area's own
// discovery answer held the row. Whether the point falls inside the ring says
// less: a searched town inside a ring that looks for peaks was not found by
// the ring. So every answer the pod gives about one area is noted here, the
// run's own (`discoverArea`) and the count ahead of Analyze
// (`useDestinationCount`), under the area's ring and the kinds it was asked
// for. `rowSources` reads the notes by coordinate.
//
// A module's own state, as `presetLists.ts` keeps the lists that arrived: the
// answers come from two callers that share no state, the pipeline and the
// count, and a report must still name its areas after either has moved on.
// Nothing here reaches a share link or storage.

import { geoKey } from './points'

// Room for every area of a session's last few searches. An area asked again
// under other kinds is another entry, and the oldest leaves first.
const KEPT_FINDS = 32

// Replaced on every note and never changed in place, so the map itself is
// what `useSyncExternalStore` compares and what the join takes as an input.
let finds: ReadonlyMap<string, ReadonlySet<string>> = new Map()
const listeners = new Set<() => void>()

/**
 * What one area's finds are kept under: its ring and the kinds it was asked
 * for, as `discoveryKeys` spells them (`typesKey`). A moved vertex or another
 * kind is another question, so it is another entry.
 */
export function areaFindsKey(area: { coordinates: number[][][] }, typesKey: string): string {
  return JSON.stringify([area.coordinates, typesKey])
}

/**
 * Note the rows one area's answer held. Added to what is already kept for
 * the same question rather than replacing it: the run and the count ahead
 * of Analyze each answer about the same area. A found row whose coordinate
 * the reader's own list claimed is in both: the count is asked with no
 * list, and a run's answer names it under `also_found`.
 */
export function recordAreaFinds(key: string, rows: readonly { latitude: number; longitude: number }[]): void {
  const held = finds.get(key)
  const next = new Set(held)
  for (const row of rows) next.add(geoKey(row.latitude, row.longitude))
  if (held && next.size === held.size) return
  // Set again so the newest question is the last to leave.
  const kept = new Map(finds)
  kept.delete(key)
  kept.set(key, next)
  while (kept.size > KEPT_FINDS) kept.delete(kept.keys().next().value as string)
  finds = kept
  for (const listener of listeners) listener()
}

/** The coordinates one area's answers held, by `geoKey`, or undefined where it has not answered. */
export function areaFinds(key: string): ReadonlySet<string> | undefined {
  return finds.get(key)
}

/** `useSyncExternalStore`'s pair: called on every note, and the notes as they stand, a new map after each. */
export function subscribeAreaFinds(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function areaFindsNow(): ReadonlyMap<string, ReadonlySet<string>> {
  return finds
}

/** Tests only: forget every note. */
export function forgetAreaFinds(): void {
  finds = new Map()
  for (const listener of listeners) listener()
}
