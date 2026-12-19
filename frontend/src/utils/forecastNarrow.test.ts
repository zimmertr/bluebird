import { describe, expect, it } from 'vitest'
import { narrowAqi, narrowCloud, narrowWeather } from './forecastNarrow'
import {
  CLOUD_VARIABLES,
  DECLARED_UNITS,
  aqiMetrics,
  aqiSeries,
  cloudMetrics,
  cloudSeries,
  weatherMetrics,
  weatherSeries,
  type HourlyPayload,
} from './openMeteoAggregate'
import { HOUR_MS } from './forecastWindow'
import { fetchedSeries, weatherResult } from '../testSupport/fixtures'

// The answer each cut is held to is the one the aggregation gives for the
// shorter window from the raw column, which is what a fresh fetch would show.
const T0 = Date.parse('2026-07-21T00:00:00Z')
const END = T0 + 5 * HOUR_MS
const CUT = [T0 + HOUR_MS, T0 + 3 * HOUR_MS] as const
const time = Array.from({ length: 6 }, (_, i) => T0 / 1000 + i * 3600)

const WEATHER: HourlyPayload = {
  hourly_units: { ...DECLARED_UNITS, freezing_level_height: 'ft' },
  hourly: {
    time,
    precipitation: [9, 0.1, 0.25, 0, 9, 9],
    temperature_2m: [99, 40.5, 38.1, 41.3, -99, 0],
    wind_speed_10m: [99, 5.5, 12.2, null, 99, 0],
    freezing_level_height: [0, 7000, null, 7200, 0, 0],
    snowfall: [9, null, 0.3, 0.1, 9, 9],
  },
}

describe('narrowWeather', () => {
  const wide = { ...weatherMetrics(WEATHER, T0, END)!, series: weatherSeries(WEATHER, T0, END) }

  it('answers what the aggregation would for the shorter window', () => {
    expect(narrowWeather(wide, ...CUT)).toEqual({
      ...weatherMetrics(WEATHER, ...CUT),
      series: weatherSeries(WEATHER, ...CUT),
    })
  })

  it('cuts the bearings to the same hours and keeps the terrain height', () => {
    const held = { ...wide, series: { ...wide.series!, wind_dir_deg: [0, 10, 20, 30, 40, 50] }, terrain_ft: 5200 }
    const out = narrowWeather(held, ...CUT)
    expect(out?.series?.wind_dir_deg).toEqual([10, 20, 30])
    expect(out?.terrain_ft).toBe(5200)
  })

  it('is null with no usable hour left, and for a row that had no forecast', () => {
    // The hour at +3 has no wind, so a window of that hour alone has none.
    expect(narrowWeather(wide, CUT[1], CUT[1])).toBeNull()
    expect(narrowWeather(null, ...CUT)).toBeNull()
    expect(narrowWeather(weatherResult({ series: fetchedSeries() }), ...CUT)).toBeNull()
  })
})

describe('narrowAqi', () => {
  const payload: HourlyPayload = { hourly: { time, us_aqi: [500, 40, null, 61, 500, 500] } }
  const wide = { ...aqiMetrics(payload, T0, END)!, series: aqiSeries(payload, T0, END) }

  it('answers what the aggregation would for the shorter window', () => {
    expect(narrowAqi(wide, ...CUT)).toEqual({ ...aqiMetrics(payload, ...CUT), series: aqiSeries(payload, ...CUT) })
  })

  it('is null where the window holds no reading', () => {
    expect(narrowAqi(wide, T0 + 2 * HOUR_MS, T0 + 2 * HOUR_MS)).toBeNull()
    expect(narrowAqi(null, ...CUT)).toBeNull()
  })
})

describe('narrowCloud', () => {
  // Saturated from a different level each hour, dry at +2, unanswered at +4.
  const humidity = (level: number) => [99, level >= 3 ? 97 : 40, 40, level >= 5 ? 99 : 50, null, 99]
  const payload: HourlyPayload = {
    hourly: { time, ...Object.fromEntries(CLOUD_VARIABLES.map((name, level) => [name, humidity(level)])) },
  }
  const wide = { ...cloudMetrics(payload, T0, END)!, series: cloudSeries(payload, T0, END) }

  it('answers what the aggregation would for the shorter window', () => {
    const out = narrowCloud(wide, ...CUT)
    expect(out).toEqual({ ...cloudMetrics(payload, ...CUT), series: cloudSeries(payload, ...CUT) })
    expect(out?.cloud_deck_min_ft).not.toBe(wide.cloud_deck_min_ft)
  })

  it('keeps an hour that answered nothing, with no deck to report', () => {
    const at = T0 + 4 * HOUR_MS
    expect(narrowCloud(wide, at, at)).toEqual({ ...cloudMetrics(payload, at, at), series: cloudSeries(payload, at, at) })
  })

  it('is null with no hour in the window, and for a row that had no column', () => {
    expect(narrowCloud(wide, END + HOUR_MS, END + 2 * HOUR_MS)).toBeNull()
    expect(narrowCloud(null, ...CUT)).toBeNull()
  })
})
