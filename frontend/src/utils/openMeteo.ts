// Client-side Open-Meteo fetching: the browser spends its own free-tier
// quota (~10k calls/day per IP, CORS-open) instead of the server's, so
// organic traffic scales with visitors' IPs rather than the one egress IP
// every analysis used to share (#170). The arithmetic it runs on each answer
// is the vector-pinned port in `openMeteoAggregate.ts`, the per-location cache
// is in `forecastStore.ts`, and the failures it throws are in
// `openMeteoErrors.ts`; this module is the HTTP client and the pacing.

import {
  DAY_MS,
  FALLBACK_WINDOW_LIMITS,
  HOUR_MS,
  MINUTE_MS,
  archiveSeamMs,
  windowSource,
  type WindowLimits,
} from './forecastWindow'
import {
  NO_DATA,
  cacheFind,
  cacheKey,
  cachePut,
  resetForecastCache,
  windowsHolding,
  type CacheHit,
} from './forecastStore'
import { narrowAqi, narrowCloud, narrowWeather } from './forecastNarrow'
import {
  CLOUD_VARIABLES,
  FT_TO_M,
  HOURLY_VARIABLES,
  aqiMetrics,
  aqiSeries,
  at,
  cloudMetrics,
  cloudSeries,
  joinHours,
  parseTs,
  roundOrNull,
  weatherMetrics,
  weatherSeries,
  type AqiAggregates,
  type AqiSeries,
  type CloudAggregates,
  type CloudSeries,
  type HourlyPayload,
  type WeatherAggregates,
  type WeatherSeries,
} from './openMeteoAggregate'
import {
  BAD_BODY_MESSAGE,
  OpenMeteoBadBody,
  OpenMeteoHttpError,
  OpenMeteoModelCoverage,
  OpenMeteoRateLimited,
  OpenMeteoTimeout,
  OpenMeteoUnreachable,
  TIMEOUT_MESSAGE,
} from './openMeteoErrors'
import { isAbort } from './abort'
import type { PaceReason } from './pacing'
import { utcDayKey } from './calendar/calendarDates'
import { retryAfterSeconds } from './apiFetch'
import { clamp } from './numbers'
import {
  OUTAGE_WAITS_S,
  RunBudget,
  chainFor,
  hedgeDelayMs,
  recordFailure,
  recordLatency,
  recordSuccess,
  resetSourceState,
  type Endpoint,
  type Leg,
} from './openMeteoSources'

// The hosts themselves, and the order they are asked in, are
// `openMeteoSources.ts`'s (record 0345); re-exported for the tests that name a
// host.
export { AIR_QUALITY_URL, ARCHIVE_URL, FORECAST_URL } from './openMeteoSources'

// Same batching the backend uses: 50 locations per request, at most 4
// requests in flight. One browser analyzing is exactly as polite to
// Open-Meteo as the server was. Both numbers are measured on the backend
// (issue #182) and mirrored through `mirrored_constants.json`, which is why
// they are exported: `mirroredConstants.test.ts` reads them. The 4 also sizes
// each host's pool of open requests (`HostSlots` below), one under the five
// Open-Meteo admits per address per host (measured 2026-10-21, record 0203).
export const BATCH_SIZE = 50
export const MAX_CONCURRENT_BATCHES = 4

// The CAMS air-quality model publishes far less forecast than the weather
// endpoint does, and requesting past its horizon 400s. A FALLBACK for the
// moments before `/api/capabilities` answers with `limits.aqi_forecast_days`
// (#393), which is the same number the calendar dims its later days by — one
// deployment must not clamp the fetch at one horizon and draw another.
const FALLBACK_AQI_FORECAST_DAYS = 5

// How long one request may take before it is abandoned. Measured 2026-09-30
// from a home network, a 50-location forecast batch answered in 1.5 to 1.8 s
// typically, with cold outliers of 7.7 s and 19 s in six tries (#545). It was
// 20 s, to keep the 19 s success; since record 0345 a request still out after
// `hedgeDelayMs` (5 s before any is measured) has a second copy on the wire,
// which answers a cold outlier in about a typical batch's time, so 12 s keeps
// every measured success with room to spare and ends a hang eight seconds
// sooner. The pacer's sleep and the wait for a host slot are not inside it,
// because the clock starts when the request does.
export const REQUEST_DEADLINE_MS = 12_000

// ── Weighted-call pacing ───────────────────────────────────────────────────

// Open-Meteo bills weighted calls, not HTTP requests: one location in a batch
// is one call, times max(1, days/14) x max(1, vars x models/10). The model
// count multiplies the variable count because a request naming several models
// returns one series per variable per model, and Open-Meteo prices what comes
// back. Mirror of backend/app/services/openmeteo_weight.py — keep them in sync.
export function callWeight(
  nLocations: number,
  startMs: number,
  endMs: number,
  nVariables: number,
  nModels = 1,
): number {
  const days = Math.max(
    1,
    Math.floor((Date.parse(utcDayKey(endMs)) - Date.parse(utcDayKey(startMs))) / DAY_MS) + 1,
  )
  return nLocations * Math.max(1, days / 14) * Math.max(1, (nVariables * nModels) / 10)
}

// The visitor's own per-IP budget is 600 weighted calls/minute per host;
// 550 leaves margin for other tabs and clock skew. Per host is measured: on
// 2026-10-21, with the forecast host's 600 for the minute spent and refusing,
// the air-quality and archive hosts both answered at once (record 0203),
// so weather and air quality each get a pacer. Archive spans book on the
// weather pacer although their host counts apart, which errs only toward
// waiting. Spending is paced, not refused, and held to at most 550 in any 60
// seconds, which is how Open-Meteo states its own limit. This protects the
// visitor's own quota — the server-side budgets protect the deployment's.
const CLIENT_WEIGHT_PER_MINUTE = 550
const WINDOW_MS = MINUTE_MS

// Port of the backend's `ratelimit.WeightedBudget`, without its shed: the
// browser has no stampede of other visitors to protect itself from. A
// sliding-window log rather than a token bucket, because a bucket that starts
// full and refills at the full rate spends twice its budget in its first
// minute (#581), and one that does not must either refill slower or start
// nearly empty. Each acquire books the earliest start, no earlier than the one
// booked before it, at which it and every booking still inside the 60 seconds
// before that start fit under the budget, then sleeps until that start; booking
// in order is what serializes concurrent batches fairly. One booking larger
// than the whole budget starts only when nothing else is booked and holds the
// window for its share of minutes, so the spend still averages the budget.
class WeightedBudget {
  // [start, leaves the window at, weight], in booking order.
  private booked: Array<[number, number, number]> = []
  // The latest clock reading seen, so a clock that ran backwards cannot make a
  // booking look further away than it was made.
  private now = performance.now()
  constructor(private perMinute: number) {}
  private startFor(weight: number): { now: number; start: number } {
    const now = Math.max(this.now, performance.now())
    this.now = now
    this.booked = this.booked.filter(([, leaves]) => leaves > now)
    let start = Math.max(now, ...this.booked.map(([s]) => s))
    const live = this.booked.filter(([, leaves]) => leaves > start).sort((a, b) => a[1] - b[1])
    let total = live.reduce((sum, [, , w]) => sum + w, 0)
    for (const [, leaves, w] of live) {
      if (total + weight <= this.perMinute) break
      start = Math.max(start, leaves)
      total -= w
    }
    return { now, start }
  }
  /** Book `weight`, sleeping until its start. Reports waits via onWait. */
  async acquire(
    weight: number,
    signal?: AbortSignal,
    onWait?: (seconds: number) => void,
  ): Promise<void> {
    const { now, start } = this.startFor(weight)
    const heldMs = WINDOW_MS * Math.max(1, weight / this.perMinute)
    const booking: [number, number, number] = [start, start + heldMs, weight]
    this.booked.push(booking)
    const waitMs = start - now
    if (waitMs <= 0) return
    if (waitMs > 3_000) onWait?.(Math.ceil(waitMs / 1000))
    try {
      await abortableSleep(waitMs, signal)
    } catch (e) {
      // A booking whose run was cancelled or failed while it slept never
      // became a request, so it gives its share back: left booked, it held
      // every later start behind it, and the next Analyze waited up to a
      // minute on calls that were never spent (record 0347).
      const at = this.booked.indexOf(booking)
      if (at >= 0) this.booked.splice(at, 1)
      throw e
    }
  }
  /**
   * Book `weight` only if it can start now, for a request that is worth
   * sending only at once: a hedge (record 0345). Under a deficit the second
   * copy is skipped rather than queued, because the visitor's quota is the
   * scarce thing and the first copy is still on the wire.
   */
  tryAcquire(weight: number): boolean {
    const { now, start } = this.startFor(weight)
    if (start > now) return false
    this.booked.push([start, start + WINDOW_MS * Math.max(1, weight / this.perMinute), weight])
    return true
  }
}

// Module-level: the budget is the visitor's wall-clock quota, so it must
// survive across analyses, not reset per click.
let weatherBudget = new WeightedBudget(CLIENT_WEIGHT_PER_MINUTE)
let aqiBudget = new WeightedBudget(CLIENT_WEIGHT_PER_MINUTE)

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

// ── Open requests per host ─────────────────────────────────────────────────

// Open-Meteo lets one address hold five requests open on one host and answers
// the sixth with a 429 `Too many concurrent requests` (measured 2026-10-21,
// record 0203). The weather and cloud fetches, the forecast grid and the model
// comparison each run batches of their own, so without one count per host an
// analysis would hold eight open on the forecast host and lose three. Each
// host gets its own pool because each counts its own five: the air-quality and
// archive hosts answered while the forecast host refused. A slot is held only
// while a request is on the wire, never through a pacer sleep or a resume's
// wait.
class HostSlots {
  private open = 0
  // In the order they asked, so no batch waits behind one that came later.
  private waiting: Array<() => void> = []
  constructor(private size: number) {}
  acquire(signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
    if (this.open < this.size) {
      this.open++
      return Promise.resolve()
    }
    const waiting = this.waiting
    return new Promise((resolve, reject) => {
      waiting.push(grant)
      signal?.addEventListener('abort', onAbort, { once: true })
      function grant() {
        signal?.removeEventListener('abort', onAbort)
        resolve()
      }
      function onAbort() {
        waiting.splice(waiting.indexOf(grant), 1)
        reject(new DOMException('Aborted', 'AbortError'))
      }
    })
  }
  /**
   * Take the fifth request Open-Meteo admits, which the pool otherwise leaves
   * free, when it is free now (record 0345). Only a hedge takes it: a second
   * copy that queued behind the four it is meant to outrun would be no help.
   * A waiter can inherit it through `release`, which still holds the host at
   * the five it admits.
   */
  takeSpare(): boolean {
    if (this.open > this.size) return false
    this.open++
    return true
  }
  release(): void {
    // A waiter takes the slot over rather than the count dropping, so a
    // request that has not queued cannot slip in ahead of one that has.
    const next = this.waiting.shift()
    if (next) next()
    else this.open--
  }
}

// Module-level for the pacers' reason: every fetch in this tab, the grid's and
// the comparison's included, shares the host's pool.
let hostSlots = new Map<string, HostSlots>()

function slotsFor(url: string): HostSlots {
  const host = new URL(url).host
  let slots = hostSlots.get(host)
  if (!slots) {
    slots = new HostSlots(MAX_CONCURRENT_BATCHES)
    hostSlots.set(host, slots)
  }
  return slots
}

// Test hook: budgets, pools and cache are module state that must not leak
// between unit tests.
export function resetOpenMeteoState(): void {
  resetForecastCache()
  weatherBudget = new WeightedBudget(CLIENT_WEIGHT_PER_MINUTE)
  aqiBudget = new WeightedBudget(CLIENT_WEIGHT_PER_MINUTE)
  hostSlots = new Map()
  resetSourceState()
}

/** One leg of a fetch: which endpoint answers, and the hours it answers for. */
interface FetchSpan {
  archive: boolean
  startMs: number
  endMs: number
}

/**
 * The one or two requests a window takes (#123).
 *
 * A forecast or archive window is one request. A window spanning the archive
 * boundary is two, and this is the only place that split is computed, so the
 * weighted spend and the requests themselves can never describe different
 * halves.
 *
 * The halves are disjoint: the archive answers through the hour BEFORE the seam
 * and the forecast endpoint from the seam on, because both bounds are inclusive
 * and an hour arriving twice would be counted twice in a total. The seam is
 * `archiveSeamMs`, the reader's local midnight before the boundary, where the
 * backend's `_fetch_spans` splits at the boundary itself: the pod has no
 * reader's zone, and the browser has one to keep its seam sentence true.
 */
export function fetchSpans(
  startMs: number,
  endMs: number,
  nowMs: number = Date.now(),
  limits: WindowLimits = FALLBACK_WINDOW_LIMITS,
): FetchSpan[] {
  const source = windowSource(startMs, endMs, nowMs, limits)
  if (source !== 'spanning') {
    return [{ archive: source === 'archive', startMs, endMs }]
  }
  // Joined at the reader's local midnight, not at the UTC boundary (#579).
  // A spanning window starts before the straddle tolerance, and the join
  // never does, so the archive half is never empty.
  const seam = archiveSeamMs(nowMs, limits)
  return [
    { archive: true, startMs, endMs: seam - HOUR_MS },
    { archive: false, startMs: seam, endMs },
  ]
}

/**
 * Wind bearing per hour, on the same grid `weatherSeries` builds.
 *
 * A second pass over the same payload rather than a fourth array inside
 * `weatherSeries`, because that function is the port half of a two-language
 * contract: `weather_vectors.json` compares its output to Python's field for
 * field, and the backend has no reason to fetch direction — nothing it computes
 * uses it. Adding a field there would be a semantic change to the shared
 * aggregation for the sake of a browser-only picture.
 *
 * The window filter is repeated verbatim for the same reason it is repeated at
 * all: the arrays must line up index for index, so the only safe way to build
 * the second one is with the first one's own predicate.
 *
 * Bearings are degrees clockwise from north, as Open-Meteo sends them, and are
 * the direction the wind blows FROM. Which way the arrow points is the map's
 * decision, not this function's.
 */
function windDirectionSeries(
  payload: HourlyPayload,
  startMs: number,
  endMs: number,
): (number | null)[] | null {
  try {
    const hourly = payload?.hourly ?? {}
    const times = hourly.time ?? []
    const direction = hourly.wind_direction_10m
    if (!direction) return null
    const out: (number | null)[] = []
    for (let i = 0; i < times.length; i++) {
      const t = parseTs(times[i])
      if (t === null || t < startMs || t > endMs) continue
      out.push(roundOrNull(at(direction, i), 0))
    }
    return out.length > 0 ? out : null
  } catch {
    return null
  }
}


// ── Fetch orchestration ────────────────────────────────────────────────────

export interface Coordinate {
  latitude: number
  longitude: number
  /**
   * The destination's own elevation, when known: with one the aggregates
   * report wind and temperature at that height (issue #257). Without one they
   * report the 10 m wind and the 2 m temperature, unless `terrainFallback` or
   * the fetch's `terrainElevation` says to read the terrain height instead.
   */
  elevation_ft?: number | null
  /**
   * With no `elevation_ft`, read this place at the terrain height the
   * response reports for its coordinate rather than at the surface (#545).
   * Decided per place, by `terrainFallbackFor`, because whether the free air
   * is the better answer depends on what the place is.
   */
  terrainFallback?: boolean
}

/**
 * Whether a destination of this type, lacking an elevation of its own, is
 * better read at the terrain height than at the surface (#545).
 *
 * A peak stands above the model's terrain, so the free air interpolated to the
 * ground's height is closer to what its summit feels than the 10 m wind and
 * 2 m temperature of the smoothed cell under it. A lake, a trailhead or a crag
 * sits ON that terrain: its surface-layer values are the real near-ground conditions,
 * and the free air at the same height overstates the wind. So does any other
 * kind a searched place carries (a city, a river). `custom` is a pasted point,
 * whose kind nothing knows; a list of coordinates is almost always a list of
 * summits, so it takes the peak's side. A clicked or searched place arrives
 * with its real kind (`knownTypes` in clientAnalyze.ts), not as `custom`.
 */
export function terrainFallbackFor(type: string): boolean {
  return type === 'peak' || type === 'custom'
}

// `terrain_ft` is the whole-foot terrain height the row was read at when the
// place has none of its own (decision 0116), absent when it was read at the
// place's elevation or at the surface; the table shows it marked.
export type WeatherResult = (WeatherAggregates & { series: WeatherSeries | null; terrain_ft?: number | null }) | null
export type AqiResult = (AqiAggregates & { series: AqiSeries | null }) | null
export type CloudResult = (CloudAggregates & { series: CloudSeries | null }) | null

function chunked<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

// Run `tasks` with at most `limit` in flight, resolving to results in input
// order. Workers check the signal before pulling each task, so an abort (or
// a failure that aborts the shared controller upstream) actually stops the
// queue — the pre-#180 version's comment claimed this while the workers
// churned every remaining task, which is what kept burning quota after the
// first 429 during the incident. It bounds one fetch; the host pool in
// `getJson` bounds the wire, because several fetches run at once on one host.
async function pooled<T>(
  tasks: Array<() => Promise<T>>,
  limit: number,
  signal?: AbortSignal,
): Promise<T[]> {
  const results = new Array<T>(tasks.length)
  let next = 0
  async function worker(): Promise<void> {
    while (next < tasks.length) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const index = next++
      results[index] = await tasks[index]()
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, tasks.length) }, () => worker()),
  )
  return results
}

// The window's ends in the `start_hour`/`end_hour` shape (issue #212). Asking
// for hours instead of whole days is what keeps a narrow window from fetching
// the calendar days around it and discarding the overhang, which on this path
// is memory in the visitor's browser: measured 2026-08-23 over 50 locations, a
// point sample fell from 97.3 KB to 32.8 KB and a six-hour window to 46.9 KB.
// Both hosts accept the form and its accepted range is the date form's, so
// nothing new can 400. Flooring cannot drop an hour the aggregation keeps:
// every stamp it keeps sits on the hour inside `start <= ts <= end`, so it
// also sits inside the floored bounds, and at most one extra hour arrives at
// the head for the same inclusive filter to drop. Port of `hour_param` in
// backend/app/services/weather.py.
function utcHour(ms: number): string {
  return `${new Date(ms).toISOString().slice(0, 13)}:00`
}

// What Open-Meteo says to a request past the five one address may hold open
// on one host, and how long that request waits before it is asked again. The
// refusal sends no Retry-After (measured 2026-10-21) and names no quota: a
// slot opens as soon as one of the five answers.
const CONCURRENCY_REASON = /too many concurrent requests/i
const CONCURRENCY_WAIT_S = 1

// Open-Meteo's 429 body names the tripped quota: {"reason": "Minutely API
// request limit exceeded..."}, or says the host has too many of this
// address's requests open. Best-effort parse; an unreadable body still
// classifies as a rate limit, just without a scope.
async function classify429(res: Response): Promise<OpenMeteoRateLimited> {
  let scope: OpenMeteoRateLimited['scope'] = null
  try {
    const body = (await res.json()) as { reason?: string }
    const reason = body.reason ?? ''
    const match = /\b(minutely|hourly|daily|monthly)\b/i.exec(reason)
    if (match) scope = match[1].toLowerCase() as NonNullable<OpenMeteoRateLimited['scope']>
    else if (CONCURRENCY_REASON.test(reason)) scope = 'concurrency'
  } catch {
    // body unreadable; scope stays null
  }
  const floors: Record<string, number> = { minutely: 60, hourly: 900, daily: 3600, monthly: 3600 }
  // The header when it names a wait, else the scope's floor, and never under a
  // second, so a `Retry-After: 0` cannot resume into a loop. A concurrency
  // refusal waits for an open request to answer, not for a quota window, so
  // its second stands whatever a header says.
  const retryAfterS =
    scope === 'concurrency'
      ? CONCURRENCY_WAIT_S
      : Math.max(1, retryAfterSeconds(res) ?? floors[scope ?? ''] ?? 60)
  // Whose quota it is, named. These fetches leave the reader's own browser
  // against the reader's own address, so "your quota" is literally true and is
  // the fact that makes the wait make sense; "Open-Meteo has used up
  // its quota" described an outage the reader could only wait out, and invited
  // the reading that Bluebird Forecast was down. Naming Open-Meteo matters for the same
  // reason: it is the credit already on the map's attribution line, so the
  // sentence lands on something the reader can see rather than on an anonymous
  // service.
  //
  // The smaller-area advice is gone. It was true of the minutely bucket,
  // which the pacer already absorbs without reaching this message; against an
  // exhausted daily quota narrowing the search still fails, so it read as a
  // remedy and was not one.
  const message =
    scope === 'hourly' || scope === 'daily' || scope === 'monthly'
      ? 'Open-Meteo quota reached. Try again later.'
      : 'Open-Meteo is rate-limiting. Try again later.'
  return new OpenMeteoRateLimited(message, scope, retryAfterS)
}

// Does this 400 body say a regional model has nothing here? Best-effort by
// construction: an unreadable or unexpected body falls through to the generic
// HTTP error rather than throwing from inside error handling.
async function isOutOfDomain(res: Response): Promise<boolean> {
  try {
    const body = (await res.clone().json()) as { reason?: unknown }
    return (
      typeof body?.reason === 'string' &&
      /no data is available for this location/i.test(body.reason)
    )
  } catch {
    return false
  }
}

// One request asked once more when the host refuses it for having too many of
// this address's requests open (record 0203). Open-Meteo refused it before
// counting it, so the second ask books nothing on the pacer, and it waits a
// second holding no slot. The overlay is not told: a second is under the three
// the pacer narrates from, and a countdown would only flash. A second refusal
// fails the request with the rate-limit sentence. Every request takes this
// path, air quality's too, because a refusal that costs nothing and says
// nothing about quota is worth one more ask on any host.
async function getJson(
  url: string,
  params: Record<string, string>,
  signal: AbortSignal | undefined,
  { deadlineMs = REQUEST_DEADLINE_MS, onWire }: WireOptions = {},
): Promise<unknown> {
  try {
    return await getJsonOnce(url, params, signal, { deadlineMs, onWire })
  } catch (e) {
    if (!(e instanceof OpenMeteoRateLimited) || e.scope !== 'concurrency') throw e
    await abortableSleep(e.retryAfterS * 1000, signal)
    return await getJsonOnce(url, params, signal, { deadlineMs, onWire })
  }
}

interface WireOptions {
  deadlineMs?: number
  // Told when the request takes its host slot and goes on the wire, which is
  // where the hedge's clock and the latency sample start: time spent queued
  // for a slot says nothing about how fast the host answers.
  onWire?: () => void
}

// One HTTP attempt, holding a slot of its host's pool from just before `fetch`
// until the body has been read or the attempt has failed.
async function getJsonOnce(
  url: string,
  params: Record<string, string>,
  signal: AbortSignal | undefined,
  { deadlineMs = REQUEST_DEADLINE_MS, onWire }: WireOptions = {},
): Promise<unknown> {
  const slots = slotsFor(url)
  // A cancel while queued rejects with an AbortError and takes no slot.
  await slots.acquire(signal)
  try {
    onWire?.()
    return await requestJson(url, params, signal, deadlineMs)
  } finally {
    slots.release()
  }
}

async function requestJson(
  url: string,
  params: Record<string, string>,
  signal: AbortSignal | undefined,
  deadlineMs: number = REQUEST_DEADLINE_MS,
): Promise<unknown> {
  const qs = new URLSearchParams(params).toString()
  // The deadline is a signal of its own so the catch below can tell it from
  // the caller's: both abort the same fetch, and only one of them is a cancel.
  // Its reason is a `TimeoutError` DOMException, but the name alone is not
  // trusted; the signal says which one fired. `AbortSignal.any` is feature
  // tested because it is younger than the rest of what the app runs on (Safari
  // 17.4), and a browser without it keeps the caller's signal alone, which is
  // exactly how every request behaved before the deadline existed.
  const deadline = AbortSignal.timeout(deadlineMs)
  const combined = !signal
    ? deadline
    : typeof AbortSignal.any === 'function'
      ? AbortSignal.any([signal, deadline])
      : signal
  // The error taxonomy (issue #180). Every arm surfaces now that #240 has
  // removed the server reroute, but they stay separate because the message
  // each one owes the reader is different:
  // - fetch rejecting with a TypeError = network/DNS/CORS = unreachable from
  //   THIS browser, which is the one cause the reader can act on.
  // - the deadline firing = reachable but silent = OpenMeteoTimeout, which
  //   `askSources` asks again (#545, record 0345).
  // - HTTP 429 = reachable, quota spent = OpenMeteoRateLimited, whose scope
  //   decides whether waiting can help.
  // - any other HTTP status = reachable, failed = OpenMeteoHttpError.
  // Only a user cancel passes through untranslated.
  try {
    const res = await fetch(`${url}?${qs}`, { signal: combined })
    if (res.status === 429) throw await classify429(res)
    if (res.status === 400 && (await isOutOfDomain(res))) {
      // Names the remedy, not the model: the batch 400s on one bad location
      // out of fifty and never says which, and the picker is on screen anyway.
      const modelId = params.models || 'unknown'
      throw new OpenMeteoModelCoverage(modelId)
    }
    if (!res.ok) {
      throw new OpenMeteoHttpError(
        `Open-Meteo error (${res.status}). Try again later.`,
        res.status,
      )
    }
    return await res.json()
  } catch (e) {
    if (isAbort(e)) throw e
    if (e instanceof OpenMeteoRateLimited || e instanceof OpenMeteoHttpError) throw e
    if (e instanceof OpenMeteoModelCoverage) throw e
    if (e instanceof OpenMeteoUnreachable) throw e
    if (deadline.aborted && !signal?.aborted) throw new OpenMeteoTimeout(TIMEOUT_MESSAGE)
    throw new OpenMeteoUnreachable(UNREACHABLE_MESSAGE)
  }
}

const UNREACHABLE_MESSAGE = 'Cannot reach Open-Meteo. Try again later.'

function coordParams(chunk: readonly Coordinate[]): Record<string, string> {
  return {
    latitude: chunk.map((d) => String(d.latitude)).join(','),
    longitude: chunk.map((d) => String(d.longitude)).join(','),
  }
}

// Single location → object, multiple → array; normalize like the backend.
function asItems(data: unknown): HourlyPayload[] {
  return (Array.isArray(data) ? data : [data]) as HourlyPayload[]
}

export interface FetchWeatherOptions {
  /**
   * The end a cached answer may stop at and still be taken, where the fetch
   * reaches past what the caller has to have (`HOURS_AHEAD`): hours in hand are
   * never bought again for the ones after them (record 0471).
   */
  enoughEndMs?: number
  signal?: AbortSignal
  onProgress?: (processed: number, total: number) => void
  // The pacer, a minutely resume or an outage retry is about to sleep this
  // many seconds, and why (`PaceReason`).
  onPace?: (seconds: number, reason?: PaceReason) => void
  // Which model answers. Named on every FORECAST request rather than defaulted
  // here: omitting `models=` there takes Open-Meteo's `best_match` blend, which
  // chooses per location and never reports its choice, so two adjacent peaks in
  // one response could come from two different models with nothing saying so.
  // An archive window ignores this and sends no `models=` at all (#123), for the
  // reason given at the fetch below.
  model: string
  /**
   * Injectable clock, so a test can pin which side of the archive boundary a
   * window falls on. The boundary is the only thing here that reads the clock.
   */
  nowMs?: number
  /**
   * Where this deployment puts the archive boundary, from `/api/capabilities`.
   * Omitted means the compiled fallback, which is what the app runs on before
   * that fetch answers (#393).
   */
  windowLimits?: WindowLimits
  /**
   * For EVERY coordinate in the fetch carrying no `elevation_ft` of its own,
   * adjust wind and temperature to the TERRAIN elevation Open-Meteo reports
   * for the coordinate (its ~90 m DEM, on every response) instead of falling
   * back to the 10 m wind and the 2 m temperature. The forecast grid's option
   * (#288 review): its lattice points are not destinations, but each stands on
   * real ground, and painting a volcano's flank with valley-calm wind under a
   * red summit marker was the confusion this resolves. A fetch of destinations
   * decides the same thing per place instead, through `terrainFallback` on
   * each coordinate (#545), because a peak and a lake with no elevation want
   * opposite answers. A coordinate WITH `elevation_ft` keeps it either way,
   * because a destination's claimed height beats the DEM's cell. Nothing
   * writes the terrain height back onto a row: the table's Elevation column
   * stays what OSM or the caller said.
   */
  terrainElevation?: boolean
  /**
   * Each coordinate's raw column as it lands, before it is reduced (#673):
   * the joined Open-Meteo payload, by the coordinate's index in
   * `destinations`. A caller keeps it to reduce the same answer again later,
   * at an elevation a lookup has not returned yet (`reduceWeather`), because
   * Open-Meteo is never sent an elevation and the reduce is the only thing
   * that reads one.
   *
   * While this is set, a coordinate with no `elevation_ft` skips the cache
   * read, so its column is always in hand: the cache holds reduced rows under
   * the elevation they were reduced at, and a hit there would have nothing to
   * reduce again (0101). `awaitsHeight` narrows which of them do.
   */
  onColumn?: (index: number, column: HourlyPayload) => void
  /**
   * Whether a lookup may still place this coordinate, by index. Omitted, every
   * one with no elevation counts. A lake or a trailhead often has none and
   * never will, and fetching it again for a column nothing will reduce would
   * spend quota on every shorter window (record 0471).
   */
  awaitsHeight?: (index: number) => boolean
  /**
   * The run this fetch belongs to, whose outage window and hedges it spends
   * (record 0345). An analysis hands the same one to its weather, cloud and
   * air-quality fetches; omitted, the fetch is a run of its own.
   */
  run?: RunBudget
}

// ── Asking the sources (record 0345) ───────────────────────────────────────

/** Everything one request needs to be asked of every source that can answer it. */
interface Ask {
  endpoint: Endpoint
  params: Record<string, string>
  signal: AbortSignal | undefined
  // The pacer a paced source books on, and what this request costs there.
  budget: WeightedBudget
  weight: number
  // How many places the request carries, which scales the hedge's delay.
  locations: number
  run: RunBudget
  onPace?: (seconds: number, reason?: PaceReason) => void
  // Air quality: each source is asked once, with no second copy and no
  // outage window, because the column is best-effort and the ranked table
  // waits for it.
  bestEffort?: boolean
}

// A failure the same host a moment later, or another source now, might
// answer: the request hung, found no host, or met a 5xx. A refusal for quota
// is not one of these, because waiting a few seconds cannot refill a quota.
function isOutage(e: unknown): boolean {
  return (
    e instanceof OpenMeteoTimeout ||
    e instanceof OpenMeteoUnreachable ||
    (e instanceof OpenMeteoHttpError && e.status >= 500)
  )
}

// A failure the NEXT source might answer: an outage, or a quota refusal, since
// a mirror has none and the public hosts count each visitor's apart. A cancel,
// a regional model with no coverage here, an unreadable body and any other 4xx
// are not: every source would say the same, so asking another only spends.
function failsOver(e: unknown): boolean {
  return isOutage(e) || e instanceof OpenMeteoRateLimited
}

// The longest a minutely 429 is waited out before the one resume, the pod's
// `_RESUME_MAX_WAIT_S`: a minutely quota refills within the minute it counts,
// so no longer wait can help it, whatever Retry-After says.
const RESUME_MAX_WAIT_S = 60

// The shortest deadline an ask inside the outage window gets, so the last one
// before the window closes is still long enough for a typical batch.
const OUTAGE_ASK_FLOOR_MS = 5_000

/**
 * One request, asked of the sources until one answers.
 *
 * Each source that can answer the endpoint is asked in `chainFor`'s order,
 * paying the pacer first when it is paced. A request still out after
 * `hedgeDelayMs` gets a second copy, to the next source or to the same host
 * when it is the only one (`hedged`). An outage is asked of the same source
 * once more at once unless a second copy already was (#545: the measured
 * outliers were cold batches, which a second ask may find warm), and then
 * the next source is asked. When every source has failed the same way, the
 * run's one outage window is spent asking again (`outlast`), and only then
 * does the request fail.
 */
async function askSources(ask: Ask): Promise<unknown> {
  const chain = chainFor(ask.endpoint)
  if (chain.length === 0) throw new OpenMeteoUnreachable(UNREACHABLE_MESSAGE)
  let last: unknown = null
  for (let i = 0; i < chain.length; i++) {
    const final = i === chain.length - 1
    try {
      return await askLeg(chain[i], final ? chain[i] : chain[i + 1], final, ask)
    } catch (e) {
      if (isAbort(e) || !failsOver(e)) throw e
      last = e
    }
  }
  if (ask.bestEffort || !isOutage(last)) throw last
  return await outlast(ask, last)
}

async function askLeg(leg: Leg, alt: Leg, final: boolean, ask: Ask): Promise<unknown> {
  if (leg.source.paced) await ask.budget.acquire(ask.weight, ask.signal, ask.onPace)
  const sent = { hedge: false }
  try {
    return await hedged(leg, alt, ask, sent)
  } catch (e) {
    if (isAbort(e) || ask.bestEffort) throw e
    // No second charge: a request that hung or failed was not answered, and
    // the pacer already charged this batch.
    if (isOutage(e) && !sent.hedge) return await hedged(leg, alt, ask, sent)
    // A minutely 429 from the last source left is waited out once, because
    // that quota refills within the minute. It pays its weight again before it
    // asks (#581), as the pod's does: the provider bills the repeated request
    // like any other. With a source still to ask, that source is asked now
    // instead, which is what a mirror is for.
    if (final && e instanceof OpenMeteoRateLimited && e.scope === 'minutely') {
      const waitS = Math.min(e.retryAfterS, RESUME_MAX_WAIT_S)
      ask.onPace?.(waitS, 'quota')
      await abortableSleep(waitS * 1000, ask.signal)
      if (leg.source.paced) await ask.budget.acquire(ask.weight, ask.signal, ask.onPace)
      return await attempt(leg, ask, ask.signal)
    }
    throw e
  }
}

/**
 * One ask of `leg`, with a second copy to `alt` if the first is still out
 * after the host's hedge delay, and the first answer wins: the other is
 * aborted. The copy goes only when the run has a hedge left, `alt`'s host has
 * its spare slot free and a paced `alt` can book its weight at once, so a
 * hedge never queues and never spends quota the pacer would have made it
 * wait for. The ask fails only when every copy sent has failed; a first copy
 * that fails before the hedge is due fails it at once, because a fast failure
 * is the retry's to handle, not the hedge's.
 */
function hedged(leg: Leg, alt: Leg, ask: Ask, sent: { hedge: boolean }): Promise<unknown> {
  if (ask.bestEffort) return attempt(leg, ask, ask.signal)
  const outer = ask.signal
  if (outer?.aborted) return Promise.reject(abortError())
  return new Promise((resolve, reject) => {
    const copies: AbortController[] = [new AbortController()]
    let out = 1
    let done = false
    let firstError: unknown = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const finish = (settle: () => void) => {
      if (done) return
      done = true
      clearTimeout(timer)
      outer?.removeEventListener('abort', onAbort)
      for (const c of copies) c.abort()
      settle()
    }
    function onAbort() {
      finish(() => reject(abortError()))
    }
    outer?.addEventListener('abort', onAbort, { once: true })
    const lose = (e: unknown) => {
      if (done) return
      if (firstError === null) firstError = e
      out--
      if (out === 0) finish(() => reject(firstError))
    }
    const win = (v: unknown) => finish(() => resolve(v))
    const startHedge = () => {
      if (done || !ask.run.hasHedge()) return
      const slots = slotsFor(alt.url)
      if (alt.source.paced && !ask.budget.tryAcquire(ask.weight)) return
      if (!slots.takeSpare()) return
      ask.run.takeHedge()
      sent.hedge = true
      const copy = new AbortController()
      copies.push(copy)
      out++
      attempt(alt, ask, copy.signal, { spare: true }).then(win, lose)
    }
    attempt(leg, ask, copies[0].signal, {
      // The clock starts when the first copy reaches the wire; a concurrency
      // retry inside `getJson` reaches it again, and must not start a second.
      onWire: () => {
        if (timer === undefined) timer = setTimeout(startHedge, hedgeDelayMs(leg.url, ask.locations))
      },
    }).then(win, (e) => {
      if (sent.hedge) lose(e)
      else finish(() => reject(e))
    })
  })
}

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError')
}

/**
 * One HTTP ask of one leg, counted by its host's breaker and timed for its
 * hedge. A `spare` ask already holds its host's spare slot (`hedged` took it
 * so it could decide at once), so it goes straight to the wire and releases
 * the slot when it ends.
 */
async function attempt(
  leg: Leg,
  ask: Ask,
  signal: AbortSignal | undefined,
  { deadlineMs = REQUEST_DEADLINE_MS, spare = false, onWire }: WireOptions & { spare?: boolean } = {},
): Promise<unknown> {
  let started = performance.now()
  const wired = () => {
    started = performance.now()
    onWire?.()
  }
  try {
    let data: unknown
    if (spare) {
      try {
        data = await requestJson(leg.url, ask.params, signal, deadlineMs)
      } finally {
        slotsFor(leg.url).release()
      }
    } else {
      data = await getJson(leg.url, ask.params, signal, { deadlineMs, onWire: wired })
    }
    recordSuccess(leg.url)
    recordLatency(leg.url, performance.now() - started, ask.locations)
    return data
  } catch (e) {
    if (!isAbort(e) && failsOver(e)) recordFailure(leg.url)
    throw e
  }
}

/**
 * The run's outage window, spent asking again once every source has failed
 * (record 0345, superseding 0296's minute per batch). The waits are
 * `OUTAGE_WAITS_S`, narrated through `onPace` as an outage so the countdown
 * names no quota, and each ask goes to the next source in turn, healthiest
 * first, with a deadline no longer than the window has left. The window is
 * the run's, not the batch's: once it has closed, a run that meets another
 * outage fails at once rather than waiting again.
 */
async function outlast(ask: Ask, first: unknown): Promise<unknown> {
  let last = first
  for (let round = 0; ; round++) {
    const leftMs = ask.run.outageLeftMs()
    if (leftMs <= 0) throw last
    const waitS = Math.min(OUTAGE_WAITS_S[Math.min(round, OUTAGE_WAITS_S.length - 1)], Math.ceil(leftMs / 1000))
    ask.onPace?.(waitS, 'outage')
    await abortableSleep(waitS * 1000, ask.signal)
    const chain = chainFor(ask.endpoint)
    const leg = chain[round % chain.length]
    const deadlineMs = clamp(ask.run.outageLeftMs(), OUTAGE_ASK_FLOOR_MS, REQUEST_DEADLINE_MS)
    try {
      return await attempt(leg, ask, ask.signal, { deadlineMs })
    } catch (e) {
      if (isAbort(e) || !isOutage(e)) throw e
      last = e
    }
  }
}

/** What a reduce needs beside the window: the model, the clock and the limits. */
export type ReduceOptions = Pick<FetchWeatherOptions, 'model' | 'nowMs' | 'windowLimits' | 'terrainElevation'>

// The height a column is read at: the coordinate's own elevation, else the
// terrain height the response reports when the fetch or the place asks for
// it, else none (the 10 m wind and the 2 m temperature).
function heightOf(c: Coordinate, column: HourlyPayload, terrainElevation: boolean): number | null {
  return (
    c.elevation_ft ??
    ((terrainElevation || c.terrainFallback === true) && typeof column.elevation === 'number'
      ? column.elevation / FT_TO_M
      : null)
  )
}

/**
 * One coordinate's weather row from its raw column, cached under the
 * elevation it was read at. The fetch below reduces every batch through this,
 * and a caller that kept the column (`onColumn`) reduces it again through the
 * same function once a lookup has said where the place stands (#673): one
 * reduce, two paths, the same number either way.
 */
export function reduceWeather(
  column: HourlyPayload,
  c: Coordinate,
  startMs: number,
  endMs: number,
  { model, nowMs = Date.now(), windowLimits = FALLBACK_WINDOW_LIMITS, terrainElevation = false }: ReduceOptions,
): WeatherResult {
  const elevationFt = heightOf(c, column, terrainElevation)
  const metrics = weatherMetrics(column, startMs, endMs, elevationFt)
  let result: WeatherResult = null
  if (metrics !== null) {
    const series = weatherSeries(column, startMs, endMs, elevationFt)
    const bearings = series && windDirectionSeries(column, startMs, endMs)
    result = {
      ...metrics,
      series: series && (bearings ? { ...series, wind_dir_deg: bearings } : series),
      ...(c.elevation_ft == null && elevationFt !== null ? { terrain_ft: Math.round(elevationFt) } : {}),
    }
  }
  const source = windowSource(startMs, endMs, nowMs, windowLimits)
  cachePut(cacheKey('weather', c, startMs, endMs, model, terrainElevation, source), result ?? NO_DATA)
  return result
}

/** The cloud column's twin of `reduceWeather`, over the cloud variables. */
export function reduceCloud(
  column: HourlyPayload,
  c: Coordinate,
  startMs: number,
  endMs: number,
  { model, nowMs = Date.now(), windowLimits = FALLBACK_WINDOW_LIMITS, terrainElevation = false }: ReduceOptions,
): CloudResult {
  const elevationFt = heightOf(c, column, terrainElevation)
  const metrics = cloudMetrics(column, startMs, endMs, elevationFt)
  const result: CloudResult = metrics === null ? null : { ...metrics, series: cloudSeries(column, startMs, endMs, elevationFt) }
  const source = windowSource(startMs, endMs, nowMs, windowLimits)
  cachePut(cacheKey('cloud', c, startMs, endMs, model, terrainElevation, source), result ?? NO_DATA)
  return result
}

/**
 * A cached answer as this window's: itself when it was fetched for the same
 * window, and cut down when it was fetched for a longer one. Not cached again
 * under the shorter window, which would start its fifteen minutes over.
 */
function fromCache<T>(
  hit: CacheHit,
  startMs: number,
  endMs: number,
  narrow: (held: T | null, startMs: number, endMs: number) => T | null,
): T | null {
  if (hit.value === NO_DATA) return null
  const value = hit.value as T
  const same = hit.window.startMs === startMs && hit.window.endMs === endMs
  return same ? value : narrow(value, startMs, endMs)
}

/** Which of the forecast host's two columns a fetch asks for. */
export type ForecastPart = 'weather' | 'cloud'

/** What `fetchForecast` answers: a weather and a cloud result per destination. */
export interface ForecastFetch {
  weather: WeatherResult[]
  cloud: CloudResult[]
  /** How long ago the oldest cached answer among them was fetched, 0 with none. */
  ageMs: number
}

export interface FetchForecastOptions extends Omit<FetchWeatherOptions, 'onColumn'> {
  /**
   * Each coordinate's raw columns as they land (`FetchWeatherOptions.onColumn`),
   * one call a part: a window crossing the archive boundary joins each part's
   * hours on its own variables, so the two can be different payloads.
   */
  onColumn?: (index: number, column: HourlyPayload, part: ForecastPart) => void
  /**
   * The destinations whose answers have just landed, by index, with the
   * results at those indexes: the cache hits first, at once, then each batch
   * as it lands (record 0362). Every index is announced exactly once.
   */
  onBatch?: (at: readonly number[], weather: readonly WeatherResult[], cloud: readonly CloudResult[]) => void
}

/**
 * The batch loop behind every forecast-host fetch: cache first, then paced
 * requests for the misses, `BATCH_SIZE` places a request and at most
 * `MAX_CONCURRENT_BATCHES` in flight. Port of weather.fetch_weather_batch.
 * Any batch failure fails the whole fetch; what the failure MEANS is the
 * caller's decision, via the error class.
 *
 * `parts` says which columns each request carries. An analysis asks for both
 * in one request (record 0362): measured 2026-12-09 over 100 places and five
 * days, one request of 25 variables answered as fast as the two it replaces
 * (0.29 to 0.69 s against 0.27 to 0.52 s, warm), so a row's columns land
 * together and the host's four open requests serve half as many requests.
 * It also prices at 2.5 weighted calls a place against 2.6.
 */
async function fetchParts(
  destinations: readonly Coordinate[],
  startMs: number,
  endMs: number,
  {
    signal,
    onProgress,
    onBatch,
    onPace,
    model,
    nowMs = Date.now(),
    windowLimits = FALLBACK_WINDOW_LIMITS,
    terrainElevation = false,
    onColumn,
    awaitsHeight = () => true,
    run = new RunBudget(),
    enoughEndMs = endMs,
  }: FetchForecastOptions,
  want: Readonly<Record<ForecastPart, boolean>>,
): Promise<ForecastFetch> {
  const n = destinations.length
  const weather: WeatherResult[] = new Array(n).fill(null)
  const cloud: CloudResult[] = new Array(n).fill(null)
  if (n === 0) return { weather, cloud, ageMs: 0 }

  // Which endpoint answers, decided once for the whole fetch so the URLs, the
  // `models=` decision and the cache key cannot disagree. A window crossing the
  // archive boundary is two requests per batch, joined per location before the
  // aggregation runs; `source` is part of the cache key, so its joined series is
  // a third answer at the same coordinates rather than either half.
  const source = windowSource(startMs, endMs, nowMs, windowLimits)
  // The archive serves no pressure-level humidity: every level answers null
  // under the unit `undefined` (measured 2026-11-13, as the winds were on
  // 2026-09-13), so a window wholly in the archive has no cloud deck to read.
  // Asking anyway spent the weather budget on nulls and held the analysis on
  // `Retrieving cloud data…` for minutes on a long window (#849).
  const parts = { weather: want.weather, cloud: want.cloud && source !== 'archive' }
  const everyIndex = destinations.map((_, i) => i)
  if (!parts.weather && !parts.cloud) {
    onProgress?.(n, n)
    onBatch?.(everyIndex, weather, cloud)
    return { weather, cloud, ageMs: 0 }
  }
  const spans = fetchSpans(startMs, endMs, nowMs, windowLimits)
  const reduceOptions: ReduceOptions = { model, nowMs, windowLimits, terrainElevation }
  const variables = [...(parts.weather ? HOURLY_VARIABLES : []), ...(parts.cloud ? CLOUD_VARIABLES : [])]

  // A destination is a hit only when every part asked for is held, for this
  // window or a longer one around it (record 0471). The source stays in the
  // key, so a window is never cut from one another endpoint answered. A caller
  // keeping columns skips the cache for places whose elevation may still come,
  // so their column is always in hand (`FetchWeatherOptions.onColumn`).
  const missIdx: number[] = []
  const hitIdx: number[] = []
  let ageMs = 0
  const windows = windowsHolding(startMs, endMs, enoughEndMs)
  const find = (part: ForecastPart, c: Coordinate) =>
    cacheFind(windows, (w) => cacheKey(part, c, w.startMs, w.endMs, model, terrainElevation, source))
  destinations.forEach((c, i) => {
    const columnWanted = onColumn !== undefined && c.elevation_ft == null && awaitsHeight(i)
    const wx = parts.weather && !columnWanted ? find('weather', c) : undefined
    const cl = parts.cloud && !columnWanted ? find('cloud', c) : undefined
    if (columnWanted || (parts.weather && !wx) || (parts.cloud && !cl)) {
      missIdx.push(i)
      return
    }
    if (wx) weather[i] = fromCache(wx, startMs, endMs, narrowWeather)
    if (cl) cloud[i] = fromCache(cl, startMs, endMs, narrowCloud)
    ageMs = Math.max(ageMs, wx?.ageMs ?? 0, cl?.ageMs ?? 0)
    hitIdx.push(i)
  })
  let processed = hitIdx.length
  if (processed > 0) {
    onProgress?.(processed, n)
    onBatch?.(hitIdx, hitIdx.map((i) => weather[i]), hitIdx.map((i) => cloud[i]))
  }
  if (missIdx.length === 0) return { weather, cloud, ageMs }

  const chunks = chunked(missIdx, BATCH_SIZE)
  const tasks = chunks.map((at) => async (): Promise<void> => {
    const chunk = at.map((i) => destinations[i])
    const perSpan: HourlyPayload[][] = []
    for (const span of spans) {
      // One booking per SPAN, each priced on its own hours: two requests are
      // two answers, so a spanning window spends twice, and pricing it on the
      // whole window would bill the archive half's months for the forecast
      // half too. `askSources` books it on each paced source it asks. The
      // variable count is read off the lists rather than written again,
      // because the request and its price must move together, and the model
      // count is spelled here because this is where `models=` is built: a
      // request naming more than one model returns a series per model and
      // costs that multiple. The cloud variables spend the WEATHER budget,
      // because Open-Meteo meters per host (measured 2026-10-21, record 0203).
      const data = await askSources({
        endpoint: span.archive ? 'archive' : 'forecast',
        params: {
          ...coordParams(chunk),
          // The model is named on the forecast endpoint and NEVER on the archive.
          // The archive's default is a reanalysis — one dataset at every location,
          // so nothing varies row to row the way `best_match` would — and it
          // accepts an unknown `models=` with a 200 and plausible data (measured
          // 2026-09-12), so forwarding the picker's model there would be answered
          // silently by something else.
          ...(span.archive ? {} : { models: model }),
          hourly: variables.join(','),
          // Whole seconds rather than ISO text. See `parseTs` for the
          // measurement and for why the string arm stays.
          timeformat: 'unixtime',
          // Humidity has one unit, so these change nothing about the cloud
          // variables and are sent only with the weather's.
          ...(parts.weather
            ? { temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch' }
            : {}),
          start_hour: utcHour(span.startMs),
          end_hour: utcHour(span.endMs),
          timezone: 'UTC',
        },
        signal,
        budget: weatherBudget,
        weight: callWeight(chunk.length, span.startMs, span.endMs, variables.length, 1),
        locations: chunk.length,
        run,
        onPace,
      })
      const items = asItems(data)
      if (items.length !== chunk.length) {
        // The counts go to the console because they are the only instrument
        // anyone has for a fault that reproduces in the wild, and they stay
        // off screen because a reader cannot act on them. The batch is
        // unusable either way: the rows no longer line up with the
        // coordinates that asked for them.
        console.warn(
          `[bluebird-forecast] Open-Meteo returned ${items.length} results for ${chunk.length} locations`,
        )
        throw new OpenMeteoBadBody(BAD_BODY_MESSAGE)
      }
      perSpan.push(items)
    }
    chunk.forEach((c, j) => {
      const i = at[j]
      const answers = perSpan.map((items) => items[j])
      if (parts.weather) {
        const column = joinHours(answers)
        onColumn?.(i, column, 'weather')
        weather[i] = reduceWeather(column, c, startMs, endMs, reduceOptions)
      }
      if (parts.cloud) {
        const column = joinHours(answers, CLOUD_VARIABLES)
        onColumn?.(i, column, 'cloud')
        cloud[i] = reduceCloud(column, c, startMs, endMs, reduceOptions)
      }
    })
    processed += chunk.length
    onProgress?.(processed, n)
    onBatch?.(at, at.map((i) => weather[i]), at.map((i) => cloud[i]))
  })

  await pooled(tasks, MAX_CONCURRENT_BATCHES, signal)
  return { weather, cloud, ageMs }
}

/**
 * An analysis's forecasts: the weather and the cloud column for every
 * destination, both in one request a batch (record 0362), so a row's two
 * columns land together.
 */
export function fetchForecast(
  destinations: readonly Coordinate[],
  startMs: number,
  endMs: number,
  options: FetchForecastOptions,
): Promise<ForecastFetch> {
  return fetchParts(destinations, startMs, endMs, options, { weather: true, cloud: true })
}

/** The weather alone, for the forecast grid and the compared models, which read no cloud from it. */
export async function fetchWeather(
  destinations: readonly Coordinate[],
  startMs: number,
  endMs: number,
  { onColumn, ...options }: FetchWeatherOptions,
): Promise<WeatherResult[]> {
  const parts = await fetchParts(
    destinations,
    startMs,
    endMs,
    { ...options, onColumn: onColumn && ((i, column) => onColumn(i, column)) },
    { weather: true, cloud: false },
  )
  return parts.weather
}

export type FetchCloudOptions = Pick<
  FetchWeatherOptions,
  'signal' | 'onPace' | 'model' | 'nowMs' | 'windowLimits' | 'terrainElevation' | 'onColumn' | 'onProgress' | 'run'
>

/**
 * The cloud column alone (#117, #670), for the forecast grid, which asks it
 * apart from the weather. An analysis asks both at once (`fetchForecast`).
 * A window wholly in the archive asks nothing and answers nulls.
 */
export async function fetchCloud(
  destinations: readonly Coordinate[],
  startMs: number,
  endMs: number,
  { onColumn, ...options }: FetchCloudOptions,
): Promise<CloudResult[]> {
  const parts = await fetchParts(
    destinations,
    startMs,
    endMs,
    { ...options, onColumn: onColumn && ((i, column) => onColumn(i, column)) },
    { weather: false, cloud: true },
  )
  return parts.cloud
}

export interface FetchAqiOptions {
  /** As `FetchWeatherOptions.enoughEndMs`. */
  enoughEndMs?: number
  signal?: AbortSignal
  // The air-quality pacer is about to sleep this many seconds. The analysis
  // awaits air quality before it ranks, so a wait nobody announces is a
  // progress bar standing still at the end (#545).
  onPace?: (seconds: number) => void
  // Injectable so tests can pin the horizon clamp.
  nowMs?: number
  // How far ahead air quality reaches, from /api/capabilities. Omitted means
  // the compiled fallback, which is the pre-fetch state (#393).
  aqiForecastDays?: number
  // The run whose budget this fetch shares (record 0345). Air quality spends
  // none of it, asking each source once, and takes it only so every fetch of
  // an analysis is handed the same thing.
  run?: RunBudget
  /**
   * The destinations whose air quality has just settled, by index, with their
   * results and whether each is a failure: the cache hits at once, then each
   * batch as it lands (record 0362). Every index is announced exactly once.
   */
  onBatch?: (at: readonly number[], results: readonly AqiResult[], failed: readonly boolean[]) => void
}

/**
 * What `fetchAqi` answers: a result per location, and whether that location's
 * null is a FAILURE (its batch errored, miscounted, or was skipped behind a
 * rate limit) rather than an answer. A successful null (no data there, or a
 * window past the horizon) is `false`, so a re-analysis that reuses held rows
 * asks again only for the ones that failed (#580).
 */
/**
 * The hours an air-quality request asks for, or null when the window lies
 * wholly past the CAMS horizon and nothing is asked. One spelling for the
 * fetch and for what an analysis is priced at before it runs
 * (`analysisSpend.ts`, #803), so the two cannot price different hours.
 *
 * The cap ends at 23:00 on the day the horizon names, which is where the
 * whole-day request this replaced already ended, so the clamp keeps its old
 * reach exactly. Both bounds are ISO hour strings, so the lexical comparison
 * orders them the same way the dates did. `reqEndMs` is what the request is
 * priced on, as the backend prices it: a 16-day window asks air quality for
 * its first few days only, so pricing all sixteen books 16/14 of what the
 * request costs (#581).
 */
export function aqiSpan(
  startMs: number,
  endMs: number,
  nowMs: number,
  aqiForecastDays: number = FALLBACK_AQI_FORECAST_DAYS,
): { reqStart: string; reqEnd: string; reqEndMs: number } | null {
  const endCap = `${utcDayKey(nowMs + aqiForecastDays * DAY_MS)}T23:00`
  const reqStart = utcHour(startMs)
  const reqEnd = utcHour(endMs) < endCap ? utcHour(endMs) : endCap
  if (reqStart > reqEnd) return null
  return { reqStart, reqEnd, reqEndMs: Math.min(endMs, Date.parse(`${endCap}:00Z`)) }
}

export interface AqiFetch {
  results: AqiResult[]
  failed: boolean[]
  /** How long ago the oldest cached answer among them was fetched, 0 with none. */
  ageMs: number
}

// Port of air_quality.fetch_aqi_batch: best-effort by design. Any failure —
// network, HTTP, a miscounted response — degrades to nulls and never throws
// (an AbortError still propagates so cancel works). The nulls a failure left
// are flagged in `failed`, because a null alone cannot say which kind it is. The first rate limit or timeout
// short-circuits every remaining batch: once the AQI quota is spent, more
// requests only burn budget to learn the same thing (the incident's zombie
// AQI batches drained the next minute's budget exactly that way). AQI never
// waits out a minutely limit either — it is supplementary, and delaying the
// ranked results a minute for a display column would invert its priority.
export async function fetchAqi(
  destinations: readonly Coordinate[],
  startMs: number,
  endMs: number,
  {
    signal,
    onPace,
    nowMs = Date.now(),
    aqiForecastDays = FALLBACK_AQI_FORECAST_DAYS,
    run = new RunBudget(),
    onBatch,
    enoughEndMs = endMs,
  }: FetchAqiOptions = {},
): Promise<AqiFetch> {
  if (destinations.length === 0) return { results: [], failed: [], ageMs: 0 }

  const span = aqiSpan(startMs, endMs, nowMs, aqiForecastDays)
  if (span === null) {
    const none = { results: destinations.map(() => null), failed: destinations.map(() => false), ageMs: 0 }
    onBatch?.(destinations.map((_, i) => i), none.results, none.failed)
    return none
  }
  const { reqStart, reqEnd, reqEndMs } = span

  const results: AqiResult[] = new Array(destinations.length).fill(null)
  const failed: boolean[] = new Array(destinations.length).fill(false)
  const missIdx: number[] = []
  const hitIdx: number[] = []
  let ageMs = 0
  const windows = windowsHolding(startMs, endMs, enoughEndMs)
  destinations.forEach((c, i) => {
    const hit = cacheFind(windows, (w) => cacheKey('aqi', c, w.startMs, w.endMs))
    if (hit === undefined) missIdx.push(i)
    else {
      results[i] = fromCache(hit, startMs, endMs, narrowAqi)
      ageMs = Math.max(ageMs, hit.ageMs)
      hitIdx.push(i)
    }
  })
  if (hitIdx.length > 0) onBatch?.(hitIdx, hitIdx.map((i) => results[i]), hitIdx.map(() => false))
  const misses = missIdx.map((i) => destinations[i])
  if (misses.length === 0) return { results, failed, ageMs }

  // Set by the first rate limit or timeout, after which no batch is asked.
  let stopped = false
  const chunks = chunked(misses, BATCH_SIZE)
  const tasks = chunks.map((chunk, chunkIndex) => async (): Promise<{
    rows: AqiResult[]
    cacheable: boolean
  }> => {
    const settle = (out: { rows: AqiResult[]; cacheable: boolean }) => {
      const at = chunk.map((_, k) => missIdx[chunkIndex * BATCH_SIZE + k])
      onBatch?.(at, out.rows, out.rows.map(() => !out.cacheable))
      return out
    }
    if (stopped) return settle({ rows: chunk.map(() => null), cacheable: false })
    try {
      const data = await askSources({
        endpoint: 'air_quality',
        params: {
          ...coordParams(chunk),
          hourly: 'us_aqi',
          timeformat: 'unixtime',
          start_hour: reqStart,
          end_hour: reqEnd,
          timezone: 'UTC',
        },
        signal,
        budget: aqiBudget,
        weight: callWeight(chunk.length, startMs, reqEndMs, 1),
        locations: chunk.length,
        run,
        onPace,
        bestEffort: true,
      })
      const items = asItems(data)
      if (items.length !== chunk.length) {
        return settle({ rows: chunk.map(() => null), cacheable: false })
      }
      return settle({
        rows: items.map((item): AqiResult => {
          const metrics = aqiMetrics(item, startMs, endMs)
          if (metrics === null) return null
          return { ...metrics, series: aqiSeries(item, startMs, endMs) }
        }),
        cacheable: true,
      })
    } catch (e) {
      if (isAbort(e)) throw e
      // A timeout stops the column too (record 0345): every source has just
      // taken the whole deadline over this batch, so the next batches would
      // most likely each hold the finished table as long again for a column
      // the ranking can do without.
      if (e instanceof OpenMeteoRateLimited || e instanceof OpenMeteoTimeout) stopped = true
      return settle({ rows: chunk.map(() => null), cacheable: false })
    }
  })

  const perChunk = await pooled(tasks, MAX_CONCURRENT_BATCHES, signal)
  let offset = 0
  for (const { rows, cacheable } of perChunk) {
    rows.forEach((r, k) => {
      const missPosition = offset + k
      // Only real answers are cached; a failed or skipped chunk's nulls mean
      // "unknown", and freezing an outage into the TTL would hide AQI for 15
      // minutes after the quota recovers.
      if (cacheable) {
        cachePut(cacheKey('aqi', misses[missPosition], startMs, endMs), r ?? NO_DATA)
      }
      results[missIdx[missPosition]] = r
      failed[missIdx[missPosition]] = !cacheable
    })
    offset += rows.length
  }
  return { results, failed, ageMs }
}
