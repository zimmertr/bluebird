import { useEffect, useMemo, useState } from 'react'
import { isAbort } from '../utils/abort'
import { parseSources, setOpenMeteoSources } from '../utils/openMeteoSources'
import { apiJson } from '../utils/apiFetch'
import { readCapabilitiesCopy, writeCapabilitiesCopy } from '../utils/viewPrefs'
import { AQI_LIMIT_DAYS } from '../utils/calendar/calendar'
import { MAX_ANALYZE_DESTINATIONS } from '../utils/analysis/clientAnalyze'
import { MAX_POLYGON_POINTS } from '../utils/drawGeometry'
import { FALLBACK_WINDOW_LIMITS, type WindowLimits } from '../utils/forecastWindow'
import type { LayerCoverage } from '../utils/layerCoverage'
import type { MultiPolygon } from 'geojson'

// The live limits this deployment enforces, from GET /api/capabilities. The
// SPA reads its ceilings (analysis cap, results-knob maximum) from here so a
// server-side recalibration never needs a coordinated frontend release; the
// compiled constants are only the fallback for the moments before the fetch
// answers, or a deployment where it fails.
/** One selectable weather model, as /api/capabilities describes it. */
export interface ForecastModelOption {
  id: string
  label: string
  /**
   * One line on when to pick this model. Empty when the server did not send
   * one, which the picker renders as no line rather than as a gap — a
   * deployment on an older build should look plainer, not broken.
   */
  summary: string
  /**
   * The finest grid this model offers anywhere, in km. Shown beside the name.
   * Zero when the server did not send one, which the row renders as nothing.
   */
  finestGridKm: number
  /** Hours ahead of now this model still has data for. Bounds the calendar. */
  forecastHours: number
  /** Run over part of the world, so some destinations are outside it. */
  regional: boolean
  /**
   * Serves a fine regional model for a day or two and a coarse global one
   * after that, so one line changes model partway along. Read from the server
   * rather than from the `_seamless` suffix, which is a naming habit rather
   * than a contract. False when the server did not send it, which draws no
   * mark rather than a wrong one.
   */
  blend: boolean
  /**
   * Where a regional model has data, as the server publishes it, or null for a
   * global model. A destination outside it makes Open-Meteo refuse the batch
   * it rides in, so the gate can refuse the analysis before it spends (#803).
   * Null too when the server sent none or sent a shape nothing can cast
   * against, which leaves Open-Meteo's refusal as the only check, as before.
   */
  domain: MultiPolygon | null
}

/**
 * Where discovery answers from: the deployment's own copy of OpenStreetMap,
 * or the donated Overpass API. Only `places` makes a count ahead of Analyze
 * free (#803).
 */
export type DiscoverySource = 'places' | 'overpass'

export interface Capabilities {
  maxDestinations: number
  maxLimit: number
  maxPolygonAreaKm2: number
  /**
   * Most positions a ring may carry, its closing point included. The draw tool
   * stops placing points at it, and a link's ring past it is not restored.
   */
  maxPolygonPoints: number
  /** Days back the calendar may offer, which is the archive endpoint's reach. */
  archiveDays: number
  /** Days ahead air quality is available. Marks days in the calendar grid. */
  aqiForecastDays: number
  /**
   * The bounds a window is validated against, and where the archive endpoint
   * takes over. One object because that is the shape `forecastWindow.ts` takes:
   * three day counts of similar magnitude, which as bare arguments would
   * transpose silently.
   */
  windowLimits: WindowLimits
  /** Best first, in the order the server ranked them. Render as given. */
  forecastModels: readonly ForecastModelOption[]
  defaultForecastModel: string
  /**
   * Where the three snapshot layers' data has meaning, as the server publishes
   * it: the Layers menu greys a row whose view lies wholly outside its outline
   * (`layerCoverage.ts`). One of the published values here with no compiled
   * fallback, like each model's `domain`: an outline the server never sent
   * is absent, and an absent outline greys nothing, which is what the menu
   * did before the server published any.
   */
  coverage: LayerCoverage
  /**
   * Where discovery answers from right now. Falls back to `overpass`, the safe
   * side: a count ahead of Analyze that asks Overpass spends a donated service
   * and the destinations bucket, where one that is skipped costs nothing.
   */
  discoverySource: DiscoverySource
  /**
   * Open-Meteo's free-tier budget for one hour, per address, in weighted
   * calls. The browser spends it from the visitor's own address, so an
   * analysis that costs more cannot finish inside the hour.
   */
  openMeteoHourlyCalls: number
}

// Fallback for the polygon-area gate. Lives here rather than beside the map
// because nothing computes with it: it is only ever the stand-in until
// /api/capabilities answers with what this deployment actually enforces. It
// used to be a hand-synced mirror of MAX_POLYGON_AREA_KM2 in
// backend/app/limits.py, which is the duplication issue #152 set out to end.
// Sized to where Cascades-density terrain starts timing Overpass out
// (measured: ~103k km2 answered in ~26s, ~151k km2 drew a 504).
const FALLBACK_POLYGON_AREA_KM2 = 100_000

// Fallback for the calendar's near edge, and the same kind of stand-in: nothing
// computes with it, it only holds the band until /api/capabilities answers with
// the reach this deployment actually validates. A year, matching
// `ARCHIVE_DATA_DAYS` in backend/app/limits.py — the archive holds decades, and
// the reach is a product choice about how far a calendar should page (#123).
const FALLBACK_ARCHIVE_DAYS = 365

// Fallback for the hourly spend ceiling, the same kind of stand-in as the two
// above: `limits.open_meteo_hourly_calls`, Open-Meteo's published free-tier
// figure, which `backend/app/services/openmeteo_weight.py` holds as
// `FREE_TIER_HOURLY_CALLS` (#803). Not a mirrored constant, because nothing
// computes with it but the gate, which takes it from here.
const FALLBACK_OPEN_METEO_HOURLY_CALLS = 5_000

// Fallback for the model picker. One entry, not a compiled copy of the server's
// list: this stands in only for the moment before /api/capabilities answers,
// and a stale list of models would be worse than a short one — picking a model
// this deployment has since dropped fails the analysis, where picking the
// default cannot. The hours are GFS's floor from backend/app/forecast_models.py.
export const FALLBACK_FORECAST_MODEL: ForecastModelOption = {
  id: 'gfs_seamless',
  label: 'NOAA GFS',
  summary:
    'The longest reach, and fine detail across the US. Works anywhere.' +
    ' Blends in the HRRR model.',
  finestGridKm: 3,
  forecastHours: 384,
  regional: false,
  blend: true,
  domain: null,
}

// One array, held by identity: the list before `/api/capabilities` answers,
// and the list when the body published none. `publishesModels` reads the
// identity, so a copy of this array would pass for a published list.
export const FALLBACK_FORECAST_MODELS: readonly ForecastModelOption[] = [FALLBACK_FORECAST_MODEL]

const FALLBACK: Capabilities = {
  maxDestinations: MAX_ANALYZE_DESTINATIONS,
  maxLimit: MAX_ANALYZE_DESTINATIONS,
  maxPolygonAreaKm2: FALLBACK_POLYGON_AREA_KM2,
  // Imported for the reason the four below are: the browser's half of a
  // mirrored pair (#619).
  maxPolygonPoints: MAX_POLYGON_POINTS,
  archiveDays: FALLBACK_ARCHIVE_DAYS,
  // The four below are imported rather than respelled, for the same reason
  // `maxDestinations` is: each is the browser's half of a mirrored pair, pinned
  // against the backend constant by `utils/mirroredConstants.test.ts`, and a
  // second spelling here could only ever disagree with the pin. What #393
  // changed is not where they live but what they are — the value held until
  // `/api/capabilities` answers, rather than the value the app computes with.
  aqiForecastDays: AQI_LIMIT_DAYS,
  windowLimits: FALLBACK_WINDOW_LIMITS,
  forecastModels: FALLBACK_FORECAST_MODELS,
  defaultForecastModel: FALLBACK_FORECAST_MODEL.id,
  coverage: {},
  discoverySource: 'overpass',
  openMeteoHourlyCalls: FALLBACK_OPEN_METEO_HOURLY_CALLS,
}

/**
 * Whether a model list is the deployment's own, rather than the stand-in held
 * until `/api/capabilities` answers, or kept when it fails or publishes no
 * list. Only the deployment's own list can say a model is not offered: the
 * stand-in holds one model because nothing better is known yet, not because
 * the others are gone.
 */
export function publishesModels(models: readonly ForecastModelOption[]): boolean {
  return models !== FALLBACK_FORECAST_MODELS
}

/**
 * The models a body advertises, in the order given, dropping any entry missing
 * the two fields that make one usable. Order is preserved deliberately: the
 * server ranks them for mountain terrain and that ranking is not derivable
 * from any field here. A deployment running an older build publishes no
 * `forecast_models` at all, which has to leave the picker on its fallback
 * rather than empty: an empty dropdown is a dead control, and the default model
 * works whether or not the server described it.
 */
function parseModels(body: unknown): Pick<
  Capabilities,
  'forecastModels' | 'defaultForecastModel'
> {
  // Only the two model fields, never the whole FALLBACK object: this result is
  // spread over the parsed limits, so returning more would overwrite ceilings
  // the body did publish with compiled ones it did not.
  const fallback = {
    forecastModels: FALLBACK.forecastModels,
    defaultForecastModel: FALLBACK.defaultForecastModel,
  }
  const raw = (body as { forecast_models?: unknown } | null)?.forecast_models
  if (!Array.isArray(raw)) return fallback
  const models: ForecastModelOption[] = []
  let fallbackDefault = ''
  for (const entry of raw) {
    const e = entry as Record<string, unknown>
    if (typeof e?.id !== 'string' || typeof e?.forecast_hours !== 'number') continue
    models.push({
      id: e.id,
      label: typeof e.label === 'string' ? e.label : e.id,
      summary: typeof e.summary === 'string' ? e.summary : '',
      finestGridKm: typeof e.finest_grid_km === 'number' ? e.finest_grid_km : 0,
      forecastHours: e.forecast_hours,
      regional: e.regional === true,
      blend: e.blend === true,
      domain: multiPolygon(e.domain) ?? null,
    })
    if (e.default === true) fallbackDefault = e.id
  }
  if (models.length === 0) return fallback
  return {
    forecastModels: models,
    // A list with no entry flagged default still has to name one, or the panel
    // would land on nothing selected.
    defaultForecastModel: fallbackDefault || models[0].id,
  }
}

/** A published outline, kept only when it is a MultiPolygon with rings to cast against. */
function multiPolygon(value: unknown): MultiPolygon | undefined {
  const g = value as { type?: unknown; coordinates?: unknown } | null | undefined
  return g?.type === 'MultiPolygon' && Array.isArray(g.coordinates) ? (g as MultiPolygon) : undefined
}

/**
 * The coverage outlines a body publishes, each kept only when it is a
 * MultiPolygon. A deployment on an older build publishes none, and a malformed
 * one is dropped rather than greying a row on a shape nothing can test.
 */
function parseCoverage(body: unknown): LayerCoverage {
  const raw = (body as { coverage?: Record<string, unknown> } | null)?.coverage
  if (!raw || typeof raw !== 'object') return {}
  const outline = (key: string): MultiPolygon | undefined => multiPolygon(raw[key])
  const out: LayerCoverage = {}
  const wildfires = outline('wildfires')
  const areaClosures = outline('area_closures')
  const trailClosures = outline('trail_closures')
  if (wildfires) out.wildfires = wildfires
  if (areaClosures) out.areaClosures = areaClosures
  if (trailClosures) out.trailClosures = trailClosures
  return out
}

/**
 * How far ahead a model reaches, for a model id that may not be in the list —
 * an old link, or a deployment that stopped publishing one.
 *
 * Falls back to the shortest reach on offer rather than the longest. An unknown
 * model that turns out to be short-range would otherwise have the calendar
 * offering days it cannot answer, and a day drawn as available and returned
 * empty is a worse failure than a day drawn as unavailable that would have
 * worked.
 */
export function modelForecastHours(
  models: readonly ForecastModelOption[],
  id: string,
): number {
  const found = models.find((m) => m.id === id)
  if (found) return found.forecastHours
  return models.reduce(
    (min, m) => Math.min(min, m.forecastHours),
    FALLBACK_FORECAST_MODEL.forecastHours,
  )
}

/**
 * The finest grid a model offers, as the picker prints it. Empty for a
 * deployment that publishes none, so the row simply omits it.
 */
export function gridLabel(km: number): string {
  return km > 0 ? `${km} km` : ''
}

/**
 * How far ahead a model reaches, as the picker prints it.
 *
 * Rendered from `forecast_hours` rather than written into the summary prose,
 * which is the point: this is the same number that bounds the calendar, so the
 * picker cannot promise a reach the grid below then refuses to offer.
 *
 * Rounded to whole days because that is the unit a trip is planned in, and the
 * underlying figure is a floor under a value that moves with every model run —
 * printing "1.75 days" would spend precision the number does not have.
 */
export function reachLabel(hours: number): string {
  if (hours <= 0) return ''
  const days = Math.max(Math.round(hours / 24), 1)
  return `${days} day${days === 1 ? '' : 's'}`
}

/**
 * Map a /api/capabilities body onto the ceilings the SPA enforces, falling back
 * per field. Split out of the hook so the fallback behavior is testable without
 * a DOM: a deployment running an older build publishes a subset of these keys,
 * and a missing key must leave that ceiling alone rather than land as undefined
 * in a Math.min.
 */
export function parseCapabilities(body: unknown): Capabilities {
  const limits = (body as { limits?: Record<string, unknown> } | null)?.limits
  if (!limits) return FALLBACK
  const num = (key: string, fallback: number): number =>
    typeof limits[key] === 'number' ? (limits[key] as number) : fallback
  return {
    maxDestinations: num('max_destinations', FALLBACK.maxDestinations),
    maxLimit: num('max_limit', FALLBACK.maxLimit),
    maxPolygonAreaKm2: num('max_polygon_area_km2', FALLBACK.maxPolygonAreaKm2),
    maxPolygonPoints: num('max_polygon_points', FALLBACK.maxPolygonPoints),
    archiveDays: num('archive_days', FALLBACK.archiveDays),
    aqiForecastDays: num('aqi_forecast_days', FALLBACK.aqiForecastDays),
    // Per field here too, not per object: a deployment on an older build
    // publishes some of these three and not others, and a missing key must
    // leave that bound on its fallback rather than drop the two beside it.
    windowLimits: {
      maxPastDays: num('max_past_days', FALLBACK.windowLimits.maxPastDays),
      maxFutureDays: num('max_future_days', FALLBACK.windowLimits.maxFutureDays),
      pastDataDays: num('past_data_days', FALLBACK.windowLimits.pastDataDays),
    },
    ...parseModels(body),
    coverage: parseCoverage(body),
    // Top level rather than under `limits`: it describes the deployment's
    // database right now, not a bound a request is checked against. Anything
    // but `places`, an older build's silence included, reads as Overpass.
    discoverySource:
      (body as { discovery_source?: unknown }).discovery_source === 'places' ? 'places' : 'overpass',
    openMeteoHourlyCalls: num('open_meteo_hourly_calls', FALLBACK.openMeteoHourlyCalls),
  }
}

/**
 * The capabilities as the hook hands them over: the limits, plus whether the
 * fetch has settled. `settled` is kept off `Capabilities` itself because that
 * type is also what `parseCapabilities` returns and what tests build, and
 * neither has a fetch to settle.
 */
export interface LiveCapabilities extends Capabilities {
  /**
   * True once `/api/capabilities` has answered or failed, and never false again.
   * Before that the limits above are the compiled fallbacks. Something that
   * must not act on a stand-in (a link that runs its analysis on open, whose
   * restored window and model are clamped against the live limits) waits for it.
   */
  settled: boolean
}

/**
 * How long one ask for `/api/capabilities` may take before it is given up
 * (record 0342). The pod answers it from memory and Cloudflare in front of it
 * holds a copy for a minute, so a healthy answer takes milliseconds; anything
 * near five seconds is a pod or a tunnel that is not answering. A shared link
 * that runs on open waits for the answer or the failure, so this, twice with
 * the one retry, is the longest such a link can be held.
 */
export const CAPABILITIES_DEADLINE_MS = 5_000

/**
 * The capabilities body, asked for at most twice. A second ask on any failure
 * but a cancel, at once: a dropped connection or a pod restarting under a
 * rollout is the failure worth one more try, and anything longer would hold a
 * shared link longer still.
 */
export async function fetchCapabilities(signal: AbortSignal): Promise<{ limits?: unknown }> {
  const ask = () => apiJson<{ limits?: unknown }>('/api/capabilities', { signal }, CAPABILITIES_DEADLINE_MS)
  try {
    return await ask()
  } catch (e) {
    if (signal.aborted || isAbort(e)) throw e
    return ask()
  }
}

export function useCapabilities(): LiveCapabilities {
  const [caps, setCaps] = useState<Capabilities>(FALLBACK)
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    // Aborted rather than flagged: an unmount should stop the request, not
    // just ignore the answer it is still paying for.
    const controller = new AbortController()
    // Set together with the limits, in one callback, so no render sees the
    // flag raised over the fallback values it was meant to wait out. The
    // weather sources are module state in the fetch, not a capability
    // anything renders, so they are handed over rather than kept here.
    const take = (body: { limits?: unknown }) => {
      if (body.limits) setCaps(parseCapabilities(body))
      setOpenMeteoSources(parseSources(body))
      setSettled(true)
    }
    fetchCapabilities(controller.signal)
      .then((body) => {
        // Only a body with limits is worth keeping: anything less would put
        // the stand-ins back on the next visit that cannot reach the server.
        if (body?.limits) writeCapabilitiesCopy(body)
        take(body ?? {})
      })
      .catch(() => {
        // An abort means the component is gone and nothing is left to tell.
        if (controller.signal.aborted) return
        // Otherwise the last answer this browser kept stands in (record 0342),
        // and with none the compiled fallbacks keep everything working, so a
        // failure is as settled as an answer.
        take(readCapabilitiesCopy() ?? {})
      })
    return () => controller.abort()
  }, [])

  return useMemo(() => ({ ...caps, settled }), [caps, settled])
}
