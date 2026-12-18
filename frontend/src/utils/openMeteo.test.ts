import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ARCHIVE_URL,
  FORECAST_URL,
  REQUEST_DEADLINE_MS,
  callWeight,
  fetchAqi,
  fetchCloud,
  fetchForecast,
  fetchSpans,
  fetchWeather,
  resetOpenMeteoState,
  terrainFallbackFor,
  reduceCloud,
  reduceWeather,
} from './openMeteo'
import {
  CLOUD_DECK_CEILING_FT,
  CLOUD_VARIABLES,
  HOURLY_VARIABLES,
  cloudMetrics,
  weatherMetrics,
  weatherSeries,
} from './openMeteoAggregate'
import {
  BAD_BODY_MESSAGE,
  COVERAGE_PHRASE,
  OpenMeteoBadBody,
  OpenMeteoHttpError,
  OpenMeteoModelCoverage,
  OpenMeteoRateLimited,
  OpenMeteoTimeout,
  OpenMeteoUnreachable,
  TIMEOUT_MESSAGE,
} from './openMeteoErrors'
import { DAY_MS, archiveBoundaryMs, windowSource } from './forecastWindow'
import { HEDGE_DEFAULT_MS, OUTAGE_WAITS_S, RunBudget, setOpenMeteoSources } from './openMeteoSources'
import type { HourlyPayload } from './openMeteoAggregate'
import { cloudAnswer, fakeResponse, WEATHER_UNITS } from '../testSupport/fixtures'
// `?raw` gives a file's text without executing it, the drift-guard idiom
// `styles.test.ts` and `metrics.test.ts` use. Both surfaces that say the
// model-coverage sentence compose it inside a React hook, which a node-env
// test cannot run, and the text is the whole of what is shared.
import analysisFailureSource from './analysis/analysisFailure.ts?raw'
import useModelCompareSource from '../hooks/useModelCompare.ts?raw'
// The text of the three modules that throw or spell an Open-Meteo failure, for
// the same reason: the unreadable-reply sentence below is compared against the
// constant the modules export. Every other throw is held to the standing tail
// by the linter (tools/eslint/checks), which reads the throw rather than text.
import openMeteoSource from './openMeteo.ts?raw'
import aggregateSource from './openMeteoAggregate.ts?raw'
import errorsSource from './openMeteoErrors.ts?raw'

const throwingSources = [openMeteoSource, aggregateSource, errorsSource].join('\n')

// ── The freezing level's unit (issue #295 review) ──────────────────────────
//
// Open-Meteo quotes the height in the unit `precipitation_unit` selects and
// names it in `hourly_units`. One hour over Rainier, measured 2026-09-13 for
// 2026-09-15T12:00: 2560 with "m", 8398.95 with "ft", and both are 8,399 ft.
// Every request this module sends carries `precipitation_unit=inch`, so feet
// is the branch production takes.

const RAINIER_WINDOW = {
  startMs: Date.parse('2026-09-15T12:00:00Z'),
  endMs: Date.parse('2026-09-15T12:01:00Z'),
}

function rainierPayload(freeze: (number | null)[], unit: string | null) {
  return {
    hourly: {
      time: ['2026-09-15T12:00'],
      precipitation: [0.0],
      temperature_2m: [3.3],
      wind_speed_10m: [10.0],
      freezing_level_height: freeze,
    },
    hourly_units: { ...WEATHER_UNITS, ...(unit === null ? {} : { freezing_level_height: unit }) },
  }
}

function rainierMetrics(freeze: (number | null)[], unit: string | null) {
  return weatherMetrics(
    rainierPayload(freeze, unit) as never,
    RAINIER_WINDOW.startMs,
    RAINIER_WINDOW.endMs,
  )
}

describe('freezing level unit', () => {
  // Dividing feet by 0.3048 would read 27,556 ft over a 14,409 ft summit,
  // which looks like a forecast rather than a fault.
  it('reads the unit the response declares', () => {
    const meters = rainierMetrics([2560.0], 'm')
    const feet = rainierMetrics([8398.95], 'ft')
    expect(meters?.freeze_min_ft).toBe(8399)
    expect(feet?.freeze_min_ft).toBe(8399)
    expect(feet).toEqual(meters)
  })

  it('reads the unit in the series too', () => {
    const series = (freeze: (number | null)[], unit: string | null) =>
      weatherSeries(
        rainierPayload(freeze, unit) as never,
        RAINIER_WINDOW.startMs,
        RAINIER_WINDOW.endMs,
      )
    expect(series([2560.0], 'm')?.freeze_ft).toEqual([8399])
    expect(series([8398.95], 'ft')?.freeze_ft).toEqual([8399])
  })

  it('fails instead of guessing at an unknown unit', () => {
    expect(() => rainierMetrics([2560.0], 'furlongs')).toThrow(OpenMeteoBadBody)
    expect(() =>
      weatherSeries(
        rainierPayload([2560.0], 'furlongs') as never,
        RAINIER_WINDOW.startMs,
        RAINIER_WINDOW.endMs,
      ),
    ).toThrow(OpenMeteoBadBody)
  })

  it('says the request failed, not that Open-Meteo is unreachable', () => {
    // The body arrived. Blaming the network sends the reader after a problem
    // they do not have, and the browser path is the only path since #240, so
    // this sentence is the one a user sees. It is the backend's own wording
    // for any unusable body (aggregation.py `_freeze_to_ft`).
    expect(() => rainierMetrics([2560.0], 'furlongs')).toThrow(
      'Open-Meteo request failed. Try again later.',
    )
    expect(() => rainierMetrics([2560.0], 'furlongs')).not.toThrow(OpenMeteoUnreachable)
    expect(() => rainierMetrics([2560.0], 'furlongs')).not.toThrow(/Cannot reach/)
  })

  it('fails when the column carries numbers and no unit', () => {
    expect(() => rainierMetrics([2560.0], null)).toThrow(OpenMeteoBadBody)
  })

  it('needs no unit when the column is all null', () => {
    // The five models that publish no freezing level: no unit is needed and
    // none is missing.
    const m = rainierMetrics([null], null)
    expect(m?.freeze_min_ft).toBeNull()
    expect(m?.temp_min_f).toBe(3.3)
  })
})

// The cloud request's units (#581, #670). What is left of it is humidity,
// which has one unit and no parameter that selects another, so an answer with
// no `hourly_units` at all is read as it stands.
describe('cloud units', () => {
  const startMs = Date.parse('2026-07-21T00:00:00Z')
  const endMs = Date.parse('2026-07-21T00:01:00Z')

  it('needs no declared unit', () => {
    const p = cloudAnswer(['2026-07-21T00:00'])
    expect(cloudMetrics(p as never, startMs, endMs, 2000)?.cloud_deck_avg_ft).toBe(CLOUD_DECK_CEILING_FT)
  })
})

// The other weather units (#581). Every request asks for inches, Fahrenheit
// and mph, and Open-Meteo writes them back as "inch", "°F" and "mp/h"
// (measured 2026-10-01 on all eight models and the archive). A number in any
// other unit would rank as one of those, so it fails the batch the way an
// unreadable freezing level does. Port of the backend's tests in test_weather.py.
describe('weather units', () => {
  const LEVELS = [925, 850, 700, 600, 500]
  function declared(overrides: Record<string, string | undefined> = {}) {
    const payload = rainierPayload([null], null)
    Object.assign(payload.hourly, {
      ...Object.fromEntries(LEVELS.map((p) => [`wind_speed_${p}hPa`, [40.0]])),
      ...Object.fromEntries(LEVELS.map((p) => [`temperature_${p}hPa`, [20.0]])),
    })
    return { ...payload, hourly_units: { ...payload.hourly_units, ...overrides } }
  }
  const metrics = (payload: unknown) =>
    weatherMetrics(payload as never, RAINIER_WINDOW.startMs, RAINIER_WINDOW.endMs)
  const seriesOf = (payload: unknown) =>
    weatherSeries(payload as never, RAINIER_WINDOW.startMs, RAINIER_WINDOW.endMs)

  it('lets the measured units through', () => {
    expect(metrics(declared())?.precip_total_in).toBe(0)
  })

  it.each([
    ['precipitation', 'mm'],
    ['temperature_2m', '°C'],
    ['wind_speed_10m', 'km/h'],
    ['wind_speed_700hPa', 'km/h'],
    ['temperature_600hPa', '°C'],
  ])('fails the batch on %s in %s', (column, unit) => {
    const payload = declared({ [column]: unit })
    expect(() => metrics(payload)).toThrow(OpenMeteoBadBody)
    expect(() => seriesOf(payload)).toThrow('Open-Meteo request failed. Try again later.')
  })

  it('fails when a column carries numbers and declares no unit', () => {
    const { hourly } = declared()
    expect(() => metrics({ hourly })).toThrow(OpenMeteoBadBody)
  })

  it('needs no unit for a column of nulls the archive calls "undefined"', () => {
    const payload = rainierPayload([null], null)
    Object.assign(payload.hourly, {
      ...Object.fromEntries(LEVELS.map((p) => [`wind_speed_${p}hPa`, [null]])),
    })
    const units = Object.fromEntries(LEVELS.map((p) => [`wind_speed_${p}hPa`, 'undefined']))
    const archive = { ...payload, hourly_units: { ...payload.hourly_units, ...units } }
    expect(metrics(archive)?.wind_min_mph).toBe(10)
  })

  it('fails the analysis on a batch in another unit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        fakeResponse([{ ...hourlyPayload(), hourly_units: { ...WEATHER_UNITS, precipitation: 'mm' } }]),
      ),
    )
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toBeInstanceOf(OpenMeteoBadBody)
  })
})

// ── Fetch orchestration ────────────────────────────────────────────────────

const WINDOW = {
  startMs: Date.parse('2026-07-21T00:00:00Z'),
  endMs: Date.parse('2026-07-21T02:00:00Z'),
}

function hourlyPayload() {
  return {
    hourly_units: WEATHER_UNITS,
    hourly: {
      time: ['2026-07-21T00:00', '2026-07-21T01:00'],
      precipitation: [0.1, 0.2],
      temperature_2m: [50.0, 52.0],
      wind_speed_10m: [5.0, 7.0],
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  // Module-level state (per-location cache, pacer buckets) must not let one
  // test's successful fetch answer the next test from cache.
  resetOpenMeteoState()
})

// Every fetch names a model now; these tests are not about which one, so they
// all use the default. `models=` reaching the wire is asserted on its own below.
const MODEL = 'ecmwf_ifs025'

// The clock, pinned. WINDOW is a fixed date, so a real `Date.now()` would put it
// on the forecast side of the archive boundary today and on the archive side a
// few days from now (#123) — the endpoint under test would change with the wall
// calendar. `nowMs` is the only thing here that reads the clock.
const NOW_MS = Date.parse('2026-07-21T12:00:00Z')
const OPTS = { model: MODEL, nowMs: NOW_MS }

describe('fetchWeather', () => {
  it('normalizes the single-location object payload to one result', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(hourlyPayload())))
    const out = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    expect(out).toHaveLength(1)
    expect(out[0]?.precip_total_in).toBe(0.3)
    expect(out[0]?.series?.times).toHaveLength(2)
  })

  it('serves an identical repeat from the cache without refetching', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const coords = [{ latitude: 47.5, longitude: -121.9 }]
    await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, OPTS)
    const again = await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, OPTS)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(again[0]?.precip_total_in).toBe(0.3)
  })

  it('requests the level winds, the level temperatures and the freezing level alongside the surface variables', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    const url = new URL(String((fetchSpy.mock.calls[0] as unknown[])[0]))
    const hourly = (url.searchParams.get('hourly') ?? '').split(',')
    for (const name of [
      'wind_speed_925hPa',
      'wind_speed_850hPa',
      'wind_speed_700hPa',
      'wind_speed_600hPa',
      'wind_speed_500hPa',
      'temperature_925hPa',
      'temperature_850hPa',
      'temperature_700hPa',
      'temperature_600hPa',
      'temperature_500hPa',
      'freezing_level_height',
      'snowfall',
    ]) {
      expect(hourly).toContain(name)
    }
    // Sixteen variables is weight factor 1.6: max(1, vars x models/10) with
    // one model. The five level temperatures (#443) are what took the request
    // over the floor of 1; every set before them rode inside it. Snowfall
    // (#678) is the sixteenth.
    expect(hourly).toHaveLength(16)
  })

  it('fails the fetch when the freezing level unit is unreadable', async () => {
    // The throw has to clear both aggregation functions' degrade-to-null
    // handlers, or an unreadable unit would quietly drop every row in the
    // batch instead of saying anything.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse(rainierPayload([2560.0], 'furlongs'))),
    )
    await expect(
      fetchWeather(
        [{ latitude: 46.85, longitude: -121.76 }],
        RAINIER_WINDOW.startMs,
        RAINIER_WINDOW.endMs,
        // The clock at the window, so it is the forecast endpoint's whatever the day.
        { model: MODEL, nowMs: RAINIER_WINDOW.startMs },
      ),
    ).rejects.toThrow(OpenMeteoBadBody)
  })

  it('asks only for the hours the window needs (#212)', async () => {
    // The request used to name whole calendar days and the aggregation threw
    // the overhang away, in the visitor's own memory. Both bounds floor to the
    // hour, which cannot drop a stamp the inclusive filter keeps.
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      Date.parse('2026-07-21T09:30:00Z'),
      Date.parse('2026-07-21T14:45:00Z'),
      OPTS,
    )
    const params = new URL(String((fetchSpy.mock.calls[0] as unknown[])[0])).searchParams
    expect(params.get('start_hour')).toBe('2026-07-21T09:00')
    expect(params.get('end_hour')).toBe('2026-07-21T14:00')
    expect(params.get('start_date')).toBeNull()
    expect(params.get('end_date')).toBeNull()
  })

  it('asks for whole seconds rather than ISO text (#337)', async () => {
    // 11 bytes a stamp instead of 18, and a multiply instead of a regex and a
    // `Date.parse`. Measured over 540,000 stamps, which is a maximal
    // 1,500-destination analysis of a 15-day window: 63 ms of parsing became
    // 4 ms, and the raw response lost 11% of its bytes.
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      WINDOW.startMs,
      WINDOW.endMs,
      OPTS,
    )
    const params = new URL(String((fetchSpy.mock.calls[0] as unknown[])[0])).searchParams
    expect(params.get('timeformat')).toBe('unixtime')
    // Still UTC: unixtime is only true epoch seconds while the offset is zero.
    expect(params.get('timezone')).toBe('UTC')
  })

  it('asks for a single hour when the window is a point sample', async () => {
    // The window every Current analysis resolves to, and the one the whole-day
    // request wasted most on: measured 2026-08-23 over 50 locations, 97.3 KB
    // for the day against 32.8 KB for the hour.
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const moment = Date.parse('2026-07-21T13:00:00Z')
    await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      moment,
      moment + 60_000,
      OPTS,
    )
    const params = new URL(String((fetchSpy.mock.calls[0] as unknown[])[0])).searchParams
    expect(params.get('start_hour')).toBe('2026-07-21T13:00')
    expect(params.get('end_hour')).toBe('2026-07-21T13:00')
  })

  it('adjusts wind to the elevation the coordinate carries (#257)', async () => {
    const payload = hourlyPayload()
    Object.assign(payload.hourly, {
      wind_speed_925hPa: [7.0, 7.0],
      wind_speed_850hPa: [10.0, 10.0],
      wind_speed_700hPa: [30.0, 30.0],
      wind_speed_600hPa: [40.0, 40.0],
      wind_speed_500hPa: [50.0, 50.0],
    })
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(payload)))
    const out = await fetchWeather(
      // 8,000 ft between 850 hPa (1457 m) and 700 hPa (3012 m):
      // 10 + 20 * (981.4 / 1555) = 22.6226... → 22.6 at every hour.
      [{ latitude: 47.5, longitude: -121.9, elevation_ft: 8000 }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    expect(out[0]?.wind_avg_mph).toBe(22.6)
    expect(out[0]?.series?.wind_mph).toEqual([22.6, 22.6])
  })

  it('adjusts wind to the terrain elevation the response carries, when asked (#288)', async () => {
    // The forecast grid's option: a lattice point has no destination
    // elevation, but Open-Meteo reports the terrain height it resolved for
    // the coordinate, and that is real ground the sample stands on.
    const payload = hourlyPayload() as ReturnType<typeof hourlyPayload> & { elevation?: number }
    payload.elevation = 2438.4 // meters = 8,000 ft: between 850 and 700 hPa
    Object.assign(payload.hourly, {
      wind_speed_925hPa: [7.0, 7.0],
      wind_speed_850hPa: [10.0, 10.0],
      wind_speed_700hPa: [30.0, 30.0],
      wind_speed_600hPa: [40.0, 40.0],
      wind_speed_500hPa: [50.0, 50.0],
    })
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(payload)))
    const out = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      WINDOW.startMs,
      WINDOW.endMs, { ...OPTS, terrainElevation: true },
    )
    // Same interpolation as a destination at 8,000 ft: 10 + 20 * (981.4/1555).
    expect(out[0]?.wind_avg_mph).toBe(22.6)
    // And the row says which height that was, in whole feet (decision 0116).
    expect(out[0]?.terrain_ft).toBe(8000)

    // Without the option, the same coordinate keeps the 10 m wind — and the
    // two answers live under different cache keys, so neither poisons the
    // other at identical coordinates.
    const plain = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    expect(plain[0]?.wind_avg_mph).toBe(6.0) // mean of 5, 7
    expect(plain[0]).not.toHaveProperty('terrain_ft')
  })

  it('lets a claimed elevation beat the terrain option', async () => {
    // A destination's own height is more specific than the DEM's cell value.
    const payload = hourlyPayload() as ReturnType<typeof hourlyPayload> & { elevation?: number }
    payload.elevation = 500 // meters: below the lowest level, would stay 10 m
    Object.assign(payload.hourly, {
      wind_speed_925hPa: [7.0, 7.0],
      wind_speed_850hPa: [10.0, 10.0],
      wind_speed_700hPa: [30.0, 30.0],
      wind_speed_600hPa: [40.0, 40.0],
      wind_speed_500hPa: [50.0, 50.0],
    })
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(payload)))
    const out = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9, elevation_ft: 8000 }],
      WINDOW.startMs,
      WINDOW.endMs, { ...OPTS, terrainElevation: true },
    )
    expect(out[0]?.wind_avg_mph).toBe(22.6)
    // Read at its own height, so no terrain height to show.
    expect(out[0]).not.toHaveProperty('terrain_ft')
  })

  it('reads one place at terrain height and another at the surface, and keys them apart (#545)', async () => {
    // A peak and a lake at the same coordinate, neither with an elevation: the
    // peak is read at the terrain height, the lake at the 10 m wind, and the
    // second fetch must not be answered from the first one's entry.
    const payload = hourlyPayload() as ReturnType<typeof hourlyPayload> & { elevation?: number }
    payload.elevation = 2438.4 // meters = 8,000 ft: between 850 and 700 hPa
    Object.assign(payload.hourly, {
      wind_speed_925hPa: [7.0, 7.0],
      wind_speed_850hPa: [10.0, 10.0],
      wind_speed_700hPa: [30.0, 30.0],
      wind_speed_600hPa: [40.0, 40.0],
      wind_speed_500hPa: [50.0, 50.0],
    })
    const fetchSpy = vi.fn(async () => fakeResponse(payload))
    vi.stubGlobal('fetch', fetchSpy)
    const peak = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9, terrainFallback: true }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    const lake = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9, terrainFallback: false }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    expect(peak[0]?.wind_avg_mph).toBe(22.6)
    expect(lake[0]?.wind_avg_mph).toBe(6.0) // mean of 5, 7
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('reads peaks and pasted points at terrain height, lakes and trailheads at the surface (#545)', () => {
    // A peak stands above the model's terrain; a lake or trailhead sits on it.
    expect(terrainFallbackFor('peak')).toBe(true)
    expect(terrainFallbackFor('custom')).toBe(true)
    expect(terrainFallbackFor('lake')).toBe(false)
    expect(terrainFallbackFor('trailhead')).toBe(false)
    expect(terrainFallbackFor('crag')).toBe(false)
  })

  it('keys the cache by elevation, so a lattice point never reads a summit entry', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9, elevation_ft: 8000 }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9 }],
      WINDOW.startMs,
      WINDOW.endMs, OPTS,
    )
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('classifies HTTP 429 as rate limited, never as unreachable', async () => {
    // The 2026-07-29 regression: a 429 read as "unreachable" pointed the
    // retry at a server sharing the same exhausted IP (issue #180). A
    // scope-less 429 must throw immediately, with no fallback trigger.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse({}, 429)),
    )
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toBeInstanceOf(OpenMeteoRateLimited)
  })

  // The header is read by the pod's strict parser (`retryAfterSeconds`): a
  // value that is not whole seconds falls to the quota's own floor, and a 0
  // resumes after a second rather than at once.
  it.each([
    ['120', 120],
    ['1.5', 900],
    ['0', 1],
  ])('waits out a Retry-After of %s as %i seconds', async (header, wait) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        fakeResponse({ error: true, reason: 'Hourly API request limit exceeded.' }, 429, { 'Retry-After': header }),
      ),
    )
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toMatchObject({ scope: 'hourly', retryAfterS: wait })
  })

  // Rate limit quotas across all scopes report the same message.
  it.each([
    ['Daily API request limit exceeded.', 'daily'],
    ['Monthly API request limit exceeded.', 'monthly'],
    ['Hourly API request limit exceeded.', 'hourly'],
  ])('reports quota reached for a %s refusal', async (reason, scope) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse({ error: true, reason }, 429)),
    )
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toMatchObject({
      message: 'Open-Meteo quota reached. Try again later.',
      scope,
    })
  })

  it('resumes once after a minutely 429 and completes the batch', async () => {
    vi.useFakeTimers()
    try {
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce(
          fakeResponse({ error: true, reason: 'Minutely API request limit exceeded.' }, 429, { 'Retry-After': '1' }),
        )
        .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
      vi.stubGlobal('fetch', fetchSpy)
      const pending = fetchWeather(
        [{ latitude: 0, longitude: 0 }],
        WINDOW.startMs,
        WINDOW.endMs, OPTS,
      )
      await vi.advanceTimersByTimeAsync(1_100)
      const out = await pending
      expect(fetchSpy).toHaveBeenCalledTimes(2)
      expect(out[0]?.precip_total_in).toBe(0.3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('pays its weight again for the resumed request (#581)', async () => {
    // Open-Meteo bills the repeated request like any other. 250 places are five
    // batches of 80 weighted calls; the resume makes it six, 480 of the 550
    // budget, so a further 80 straight after must wait. Unpaid, the pacer
    // believed 400 were spent and let it through at once.
    vi.useFakeTimers()
    try {
      let first = true
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          if (first) {
            first = false
            return fakeResponse({ error: true, reason: 'Minutely API request limit exceeded.' }, 429, {
              'Retry-After': '1',
            })
          }
          const count = new URL(url).searchParams.get('latitude')!.split(',').length
          return fakeResponse(Array.from({ length: count }, hourlyPayload))
        }),
      )
      const places = (n: number, lon: number) =>
        Array.from({ length: n }, (_, i) => ({ latitude: i / 1000, longitude: lon }))
      const resumed = fetchWeather(places(250, 0), WINDOW.startMs, WINDOW.endMs, OPTS)
      await vi.advanceTimersByTimeAsync(1_100)
      await resumed
      const onPace = vi.fn()
      const next = fetchWeather(places(50, 1), WINDOW.startMs, WINDOW.endMs, { ...OPTS, onPace })
      await vi.advanceTimersByTimeAsync(0)
      expect(onPace).toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(120_000)
      await next
    } finally {
      vi.useRealTimers()
    }
  })

  it('caps the resume at a minute whatever Retry-After says (#581)', async () => {
    vi.useFakeTimers()
    try {
      const fetchSpy = vi
        .fn()
        .mockResolvedValueOnce(
          fakeResponse({ error: true, reason: 'Minutely API request limit exceeded.' }, 429, { 'Retry-After': '3600' }),
        )
        .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
      vi.stubGlobal('fetch', fetchSpy)
      const onPace = vi.fn()
      const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
        ...OPTS,
        onPace,
      })
      await vi.advanceTimersByTimeAsync(60_100)
      await pending
      expect(onPace).toHaveBeenCalledWith(60, 'quota')
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('classifies other HTTP statuses as an upstream error, not unreachable, and asks no more', async () => {
    // A 4xx says the request itself is wrong, which no other source or later
    // ask would answer differently.
    const fetchSpy = vi.fn(async () => fakeResponse({}, 403))
    vi.stubGlobal('fetch', fetchSpy)
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toBeInstanceOf(OpenMeteoHttpError)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('asks a 5xx again at once, then through the outage window, before it fails (record 0345)', async () => {
    vi.useFakeTimers()
    try {
      const fetchSpy = vi.fn(async () => fakeResponse({}, 502))
      vi.stubGlobal('fetch', fetchSpy)
      const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS)
      const failed = expect(pending).rejects.toBeInstanceOf(OpenMeteoHttpError)
      await vi.advanceTimersByTimeAsync(OUTAGE_WAITS_S.reduce((a, b) => a + b, 0) * 1000)
      await failed
      expect(fetchSpy).toHaveBeenCalledTimes(2 + OUTAGE_WAITS_S.length)
    } finally {
      vi.useRealTimers()
    }
  })

  it('finishes a batch whose 502 the very next ask answers, with no wait', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(fakeResponse({}, 502))
      .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const onPace = vi.fn()
    const out = await fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { ...OPTS, onPace })
    expect(out[0]?.precip_total_in).toBe(0.3)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(onPace).not.toHaveBeenCalled()
  })

  it('wraps network-level rejections too — the corporate-proxy case', async () => {
    // fetch rejects with a TypeError when the request never completes
    // (offline, DNS, blocked CORS). That must read as "unreachable", not
    // crash through as an unclassified error.
    // It is asked again through the run's outage window first (record 0345),
    // so the clock is faked to run it out.
    vi.useFakeTimers()
    try {
      const fetchSpy = vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      })
      vi.stubGlobal('fetch', fetchSpy)
      const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS)
      const failed = expect(pending).rejects.toBeInstanceOf(OpenMeteoUnreachable)
      await vi.advanceTimersByTimeAsync(OUTAGE_WAITS_S.reduce((a, b) => a + b, 0) * 1000)
      await failed
      expect(fetchSpy).toHaveBeenCalledTimes(2 + OUTAGE_WAITS_S.length)
    } finally {
      vi.useRealTimers()
    }
  })

  it('lets a user cancel pass through untranslated', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new DOMException('The user aborted a request.', 'AbortError')
      }),
    )
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('throws on a miscounted response instead of misaligning rows', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse([hourlyPayload(), hourlyPayload()])),
    )
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS),
    ).rejects.toBeInstanceOf(OpenMeteoBadBody)
    warn.mockRestore()
  })

  it('says a miscounted response failed, and counts it only in the console', async () => {
    // The body arrived, so this is the same fault as an unreadable unit and
    // owes the same sentence. #431: the reader met "Open-Meteo returned 2
    // results for 1 locations", a developer note with no remedy in it.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse([hourlyPayload(), hourlyPayload()])),
    )
    const failing = fetchWeather(
      [{ latitude: 0, longitude: 0 }],
      WINDOW.startMs,
      WINDOW.endMs,
      OPTS,
    )
    await expect(failing).rejects.toThrow(BAD_BODY_MESSAGE)
    await expect(failing).rejects.not.toThrow(/results for/)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('2 results for 1 location'))
    warn.mockRestore()
  })

  it('reports batch progress across chunks', async () => {
    const dests = Array.from({ length: 60 }, (_, i) => ({
      latitude: i,
      longitude: i,
    }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const count = new URL(url).searchParams.get('latitude')!.split(',').length
        return fakeResponse(Array.from({ length: count }, () => hourlyPayload()))
      }),
    )
    const seen: Array<[number, number]> = []
    await fetchWeather(dests, WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      onProgress: (processed, total) => seen.push([processed, total]),
    })
    // Two chunks (50 + 10) completing in either order: the processed counter
    // accumulates monotonically and ends at the full total.
    expect(seen).toHaveLength(2)
    expect(seen.every(([, total]) => total === 60)).toBe(true)
    expect(seen[0][0]).toBeLessThan(seen[1][0])
    expect(seen[1][0]).toBe(60)
  })

})

// An analysis's forecast (record 0362): the weather and the cloud column in
// one request a batch, so a row's two columns land together.
describe('fetchForecast', () => {
  const both = () => ({
    ...hourlyPayload(),
    hourly: { ...hourlyPayload().hourly, ...cloudAnswer(['2026-07-21T00:00', '2026-07-21T01:00']).hourly },
  })

  it('asks for the weather and the cloud in one request, priced on both lists', async () => {
    const urls: URL[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(new URL(url))
        return fakeResponse([both(), both()])
      }),
    )
    const coords = [
      { latitude: 1, longitude: 1, elevation_ft: 328 },
      { latitude: 2, longitude: 2, elevation_ft: 328 },
    ]
    const out = await fetchForecast(coords, WINDOW.startMs, WINDOW.endMs, OPTS)
    expect(urls).toHaveLength(1)
    expect(urls[0].searchParams.get('hourly')).toBe([...HOURLY_VARIABLES, ...CLOUD_VARIABLES].join(','))
    expect(urls[0].searchParams.get('temperature_unit')).toBe('fahrenheit')
    expect(out.weather.map((w) => w?.precip_total_in)).toEqual([0.3, 0.3])
    expect(out.cloud.every((c) => c?.cloud_deck_min_ft === CLOUD_DECK_CEILING_FT)).toBe(true)
    // 25 variables: 2.5 weighted calls a place, where two requests were 2.6.
    expect(callWeight(1, WINDOW.startMs, WINDOW.endMs, HOURLY_VARIABLES.length + CLOUD_VARIABLES.length)).toBe(2.5)
  })

  it('announces each batch once as it lands, and the cache hits at once', async () => {
    const dests = Array.from({ length: 60 }, (_, i) => ({ latitude: i, longitude: i, elevation_ft: 328 }))
    const spy = vi.fn(async (url: string) => {
      const count = new URL(url).searchParams.get('latitude')!.split(',').length
      return fakeResponse(Array.from({ length: count }, () => both()))
    })
    vi.stubGlobal('fetch', spy)
    const rounds: number[][] = []
    await fetchForecast(dests, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onBatch: (at) => rounds.push([...at]) })
    expect(rounds.map((r) => r.length).sort((a, b) => a - b)).toEqual([10, 50])
    expect(rounds.flat().sort((a, b) => a - b)).toEqual(dests.map((_, i) => i))

    const again: number[][] = []
    const out = await fetchForecast(dests, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onBatch: (at) => again.push([...at]) })
    expect(spy).toHaveBeenCalledTimes(2)
    expect(again).toEqual([dests.map((_, i) => i)])
    expect(out.weather.every((w) => w !== null)).toBe(true)
  })

  // Record 0471.
  describe('over a window inside one already fetched', () => {
    const place = [{ latitude: 1, longitude: 1, elevation_ft: 328 }]
    const FIRST_HOUR = WINDOW.startMs + 59 * 60_000
    const stub = () => {
      const spy = vi.fn(async () => fakeResponse(both()))
      vi.stubGlobal('fetch', spy)
      return spy
    }

    it('cuts the forecast, the weather alone and the cloud alone from it', async () => {
      const spy = stub()
      await fetchForecast(place, WINDOW.startMs, WINDOW.endMs, OPTS)
      const cut = await fetchForecast(place, WINDOW.startMs, FIRST_HOUR, OPTS)
      expect(cut.weather[0]?.precip_total_in).toBe(0.1)
      expect(cut.weather[0]?.series?.times).toEqual([WINDOW.startMs])
      expect(cut.cloud[0]?.series?.times).toEqual([WINDOW.startMs])
      expect((await fetchWeather(place, WINDOW.startMs, FIRST_HOUR, OPTS))[0]?.precip_total_in).toBe(0.1)
      expect((await fetchCloud(place, WINDOW.startMs, FIRST_HOUR, OPTS))[0]?.series?.times).toHaveLength(1)
      expect(spy).toHaveBeenCalledTimes(1)
    })

    it('asks again for a longer window, another model and another height', async () => {
      const spy = stub()
      await fetchForecast(place, WINDOW.startMs, WINDOW.endMs, OPTS)
      await fetchForecast(place, WINDOW.startMs, WINDOW.endMs + 3_600_000, OPTS)
      expect(spy).toHaveBeenCalledTimes(2)
      await fetchForecast(place, WINDOW.startMs, FIRST_HOUR, { ...OPTS, model: 'icon_seamless' })
      expect(spy).toHaveBeenCalledTimes(3)
      await fetchForecast([{ ...place[0], elevation_ft: 9000 }], WINDOW.startMs, FIRST_HOUR, OPTS)
      expect(spy).toHaveBeenCalledTimes(4)
    })

    it('never cuts a window from one another endpoint answered', async () => {
      const spy = stub()
      await fetchWeather(place, WINDOW.startMs, WINDOW.endMs, OPTS)
      // The clock has moved on, so the shorter window is the archive's now.
      await fetchWeather(place, WINDOW.startMs, FIRST_HOUR, { ...OPTS, nowMs: WINDOW.startMs + 200 * 86_400_000 })
      expect(spy).toHaveBeenCalledTimes(2)
    })
  })

  it('asks a window wholly in the archive for the weather alone', async () => {
    const urls: URL[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(new URL(url))
        return fakeResponse(hourlyPayload())
      }),
    )
    const out = await fetchForecast([{ latitude: 1, longitude: 1 }], WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      nowMs: WINDOW.startMs + 200 * 86_400_000,
    })
    expect(urls).toHaveLength(1)
    expect(urls[0].searchParams.get('hourly')).toBe(HOURLY_VARIABLES.join(','))
    expect(out.cloud).toEqual([null])
    expect(out.weather[0]?.precip_total_in).toBe(0.3)
  })
})

// The browser path is the one most analyses take, so the model reaching the
// wire matters here as much as it does on the server.
describe('the forecast model on the browser path', () => {
  const coords = [{ latitude: 47.5, longitude: -121.9 }]

  it('names the model on every request', async () => {
    const fetchSpy = vi.fn(async (_url: string) => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, { ...OPTS, model: 'gfs_hrrr' })

    const url = new URL(fetchSpy.mock.calls[0][0])
    expect(url.searchParams.get('models')).toBe('gfs_hrrr')
  })

  it('does not let two models share one cache entry', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, { ...OPTS, model: 'ecmwf_ifs025' })
    await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, { ...OPTS, model: 'gfs_seamless' })
    await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, { ...OPTS, model: 'ecmwf_ifs025' })

    // Two fetches, not three: the second model missed, the repeat of the first
    // still hit.
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  // Measured 2026-08-01: a batch 400s if a SINGLE one of its 50 locations is
  // outside a regional model's grid. Its own class because the remedy is
  // unlike every other failure here — not a wait, not a smaller area, but a
  // different model — and because it must never trigger the server fallback,
  // which reaches the same upstream and fails identically.
  it('classifies a regional model refusing a location as its own failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse({ error: true, reason: 'No data is available for this location' }, 400)),
    )
    await expect(
      fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, { ...OPTS, model: 'gfs_hrrr' }),
    ).rejects.toBeInstanceOf(OpenMeteoModelCoverage)
  })

  it('leaves an ordinary 400 as an ordinary HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse({ reason: 'Invalid date' }, 400)),
    )
    await expect(
      fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, { ...OPTS, model: 'gfs_hrrr' }),
    ).rejects.toBeInstanceOf(OpenMeteoHttpError)
  })
})

describe('fetchAqi', () => {
  it('cuts a shorter window from one already fetched (record 0471)', async () => {
    const spy = vi.fn(async () =>
      fakeResponse({ hourly: { time: ['2026-07-21T00:00', '2026-07-21T01:00'], us_aqi: [40, 80] } }),
    )
    vi.stubGlobal('fetch', spy)
    const at = [{ latitude: 3, longitude: 3 }]
    await fetchAqi(at, WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    const out = await fetchAqi(at, WINDOW.startMs, WINDOW.startMs + 59 * 60_000, { nowMs: NOW_MS })
    expect(out.results[0]).toMatchObject({ aqi_avg: 40, aqi_max: 40 })
    expect(out.failed).toEqual([false])
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('degrades any failure to nulls instead of throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => fakeResponse({}, 500)),
    )
    const out = await fetchAqi([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    // Flagged, so a re-analysis knows to ask again (#580).
    expect(out).toEqual({ results: [null], failed: [true], ageMs: 0 })
  })

  it('degrades a miscounted response to nulls', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse([{}, {}])))
    const out = await fetchAqi([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    expect(out).toEqual({ results: [null], failed: [true], ageMs: 0 })
  })

  it('flags a failed batch and leaves an answered null unflagged', async () => {
    // Two batches: the first answers with no data at either point (a real
    // null), the second fails. Only the failure is worth asking again.
    const coords = Array.from({ length: 51 }, (_, i) => ({ latitude: i / 100, longitude: 1 }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const size = new URL(url).searchParams.get('latitude')!.split(',').length
        return size === 50
          ? fakeResponse(coords.slice(0, 50).map(() => ({ hourly: {} })))
          : fakeResponse({}, 500)
      }),
    )
    const out = await fetchAqi(coords, WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    expect(out.results.every((r) => r === null)).toBe(true)
    expect(out.failed.slice(0, 50).every((f) => !f)).toBe(true)
    expect(out.failed[50]).toBe(true)
  })

  it('skips the fetch entirely when the window starts past the horizon', async () => {
    const fetchSpy = vi.fn()
    vi.stubGlobal('fetch', fetchSpy)
    const now = Date.parse('2026-07-01T00:00:00Z')
    const out = await fetchAqi(
      [{ latitude: 0, longitude: 0 }],
      Date.parse('2026-07-20T00:00:00Z'),
      Date.parse('2026-07-21T00:00:00Z'),
      { nowMs: now },
    )
    // Past the horizon is an answer, not a failure: nothing to ask again.
    expect(out).toEqual({ results: [null], failed: [false], ageMs: 0 })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('clamps the requested end to the last hour of the ~5-day horizon', async () => {
    // The whole-day request this replaced ended at 23:00 on the cap day, so
    // the hour bound has to end there too. Clamping to the instant instead
    // would quietly drop most of a day of real AQI.
    let requested: string | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        requested = new URL(url).searchParams.get('end_hour')
        return fakeResponse({ hourly: { time: [], us_aqi: [] } })
      }),
    )
    const now = Date.parse('2026-07-21T00:00:00Z')
    await fetchAqi(
      [{ latitude: 0, longitude: 0 }],
      now,
      now + 15 * 86_400_000,
      { nowMs: now },
    )
    expect(requested).toBe('2026-07-26T23:00')
  })

  // The horizon is published (#393), so the clamp has to follow the deployment
  // rather than a compiled copy: the calendar dims its later days by the same
  // number, and a fetch clamped elsewhere would empty a day drawn as covered.
  it('clamps to the horizon it is given rather than the compiled one', async () => {
    let requested: string | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        requested = new URL(url).searchParams.get('end_hour')
        return fakeResponse({ hourly: { time: [], us_aqi: [] } })
      }),
    )
    const now = Date.parse('2026-07-21T00:00:00Z')
    await fetchAqi([{ latitude: 0, longitude: 0 }], now, now + 15 * 86_400_000, {
      nowMs: now,
      aqiForecastDays: 3,
    })
    expect(requested).toBe('2026-07-24T23:00')
  })

  it('asks the air-quality host for whole seconds too (#337)', async () => {
    let params: URLSearchParams | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        params = new URL(url).searchParams
        return fakeResponse({ hourly: { time: [], us_aqi: [] } })
      }),
    )
    const now = Date.parse('2026-07-21T00:00:00Z')
    await fetchAqi([{ latitude: 0, longitude: 0 }], now, now + 86_400_000, { nowMs: now })
    expect(params!.get('timeformat')).toBe('unixtime')
    expect(params!.get('timezone')).toBe('UTC')
  })

  it('asks only for the hours the window needs (#212)', async () => {
    let params: URLSearchParams | null = null
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        params = new URL(url).searchParams
        return fakeResponse({ hourly: { time: [], us_aqi: [] } })
      }),
    )
    const now = Date.parse('2026-07-21T00:00:00Z')
    await fetchAqi(
      [{ latitude: 0, longitude: 0 }],
      Date.parse('2026-07-21T09:30:00Z'),
      Date.parse('2026-07-21T14:45:00Z'),
      { nowMs: now },
    )
    expect(params!.get('start_hour')).toBe('2026-07-21T09:00')
    expect(params!.get('end_hour')).toBe('2026-07-21T14:00')
    expect(params!.get('start_date')).toBeNull()
    expect(params!.get('end_date')).toBeNull()
  })
})

// ── Weighted-call accounting (mirror of backend openmeteo_weight) ──────────

describe('callWeight', () => {
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`)

  it('floors to one call per location for short windows and few variables', () => {
    expect(callWeight(50, day('2026-07-29'), day('2026-07-29'), 3)).toBe(50)
  })

  it('scales by days over 14 — the full-horizon worst case', () => {
    expect(callWeight(50, day('2026-07-01'), day('2026-07-16'), 3)).toBeCloseTo(
      50 * (16 / 14),
    )
  })

  it('prices the incident shape at one call per location per endpoint', () => {
    const weather = callWeight(908, day('2026-07-29'), day('2026-08-01'), 3)
    const aqi = callWeight(908, day('2026-07-29'), day('2026-08-01'), 1)
    expect(weather + aqi).toBe(1816)
  })

  it('multiplies the variable count by the model count', () => {
    // A request naming N models returns N series per variable, so it costs
    // the same as one model with N times the variables (issue #232). Nine
    // variables across three models is 27 series: factor 2.7.
    const d = day('2026-07-29')
    expect(callWeight(10, d, d, 9, 3)).toBe(callWeight(10, d, d, 27))
    expect(callWeight(10, d, d, 8, 3)).toBeCloseTo(10 * 2.4)
  })

  it('prices the browser weather request at 1.6 calls per location', () => {
    // The cost of #443 and #678, stated as a number rather than left to the
    // formula: the request carried ten variables and rode inside the floor of
    // 1, the five level temperatures took it to fifteen and a factor of 1.5,
    // and snowfall takes it to sixteen and 1.6.
    const d = day('2026-07-29')
    expect(callWeight(10, d, d, 10, 1)).toBe(10)
    expect(callWeight(10, d, d, 15, 1)).toBeCloseTo(10 * 1.5)
    expect(callWeight(10, d, d, HOURLY_VARIABLES.length, 1)).toBeCloseTo(10 * 1.6)
  })

  it('still floors three models at three variables to one call', () => {
    // The measurement behind the issue's three-model cap: 3 x 3 = 9 series is
    // under the floor, so comparing three models costs what one does.
    expect(callWeight(50, day('2026-07-29'), day('2026-07-29'), 3, 3)).toBe(50)
  })

  it.each([
    [1, 1.0],
    [2, 1.0],
    [3, 1.0],
    [4, 1.2],
    [5, 1.5],
    [8, 2.4],
  ])('prices %i models at three variables as %fx', (nModels, factor) => {
    const d = day('2026-07-29')
    expect(callWeight(100, d, d, 3, nModels)).toBeCloseTo(100 * factor)
  })

  it('defaults the model count to one and moves no existing answer', () => {
    const start = day('2026-07-29')
    const end = day('2026-08-01')
    expect(callWeight(908, start, end, 3)).toBe(callWeight(908, start, end, 3, 1))
    expect(callWeight(908, start, end, 3)).toBe(908)
  })
})


// ── The archive endpoint (issue #123) ──────────────────────────────────────
//
// A window older than the forecast endpoint's retention is answered from the
// archive instead. `windowSource` decides, mirrored with the backend, and the
// clock is pinned here so the decision is the test's rather than the calendar's.
describe('a window older than the forecast endpoint holds', () => {
  const coords = [{ latitude: 47.5, longitude: -121.9 }]
  // 200 days before NOW_MS, with a payload stamped to match.
  const ARCHIVE_WINDOW = {
    startMs: Date.parse('2026-01-02T00:00:00Z'),
    endMs: Date.parse('2026-01-02T02:00:00Z'),
  }

  function archivePayload() {
    return {
      // The archive declares the levels it does not serve as "undefined"
      // (measured 2026-10-01), beside the columns of nulls below.
      hourly_units: {
        ...WEATHER_UNITS,
        ...Object.fromEntries([925, 850, 700, 600, 500].map((p) => [`wind_speed_${p}hPa`, 'undefined'])),
      },
      hourly: {
        time: ['2026-01-02T00:00', '2026-01-02T01:00'],
        precipitation: [0.1, 0.2],
        temperature_2m: [30.0, 32.0],
        wind_speed_10m: [5.0, 7.0],
        // What the archive actually answers for the five levels: accepted, and
        // null at every hour (measured 2026-09-12).
        wind_speed_925hPa: [null, null],
        wind_speed_850hPa: [null, null],
        wind_speed_700hPa: [null, null],
        wind_speed_600hPa: [null, null],
        wind_speed_500hPa: [null, null],
      },
    }
  }

  it('goes to the archive endpoint and names no model', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(archivePayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(coords, ARCHIVE_WINDOW.startMs, ARCHIVE_WINDOW.endMs, {
      ...OPTS,
      model: 'gfs_hrrr',
    })

    const url = new URL(String((fetchSpy.mock.calls[0] as unknown[])[0]))
    expect(`${url.origin}${url.pathname}`).toBe(ARCHIVE_URL)
    // Never forwarded: the archive answers an unknown `models=` with a 200 and
    // plausible data, so a name it does not serve would be answered silently by
    // something else. Its own default is a reanalysis, one dataset everywhere.
    expect(url.searchParams.get('models')).toBeNull()
    // Everything else about the request is unchanged.
    expect(url.searchParams.get('start_hour')).toBe('2026-01-02T00:00')
    expect(url.searchParams.get('hourly')?.split(',')).toHaveLength(16)
  })

  it('keeps a recent window on the forecast endpoint', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(coords, WINDOW.startMs, WINDOW.endMs, OPTS)

    const url = new URL(String((fetchSpy.mock.calls[0] as unknown[])[0]))
    expect(`${url.origin}${url.pathname}`).toBe(FORECAST_URL)
    expect(url.searchParams.get('models')).toBe(MODEL)
  })

  it('does not let the two endpoints share one cache entry', async () => {
    // They answer the same coordinates from different data, and the boundary
    // between them moves with the clock, so an entry has to belong to the
    // endpoint that produced it.
    const fetchSpy = vi.fn(async () => fakeResponse(archivePayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const window = [ARCHIVE_WINDOW.startMs, ARCHIVE_WINDOW.endMs] as const

    await fetchWeather(coords, ...window, OPTS)
    await fetchWeather(coords, ...window, OPTS)
    // The same window, read as a forecast window: a miss, not the archive row.
    await fetchWeather(coords, ...window, {
      ...OPTS,
      nowMs: ARCHIVE_WINDOW.startMs + 60_000,
    })

    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('falls back to the 10 m wind where the levels come back null', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(archivePayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const out = await fetchWeather(
      [{ latitude: 47.5, longitude: -121.9, elevation_ft: 14_000 }],
      ARCHIVE_WINDOW.startMs,
      ARCHIVE_WINDOW.endMs,
      OPTS,
    )

    // No hour is dropped for a null level, only the wind sent back to 10 m.
    expect(out[0]?.wind_avg_mph).toBe(6)
    expect(out[0]?.wind_max_mph).toBe(7)
    expect(out[0]?.series?.wind_mph).toEqual([5, 7])
  })
})

// ── A window that crosses the boundary (issue #123) ────────────────────────
//
// Two fetches, one per endpoint, joined per location before the aggregation
// runs — so the ranking sees one series and the shared vectors stay the only
// definition of what an aggregate is.
describe('a window that crosses the archive boundary', () => {
  const coords = [{ latitude: 47.5, longitude: -121.9 }]
  // NOW_MS puts the boundary at 2026-05-27T00:00:00Z. The window has to open
  // more than a day before it to span at all: a window starting inside the last
  // local day before the seam is the forecast endpoint's whole
  // (ARCHIVE_STRADDLE_DAYS), which is the point of that tolerance.
  const SEAM_MS = Date.parse('2026-05-27T00:00:00Z')
  const SPANNING = {
    startMs: Date.parse('2026-05-25T22:00:00Z'),
    endMs: Date.parse('2026-05-27T01:00:00Z'),
  }

  function half(times: string[], precip: number[]) {
    return {
      hourly_units: WEATHER_UNITS,
      hourly: {
        time: times,
        precipitation: precip,
        temperature_2m: times.map(() => 50.0),
        wind_speed_10m: times.map(() => 5.0),
      },
    }
  }

  const archiveHalf = () => half(['2026-05-25T22:00', '2026-05-25T23:00'], [0.1, 0.2])
  const forecastHalf = () => half(['2026-05-27T00:00', '2026-05-27T01:00'], [0.4, 0.8])

  function bothHalves() {
    const bodies = [archiveHalf(), forecastHalf()]
    return vi.fn(async () => fakeResponse(bodies.shift()))
  }

  it('classifies the window as spanning at the pinned clock', () => {
    expect(windowSource(SPANNING.startMs, SPANNING.endMs, NOW_MS)).toBe('spanning')
    expect(archiveBoundaryMs(NOW_MS)).toBe(SEAM_MS)
  })

  it('asks each endpoint for its own hours, and names the model on one', async () => {
    const fetchSpy = bothHalves()
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, {
      ...OPTS,
      model: 'gfs_hrrr',
    })

    const urls = fetchSpy.mock.calls.map((c) => new URL(String((c as unknown[])[0])))
    expect(urls).toHaveLength(2)
    expect(`${urls[0].origin}${urls[0].pathname}`).toBe(ARCHIVE_URL)
    expect(`${urls[1].origin}${urls[1].pathname}`).toBe(FORECAST_URL)
    // Disjoint: the archive answers through the hour BEFORE the seam, because
    // both bounds are inclusive and a repeated hour would be counted twice.
    // The seam is the reader's local midnight before the UTC boundary (#579):
    // May 26 starts at 07:00Z in the pinned Pacific zone, so no local day is
    // split between the two endpoints.
    expect(urls[0].searchParams.get('start_hour')).toBe('2026-05-25T22:00')
    expect(urls[0].searchParams.get('end_hour')).toBe('2026-05-26T06:00')
    expect(urls[1].searchParams.get('start_hour')).toBe('2026-05-26T07:00')
    expect(urls[1].searchParams.get('end_hour')).toBe('2026-05-27T01:00')
    // The model rides only on the half a model answered.
    expect(urls[0].searchParams.get('models')).toBeNull()
    expect(urls[1].searchParams.get('models')).toBe('gfs_hrrr')
  })

  it('aggregates both halves as one series', async () => {
    vi.stubGlobal('fetch', bothHalves())
    const out = await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)

    // 0.1 + 0.2 + 0.4 + 0.8: every hour of both halves, counted once.
    expect(out[0]?.precip_total_in).toBe(1.5)
    expect(out[0]?.precip_max_in_hr).toBe(0.8)
    expect(out[0]?.series?.times).toHaveLength(4)
  })

  // East of UTC the boundary falls at 02:00 local on May 27, so the join moves
  // back to that day's midnight, 22:00Z on May 26.
  it('joins at the local midnight east of UTC too', async () => {
    vi.stubEnv('TZ', 'Europe/Berlin')
    try {
      const fetchSpy = bothHalves()
      vi.stubGlobal('fetch', fetchSpy)
      await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)
      const urls = fetchSpy.mock.calls.map((c) => new URL(String((c as unknown[])[0])))
      expect(urls[0].searchParams.get('end_hour')).toBe('2026-05-26T21:00')
      expect(urls[1].searchParams.get('start_hour')).toBe('2026-05-26T22:00')
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('drops a location whose halves disagree on units', async () => {
    // A total of inches and millimetres is a number with no meaning, so the row
    // degrades to no forecast the way every unreadable payload does.
    const bodies = [archiveHalf(), { ...forecastHalf(), hourly_units: { ...WEATHER_UNITS, precipitation: 'mm' } }]
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(bodies.shift())))
    const out = await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)

    expect(out).toEqual([null])
  })

  it('joins halves whose unserved units differ', async () => {
    // Measured 2026-09-13: the archive declares "undefined" for every
    // pressure-level wind it does not serve, where the forecast endpoint says
    // "mp/h". A column one side does not have is not a disagreement.
    const bodies = [
      { ...archiveHalf(), hourly_units: { ...WEATHER_UNITS, wind_speed_500hPa: 'undefined' } },
      { ...forecastHalf(), hourly_units: { ...WEATHER_UNITS, wind_speed_500hPa: 'mp/h' } },
    ]
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(bodies.shift())))
    const out = await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)

    expect(out[0]?.precip_total_in).toBe(1.5)
  })

  it('reads the freezing level in the served unit', async () => {
    // The archive answers the freezing level null under "undefined" (measured
    // 2026-09-13); the forecast half answers feet. The joined payload must
    // declare the served unit, or the reader refuses the forecast half's
    // numbers and the row has no weather at all.
    const archive = archiveHalf()
    const forecast = forecastHalf()
    const bodies = [
      {
        hourly_units: { ...WEATHER_UNITS, freezing_level_height: 'undefined' },
        hourly: { ...archive.hourly, freezing_level_height: [null, null] },
      },
      {
        hourly_units: { ...WEATHER_UNITS, freezing_level_height: 'ft' },
        hourly: { ...forecast.hourly, freezing_level_height: [8000, 9000] },
      },
    ]
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(bodies.shift())))
    const out = await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)

    expect(out[0]?.precip_total_in).toBe(1.5)
    expect(out[0]?.freeze_min_ft).toBe(8000)
    expect(out[0]?.freeze_max_ft).toBe(9000)
  })

  it('counts a repeated hour once', async () => {
    const bodies = [archiveHalf(), half(['2026-05-25T23:00', '2026-05-27T00:00'], [9.9, 0.4])]
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(bodies.shift())))
    const out = await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)

    expect(out[0]?.precip_total_in).toBe(0.7) // 0.1 + 0.2 + 0.4
    expect(out[0]?.series?.times).toHaveLength(3)
  })

  it('keys the joined series apart from either half alone', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(archiveHalf()))
    vi.stubGlobal('fetch', fetchSpy)

    await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)
    // The same coordinates and window read as one endpoint's: a miss, not the
    // joined row.
    await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, {
      ...OPTS,
      nowMs: SPANNING.startMs + 60_000,
    })
    // And the spanning fetch itself repeats from the cache.
    await fetchWeather(coords, SPANNING.startMs, SPANNING.endMs, OPTS)

    expect(fetchSpy).toHaveBeenCalledTimes(3) // two for the split, one for the half
  })

  it('prices each half on its own hours', async () => {
    // Two requests are two answers, so a spanning window spends twice — and
    // pricing it on the whole window would bill the archive half's months for
    // the forecast half as well. Measured through the pacer: fifty places over
    // forty days and one past the boundary book about 310 of the 550 a minute
    // priced per half, so a hundred places for a day (160) go straight out,
    // where the whole window priced on both halves would book 480 and hold them.
    expect(fetchSpans(WINDOW.startMs, WINDOW.endMs, NOW_MS)).toHaveLength(1)
    vi.useFakeTimers()
    try {
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
          const count = new URL(url).searchParams.get('latitude')!.split(',').length
          return fakeResponse(Array.from({ length: count }, hourlyPayload))
        }),
      )
      const places = (n: number, lon: number) =>
        Array.from({ length: n }, (_, i) => ({ latitude: i / 1000, longitude: lon }))
      const boundary = archiveBoundaryMs(NOW_MS)
      const startMs = boundary - 40 * DAY_MS
      const endMs = boundary + DAY_MS
      expect(windowSource(startMs, endMs, NOW_MS)).toBe('spanning')
      await fetchWeather(places(50, 0), startMs, endMs, OPTS)

      const onPace = vi.fn()
      const next = fetchWeather(places(100, 1), WINDOW.startMs, WINDOW.startMs + DAY_MS, { ...OPTS, onPace })
      await vi.advanceTimersByTimeAsync(0)
      expect(onPace).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(120_000)
      await next
    } finally {
      vi.useRealTimers()
    }
  })
})

// ── The model-coverage sentence ────────────────────────────────────────────

describe('the model-coverage sentence', () => {
  // The two constants are compared with the backend's `_coverage_message` in
  // `mirroredConstants.test.ts`, which reads the manifest (#380). This block
  // holds the other half: no surface spells the words for itself.
  it('is spelled in no surface that says it', () => {
    // Four wordings of one sentence is what issue #391 found. A surface that
    // types it again cannot be caught by a comparison against the backend,
    // because the comparison reads the constant.
    expect(analysisFailureSource).not.toContain(COVERAGE_PHRASE)
    expect(useModelCompareSource).not.toContain(COVERAGE_PHRASE)
    expect(analysisFailureSource).toContain('COVERAGE_MESSAGE_TAIL')
    expect(useModelCompareSource).toContain('COVERAGE_PHRASE')
  })
})

// ── Every message the Open-Meteo modules throw ─────────────────────────────

describe('the messages the Open-Meteo modules throw', () => {
  // The browser path is the only path since #240, and `useAnalyze` puts
  // `e.message` in the notice box unchanged, so a message thrown here is copy
  // the reader meets. `docs/STYLES.md` gives copy one shape: a sentence, no
  // raw exception text, and the standing `Try again later.` tail. #431 found
  // a throw carrying two counts and no tail; the linter holds every throw to
  // the tail now.
  it('give an unreadable reply one spelling', () => {
    // The sentence `_freeze_to_ft` and every other unusable body raises in
    // backend/app/services/aggregation.py.
    expect(BAD_BODY_MESSAGE).toBe('Open-Meteo request failed. Try again later.')
    expect(throwingSources.split(BAD_BODY_MESSAGE)).toHaveLength(2)
  })

  it('give a timeout the backend\'s sentence, spelled once (#545)', () => {
    // `classify_http_error` in backend/app/services/errors.py says this of an
    // httpx timeout against Open-Meteo; the browser reuses it rather than
    // describing one slow upstream two ways.
    expect(TIMEOUT_MESSAGE).toBe('Open-Meteo took too long. Try again later.')
    expect(throwingSources.split(TIMEOUT_MESSAGE)).toHaveLength(2)
  })
})

// The cloud request (#117, #670): a request of its own so an analysis that
// never ranks by cloud never pays for it.
describe('fetchCloud', () => {
  const startMs = Date.parse('2026-07-21T00:00:00Z')
  const endMs = Date.parse('2026-07-21T01:00:00Z')
  const body = (n: number) =>
    Array.from({ length: n }, () => cloudAnswer(['2026-07-21T00:00', '2026-07-21T01:00']))

  afterEach(() => {
    vi.unstubAllGlobals()
    resetOpenMeteoState()
  })

  it('asks for the cloud variables alone, with no unit parameter', async () => {
    const urls: URL[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        urls.push(new URL(url))
        return fakeResponse(body(2))
      }),
    )
    const coords = [
      { latitude: 1, longitude: 1, elevation_ft: 328 },
      { latitude: 2, longitude: 2, elevation_ft: 328 },
    ]
    const out = await fetchCloud(coords, startMs, endMs, { model: 'gfs_seamless', nowMs: startMs })
    expect(urls).toHaveLength(1)
    expect(urls[0].searchParams.get('hourly')).toBe(CLOUD_VARIABLES.join(','))
    // Humidity alone: the request carries no unit parameter at all.
    expect(urls[0].searchParams.has('temperature_unit')).toBe(false)
    expect(CLOUD_VARIABLES).toHaveLength(9)
    // A dry column that answered reads the ceiling, not null.
    expect(out[0]?.cloud_deck_min_ft).toBe(CLOUD_DECK_CEILING_FT)
  })

  // The archive answers every pressure-level humidity null (measured
  // 2026-11-13), so a window wholly in it asks nothing and reads no deck (#849).
  it('asks nothing for a window wholly in the archive', async () => {
    const spy = vi.fn()
    vi.stubGlobal('fetch', spy)
    const onProgress = vi.fn()
    const nowMs = startMs + 200 * 86_400_000
    const out = await fetchCloud([{ latitude: 1, longitude: 1 }, { latitude: 2, longitude: 2 }], startMs, endMs, {
      model: 'gfs_seamless',
      nowMs,
      onProgress,
    })
    expect(spy).not.toHaveBeenCalled()
    expect(out).toEqual([null, null])
    expect(onProgress).toHaveBeenCalledWith(2, 2)
  })

  it('counts its batches as they land', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(body(1))))
    const onProgress = vi.fn()
    await fetchCloud([{ latitude: 1, longitude: 1, elevation_ft: 328 }], startMs, endMs, {
      model: 'gfs_seamless',
      nowMs: startMs,
      onProgress,
    })
    expect(onProgress).toHaveBeenLastCalledWith(1, 1)
  })

  it('answers a second ask from the cache', async () => {
    const spy = vi.fn(async () => fakeResponse(body(1)))
    vi.stubGlobal('fetch', spy)
    const coords = [{ latitude: 1, longitude: 1, elevation_ft: 328 }]
    await fetchCloud(coords, startMs, endMs, { model: 'gfs_seamless', nowMs: startMs })
    await fetchCloud(coords, startMs, endMs, { model: 'gfs_seamless', nowMs: startMs })
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('costs 1 weighted call a location, beside the weather request\'s 1.6', () => {
    // 200 destinations over three days: 200 for the cloud column against 320
    // for the weather it rides beside. Nine variables sit at the floor of 10.
    const three = 3 * 24 * 3600 * 1000
    expect(callWeight(200, 0, three, CLOUD_VARIABLES.length, 1)).toBeCloseTo(200, 6)
  })
})

// ── The per-request deadline (#545) ────────────────────────────────────────
//
// Measured 2026-09-30: a 50-location batch answers in 1.5 to 1.8 s, with cold
// outliers of 7.7 and 19 s, and before the deadline a batch that never
// answered held the analysis until the reader cancelled.

// A request that never answers, ending only when its signal aborts, the way a
// real `fetch` rejects with the signal's reason.
function hang(_url: string, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    const signal = init?.signal
    if (!signal) return
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  })
}

describe('the per-request deadline', () => {
  let timeoutSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers()
    // `AbortSignal.timeout` runs on a timer the fake clock does not reach, so
    // the test stands in one that does, with the same reason a real one gives.
    timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
      const controller = new AbortController()
      setTimeout(() => controller.abort(new DOMException('signal timed out', 'TimeoutError')), ms)
      return controller.signal
    })
    // The pacer reads the clock, and the clock just changed.
    resetOpenMeteoState()
  })

  afterEach(() => {
    timeoutSpy.mockRestore()
    vi.useRealTimers()
  })

  // A run with its hedges spent, so a test can watch the deadline and the
  // retries alone.
  function noHedges(): RunBudget {
    const run = new RunBudget()
    while (run.hasHedge()) run.takeHedge()
    return run
  }

  it('gives every request the deadline, and asks a timed-out batch once more', async () => {
    const fetchSpy = vi
      .fn()
      .mockImplementationOnce(hang)
      .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      run: noHedges(),
    })

    await vi.advanceTimersByTimeAsync(REQUEST_DEADLINE_MS - 1)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    const out = await pending

    expect(timeoutSpy).toHaveBeenCalledWith(REQUEST_DEADLINE_MS)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(out[0]?.precip_total_in).toBe(0.3)
  })

  // The cold outliers #545 measured (7.7 s and 19 s) are what the second copy
  // is for: it goes once the first has been out for the hedge delay, and the
  // first answer wins, the other copy aborted.
  it('sends a second copy of a request still out after the hedge delay, and takes the first answer', async () => {
    const signals: AbortSignal[] = []
    const fetchSpy = vi
      .fn()
      .mockImplementationOnce((url: string, init?: RequestInit) => {
        signals.push(init!.signal!)
        return hang(url, init)
      })
      .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS)

    await vi.advanceTimersByTimeAsync(HEDGE_DEFAULT_MS - 1)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    const out = await pending
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(out[0]?.precip_total_in).toBe(0.3)
    // The copy that lost is stopped rather than left holding a host slot.
    expect(signals[0].aborted).toBe(true)
  })

  it('sends no more second copies than the run allows', async () => {
    const fetchSpy = vi.fn(hang)
    vi.stubGlobal('fetch', fetchSpy)
    const run = noHedges()
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { ...OPTS, run })
    const failed = expect(pending).rejects.toBeInstanceOf(OpenMeteoTimeout)
    await vi.advanceTimersByTimeAsync(HEDGE_DEFAULT_MS)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(120_000)
    await failed
  })

  // A stuck host (#849): the first copy and its hedge both time out, then the
  // run's outage window is spent asking again, said as an outage, and the
  // batch fails with the timeout sentence when the window closes. On the fake
  // clock: the first copy at 0 and its hedge at 5 s both time out by 17 s,
  // which opens the window; it waits 5 s and asks with the full deadline (to
  // 34 s), then waits 10 s and asks with the floor of 5 s, since 3 s are left
  // (to 49 s), and the window has closed.
  it('outlasts a stuck host through the run\'s outage window, then fails with the timeout sentence', async () => {
    const fetchSpy = vi.fn(hang)
    vi.stubGlobal('fetch', fetchSpy)
    const onPace = vi.fn()
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      onPace,
    })
    // Attached before the clock moves, so the rejection is never unhandled.
    const failed = expect(pending).rejects.toBeInstanceOf(OpenMeteoTimeout)

    await vi.advanceTimersByTimeAsync(48_999)
    expect(fetchSpy).toHaveBeenCalledTimes(4)
    await vi.advanceTimersByTimeAsync(1)
    await failed
    await expect(pending).rejects.toThrow(TIMEOUT_MESSAGE)
    expect(fetchSpy).toHaveBeenCalledTimes(4)
    expect(onPace.mock.calls).toEqual([
      [OUTAGE_WAITS_S[0], 'outage'],
      [OUTAGE_WAITS_S[1], 'outage'],
    ])
  })

  it('finishes the batch when the host answers after an outage wait', async () => {
    const fetchSpy = vi
      .fn()
      .mockImplementationOnce(hang)
      .mockImplementationOnce(hang)
      .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const onPace = vi.fn()
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      onPace,
    })

    // The first copy and its hedge time out at 12 s and 17 s.
    await vi.advanceTimersByTimeAsync(HEDGE_DEFAULT_MS + REQUEST_DEADLINE_MS)
    expect(onPace).toHaveBeenCalledWith(OUTAGE_WAITS_S[0], 'outage')
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(OUTAGE_WAITS_S[0] * 1000)
    const out = await pending
    expect(fetchSpy).toHaveBeenCalledTimes(3)
    expect(out[0]?.precip_total_in).toBe(0.3)
  })

  // One window for the whole run, not one per batch (record 0345): a fetch
  // handed a run whose window has already closed fails at its first outage.
  it('does not open a second outage window for a run that has spent one', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse({}, 503))
    vi.stubGlobal('fetch', fetchSpy)
    const run = new RunBudget()
    run.outageLeftMs()
    await vi.advanceTimersByTimeAsync(OUTAGE_WAITS_S.reduce((a, b) => a + b, 0) * 1000)
    const onPace = vi.fn()
    await expect(
      fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { ...OPTS, run, onPace }),
    ).rejects.toBeInstanceOf(OpenMeteoHttpError)
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(onPace).not.toHaveBeenCalled()
  })

  it('lets the reader\'s cancel through as a cancel, and does not retry it', async () => {
    const fetchSpy = vi.fn(hang)
    vi.stubGlobal('fetch', fetchSpy)
    const controller = new AbortController()
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      signal: controller.signal,
    })
    const cancelled = expect(pending).rejects.toMatchObject({ name: 'AbortError' })

    await vi.advanceTimersByTimeAsync(1_000)
    controller.abort()
    await cancelled
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('degrades a timed-out air-quality batch to nulls, as it does any failure', async () => {
    const fetchSpy = vi.fn(hang)
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchAqi([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      nowMs: NOW_MS,
    })

    await vi.advanceTimersByTimeAsync(REQUEST_DEADLINE_MS)
    expect(await pending).toEqual({ results: [null], failed: [true], ageMs: 0 })
    // Air quality is best-effort and asks once: a retry would delay the
    // ranking for a column it can do without.
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })
})

// ── The air-quality pacer speaks (#545) ────────────────────────────────────

describe('fetchAqi pacing', () => {
  // The analysis awaits air quality before it ranks, so a silent sleep in its
  // pacer froze the overlay at the end of an analysis with nothing said.

  // 50 locations over a 100-day window: 50 x 100/14 = 357.1 weighted calls a
  // batch. Two batches are 714.3 against 550 in any minute, so the second is
  // booked when the first leaves the window, 60 s later.
  const LONG = { startMs: NOW_MS - 99 * 86_400_000, endMs: NOW_MS }
  const FIFTY = Array.from({ length: 50 }, (_, i) => ({ latitude: i / 100, longitude: 0 }))
  const HUNDRED = Array.from({ length: 100 }, (_, i) => ({ latitude: i / 100, longitude: 1 }))

  beforeEach(() => {
    vi.useFakeTimers()
    resetOpenMeteoState()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('reports a deficit in its own budget through onPace', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(FIFTY.map(() => ({ hourly: {} })))))
    const onPace = vi.fn()
    const pending = fetchAqi(HUNDRED, LONG.startMs, LONG.endMs, { nowMs: NOW_MS, onPace })

    await vi.advanceTimersByTimeAsync(0)
    expect(onPace).toHaveBeenCalledExactlyOnceWith(60)
    await vi.advanceTimersByTimeAsync(60_000)
    expect((await pending).results).toHaveLength(100)
  })

  // Record 0347: a booking that slept through its run's cancel never became a
  // request, so it gives its share back. Fifty places spend 357 at once; a
  // hundred more are booked to start 60 s and 120 s in, and the run is
  // cancelled while they sleep. Without the release, the next fifty would
  // start behind both bookings, 119 s away; with it they wait only for the
  // first fifty to leave the minute.
  it('gives back the bookings of a run cancelled while they slept', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const count = new URL(url).searchParams.get('latitude')!.split(',').length
      return fakeResponse(Array.from({ length: count }, () => ({ hourly: {} })))
    }))
    await fetchAqi(FIFTY, LONG.startMs, LONG.endMs, { nowMs: NOW_MS })
    const controller = new AbortController()
    const cancelled = fetchAqi(HUNDRED, LONG.startMs, LONG.endMs, { nowMs: NOW_MS, signal: controller.signal })
    const settled = expect(cancelled).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(1_000)
    controller.abort()
    await settled

    const onPace = vi.fn()
    const later = Array.from({ length: 50 }, (_, i) => ({ latitude: i / 100, longitude: 2 }))
    const next = fetchAqi(later, LONG.startMs, LONG.endMs, { nowMs: NOW_MS, onPace })
    await vi.advanceTimersByTimeAsync(0)
    expect(onPace).toHaveBeenCalledExactlyOnceWith(59)
    await vi.advanceTimersByTimeAsync(60_000)
    expect((await next).results).toHaveLength(50)
  })

  it('prices the hours it asks for, not the window it was handed (#581)', async () => {
    // A 31-day window reaching past the air-quality horizon asks for its first
    // six days only. Priced on those, eleven batches of 50 are 550, which is
    // one minute's budget and no wait; priced on all 31 days they were 1,218,
    // and the last batches waited out a minute for spend that never happened.
    const many = Array.from({ length: 550 }, (_, i) => ({ latitude: i / 1000, longitude: 2 }))
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(FIFTY.map(() => ({ hourly: {} })))))
    const onPace = vi.fn()
    const pending = fetchAqi(many, NOW_MS, NOW_MS + 30 * 86_400_000, { nowMs: NOW_MS, onPace })

    await vi.advanceTimersByTimeAsync(0)
    expect(onPace).not.toHaveBeenCalled()
    expect((await pending).results).toHaveLength(550)
  })

  it('spends no more than a minute of budget in any minute (#581)', async () => {
    // The token bucket this replaced started full and refilled at the full
    // rate, so after spending its 550 at once it let the next 50 go in 5.5 s:
    // 600 in six seconds, and 1,100 in the first minute. The next batch now
    // waits for the first minute's spend to leave the window.
    const many = Array.from({ length: 550 }, (_, i) => ({ latitude: i / 1000, longitude: 3 }))
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(FIFTY.map(() => ({ hourly: {} })))))
    await fetchAqi(many, WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    const onPace = vi.fn()
    const pending = fetchAqi(FIFTY, WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS, onPace })

    await vi.advanceTimersByTimeAsync(0)
    expect(onPace).toHaveBeenCalledExactlyOnceWith(60)
    await vi.advanceTimersByTimeAsync(60_000)
    expect((await pending).results).toHaveLength(50)
  })

  it('says nothing when the budget covers the batch', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse([{ hourly: {} }])))
    const onPace = vi.fn()
    await fetchAqi([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      nowMs: NOW_MS,
      onPace,
    })
    expect(onPace).not.toHaveBeenCalled()
  })
})

// ── Columns kept for an elevation still being looked up (#643, #673) ──────
//
// A pasted list's elevations come from the pod, which can take seconds on a
// busy map server. Open-Meteo is never sent an elevation, so the requests
// leave at once and each row is reduced at what is known; a caller that kept
// the raw column reduces it again, through the same function, at the height
// the lookup returns.

describe('columns kept for a lookup still out (#673)', () => {
  // The level winds of the #257 test: 8,000 ft reads 22.6 mph, and a place
  // with no elevation keeps the 10 m mean of 6.0.
  function windyPayload(elevationM?: number) {
    const payload = hourlyPayload() as ReturnType<typeof hourlyPayload> & { elevation?: number }
    if (elevationM !== undefined) payload.elevation = elevationM
    Object.assign(payload.hourly, {
      wind_speed_925hPa: [7.0, 7.0],
      wind_speed_850hPa: [10.0, 10.0],
      wind_speed_700hPa: [30.0, 30.0],
      wind_speed_600hPa: [40.0, 40.0],
      wind_speed_500hPa: [50.0, 50.0],
    })
    return payload
  }
  const PLACE = [{ latitude: 47.5, longitude: -121.9 }]

  it('hands each fetched column to onColumn by index, beside the row reduced at what is known', async () => {
    const fetchSpy = vi.fn(async (url: string) => {
      const count = new URL(url).searchParams.get('latitude')!.split(',').length
      return fakeResponse(Array.from({ length: count }, () => windyPayload()))
    })
    vi.stubGlobal('fetch', fetchSpy)
    const places = [PLACE[0], { latitude: 47.6, longitude: -121.9 }]
    const kept: [number, number[] | undefined][] = []
    const out = await fetchWeather(places, WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      onColumn: (i, column) => kept.push([i, column.hourly?.wind_speed_925hPa as number[] | undefined]),
    })
    expect(kept).toEqual([
      [0, [7.0, 7.0]],
      [1, [7.0, 7.0]],
    ])
    expect(out.map((r) => r?.wind_avg_mph)).toEqual([6.0, 6.0])
  })

  it('reduces a kept column again at the height the lookup returns, and caches it there', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(windyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    let kept: HourlyPayload | undefined
    const out = await fetchWeather(PLACE, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onColumn: (_, c) => (kept = c) })
    expect(out[0]?.wind_avg_mph).toBe(6.0)
    const placed = { ...PLACE[0], elevation_ft: 8000 }
    expect(reduceWeather(kept!, placed, WINDOW.startMs, WINDOW.endMs, OPTS)?.wind_avg_mph).toBe(22.6)
    // The same place claimed at that elevation is the entry just written.
    const again = await fetchWeather([placed], WINDOW.startMs, WINDOW.endMs, OPTS)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(again[0]?.wind_avg_mph).toBe(22.6)
  })

  it('skips the cache for a place with no elevation when its column is wanted, and reads it for one that has', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(windyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(PLACE, WINDOW.startMs, WINDOW.endMs, OPTS)
    // A cached row has no column to hand over, so the place is asked again.
    await fetchWeather(PLACE, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onColumn: () => {} })
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    // A place that knows its elevation needs no column, so its cache entry
    // serves and onColumn never fires.
    const known = [{ ...PLACE[0], elevation_ft: 8000 }]
    await fetchWeather(known, WINDOW.startMs, WINDOW.endMs, OPTS)
    const kept: number[] = []
    await fetchWeather(known, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onColumn: (i) => kept.push(i) })
    expect(fetchSpy).toHaveBeenCalledTimes(3)
    expect(kept).toEqual([])
  })

  it('reads the cache for a place no lookup will place', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(windyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(PLACE, WINDOW.startMs, WINDOW.endMs, OPTS)
    await fetchWeather(PLACE, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onColumn: () => {}, awaitsHeight: () => false })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('falls back to the terrain height where the lookup found nothing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(windyPayload(2438.4))))
    const place = { ...PLACE[0], terrainFallback: true }
    let kept: HourlyPayload | undefined
    const out = await fetchWeather([place], WINDOW.startMs, WINDOW.endMs, { ...OPTS, onColumn: (_, c) => (kept = c) })
    expect(out[0]?.wind_avg_mph).toBe(22.6)
    expect(reduceWeather(kept!, { ...place, elevation_ft: null }, WINDOW.startMs, WINDOW.endMs, OPTS)?.wind_avg_mph).toBe(22.6)
  })

  it('holds the cloud column to the same rules', async () => {
    const cloudBody = [cloudAnswer(['2026-07-21T00:00', '2026-07-21T01:00'])]
    const fetchSpy = vi.fn(async () => fakeResponse(cloudBody))
    vi.stubGlobal('fetch', fetchSpy)
    const cloudOpts = { model: 'gfs_seamless', nowMs: WINDOW.startMs }
    let kept: HourlyPayload | undefined
    await fetchCloud(PLACE, WINDOW.startMs, WINDOW.endMs, { ...cloudOpts, onColumn: (_, c) => (kept = c) })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const placed = { ...PLACE[0], elevation_ft: 328 }
    expect(reduceCloud(kept!, placed, WINDOW.startMs, WINDOW.endMs, cloudOpts)?.cloud_deck_avg_ft).toBe(CLOUD_DECK_CEILING_FT)
    // Cached under the elevation it was reduced at.
    await fetchCloud([placed], WINDOW.startMs, WINDOW.endMs, cloudOpts)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })
})

// ── Open requests per host (#783) ──────────────────────────────────────────
//
// Measured 2026-10-21 (record 0203): Open-Meteo lets one address hold five
// requests open on one host and refuses the sixth with `Too many concurrent
// requests`, in about 0.7 s and with no Retry-After. Each host counts its own
// five, so the air-quality and archive hosts answer while the forecast host
// refuses.

const FORECAST_HOST = 'api.open-meteo.com'
const ARCHIVE_HOST = 'archive-api.open-meteo.com'
const AIR_QUALITY_HOST = 'air-quality-api.open-meteo.com'
const TOO_MANY_OPEN = { error: true, reason: 'Too many concurrent requests' }
const RATE_LIMITING = 'Open-Meteo is rate-limiting. Try again later.'

// One answer per location the request names, of the kind its host and
// variables ask for.
function answerFor(url: URL): Response {
  const count = url.searchParams.get('latitude')!.split(',').length
  if (url.host === AIR_QUALITY_HOST) return fakeResponse(Array.from({ length: count }, () => ({ hourly: {} })))
  if (url.searchParams.get('hourly')!.includes('relative_humidity')) {
    return fakeResponse(Array.from({ length: count }, () => cloudAnswer(['2026-07-21T00:00', '2026-07-21T01:00'])))
  }
  return fakeResponse(Array.from({ length: count }, hourlyPayload))
}

// A fetch whose answers wait until the test lets them go, counting the
// requests each host holds open and the most it ever held at once.
function heldFetch() {
  const open = new Map<string, number>()
  const most = new Map<string, number>()
  const held: Array<() => void> = []
  const spy = vi.fn((input: string) => {
    const url = new URL(input)
    const now = (open.get(url.host) ?? 0) + 1
    open.set(url.host, now)
    most.set(url.host, Math.max(most.get(url.host) ?? 0, now))
    return new Promise<Response>((resolve) => {
      held.push(() => {
        open.set(url.host, open.get(url.host)! - 1)
        resolve(answerFor(url))
      })
    })
  })
  vi.stubGlobal('fetch', spy)
  return {
    spy,
    held,
    openOn: (host: string) => open.get(host) ?? 0,
    mostOn: (host: string) => most.get(host) ?? 0,
    // Answers every request open now.
    answerAll: () => held.splice(0).forEach((answer) => answer()),
  }
}

const placesAt = (n: number, lon: number) =>
  Array.from({ length: n }, (_, i) => ({ latitude: i / 1000, longitude: lon }))

describe('one pool of open requests per host (#783)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    // The pacer reads the clock, and the clock just changed.
    resetOpenMeteoState()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // Answers whatever is open, and moves the clock on when nothing is, so a
  // pacer's sleep ends, until `done` says every fetch has settled.
  async function runUntil(wire: ReturnType<typeof heldFetch>, done: () => boolean) {
    for (let step = 0; step < 500 && !done(); step++) {
      await vi.advanceTimersByTimeAsync(0)
      if (wire.held.length > 0) wire.answerAll()
      else await vi.advanceTimersByTimeAsync(5_000)
    }
    expect(done()).toBe(true)
  }

  it('never holds more than four open on the forecast host across the weather and cloud fetches', async () => {
    // 300 places are six batches of each. Each fetch runs four at a time of
    // its own, so before the pool the two held eight open on one host, and
    // Open-Meteo refused three of them.
    const wire = heldFetch()
    const places = placesAt(300, 0)
    let settled = 0
    const weather = fetchWeather(places, WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => settled++)
    const cloud = fetchCloud(places, WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => settled++)

    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)
    await runUntil(wire, () => settled === 2)

    expect(wire.mostOn(FORECAST_HOST)).toBe(4)
    expect(wire.spy).toHaveBeenCalledTimes(12)
    expect((await weather).every((r) => r !== null)).toBe(true)
    expect(await cloud).toHaveLength(300)
  })

  it('lets an air-quality request through while four weather requests are open', async () => {
    const wire = heldFetch()
    let settled = 0
    const weather = fetchWeather(placesAt(200, 0), WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => settled++)
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)

    const aqi = fetchAqi(placesAt(1, 1), WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS }).finally(() => settled++)
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(AIR_QUALITY_HOST)).toBe(1)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)

    await runUntil(wire, () => settled === 2)
    await weather
    expect((await aqi).failed).toEqual([false])
  })

  it('lets a spanning window\'s archive request through while four forecast requests are open', async () => {
    // NOW_MS puts the archive boundary at 2026-05-27, so this window opens on
    // the archive host and closes on the forecast host.
    const spanning = { startMs: Date.parse('2026-05-25T22:00:00Z'), endMs: Date.parse('2026-05-27T01:00:00Z') }
    expect(windowSource(spanning.startMs, spanning.endMs, NOW_MS)).toBe('spanning')
    const wire = heldFetch()
    let settled = 0
    const forecast = fetchWeather(placesAt(200, 0), WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => settled++)
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)

    const span = fetchWeather(placesAt(1, 1), spanning.startMs, spanning.endMs, OPTS).finally(() => settled++)
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(ARCHIVE_HOST)).toBe(1)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)

    await runUntil(wire, () => settled === 2)
    await forecast
    await span
    // The spanning fetch's forecast half waited its turn and still went out.
    expect(wire.mostOn(FORECAST_HOST)).toBe(4)
    expect(wire.spy).toHaveBeenCalledTimes(6)
  })

  it('asks a refused request once more a second later, saying nothing on the overlay', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(fakeResponse(TOO_MANY_OPEN, 429))
      .mockResolvedValueOnce(fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const onPace = vi.fn()
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { ...OPTS, onPace })

    await vi.advanceTimersByTimeAsync(990)
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(20)
    const out = await pending

    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(out[0]?.precip_total_in).toBe(0.3)
    // A second's wait is under the pacer's three, and would only flash.
    expect(onPace).not.toHaveBeenCalled()
  })

  it('books the pacer once for a batch refused and asked again', async () => {
    // 250 places are five batches of 80 weighted calls, 400 of the 550. The
    // refusal was never counted, so the second ask books nothing and a further
    // 80 fit at once. Booked twice, the pacer would believe 480 were spent and
    // make the next batch wait out the minute.
    let first = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        if (first) {
          first = false
          return fakeResponse(TOO_MANY_OPEN, 429)
        }
        return answerFor(new URL(input))
      }),
    )
    const refused = fetchWeather(placesAt(250, 0), WINDOW.startMs, WINDOW.endMs, OPTS)
    await vi.advanceTimersByTimeAsync(1_100)
    await refused

    const onPace = vi.fn()
    const next = fetchWeather(placesAt(50, 1), WINDOW.startMs, WINDOW.endMs, { ...OPTS, onPace })
    await vi.advanceTimersByTimeAsync(0)
    await next
    expect(onPace).not.toHaveBeenCalled()
  })

  it('fails with the rate-limit sentence when the second ask is refused too', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(TOO_MANY_OPEN, 429))
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, OPTS)
    const failed = expect(pending).rejects.toMatchObject({ message: RATE_LIMITING, scope: 'concurrency' })

    await vi.advanceTimersByTimeAsync(5_000)
    await failed
    await expect(pending).rejects.toBeInstanceOf(OpenMeteoRateLimited)
    // One more ask, not a loop.
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('asks a refused air-quality request once more too', async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce(fakeResponse(TOO_MANY_OPEN, 429))
      .mockResolvedValueOnce(fakeResponse([{ hourly: {} }]))
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchAqi([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })

    await vi.advanceTimersByTimeAsync(1_100)
    expect(await pending).toEqual({ results: [null], failed: [false], ageMs: 0 })
    expect(fetchSpy).toHaveBeenCalledTimes(2)
  })

  it('lets a cancel during the second\'s wait through as a cancel, and frees the slot', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => fakeResponse(TOO_MANY_OPEN, 429)))
    const controller = new AbortController()
    const pending = fetchWeather([{ latitude: 0, longitude: 0 }], WINDOW.startMs, WINDOW.endMs, {
      ...OPTS,
      signal: controller.signal,
    })
    const cancelled = expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(500)
    controller.abort()
    await cancelled
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1)

    // All four slots are free again: four batches go out at once.
    const wire = heldFetch()
    let settled = false
    const after = fetchWeather(placesAt(200, 1), WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => (settled = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)
    await runUntil(wire, () => settled)
    await after
  })

  it('lets a cancel while queued for a slot through as a cancel, holding no slot', async () => {
    const wire = heldFetch()
    let settled = false
    const holding = fetchWeather(placesAt(200, 0), WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => (settled = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)

    const controller = new AbortController()
    const queued = fetchWeather(placesAt(1, 1), WINDOW.startMs, WINDOW.endMs, { ...OPTS, signal: controller.signal })
    const cancelled = expect(queued).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(0)
    controller.abort()
    await cancelled
    expect(wire.spy).toHaveBeenCalledTimes(4)

    await runUntil(wire, () => settled)
    await holding
    // The cancelled request never reached the wire.
    expect(wire.spy).toHaveBeenCalledTimes(4)
  })

  it('empties the pools on reset', async () => {
    const wire = heldFetch()
    let settled = false
    const holding = fetchWeather(placesAt(200, 0), WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => (settled = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(4)

    resetOpenMeteoState()
    let fresh = false
    const after = fetchWeather(placesAt(1, 1), WINDOW.startMs, WINDOW.endMs, OPTS).finally(() => (fresh = true))
    await vi.advanceTimersByTimeAsync(0)
    expect(wire.openOn(FORECAST_HOST)).toBe(5)

    await runUntil(wire, () => settled && fresh)
    await holding
    await after
  })
})

// ── Weather sources as a list (record 0345) ────────────────────────────────

describe('weather sources', () => {
  // A deployment's own Open-Meteo, as `open_meteo_sources.py` publishes one:
  // forecast and air quality, no archive, no pacing.
  const MIRROR = {
    name: 'mirror' as const,
    forecast_url: 'https://om.example.org/v1/forecast',
    archive_url: null,
    air_quality_url: 'https://om.example.org/v1/air-quality',
    paced: false,
  }
  const PUBLIC = {
    name: 'open-meteo' as const,
    forecast_url: FORECAST_URL,
    archive_url: ARCHIVE_URL,
    air_quality_url: 'https://air-quality-api.open-meteo.com/v1/air-quality',
    paced: true,
  }
  const ONE = [{ latitude: 0, longitude: 0 }]
  const hostOf = (call: unknown[]) => new URL(call[0] as string).host
  let timeoutSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers()
    // The same stand-in the deadline tests use, for the same reason.
    timeoutSpy = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms: number) => {
      const controller = new AbortController()
      setTimeout(() => controller.abort(new DOMException('signal timed out', 'TimeoutError')), ms)
      return controller.signal
    })
    resetOpenMeteoState()
    setOpenMeteoSources([MIRROR, PUBLIC])
  })

  afterEach(() => {
    timeoutSpy.mockRestore()
    vi.useRealTimers()
  })

  it('asks the first source, and no other when it answers', async () => {
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    const out = await fetchWeather(ONE, WINDOW.startMs, WINDOW.endMs, OPTS)
    expect(out[0]?.precip_total_in).toBe(0.3)
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['om.example.org'])
  })

  it('moves to the next source when one fails twice, with no wait', async () => {
    const fetchSpy = vi.fn(async (url: string) =>
      url.startsWith(MIRROR.forecast_url) ? fakeResponse({}, 502) : fakeResponse(hourlyPayload()),
    )
    vi.stubGlobal('fetch', fetchSpy)
    const onPace = vi.fn()
    const out = await fetchWeather(ONE, WINDOW.startMs, WINDOW.endMs, { ...OPTS, onPace })
    expect(out[0]?.precip_total_in).toBe(0.3)
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['om.example.org', 'om.example.org', 'api.open-meteo.com'])
    expect(onPace).not.toHaveBeenCalled()
  })

  it('sends the second copy of a slow request to the next source', async () => {
    const fetchSpy = vi.fn((url: string, init?: RequestInit) =>
      url.startsWith(MIRROR.forecast_url) ? hang(url, init) : Promise.resolve(fakeResponse(hourlyPayload())),
    )
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchWeather(ONE, WINDOW.startMs, WINDOW.endMs, OPTS)
    await vi.advanceTimersByTimeAsync(HEDGE_DEFAULT_MS)
    const out = await pending
    expect(out[0]?.precip_total_in).toBe(0.3)
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['om.example.org', 'api.open-meteo.com'])
  })

  it('moves past a quota refusal to a source that has quota', async () => {
    setOpenMeteoSources([PUBLIC, MIRROR])
    const fetchSpy = vi.fn(async (url: string) =>
      url.startsWith(FORECAST_URL)
        ? fakeResponse({ error: true, reason: 'Hourly API request limit exceeded.' }, 429)
        : fakeResponse(hourlyPayload()),
    )
    vi.stubGlobal('fetch', fetchSpy)
    const out = await fetchWeather(ONE, WINDOW.startMs, WINDOW.endMs, OPTS)
    expect(out[0]?.precip_total_in).toBe(0.3)
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['api.open-meteo.com', 'om.example.org'])
  })

  it('asks a past window of the archive host, which no mirror answers', async () => {
    const old = { startMs: NOW_MS - 100 * DAY_MS, endMs: NOW_MS - 99 * DAY_MS }
    expect(windowSource(old.startMs, old.endMs, NOW_MS)).toBe('archive')
    const fetchSpy = vi.fn(async () => fakeResponse(hourlyPayload()))
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(ONE, old.startMs, old.endMs, OPTS)
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['archive-api.open-meteo.com'])
  })

  it('does not pace a source with no quota', async () => {
    // Eight batches of 50 over sixteen days are 731 weighted calls, past the
    // 550 a minute the public hosts are paced to.
    const LONG = { startMs: NOW_MS, endMs: NOW_MS + 15 * DAY_MS }
    const many = Array.from({ length: 400 }, (_, i) => ({ latitude: i / 1000, longitude: 0 }))
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const count = new URL(url).searchParams.get('latitude')!.split(',').length
        return fakeResponse(Array.from({ length: count }, hourlyPayload))
      }),
    )
    const onPace = vi.fn()
    const pending = fetchWeather(many, LONG.startMs, LONG.endMs, { ...OPTS, onPace })
    await vi.advanceTimersByTimeAsync(0)
    expect(await pending).toHaveLength(400)
    expect(onPace).not.toHaveBeenCalled()
  })

  it('asks a host that just failed twice last, until it answers again', async () => {
    const mirrorUp = false
    const fetchSpy = vi.fn(async (url: string) => {
      if (url.startsWith(MIRROR.forecast_url) && !mirrorUp) throw new TypeError('Failed to fetch')
      return fakeResponse(hourlyPayload())
    })
    vi.stubGlobal('fetch', fetchSpy)
    await fetchWeather(ONE, WINDOW.startMs, WINDOW.endMs, OPTS)
    fetchSpy.mockClear()
    // A second place, so the cache does not answer it.
    await fetchWeather([{ latitude: 1, longitude: 1 }], WINDOW.startMs, WINDOW.endMs, OPTS)
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['api.open-meteo.com'])
  })

  it('asks air quality of the next source too, once each', async () => {
    const fetchSpy = vi.fn(async (url: string) =>
      url.startsWith(MIRROR.air_quality_url) ? fakeResponse({}, 503) : fakeResponse({ hourly: {} }),
    )
    vi.stubGlobal('fetch', fetchSpy)
    const { failed } = await fetchAqi(ONE, WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    expect(failed).toEqual([false])
    expect(fetchSpy.mock.calls.map(hostOf)).toEqual(['om.example.org', 'air-quality-api.open-meteo.com'])
  })

  it('stops asking air quality after its first timeout, so the table is held once', async () => {
    setOpenMeteoSources([PUBLIC])
    // Five batches: four go out at once, and the fifth would have waited for
    // a slot behind them for another deadline.
    const many = Array.from({ length: 250 }, (_, i) => ({ latitude: i / 1000, longitude: 2 }))
    const fetchSpy = vi.fn(hang)
    vi.stubGlobal('fetch', fetchSpy)
    const pending = fetchAqi(many, WINDOW.startMs, WINDOW.endMs, { nowMs: NOW_MS })
    await vi.advanceTimersByTimeAsync(REQUEST_DEADLINE_MS)
    const { results, failed } = await pending
    expect(results.every((r) => r === null)).toBe(true)
    expect(failed.every(Boolean)).toBe(true)
    expect(fetchSpy).toHaveBeenCalledTimes(4)
  })
})
