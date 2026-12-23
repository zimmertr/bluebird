// The browser-side analysis pipeline (#170): everything POST /api/analyze
// does after discovery, ported so the SPA can attach forecasts itself via
// openMeteo.ts. Each helper is a deliberate port of its counterpart in the
// backend's services/ranking.py (_aligned_aqi, _assemble, _sort_key,
// _cap_detail), or services/candidates.py for _custom_dicts — behavior
// changes happen there first and get mirrored here, with the align cases
// pinned by the shared weather_vectors.json.
//
// _merge_custom has no port here. Custom rows are now resolved server-side
// on the way in (issue #207), and the same trip returns them already merged
// with whatever discovery found, so a second union in the browser would only
// be a chance for the two to disagree.

import type { PaceReason } from '../pacing'
import {
  AnalyzeRequest,
  AnalyzeResponse,
  CustomDestination,
  DestinationResult,
  DestinationsRequest,
  DestinationsResponse,
  DiscoveredDestination,
  DiscoveryType,
  GeoPolygon,
  HourlySeries,
} from '../../types'
import { AQI_TAIL_MESSAGE, ELEVATION_MESSAGE } from './analyzeOverlay'
import { postDestinations } from '../apiFetch'
import { fetchSnowDepth, type LateSnow, withSnowDepth } from '../snowHistory'
import { type Place, placeType } from '../geocode'
import { geoKey } from '../points'
import { PRESET_LIST_KIND } from '../presetLists'
import type { ListedRow } from '../customList'
import { narrowAqi, narrowCloud, narrowWeather } from '../forecastNarrow'
import { fetchEndMs } from './hoursAhead'
import type { WindowLimits } from '../forecastWindow'
import { addCalls, airCalls, modelCalls, spendOver } from './analysisSpend'
import {
  AqiResult,
  CloudResult,
  Coordinate,
  WeatherResult,
  fetchAqi,
  fetchForecast,
  reduceCloud,
  reduceWeather,
  terrainFallbackFor,
} from '../openMeteo'
import type { CloudSeries, HourlyPayload } from '../openMeteoAggregate'
import { RunBudget } from '../openMeteoSources'
import { nullsLast } from '../sortResults'

// The forecast bounds live in constraints.ts. They are re-exported here because
// present.ts, the panel and the URL codec read them by this module's name.
export {
  NO_CONSTRAINTS,
  constraintsFromRequest,
  filterConstraints,
  hasConstraints,
  type Constraints,
} from '../constraints'

// Mirror of MAX_ANALYZE_PEAKS in backend/app/limits.py — keep them in sync
// (the MAX_POLYGON_AREA_KM2 precedent). The server enforces it on
// /api/destinations and /api/analyze; this copy covers the analyses that
// never touch the server at all (custom CSV / pins refresh) and is the
// fallback when /api/capabilities has not answered yet.
export const MAX_ANALYZE_DESTINATIONS = 1_500

const NOUNS: Record<string, string> = {
  peak: 'peak',
  trailhead: 'trailhead',
  lake: 'lake',
  crag: 'crag',
  custom: 'destination',
}

export function analysisNoun(request: AnalyzeRequest): string {
  return discoveryNoun(request.destination_types, (request.custom_destinations?.length ?? 0) > 0)
}

/**
 * `analysisNoun`'s rule from the panel's own inputs, before any request is
 * built: the Analyze gate's over-cap line counts the same field and must name
 * it the same way (#803).
 */
export function discoveryNoun(types: readonly string[], hasCustom: boolean): string {
  // Port of _noun: a specific noun only when the set holds exactly one
  // kind, because "1,842 peaks" beats "1,842 destinations"; anything mixed
  // merges rather than listing types, since a refusal is read for its
  // remedy and an inventory buries that.
  const kinds = new Set(types)
  if (hasCustom || kinds.size !== 1) return 'destination'
  return NOUNS[[...kinds][0]] ?? 'destination'
}

// Port of _cap_detail: the over-cap refusal states what is wrong, and
// nothing else. It used to advise the remedies in play and quote the
// computed elevation floor; TJ removed both (2026-08-22, #253's PR), and the
// server's copy dropped them in the same change. The one number on screen
// grouped in en-US rather than the reader's locale (`grouped`), because the
// sentence mirrors the server's `f'{n:,}'` (mirror row 18) and the two must
// read alike.
export function capDetail(
  count: number,
  noun: string,
  cap: number = MAX_ANALYZE_DESTINATIONS,
): string {
  return (
    `This search covers ${count.toLocaleString('en-US')} ${noun}s. The ` +
    `analysis limit is ${cap.toLocaleString('en-US')} destinations.`
  )
}

/**
 * The spend veto's sentence (#803): an analysis whose weighted Open-Meteo
 * calls are past the hourly quota. Grouped in `en-US` beside `capDetail`, the
 * other refusal that quotes a count against a limit, so the two read alike.
 */
export function spendDetail(needed: number, limit: number): string {
  return (
    `This analysis needs ${needed.toLocaleString('en-US')} Open-Meteo calls. ` +
    `The hourly limit is ${limit.toLocaleString('en-US')}.`
  )
}

// Port of _truncate_top_elevation: the explicit opt-in cut. Unknown
// elevations are dropped first (they cannot claim to be among the highest);
// never called without the user's election.
export function truncateTopElevation<T extends { elevation_ft: number | null }>(
  destinations: readonly T[],
  cap: number,
): T[] {
  return destinations
    .filter((d) => d.elevation_ft != null)
    .sort((a, b) => (b.elevation_ft as number) - (a.elevation_ft as number))
    .slice(0, cap)
}

// Thrown for an over-limit set, by the client-only paths and by the server's
// structured 400 alike. The type is the signal: it routes the message to the
// refusal box rather than the error box, because a deterministic refusal
// retried verbatim can only repeat itself. The remedies ride in the message
// prose (`capDetail`); the server's structured remedy fields stay on the API
// for direct callers, and the SPA reads none of them.
export class AnalysisRefusalError extends Error {}

// Port of _custom_dicts: a caller row in the same shape discovery produces.
export function customRows(custom: readonly CustomDestination[]): DiscoveredDestination[] {
  return custom.map((c) => ({
    name: c.name,
    type: 'custom',
    latitude: c.latitude,
    longitude: c.longitude,
    elevation_ft: c.elevation_ft ?? null,
    osm_id: null,
  }))
}

/** What the custom-only path gets back: the rows, and whether the lookup finished. */
export interface ResolvedCustom {
  destinations: DiscoveredDestination[]
  // Whether the pod's elevation lookup finished (#673): false when it gave up
  // or the call failed, so a null elevation says nothing and the row may be
  // asked about again; true when every null is a genuine no-peak-here.
  lookupComplete: boolean
}

// The custom-only analysis path's one server call, and what it asks for.
//
// What a coordinate pair cannot carry and only the pod can answer: what OSM
// knows about this point, which is the only way a pasted CSV row can learn its
// elevation (issue #207).
//
// **Every list makes the call**, a list whose rows already know their
// elevations included. The skip such a list once took was lifted for today's
// snow depth (#449); that column left the app in #678 and the skip was not put
// back with it: with no lookup asked for, the call answers the rows as sent in
// milliseconds, and the pod still merges the list as it does every union.
//
// Deliberately a nicety rather than a dependency, exactly as before. The
// destination cap runs client-side already, so nothing here is load bearing,
// and every failure path returns the rows unresolved. An abort is
// the exception: that is the user's own doing and has to propagate rather than
// masquerade as a resolved-nothing result.
//
// `lookup` is whether the pod may ask the map server about a row sent without
// an elevation (#673). The paste-time lookup says yes, because asking is its
// job; an analysis says no, because it only reads what that lookup learned,
// so its one call answers in milliseconds and takes no discovery slot. The
// one analysis that says yes is an over-cap list keeping its highest, which
// cannot choose without every elevation.
export async function resolveCustomOnly(
  custom: readonly CustomDestination[],
  signal?: AbortSignal,
  lookup = true,
): Promise<ResolvedCustom> {
  const rows = customRows(custom)
  if (!rows.length) return { destinations: rows, lookupComplete: true }
  const resolveRequest: DestinationsRequest = {
    destination_types: [],
    custom_destinations: [...custom],
    elevation_lookup: lookup,
  }
  const unresolved: ResolvedCustom = { destinations: rows, lookupComplete: false }
  try {
    const res = await postDestinations(resolveRequest, signal)
    if (!res.ok) return unresolved
    const body = (await res.json()) as DestinationsResponse
    // A short answer means the server dropped rows this path never asked it
    // to drop, so trust the list we already hold over a surprising one.
    return body.destinations?.length === rows.length
      ? { destinations: body.destinations, lookupComplete: body.elevation_lookup_complete ?? true }
      : unresolved
  } catch (err) {
    if (signal?.aborted) throw err
    return unresolved
  }
}


// Port of _aligned_aqi: AQI values on the weather grid, null where absent
// (the AQI horizon is ~5 days against weather's ~16).
export function alignAqi(
  timesMs: readonly number[],
  aqiSeries: { times: number[]; aqi: (number | null)[] } | null,
): (number | null)[] {
  if (!aqiSeries) return timesMs.map(() => null)
  const lookup = new Map<number, number | null>()
  aqiSeries.times.forEach((t, i) => lookup.set(t, aqiSeries.aqi[i] ?? null))
  return timesMs.map((t) => lookup.get(t) ?? null)
}

// Port of _aligned_cloud: the cloud series onto the weather grid by stamp, or
// no arrays at all when the cloud column was never fetched for the row.
export function alignCloud(
  timesMs: readonly number[],
  cloudSeries: CloudSeries | null,
  key: 'cloud_deck_ft' | 'cloud_top_ft' = 'cloud_deck_ft',
): (number | null)[] | null {
  const column = cloudSeries?.[key]
  if (!cloudSeries || !column) return null
  const lookup = new Map<number, number | null>()
  cloudSeries.times.forEach((t, i) => lookup.set(t, column[i] ?? null))
  return timesMs.map((t) => lookup.get(t) ?? null)
}

/** The two cloud columns of a row's series, each present only when aligned. */
function cloudColumns(
  timesMs: readonly number[],
  cloudSeries: CloudSeries | null,
): Pick<HourlySeries, 'cloud_deck_ft' | 'cloud_top_ft'> {
  const deck = alignCloud(timesMs, cloudSeries)
  const top = alignCloud(timesMs, cloudSeries, 'cloud_top_ft')
  return {
    ...(deck !== null ? { cloud_deck_ft: deck } : {}),
    ...(top !== null ? { cloud_top_ft: top } : {}),
  }
}

/** A row's cloud aggregates and hourly arrays, or their absence. */
function cloudFields(
  cloud: CloudResult,
): Pick<DestinationResult, 'cloud_deck_min_ft' | 'cloud_deck_avg_ft' | 'cloud_deck_max_ft'> {
  return {
    cloud_deck_min_ft: cloud?.cloud_deck_min_ft ?? null,
    cloud_deck_avg_ft: cloud?.cloud_deck_avg_ft ?? null,
    cloud_deck_max_ft: cloud?.cloud_deck_max_ft ?? null,
  }
}

/**
 * The same row with its cloud answer laid over it, or with none: a held row
 * reduced again from its kept column once the lookup places it (`placeRows`).
 * The row's own cloud fields are replaced rather than kept under the answer,
 * so a reduce that answered nothing leaves no stale series behind.
 */
export function withCloud(
  row: DestinationResult,
  cloud: CloudResult,
  times: readonly number[],
): DestinationResult {
  const next: DestinationResult = { ...row, ...cloudFields(cloud) }
  if (row.series) {
    const { cloud_deck_ft: _d, cloud_top_ft: _t, ...rest } = row.series
    next.series = { ...rest, ...cloudColumns(times, cloud?.series ?? null) }
  }
  return next
}

/**
 * The same row with a fresh air-quality answer laid over it: the three
 * aggregates and the hourly column on the report's grid. For a held row whose
 * air quality failed the first time and was asked again (#580).
 */
function withAqi(row: DestinationResult, aqi: AqiResult, times: readonly number[]): DestinationResult {
  return {
    ...row,
    aqi_avg: aqi?.aqi_avg ?? null,
    aqi_min: aqi?.aqi_min ?? null,
    aqi_max: aqi?.aqi_max ?? null,
    series: row.series ? { ...row.series, aqi: alignAqi(times, aqi?.series ?? null) } : row.series,
  }
}

/** `withAqi` for the hours after a report of one hour. */
function withAqiAhead(row: DestinationResult, aqi: AqiResult): DestinationResult {
  if (!row.ahead) return row
  const { times, series } = row.ahead
  return { ...row, ahead: { times, series: { ...series, aqi: alignAqi(times, aqi?.series ?? null) } } }
}

// Port of _canonical_times: the shared hourly grid is identical across
// destinations for one window, so the first row carrying a series defines it.
export function canonicalTimes(wxList: readonly WeatherResult[]): number[] {
  for (const wx of wxList) {
    if (wx?.series) return wx.series.times
  }
  return []
}

// Port of _sort_key: nullable AQI keys sort after every real value in either
// direction, so a null never wins a ranking. Ties compare equal, and JS sort
// is spec-stable, matching Python's.
export function rankComparator(
  field: keyof DestinationResult,
  desc: boolean,
): (a: DestinationResult, b: DestinationResult) => number {
  return (a, b) => {
    const av = a[field] as number | null | undefined
    const bv = b[field] as number | null | undefined
    const aNull = av == null
    const bNull = bv == null
    if (aNull || bNull) return nullsLast(aNull, bNull)
    const ka = desc ? -av : av
    const kb = desc ? -bv : bv
    return ka < kb ? -1 : ka > kb ? 1 : 0
  }
}

// Port of _assemble: zip candidates with their weather + AQI, baking the
// hourly series (AQI aligned onto the weather grid) into each row. Rows
// whose weather came back null are dropped.
export function assemble(
  destinations: readonly DiscoveredDestination[],
  wxList: readonly WeatherResult[],
  aqiList: readonly AqiResult[],
  cloudList: readonly CloudResult[] | null = null,
): { results: DestinationResult[]; times: number[] } {
  const times = canonicalTimes(wxList)
  const results: DestinationResult[] = []
  for (let i = 0; i < destinations.length; i++) {
    const dest = destinations[i]
    const wx = wxList[i]
    if (!wx) continue
    const aqi = aqiList[i] ?? null
    const cloud = cloudList?.[i] ?? null
    const { series: wxSeries, ...aggregates } = wx
    let series: HourlySeries | null = null
    if (wxSeries) {
      series = {
        precip_in: wxSeries.precip_in,
        temp_f: wxSeries.temp_f,
        wind_mph: wxSeries.wind_mph,
        freeze_ft: wxSeries.freeze_ft,
        snowfall_in: wxSeries.snowfall_in,
        aqi: alignAqi(wxSeries.times, aqi?.series ?? null),
        // Absent rather than a column of nulls when the cloud column was
        // never fetched, which is the server's shape too.
        ...cloudColumns(wxSeries.times, cloud?.series ?? null),
        // Present only on the browser path, which is the only one that asks
        // Open-Meteo for it. Spread rather than assigned so a row from a
        // response without it carries no key at all, rather than an explicit
        // undefined the map would have to distinguish from an empty array.
        ...(wxSeries.wind_dir_deg ? { wind_dir_deg: wxSeries.wind_dir_deg } : {}),
      }
    }
    results.push({
      name: dest.name,
      type: dest.type,
      latitude: dest.latitude,
      longitude: dest.longitude,
      elevation_ft: dest.elevation_ft,
      osm_id: dest.osm_id,
      ...aggregates,
      aqi_avg: aqi?.aqi_avg ?? null,
      aqi_min: aqi?.aqi_min ?? null,
      aqi_max: aqi?.aqi_max ?? null,
      ...cloudFields(cloud),
      // Filled in by `withSnowDepth` once the pod answers (#849); the
      // backend's `_assemble` reads them off the destination instead.
      snow_depth_avg_in: null,
      snow_depth_min_in: null,
      snow_depth_max_in: null,
      series,
    })
  }
  return { results, times }
}

/** A place's hours from the one a report of one hour ranks on (`fetchEndMs`), in a row's own shape. */
function hoursAhead(dest: DiscoveredDestination, wx: WeatherResult, aqi: AqiResult, cloud: CloudResult): DestinationResult['ahead'] {
  const { results, times } = assemble([dest], [wx], [aqi], [cloud])
  const series = results[0]?.series
  return series ? { times, series } : null
}

/**
 * Names air quality while a run waits on it once the forecasts are in (#579):
 * the rows it still holds back are drawn only when it answers or its wait
 * runs out (record 0362). `aqi` may not reject: the caller catches.
 *
 * One macrotask passes before the label, so air quality that answers in the
 * same tick as the forecasts never flashes one.
 */
export async function followTail(
  aqi: Promise<unknown> | null,
  onTail: ((message: string) => void) | undefined,
): Promise<void> {
  if (aqi === null) return
  let open = true
  void aqi.then(() => (open = false))
  // Air quality already answered clears the flag in the microtasks this await
  // lets run; only one still out waits the macrotask.
  await Promise.resolve()
  if (!open) return
  await new Promise<void>((resolve) => setTimeout(resolve, 0))
  if (!open) return
  onTail?.(AQI_TAIL_MESSAGE)
  await aqi
}

export interface ClientAnalysisCallbacks {
  signal?: AbortSignal
  onStatus?: (message: string) => void
  onProgress?: (processed: number, total: number, message: string) => void
  // The tail label, once the weather has answered and air quality or the
  // cloud column is still out (`followTail`).
  onTail?: (message: string) => void
  // The pacer, a minutely resume or an outage retry is about to wait this
  // many seconds, and why.
  onPace?: (seconds: number, reason?: PaceReason) => void
  // Injectable for tests (horizon clamp inside fetchAqi).
  nowMs?: number
  // The live analysis cap from /api/capabilities; the compiled constant is
  // the fallback so a failed capabilities fetch never blocks analyzing.
  maxDestinations?: number
  // Where this deployment puts the archive boundary, from /api/capabilities,
  // on the same contract as `maxDestinations` above. Passed straight through to
  // the weather fetch, which is the only thing here that classifies a window.
  windowLimits?: WindowLimits
  // How far ahead air quality reaches, from /api/capabilities. The air-quality
  // fetch clamps to it, and the calendar dims by it, so both read one value.
  aqiForecastDays?: number
  // Open-Meteo's hourly budget from /api/capabilities, and how many models
  // the chart compares beside the ranking one (#803, D2). With a budget, a
  // field whose forecasts would cost more than it is refused before any is
  // fetched; without one nothing is checked.
  hourlyCalls?: number
  comparedModels?: number
  // Forecasts the browser already holds, to be reused for any candidate that
  // appears in both. A re-analysis that readmits destinations this report never
  // fetched does not invalidate the ones already in hand, and re-fetching those
  // spends the visitor's Open-Meteo quota to learn what was already on screen.
  //
  // The CALLER owns the question of whether reuse is legal — identical window
  // and model, and recent enough — because it is the only layer that knows
  // when the held rows were fetched (`FORECAST_REUSE_MS` in forecastReuse.ts).
  // Passing rows from a different window here would silently mix two
  // forecasts into one report.
  //
  // `aqiFailed` names the held rows (by `geoKey`) whose air quality FAILED
  // rather than answered null. Those are asked again (#580): a failure is not
  // cached by the fetch, but reuse used to skip the fetch for held rows
  // altogether, so an outage stuck to them for the whole reuse window.
  reuse?: {
    rows: readonly DestinationResult[]
    times: readonly number[]
    aqiFailed?: ReadonlySet<string>
    // The raw columns behind held rows that still have no elevation, by
    // `geoKey`, so this run's lookup can reduce them at a height the last
    // one never learned (#673).
    columns?: ReadonlyMap<string, HeldColumns>
  } | null
  /**
   * The ranked field as it arrives, once per landed batch (#337, finding 2).
   *
   * A 1,500-destination analysis is 30 batches at 4 in flight, and the reader
   * used to see a percentage and no rows until the last one returned. Each
   * call carries every row forecast so far, ranked the way the finished report
   * will be, plus the hourly grid if one is known yet.
   *
   * It is not the finished report: the rows reorder as the field fills, and
   * the count is a floor rather than a total. But every row in it is final
   * (record 0362): drawn once its forecast, its cloud column and its air
   * quality, or the end of the wait for it, are all in, and never changed
   * after. So it fires under every ranking, air quality's included, and the
   * report commits exactly the rows it drew.
   */
  onPartial?: (rows: DestinationResult[], times: number[]) => void
  /**
   * The same destinations, index for index, once the pod's one call about
   * them has answered: whatever elevation and OSM identity it echoes or, for
   * an over-cap list keeping its highest, looks up (#643, #673).
   *
   * A list of coordinates is enough to ask Open-Meteo, so the fetches start on
   * the rows as given and the report is assembled as soon as they land. The
   * raw column of every row whose elevation is still unknown is kept, and
   * when an answer places such a row it is reduced again at the height
   * returned (`placeRows`, through `late` for this call and through
   * `useAnalyze.placeHeld` for the paste-time lookup's), the same arithmetic
   * the fetch ran: the numbers are what waiting would have produced, without
   * the wait. The report waits for this only for an over-cap list keeping its
   * highest, which cannot choose without every elevation.
   *
   * A row that comes back at a different coordinate is ignored in favour of
   * the one sent. Must settle when `signal` aborts.
   */
  resolving?: Promise<readonly DiscoveredDestination[]>
  // The rows, by `geoKey`, whose elevation a lookup may still return, which
  // are fetched rather than read from the cache so their raw column is in
  // hand. Omitted, every row with no elevation counts.
  inquiring?: ReadonlySet<string>
  // How long the report waits for the snow depth once the forecasts are in,
  // `SNOW_DEPTH_WAIT_MS` unless a test says otherwise.
  snowWaitMs?: number
  // How long a row whose forecast is in waits for its air quality,
  // `AQI_WAIT_MS` unless a test says otherwise.
  aqiWaitMs?: number
}

/**
 * The raw Open-Meteo columns behind a row whose elevation is still unknown,
 * kept so the row can be reduced again once a lookup says where it stands
 * (#673). Dropped as soon as the row has an elevation: the forecast cache
 * holds reduced rows, so this is the only copy of the column there is.
 */
export interface HeldColumns {
  weather: HourlyPayload
  cloud?: HourlyPayload
}

/** What a lookup that answered after the report changes about it. */
export interface LatePatch {
  // The rows the lookup changed, each replacing the row at its coordinate.
  rows: DestinationResult[]
  // The columns still worth holding: those of rows that still have no
  // elevation, for a lookup a later run may make.
  columns: Map<string, HeldColumns>
}

export interface ClientAnalysis {
  // What the table shows: ranked and cut to `limit`, the wire shape the server
  // routes return.
  response: AnalyzeResponse
  // Every candidate that got a forecast, ranked by the same key, BEFORE the
  // cut. Weather is fetched for the whole field anyway (exact ranking demands
  // it), so this costs nothing to keep and is what makes a later window change
  // exact instead of a re-rank of whatever happened to be on screen (#177),
  // and what lets sort, limit and every forecast bound re-present the field
  // with no second Analyze (#188, `utils/present.ts`).
  //
  // Every row carries every metric, air quality included, so any of the four
  // rankings can be applied to the whole field later. The first `limit`
  // entries are the SAME objects as `response.results`, not copies; nothing
  // mutates a row after this returns.
  universe: DestinationResult[]
  // The rows of `universe`, by `geoKey`, whose air quality failed rather than
  // answered: what the next run's `reuse.aqiFailed` should be.
  aqiFailed: Set<string>
  // The raw columns behind every row whose elevation is unknown as the report
  // commits, by `geoKey` (#673): what the next run's `reuse.columns` should
  // be, and, while `late` is out, which rows are waiting on the lookup.
  columns: Map<string, HeldColumns>
  // How long ago the oldest forecast this run took from the per-location cache
  // was fetched, 0 when it took none (record 0471): the held field's clock
  // starts there, so a cached answer is never held past its fifteen minutes.
  ageMs: number
  // What the lookup changes once it answers, when it was still out as the
  // report committed; null when nothing was out. Rejects only when the lookup
  // does, which is on abort.
  late: Promise<LatePatch> | null
  // The snow depth answer, when it had not come within `SNOW_DEPTH_WAIT_MS`
  // of the forecasts and the report committed without it (record 0341); null
  // when it was in time or nothing was asked. Rejects only on abort.
  lateSnow: Promise<LateSnow> | null
}

/**
 * How long a finished report waits for the snow depth once the forecasts are
 * in (record 0341). The pod answers it from its own database in well under a
 * second, and it starts beside the weather, so in practice it has landed long
 * before; this bounds only a pod that hangs, which used to hold a finished
 * table for the whole 110 s `API_DEADLINE_MS`. Three seconds is the longest a
 * finished table should wait on one column nobody ranks by default.
 */
export const SNOW_DEPTH_WAIT_MS = 3_000

/**
 * How long a row whose forecast has landed waits for its air quality before
 * it is drawn without it (record 0362). Air quality comes from another host
 * with its own pool, and measured 2026-12-09 over 100 places and five days it
 * answered within 1.34 s of the run's start in six runs out of six, where the
 * forecast took up to 0.69 s. Ten seconds is several times that, and under
 * the forecast's own per-request deadline (`REQUEST_DEADLINE_MS`, 12 s), so
 * a slow air-quality host costs a row its AQI rather than holding the table.
 * A row drawn without it reads N/A there until the next run, which asks again.
 */
export const AQI_WAIT_MS = 10_000

// `pending`'s value if it settles within `ms`, or null once `ms` has passed.
// A rejection passes through, so an abort still ends the run.
function settledWithin<T>(pending: Promise<T>, ms: number): Promise<{ value: T } | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const expiry = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms)
  })
  return Promise.race([pending.then((value) => ({ value })), expiry]).finally(() => clearTimeout(timer))
}

/**
 * A row with the weather of another reduce of the same column (#673): the
 * aggregates and the hourly weather series replaced, everything else, air
 * quality and its alignment included, kept. The hours are the column's, so the
 * grid the air quality was aligned to is unchanged.
 */
export function withWeather(row: DestinationResult, wx: WeatherResult): DestinationResult {
  if (wx === null) return row
  const { series, terrain_ft, ...aggregates } = wx
  const next: DestinationResult = { ...row, ...aggregates }
  // The height the row was read at is the terrain's only while this reduce
  // says so (decision 0116): a reduce at the place's own elevation drops it.
  if (terrain_ft != null) next.terrain_ft = terrain_ft
  else delete next.terrain_ft
  if (row.series && series) {
    next.series = {
      ...row.series,
      precip_in: series.precip_in,
      temp_f: series.temp_f,
      wind_mph: series.wind_mph,
      freeze_ft: series.freeze_ft,
      snowfall_in: series.snowfall_in,
      ...(series.wind_dir_deg ? { wind_dir_deg: series.wind_dir_deg } : {}),
    }
  }
  return next
}

/** What a reduce of a kept column needs beside the column. */
export interface PlaceOptions {
  startMs: number
  endMs: number
  // The report's hourly grid, which the cloud series is aligned to.
  times: readonly number[]
  model: string
  nowMs?: number
  windowLimits?: WindowLimits
}

// The identity a row takes from a lookup's answer about it. The pod echoes a
// row it did not look up (one that carried its elevation) with no OSM id and
// the kind `custom`, so neither of those can take away what the row knows.
function placedIdentity(row: DestinationResult, r: DiscoveredDestination) {
  return {
    name: r.name,
    type: r.type === 'custom' ? row.type : r.type,
    elevation_ft: r.elevation_ft ?? row.elevation_ft,
    osm_id: r.osm_id ?? row.osm_id,
  }
}

/**
 * A lookup's answer landed on forecast rows (#673): each row the answer
 * changes takes its name, kind, elevation and OSM id, and a row
 * whose elevation changed is reduced again from its kept column at that
 * height, the same arithmetic the fetch ran. Rows the answer leaves as they
 * are are not in the patch, so nothing redraws for them. `columns` is by
 * `geoKey`; the ones returned are those still worth holding, for rows that
 * still have no elevation.
 */
export function placeRows(
  rows: readonly DestinationResult[],
  columns: ReadonlyMap<string, HeldColumns>,
  resolved: readonly DiscoveredDestination[],
  { startMs, endMs, times, model, nowMs, windowLimits }: PlaceOptions,
): LatePatch {
  const byKey = new Map(rows.map((r) => [geoKey(r.latitude, r.longitude), r]))
  const reduceOptions = { model, nowMs, windowLimits }
  const aheadEndMs = fetchEndMs(startMs, endMs, nowMs ?? Date.now(), windowLimits)
  const patched = new Map<string, DestinationResult>()
  for (const r of resolved) {
    const key = geoKey(r.latitude, r.longitude)
    const row = byKey.get(key)
    if (!row) continue
    const identity = placedIdentity(row, r)
    if (
      identity.name === row.name &&
      identity.type === row.type &&
      identity.elevation_ft === row.elevation_ft &&
      identity.osm_id === row.osm_id
    ) {
      continue
    }
    let next: DestinationResult = { ...row, ...identity }
    const held = columns.get(key)
    if (held && identity.elevation_ft !== row.elevation_ft) {
      const c: Coordinate = {
        latitude: r.latitude,
        longitude: r.longitude,
        elevation_ft: identity.elevation_ft,
        terrainFallback: terrainFallbackFor(identity.type),
      }
      next = withWeather(next, reduceWeather(held.weather, c, startMs, endMs, reduceOptions))
      if (held.cloud) next = withCloud(next, reduceCloud(held.cloud, c, startMs, endMs, reduceOptions), times)
      if (row.ahead) {
        let hours = withWeather({ ...next, series: row.ahead.series }, reduceWeather(held.weather, c, startMs, aheadEndMs, reduceOptions))
        if (held.cloud) {
          hours = withCloud(hours, reduceCloud(held.cloud, c, startMs, aheadEndMs, reduceOptions), row.ahead.times)
        }
        next.ahead = hours.series ? { times: row.ahead.times, series: hours.series } : row.ahead
      }
    }
    patched.set(key, next)
  }
  const remaining = new Map<string, HeldColumns>()
  columns.forEach((held, key) => {
    const row = patched.get(key) ?? byKey.get(key)
    if (row && row.elevation_ft == null) remaining.set(key, held)
  })
  return { rows: [...patched.values()], columns: remaining }
}

// The rows a lookup returned, laid over the rows it was asked about. Position
// is the join, checked by coordinate: a row that came back somewhere else, or
// a list of another length, leaves the row as it was sent, since an answer
// about a different place is not this destination's.
function resolvedOver(
  sent: readonly DiscoveredDestination[],
  resolved: readonly DiscoveredDestination[],
): readonly DiscoveredDestination[] {
  if (resolved.length !== sent.length) return sent
  return sent.map((d, i) =>
    geoKey(resolved[i].latitude, resolved[i].longitude) === geoKey(d.latitude, d.longitude) ? resolved[i] : d,
  )
}

// The client-side counterpart of the analyze routes' fetch-and-rank half:
// candidates in, ranked AnalyzeResponse out. Throws AnalysisRefusalError for
// an over-limit set (with remedy fields), plain Error for conditions the
// server would refuse identically, and lets openMeteo.ts's typed errors
// (Unreachable / RateLimited / HttpError) propagate to the caller.
export async function runClientAnalysis(
  request: AnalyzeRequest,
  destinations: readonly DiscoveredDestination[],
  startMs: number,
  endMs: number,
  {
    signal,
    onProgress,
    onTail,
    onPartial,
    onPace,
    nowMs,
    maxDestinations,
    windowLimits,
    aqiForecastDays,
    hourlyCalls,
    comparedModels = 0,
    reuse,
    resolving,
    inquiring,
    snowWaitMs = SNOW_DEPTH_WAIT_MS,
    aqiWaitMs = AQI_WAIT_MS,
  }: ClientAnalysisCallbacks = {},
): Promise<ClientAnalysis> {
  // Marked handled up front: the two early exits below never read it, and an
  // abort that rejects it there would otherwise be reported as unhandled.
  resolving?.catch(() => {})
  if (destinations.length === 0) {
    return {
      response: { results: [], total_queried: 0, total_matched: 0 },
      universe: [],
      aqiFailed: new Set(),
      columns: new Map(),
      ageMs: 0,
      late: null,
      lateSnow: null,
    }
  }
  const cap = maxDestinations ?? MAX_ANALYZE_DESTINATIONS
  const noun = analysisNoun(request)
  let candidates = destinations
  let totalFound: number | null = null
  let truncated = false
  // Rows still being looked up, or null once nothing is out.
  let lookup = resolving ?? null
  if (candidates.length > cap) {
    if (request.top_by_elevation) {
      // Choosing the highest needs the elevations, so this one case waits for
      // the lookup the way every custom run used to.
      if (lookup) {
        onTail?.(ELEVATION_MESSAGE)
        candidates = resolvedOver(candidates, await lookup)
        lookup = null
      }
      totalFound = candidates.length
      candidates = truncateTopElevation(candidates, cap)
      truncated = true
    } else {
      throw new AnalysisRefusalError(capDetail(candidates.length, noun, cap))
    }
  }
  const sortBy = request.sort_by ?? 'precip_total_in'

  // Split the field into what is already forecast and what still has to be
  // fetched. With no reusable rows this is the whole list and the analysis runs
  // exactly as it always has.
  //
  // A reused row keeps its forecast but takes its identity from the fresh
  // candidate: discovery may have learned an elevation since (a pasted
  // coordinate resolved against OSM), and the forecast is the expensive half,
  // not the name.
  const heldRows = new Map<string, DestinationResult>()
  for (const r of reuse?.rows ?? []) heldRows.set(geoKey(r.latitude, r.longitude), r)
  const reusedAt: number[] = []
  const reused: DestinationResult[] = []
  const unforecastAt: number[] = []
  const unforecast: DiscoveredDestination[] = []
  candidates.forEach((d, i) => {
    const hit = heldRows.get(geoKey(d.latitude, d.longitude))
    if (hit) {
      reusedAt.push(i)
      reused.push({
        ...hit,
        name: d.name,
        type: d.type,
        elevation_ft: d.elevation_ft,
        osm_id: d.osm_id,
      })
    } else {
      unforecastAt.push(i)
      unforecast.push(d)
    }
  })
  // The raw columns of the rows the lookup may still place, by candidate
  // index: this run's own fetches fill them in, and a held row brings the
  // column the last run kept for it.
  const columns = new Map<number, HeldColumns>()
  reusedAt.forEach((at, i) => {
    const held = reuse?.columns?.get(geoKey(reused[i].latitude, reused[i].longitude))
    if (held && reused[i].elevation_ft == null) columns.set(at, { ...held })
  })
  const keepColumn = (at: number, column: HourlyPayload, kind: keyof HeldColumns) => {
    if (candidates[at].elevation_ft != null || !lookup) return
    const entry = columns.get(at)
    if (kind === 'weather') columns.set(at, { ...entry, weather: column })
    else if (entry) entry.cloud = column
  }

  const coords: Coordinate[] = unforecast.map((d) => ({
    latitude: d.latitude,
    longitude: d.longitude,
    // The fetch adjusts wind and temperature to this height (issue #257).
    elevation_ft: d.elevation_ft,
    // Where OSM gave none (a pasted point it could not match, a clicked peak
    // with no `ele`), a peak is read at the terrain height the response
    // reports and a lake, trailhead or crag at the surface (#545). The terrain
    // height is not written onto the row, so the Elevation column still says
    // only what OSM or the list said.
    terrainFallback: terrainFallbackFor(d.type),
  }))

  // Held rows whose air quality failed last time, asked again in the same
  // fetch as the new candidates' (one batch pipeline, one pacer). A held null
  // that was an ANSWER, or a window past the horizon, is not in the set, so it
  // is never re-bought.
  const heldAqiFailed = reuse?.aqiFailed
  const aqiRetry: number[] = []
  if (heldAqiFailed && heldAqiFailed.size > 0) {
    reused.forEach((r, i) => {
      if (heldAqiFailed.has(geoKey(r.latitude, r.longitude))) aqiRetry.push(i)
    })
  }
  const aqiCoords: Coordinate[] = [
    ...aqiRetry.map((i) => ({ latitude: reused[i].latitude, longitude: reused[i].longitude })),
    ...coords,
  ]

  // The spend backstop (#803, D2): with the field known and nothing fetched
  // yet, a field that costs more than the visitor's hourly budget is refused
  // here rather than spending the hour and failing on the hourly 429, on
  // whichever host would pass it first. It is
  // what holds a deployment with no count ahead of Analyze, where the gate
  // never learns the ring's size. Priced on what this run would really ask
  // for: the rows with no held forecast, the held rows whose air quality is
  // asked again, and the compared models' weather for the rows the table
  // shows. A refusal, because the same field over the same window costs the
  // same every time.
  if (hourlyCalls !== undefined) {
    const priced = { startMs, endMs, nowMs: nowMs ?? Date.now(), windowLimits, aqiForecastDays }
    // Host by host, as Open-Meteo meters it (`HostCalls`).
    const calls = addCalls(
      addCalls(modelCalls(coords.length, priced, true), airCalls(aqiCoords.length, priced)),
      modelCalls(Math.min(request.limit, candidates.length), priced, false),
      comparedModels,
    )
    const over = spendOver(calls, hourlyCalls)
    if (over) throw new AnalysisRefusalError(spendDetail(over.needed, over.limit))
  }

  // One controller spans every fetch this analysis makes: the first fatal
  // failure aborts the rest, so no in-flight or queued batch keeps spending
  // the visitor's quota after the outcome is already decided (the incident's
  // zombie batches, issue #180). Linked to the caller's signal so Cancel
  // still aborts everything.
  const internal = new AbortController()
  const onCallerAbort = () => internal.abort()
  if (signal?.aborted) internal.abort()
  signal?.addEventListener('abort', onCallerAbort, { once: true })
  // One budget for the whole run (record 0345): the forecast and air quality
  // share its outage window and its hedges, so two fetches cannot each wait
  // an outage out in turn.
  const run = new RunBudget()
  // The air-quality waits still running, cleared however the run ends.
  const timers = new Set<ReturnType<typeof setTimeout>>()

  try {
    // ── What has landed, by index ───────────────────────────────────────────
    // A row is DRAWN once, when everything its score reads has arrived or has
    // finally failed (record 0362): its forecast, which carries the weather
    // and the cloud column in one request, and its air quality, or the end of
    // the wait for it. A drawn row never changes for the rest of the run, so
    // the number a reader sees land is the number the report commits.
    const n = unforecast.length
    const wx: WeatherResult[] = new Array(n).fill(null)
    const cloud: CloudResult[] = new Array(n).fill(null)
    // A report of one hour fetches the hours after it too, which its rows
    // carry beside the hour they rank on (record 0480).
    const lastMs = fetchEndMs(startMs, endMs, nowMs ?? Date.now(), windowLimits)
    const reachesAhead = lastMs > endMs
    const wxAhead: WeatherResult[] = new Array(n).fill(null)
    const cloudAhead: CloudResult[] = new Array(n).fill(null)
    const forecastIn: boolean[] = new Array(n).fill(false)
    // Air quality is asked for the held rows being retried, then the new
    // ones, so a new row's answer sits `aqiRetry.length` places along.
    const wantsAqi = aqiCoords.length > 0
    const aqiResults: AqiResult[] = new Array(aqiCoords.length).fill(null)
    const aqiAhead: AqiResult[] = new Array(aqiCoords.length).fill(null)
    const aqiIn: boolean[] = new Array(aqiCoords.length).fill(false)
    const aqiFailedAt: boolean[] = new Array(aqiCoords.length).fill(false)
    const aqiGivenUp: boolean[] = new Array(aqiCoords.length).fill(false)
    // undefined: not drawn yet. null: drawn with no forecast, so no row.
    const drawnNew: (DestinationResult | null | undefined)[] = new Array(n).fill(undefined)
    // A held row is drawn at once unless its air quality is being asked again.
    const retryOf = new Map(aqiRetry.map((i, k) => [i, k]))
    const drawnHeld: (DestinationResult | undefined)[] = reused.map((r, i) => (retryOf.has(i) ? undefined : r))
    // Rows drawn without air quality because the wait ran out: flagged as
    // failed, so the next run asks again.
    const drawnWithoutAqi = new Set<number>()
    let undrawn = n + aqiRetry.length
    let ageMs = 0
    const aged = (out: { ageMs: number }) => {
      ageMs = Math.max(ageMs, out.ageMs)
    }

    const grid = (): number[] => {
      const times = canonicalTimes(wx)
      return times.length > 0 ? times : [...(reuse?.times ?? [])]
    }
    let finish: () => void = () => {}
    const allDrawn = new Promise<void>((resolve) => (finish = resolve))
    const announce = () => {
      if (!onPartial) return
      const rows: DestinationResult[] = []
      for (const r of drawnHeld) if (r) rows.push(r)
      for (const r of drawnNew) if (r) rows.push(r)
      rows.sort(rankComparator(sortBy, request.sort_desc ?? false))
      onPartial(rows, grid())
    }
    // Whether index `k` of the air-quality list may be drawn: answered, or
    // waited for as long as it gets.
    const aqiSettled = (k: number) => aqiIn[k] || aqiGivenUp[k]
    const aqiOf = (k: number): AqiResult => (aqiIn[k] ? aqiResults[k] : null)
    const draw = () => {
      let grew = false
      for (let i = 0; i < n; i++) {
        if (drawnNew[i] !== undefined || !forecastIn[i]) continue
        const k = aqiRetry.length + i
        if (wantsAqi && !aqiSettled(k)) continue
        if (wantsAqi && !aqiIn[k]) drawnWithoutAqi.add(k)
        const row = wx[i] ? assemble([unforecast[i]], [wx[i]], [wantsAqi ? aqiOf(k) : null], [cloud[i]]).results[0] : null
        drawnNew[i] = !row
          ? null
          : reachesAhead
            ? { ...row, ahead: hoursAhead(unforecast[i], wxAhead[i], aqiIn[k] ? aqiAhead[k] : null, cloudAhead[i]) }
            : row
        undrawn--
        grew = true
      }
      for (const [i, k] of retryOf) {
        if (drawnHeld[i] !== undefined || !aqiSettled(k)) continue
        if (!aqiIn[k]) drawnWithoutAqi.add(k)
        drawnHeld[i] = aqiIn[k] ? withAqiAhead(withAqi(reused[i], aqiResults[k], grid()), aqiAhead[k]) : reused[i]
        undrawn--
        grew = true
      }
      if (grew) announce()
      if (undrawn === 0) finish()
    }
    // A row whose forecast is in waits `aqiWaitMs` for its air quality, then
    // is drawn without it.
    const waitForAqi = (ks: readonly number[]) => {
      const waiting = ks.filter((k) => !aqiIn[k])
      if (waiting.length === 0) return
      const timer = setTimeout(() => {
        timers.delete(timer)
        for (const k of waiting) aqiGivenUp[k] = true
        draw()
      }, aqiWaitMs)
      timers.add(timer)
    }

    // ── The fetches ─────────────────────────────────────────────────────────
    // The forecast goes out first, so its batches take the forecast host's
    // first four slots (the pool in openMeteo.ts, record 0203) and the
    // progress line and the rows move from the first round. Each request
    // carries the weather and the cloud column together (record 0362), so a
    // row's two columns land at once. The deck walk inserts the 2 m point at
    // the same height the wind is read at, which is what `coords` carry.
    const forecastPending: Promise<unknown> =
      coords.length === 0
        ? Promise.resolve()
        : fetchForecast(coords, startMs, lastMs, {
            enoughEndMs: endMs,
            signal: internal.signal,
            run,
            onPace,
            model: request.forecast_model,
            // The same clock the air-quality fetch below is given. `nowMs` is
            // what decides which Open-Meteo endpoint answers a window
            // (`windowSource`: older than the forecast endpoint's own data is
            // the archive's), so the forecast reading the real clock while air
            // quality reads the caller's put the two on different sides of that
            // boundary. It was invisible until a test's fixed window aged past
            // the boundary and the weather silently moved to the archive
            // endpoint (2026-09-14).
            nowMs,
            windowLimits,
            onColumn: (k, column, part) => keepColumn(unforecastAt[k], column, part),
            awaitsHeight: inquiring && ((k) => inquiring.has(geoKey(coords[k].latitude, coords[k].longitude))),
            onProgress: (processed, total) =>
              onProgress?.(
                processed,
                total,
                // Byte-identical to the analyze route's progress copy, so the
                // app and a direct API caller read alike.
                `Retrieving forecasts: ${processed} of ${total} ${noun}s…`,
              ),
            onBatch: (at, w, c) => {
              at.forEach((i, j) => {
                wx[i] = reachesAhead ? narrowWeather(w[j], startMs, endMs) : w[j]
                cloud[i] = reachesAhead ? narrowCloud(c[j], startMs, endMs) : c[j]
                wxAhead[i] = w[j]
                cloudAhead[i] = c[j]
                forecastIn[i] = true
              })
              if (wantsAqi) waitForAqi(at.map((i) => aqiRetry.length + i))
              draw()
            },
          }).then(aged)

    // Snow depth for the rows this run forecasts (#849): one request to the
    // pod, which answers from its own database, so it overlaps the forecast
    // and spends no Open-Meteo budget. A held row keeps the depth it came
    // with, which is the same window's, because reuse is only legal within
    // one, so a re-rank asks nothing. Best effort, like air quality.
    const snowPending = fetchSnowDepth(unforecast, startMs, endMs, internal.signal)
    // A forecast failure aborts it before anything awaits it.
    snowPending.catch(() => {})

    // AQI rides ALONGSIDE the forecast for the whole field rather than
    // trailing the ranking for the displayed rows. Open-Meteo bills weighted
    // calls per HOST, and the air-quality host has its own 600/min quota and
    // its own five open requests (measured 2026-10-21, record 0203;
    // openMeteo.ts), so this spends a bucket and a pool the forecast cannot
    // touch, and the two waits overlap instead of stacking.
    // It is also what lets an AQI ranking be a live presentation knob: sorting
    // the held field by air quality needs air quality for all of it (#188).
    //
    // The server path stays lazy (#181). There the budget is the pod's, shared
    // across visitors, so the same arithmetic comes out the other way.
    // Nothing new to forecast: every candidate came out of the held field, so
    // the analysis is a re-rank and costs no forecast call at all. Air quality
    // is asked only for held rows whose fetch failed, and only then.
    const settleAqi = (at: readonly number[], results: readonly AqiResult[], failed: readonly boolean[]) => {
      at.forEach((k, j) => {
        aqiResults[k] = reachesAhead ? narrowAqi(results[j], startMs, endMs) : results[j]
        aqiAhead[k] = results[j]
        aqiFailedAt[k] = failed[j]
        aqiIn[k] = true
      })
      draw()
    }
    const aqiPending: Promise<unknown> | null = wantsAqi
      ? fetchAqi(aqiCoords, startMs, lastMs, {
          enoughEndMs: endMs,
          signal: internal.signal,
          run,
          // The same countdown the forecast hands over. A row waits for its
          // air quality before it is drawn, so its pacer's sleep is the
          // analysis's sleep and must read as scheduled, not hung
          // (analyzeOverlay.ts).
          onPace,
          nowMs,
          aqiForecastDays,
          onBatch: settleAqi,
        })
          .then(aged)
          // fetchAqi only ever throws AbortError, which is what a forecast
          // failure (or Cancel) triggers below. Every index still out settles
          // as failed, so nothing waits on it, and the abort cannot surface as
          // an unhandled rejection once the caller has taken the real error.
          .catch(() => {
            const out = aqiIn.flatMap((done, k) => (done ? [] : [k]))
            settleAqi(out, out.map(() => null), out.map(() => true))
          })
      : null
    // The held rows whose air quality is asked again have their forecast
    // already, so their wait starts now.
    if (wantsAqi) waitForAqi(aqiRetry.map((_, k) => k))

    // The forecast first, which throws for the run, then the rows its air
    // quality still holds back. Nothing is drawn before this when every row
    // is held and none is retried, so draw once to settle the count.
    await forecastPending
    draw()
    if (undrawn > 0) {
      if (aqiPending !== null) void followTail(aqiPending, onTail)
      await allDrawn
    }
    if (internal.signal.aborted) throw new DOMException('Aborted', 'AbortError')

    // The hourly grid is a property of the window, not of a fetch, and reuse is
    // only ever legal within one window. So the held grid stands in when this
    // analysis fetched nothing, and the two are the same grid either way.
    const times = grid()
    const aqiFailed = new Set<string>()
    const held = drawnHeld.map((r, i) => {
      const row = r ?? reused[i]
      const k = retryOf.get(i)
      if (k !== undefined && (aqiFailedAt[k] || drawnWithoutAqi.has(k))) aqiFailed.add(geoKey(row.latitude, row.longitude))
      return row
    })
    const fetched: DestinationResult[] = []
    drawnNew.forEach((r, i) => {
      if (!r) return
      const k = aqiRetry.length + i
      if (wantsAqi && (aqiFailedAt[k] || drawnWithoutAqi.has(k))) aqiFailed.add(geoKey(r.latitude, r.longitude))
      fetched.push(r)
    })
    // The report waits a moment for the snow depth and no longer (record
    // 0341): past it, the rows commit reading N/A and the answer fills them in
    // on `lateSnow` when it comes, or leaves them N/A when it fails.
    const snow = await settledWithin(snowPending, snowWaitMs)
    const depthOf = (r: DestinationResult) => snow?.value?.get(geoKey(r.latitude, r.longitude))
    const results = [...held, ...fetched.map((r) => withSnowDepth(r, depthOf(r), times))]
    let lateSnow: Promise<LateSnow> | null = null
    if (snow === null) {
      lateSnow = snowPending.then((depths) => ({ depths, times }))
      // Awaited by the caller, which may have stopped listening.
      lateSnow.catch(() => {})
    }

    // What the lookup's answer changes about the report (#673): the rows it
    // placed, reduced again from their kept columns at the height it returned.
    // The provisional rows are the ones sent, so an answer about somewhere
    // else is ignored in favour of them (`resolvedOver`), and a row the
    // lookup left as it was is untouched. The report never waits for it: a
    // ranking on a height-read number reorders once when the answer lands.
    const pendingColumns = new Map<string, HeldColumns>()
    columns.forEach((heldColumns, i) =>
      pendingColumns.set(geoKey(candidates[i].latitude, candidates[i].longitude), heldColumns),
    )
    const placeOptions = { startMs, endMs, times, model: request.forecast_model, nowMs, windowLimits }
    const sent = candidates
    let late: Promise<LatePatch> | null = null
    if (lookup) {
      late = lookup.then((rows) => placeRows(results, pendingColumns, resolvedOver(sent, rows), placeOptions))
      // Awaited by the caller, which may have stopped listening by the time
      // it settles; an abort must not surface here as unhandled.
      late.catch(() => {})
    }

    results.sort(rankComparator(sortBy, request.sort_desc ?? false))
    const top = results.slice(0, request.limit)

    return {
      response: {
        results: top,
        total_queried: candidates.length,
        // Nothing is filtered here. The browser holds the whole field and
        // applies the forecast bounds live in present.ts, which is what makes
        // them a knob rather than another Analyze; the two counts only differ
        // for direct callers of the server route, which sends trimmed rows.
        total_matched: candidates.length,
        times,
        total_found: totalFound,
        truncated,
      },
      universe: results,
      aqiFailed,
      columns: pendingColumns,
      ageMs,
      late,
      lateSnow,
    }
  } catch (e) {
    internal.abort()
    throw e
  } finally {
    timers.forEach((timer) => clearTimeout(timer))
    signal?.removeEventListener('abort', onCallerAbort)
  }
}

// The destinations a refresh re-analyzes: the held universe, so a window
// change re-ranks the field the analysis actually saw rather than the handful
// the last cut left on screen (#177). The displayed-rows fallback survives
// only as null-tolerance: since #240 every committed report holds its field,
// so a refresh without one cannot happen.
//
// Removals have to be applied here explicitly. Echoing the displayed rows used
// to drop ×-removed destinations as a side effect of them already being gone
// from the display; the universe never saw the removal.
export function refreshEchoRows(
  universe: readonly DestinationResult[] | null,
  displayed: readonly DestinationResult[],
  removedKeys: ReadonlySet<string>,
): CustomDestination[] {
  return (universe ?? displayed)
    .filter((r) => !removedKeys.has(geoKey(r.latitude, r.longitude)))
    .map((r) => ({
      name: r.name,
      latitude: r.latitude,
      longitude: r.longitude,
      elevation_ft: r.elevation_ft ?? undefined,
    }))
}

/**
 * What each destination the browser already knows IS, by coordinate, for the
 * rows the server can only call "custom" (#545).
 *
 * `custom_destinations` carries no kind, so every searched or clicked place,
 * and every row a refresh echoes, comes back typed "custom". The type decides
 * the terrain-height fallback (`terrainFallbackFor`): a clicked lake read as
 * custom took the peak's side and was forecast in the free air above its own
 * shore. Three sources, in order: the held field, whose polygon rows were typed
 * by discovery, the ready-made lists' rows, which are what the manifest says
 * every list holds (#1129, `PRESET_LIST_KIND`), and the places, whose geocoded
 * kind outranks both. A plain record, so a retry replays the same answer.
 */
export function knownTypes(
  universe: readonly DestinationResult[] | null,
  places: readonly Place[],
  listed: readonly ListedRow[] = [],
): Record<string, string> {
  const out: Record<string, string> = {}
  for (const r of universe ?? []) {
    if (r.type !== 'custom') out[geoKey(r.latitude, r.longitude)] = r.type
  }
  for (const r of listed) {
    if (r.list) out[geoKey(r.latitude, r.longitude)] = PRESET_LIST_KIND
  }
  for (const p of places) {
    const type = placeType(p.kind)
    if (type !== 'custom') out[geoKey(p.lat, p.lon)] = type
  }
  return out
}

/**
 * The discovered field with each "custom" row given the type `knownTypes`
 * holds for its coordinate. Rows the discovery typed itself, and pasted points
 * nothing knows more about, pass through unchanged.
 */
export function withKnownTypes(
  candidates: readonly DiscoveredDestination[],
  known: Readonly<Record<string, string>>,
): DiscoveredDestination[] {
  return candidates.map((c) => {
    if (c.type !== 'custom') return c
    const type = known[geoKey(c.latitude, c.longitude)]
    return type ? { ...c, type } : c
  })
}

/**
 * The user-authored discovery inputs as a stable string. Everything that
 * changes which destinations are FOUND belongs here — the CSV as parsed rows
 * (a comment or whitespace edit doesn't needlessly bust the refresh) but NOT
 * the searched places, which are compared separately so removals stay
 * refresh-eligible.
 *
 * Nothing that only re-presents the held field belongs here. Ranking, the cap
 * and every bound are read off rows the browser already holds (#188), so none
 * of them reaches this function and none of them re-buys a discovery.
 */
export function discoveryBase(
  areas: readonly GeoPolygon[],
  csvRows: readonly CustomDestination[],
  types: readonly DiscoveryType[],
  includeUnnamedPeaks: boolean,
): string {
  return JSON.stringify({
    // Every area's outer ring, in order (record 0355); null for none.
    ring: areas.length > 0 ? areas.map((area) => area.coordinates[0]) : null,
    // Sorted so checking peaks then lakes and lakes then peaks are the same
    // discovery, matching the order-independent cache key upstream.
    types: [...types].sort(),
    unnamed: includeUnnamedPeaks,
    csv: csvRows,
  })
}

/** What a committed polygon discovery recorded about the inputs behind it. */
export interface DiscoveryRecord {
  base: string
  searchedKeys: readonly string[]
}

/**
 * Whether this Analyze may skip Overpass and refetch only the weather of the
 * destinations already in hand.
 *
 * This is a spend boundary, not an optimization: a wrong answer either buys a
 * discovery nobody asked for, or re-ranks a stale field against a question it
 * no longer answers. Every condition earns its place.
 *
 * A SHRUNK searched list stays refresh-eligible — the departed rows are already
 * gone from the report the refresh echoes — where a NEW searched place does
 * not, because it has to compete against the whole candidate field, which the
 * echo is not. `base` covers everything else the user authored, so any change
 * to the ring, the kinds, the unnamed-peaks toggle or the pasted CSV falls
 * through to a fresh discovery.
 *
 * `hasResults` is the report on screen: with nothing displayed there is nothing
 * to echo. `prev` is null after a custom-only run, which deliberately forgets
 * the polygon behind it so a later identical polygon Analyze cannot mistake
 * those rows for that polygon's discovered set.
 */
export function isDiscoveryRefresh(
  prev: DiscoveryRecord | null,
  base: string,
  searchedKeys: readonly string[],
  hasResults: boolean,
): boolean {
  if (!hasResults || prev === null) return false
  if (prev.base !== base) return false
  return searchedKeys.every((k) => prev.searchedKeys.includes(k))
}
