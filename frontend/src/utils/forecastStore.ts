/**
 * The per-location forecast cache, in memory and across a reload (issue #337,
 * finding 3).
 *
 * The module `Map` below holds forecasts for 15 minutes, which is the
 * same freshness the pod's own cache keeps and the same window `forecastReuse.ts`
 * will reuse a held field inside. A reload emptied it, so a visitor who
 * refreshed the page re-spent their own Open-Meteo quota on coordinates the
 * browser had already paid for. Quota is the scarcest thing this app spends.
 *
 * Two measurements shape everything here (2026-09-14):
 *
 * 1. **One entry is about 10.5 KB.** A 15-day window is 360 hourly stamps
 *    across five or six series arrays. So 100 destinations are 1.0 MB, 500 are
 *    5.2 MB, and a maximal 1,500-destination analysis is 15.7 MB.
 * 2. **`sessionStorage` holds about 5 MB per origin.** A full mirror therefore
 *    cannot exist, and a writer that tried would throw on the entry that
 *    crossed the line and lose the whole write.
 *
 * So this is a budget, not a mirror: newest entries first until `MAX_BYTES`,
 * then stop. What fits comes back free and the rest is re-fetched, which is
 * exactly what would have happened to all of it.
 *
 * The expiry has to change shape on the way out. In memory it is a
 * `performance.now()` reading, which is monotonic and immune to the wall clock
 * moving, and which resets to zero on reload. What is stored is the wall-clock
 * moment of the write plus the milliseconds that were left, so the reader can
 * subtract however long the page was away.
 *
 * A snapshot is read back only by the build that wrote it. The stored values
 * are aggregates, not raw hours, so a release that changes the aggregation
 * changes what they mean, and a tab that reloads into the new build inside the
 * 15 minutes would otherwise show numbers the old build worked out. The stamp
 * lives inside the one key rather than in its name, so another build's
 * snapshot is removed when it is refused instead of sitting beside the new one
 * in the tab's quota.
 *
 * The snapshot half is pure except `loadSnapshot`/`saveSnapshot`/
 * `removeSnapshot`, which are the only functions that touch storage and which
 * swallow every failure. A private window, cleared site data, and a full quota
 * all present as an exception from an ordinary-looking property access, and
 * none of them is a reason to fail an analysis.
 */

import type { AqiResult, CloudResult, Coordinate, WeatherResult } from './openMeteo'
import { MINUTE_MS } from './forecastWindow'

export const STORAGE_KEY = 'bluebird_forecast_cache_v1'

/**
 * 2 MB of the ~5 MB budget, which is about 190 destinations.
 *
 * Not the whole quota: this is one origin's storage, shared with anything else
 * the app keeps there, and a writer that fills it leaves nothing for the view
 * state. Measured cost of a write at this size is about 6 ms of
 * `JSON.stringify`, which is why the caller writes on the way out of the page
 * rather than after every batch.
 */
export const MAX_BYTES = 2_000_000

/** One entry as it is stored: the key, the value, and the ms it had left. */
interface StoredEntry {
  k: string
  v: unknown
  /** Milliseconds of freshness remaining at the moment of the write. */
  ttl: number
}

export interface StoredSnapshot {
  /** The build that wrote it, which is the only build that reads it back. */
  build: string
  /** `Date.now()` at the write, so the reader can measure the gap. */
  savedAt: number
  entries: StoredEntry[]
}

/**
 * The entries worth keeping, newest first, under the byte budget.
 *
 * `perfNow` is the caller's `performance.now()`, which is what the in-memory
 * expiries are measured against. An entry that has already expired is dropped
 * rather than stored: it would only be dropped again on the way back in.
 */
export function buildSnapshot(
  entries: Iterable<[string, { expires: number; value: unknown }]>,
  perfNow: number,
  nowMs: number,
  build: string,
  maxBytes = MAX_BYTES,
): StoredSnapshot {
  // The map iterates in insertion order, so the newest entries are last. They
  // are the ones most likely to be asked for again, so they are kept first.
  const fresh: StoredEntry[] = []
  for (const [k, entry] of entries) {
    const ttl = entry.expires - perfNow
    if (ttl > 0) fresh.push({ k, v: entry.value, ttl })
  }
  fresh.reverse()

  const kept: StoredEntry[] = []
  // The envelope's own cost, so the budget bounds the string that is actually
  // written rather than the entries alone.
  let bytes = JSON.stringify({ build, savedAt: nowMs, entries: [] }).length
  for (const entry of fresh) {
    const size = JSON.stringify(entry).length + 1
    if (bytes + size > maxBytes) break
    kept.push(entry)
    bytes += size
  }
  return { build, savedAt: nowMs, entries: kept }
}

/** Whether `snapshot` was written by `build`. A snapshot with no stamp was not. */
function snapshotFromBuild(snapshot: unknown, build: string): boolean {
  return !!snapshot && typeof snapshot === 'object' && (snapshot as Partial<StoredSnapshot>).build === build
}

/**
 * A stored snapshot as entries to put back, with the time away subtracted.
 *
 * Returns them oldest-last, matching the order `buildSnapshot` wrote, so the
 * restored map keeps the same newest-last insertion order it had before.
 */
export function readSnapshot(
  snapshot: unknown,
  perfNow: number,
  nowMs: number,
  build: string,
): [string, { expires: number; value: unknown }][] {
  if (!snapshotFromBuild(snapshot, build)) return []
  const { savedAt, entries } = snapshot as Partial<StoredSnapshot>
  if (typeof savedAt !== 'number' || !Array.isArray(entries)) return []
  // A clock that moved backwards would otherwise hand back more freshness than
  // was stored. Treat any impossible gap as the whole of it.
  const away = nowMs - savedAt
  if (!Number.isFinite(away) || away < 0) return []

  const out: [string, { expires: number; value: unknown }][] = []
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i]
    if (!entry || typeof entry.k !== 'string' || typeof entry.ttl !== 'number') continue
    const left = entry.ttl - away
    if (left <= 0) continue
    out.push([entry.k, { expires: perfNow + left, value: entry.v }])
  }
  return out
}

/** The raw snapshot in storage, or null. Never throws. */
function loadSnapshot(): unknown {
  try {
    const raw = globalThis.sessionStorage?.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Write the snapshot, or do nothing at all. Never throws. */
function saveSnapshot(snapshot: StoredSnapshot): void {
  try {
    globalThis.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // A full quota, a private window, or blocked site data. The in-memory map
    // is unaffected and the next analysis costs exactly what it would have.
    removeSnapshot()
  }
}

/** Remove the snapshot, or do nothing at all. Never throws. */
function removeSnapshot(): void {
  try {
    globalThis.sessionStorage?.removeItem(STORAGE_KEY)
  } catch {
    /* nothing left to try */
  }
}

// ── Per-location result cache ──────────────────────────────────────────────

// Repeat clicks on an unchanged polygon and window cost zero upstream calls.
// Keys are exact coordinates on purpose: Open-Meteo interpolates per
// coordinate (including elevation downscaling), so a rounded key would serve
// one peak its neighbor's forecast and silently change displayed values.
// TTL sits under Open-Meteo's roughly hourly model-update cadence.
const CACHE_TTL_MS = 15 * MINUTE_MS
const CACHE_MAX_ENTRIES = 5_000
// "No data for this window" is a real cached answer, distinct from a miss.
export const NO_DATA = 'NO_DATA'

type CacheEntry = {
  expires: number
  value: WeatherResult | AqiResult | CloudResult | typeof NO_DATA
}
const forecastCache = new Map<string, CacheEntry>()

// `model` is part of the key for the same reason the coordinates are: two
// models answering the same question disagree, which is the whole point of
// being able to choose one. Empty for air quality, which has a single model.
export function cacheKey(
  service: 'weather' | 'aqi' | 'cloud',
  c: Coordinate,
  startMs: number,
  endMs: number,
  model = '',
  terrainElevation = false,
  source = '',
): string {
  // Elevation joins the weather key for the reason the model does: the stored
  // aggregates were computed AT that elevation (issue #257), so the same
  // coordinates claimed at a different height are a different question. A
  // grid sample adjusting to the MODEL's terrain height is a third answer at
  // the same coordinates, distinct from both a claimed elevation and none —
  // without its own key, a destination with no elevation and the grid cell
  // over it would poison each other's entries.
  // The cloud column (#117) keys on it for the same reason: its walk up the
  // column starts at that height. A destination's own `terrainFallback`
  // (#545) is the same third answer decided per place, so it keys the same
  // way: a lake and a peak at one coordinate, neither with an elevation, are
  // read at different heights and never share an entry.
  const elevation =
    service === 'aqi'
      ? ''
      : (c.elevation_ft ?? (terrainElevation || c.terrainFallback === true ? 'model' : ''))
  // `source` is which endpoint answered (#123). The archive carries no
  // pressure-level winds, so its rows hold the 10 m wind where the forecast
  // endpoint's hold wind at elevation, and the boundary between the two moves
  // with the clock — so an entry is only ever read back for the endpoint that
  // produced it. A window crossing the boundary keys on 'spanning', because its
  // joined series is a third answer at the same coordinates and window rather
  // than either half.
  return `${service}|${c.latitude}|${c.longitude}|${startMs}|${endMs}|${model}|${elevation}|${source}`
}

export function cacheGet(key: string): CacheEntry['value'] | undefined {
  const entry = forecastCache.get(key)
  if (!entry) return undefined
  if (performance.now() >= entry.expires) {
    forecastCache.delete(key)
    return undefined
  }
  return entry.value
}

/** A window some cached entry answers for. */
export interface CacheWindow {
  startMs: number
  endMs: number
}

/**
 * The windows the cache holds that contain this one: the same window first,
 * then the most recently fetched (record 0471). A shorter window inside one
 * already fetched asks for hours the browser has, so it is answered from them
 * rather than bought again.
 *
 * Then the ones that stop short of it and hold `enoughEndMs`, the longest first.
 *
 * Read off the keys once a fetch, not once a destination: one analysis leaves
 * thousands of entries and a window or two between them.
 */
export function windowsHolding(startMs: number, endMs: number, enoughEndMs = endMs): CacheWindow[] {
  const found = new Map<string, CacheWindow>()
  const short = new Map<string, CacheWindow>()
  for (const key of forecastCache.keys()) {
    const [, , , start, end] = key.split('|')
    const held = { startMs: Number(start), endMs: Number(end) }
    if (held.startMs > startMs) continue
    if (held.endMs >= endMs) found.set(`${start}|${end}`, held)
    else if (held.endMs >= enoughEndMs) short.set(`${start}|${end}`, held)
  }
  const same = `${startMs}|${endMs}`
  const exact = found.get(same)
  found.delete(same)
  return [...(exact ? [exact] : []), ...[...found.values()].reverse(), ...[...short.values()].sort((a, b) => b.endMs - a.endMs)]
}

/** A cached answer, the window it covers, and how long ago it was fetched. */
export interface CacheHit {
  value: CacheEntry['value']
  window: CacheWindow
  ageMs: number
}

/** The first of `windows` that has an entry, under the key the caller spells for it. */
export function cacheFind(
  windows: readonly CacheWindow[],
  keyFor: (window: CacheWindow) => string,
): CacheHit | undefined {
  for (const window of windows) {
    const key = keyFor(window)
    const value = cacheGet(key)
    if (value === undefined) continue
    const expires = forecastCache.get(key)?.expires ?? 0
    return { value, window, ageMs: CACHE_TTL_MS - (expires - performance.now()) }
  }
  return undefined
}

export function cachePut(key: string, value: CacheEntry['value']): void {
  forecastCache.set(key, { expires: performance.now() + CACHE_TTL_MS, value })
  cacheDirty = true
  if (forecastCache.size > CACHE_MAX_ENTRIES) {
    for (const oldest of forecastCache.keys()) {
      forecastCache.delete(oldest)
      if (forecastCache.size <= CACHE_MAX_ENTRIES) break
    }
  }
}

// ── Surviving a reload ─────────────────────────────────────────────────────

// The cache above dies with the page, so a reload re-spends the visitor's own
// Open-Meteo quota on coordinates the browser already paid for (#337, finding
// 3). The snapshot functions above mirror what fits into `sessionStorage`: one
// entry measures about 10.5 KB, storage holds about 5 MB, so it is a budget of
// the newest entries rather than a mirror of all of them. Every decision and
// every measurement is in this file's header; this is the wiring.
//
// The write happens on the way out of the page rather than after each batch,
// because serializing the budget costs about 6 ms and nothing about an
// in-flight analysis needs it done sooner. `pagehide` is the event that
// survives the back/forward cache; `visibilitychange` covers a phone whose
// browser is backgrounded and then killed.
let cacheDirty = false
// The build the page is running, handed in by `main.tsx` the way it hands the
// same value to `reloadOnStaleChunk`. Null until then, and nothing is written
// without it, because a snapshot with no stamp is one no build will read.
let currentBuild: string | null = null

function persistForecastCache(): void {
  if (!cacheDirty || currentBuild === null) return
  cacheDirty = false
  saveSnapshot(buildSnapshot(forecastCache, performance.now(), Date.now(), currentBuild))
}

/**
 * Put back what the last page of this build stored, and remove a snapshot any
 * other build stored, so the tab never holds two.
 */
export function hydrateForecastCache(build: string): void {
  currentBuild = build
  const snapshot = loadSnapshot()
  if (snapshot === null) return
  if (!snapshotFromBuild(snapshot, build)) {
    removeSnapshot()
    return
  }
  for (const [key, entry] of readSnapshot(snapshot, performance.now(), Date.now(), build)) {
    forecastCache.set(key, entry as CacheEntry)
  }
}

/** The wiring `main.tsx` calls once, before the app renders. */
export function keepForecastsAcrossReload(build: string): void {
  hydrateForecastCache(build)
  window.addEventListener('pagehide', persistForecastCache)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') persistForecastCache()
  })
}

// Test hook: the cache is module state that must not leak between unit tests.
// `resetOpenMeteoState` calls it beside resetting the pacing budgets.
export function resetForecastCache(): void {
  cacheDirty = false
  currentBuild = null
  forecastCache.clear()
}
