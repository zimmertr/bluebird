import { DECLARED_UNITS, aqiMetrics, aqiSeries, roundHalfEven, weatherMetrics, weatherSeries } from './openMeteoAggregate'
import type { AqiResult, CloudResult, WeatherResult } from './openMeteo'

// A forecast already in hand, cut to a shorter window inside its own (record
// 0471). The cached answer is a reduced row and its hourly series, so the
// series is read back as a payload and reduced by the same functions that
// reduced the fetch: one set of rules for which hours count and how a number
// rounds. Its hours were rounded once already, so an average can land one step
// of its last digit from a fresh fetch's; a minimum or a maximum cannot,
// because rounding keeps the order.

/** The hours of `values` inside the window, read against `times`. */
function hoursIn<T>(values: readonly T[], times: readonly number[], startMs: number, endMs: number): T[] {
  return values.filter((_, i) => times[i] >= startMs && times[i] <= endMs)
}

/** The weather over a window inside the one `held` covers, or null with no usable hour in it. */
export function narrowWeather(held: WeatherResult, startMs: number, endMs: number): WeatherResult {
  const series = held?.series
  if (!held || !series) return null
  const payload = {
    hourly_units: { ...DECLARED_UNITS, freezing_level_height: 'ft' },
    hourly: {
      // Whole seconds, which is how Open-Meteo stamps the hours it sends.
      time: series.times.map((t) => t / 1000),
      precipitation: series.precip_in,
      temperature_2m: series.temp_f,
      wind_speed_10m: series.wind_mph,
      freezing_level_height: series.freeze_ft,
      snowfall: series.snowfall_in,
    },
  }
  // No elevation: the held wind and temperature are already the destination's.
  const metrics = weatherMetrics(payload, startMs, endMs)
  if (metrics === null) return null
  const cut = weatherSeries(payload, startMs, endMs)
  const bearings = series.wind_dir_deg && hoursIn(series.wind_dir_deg, series.times, startMs, endMs)
  return {
    ...metrics,
    series: cut && (bearings ? { ...cut, wind_dir_deg: bearings } : cut),
    ...(held.terrain_ft !== undefined ? { terrain_ft: held.terrain_ft } : {}),
  }
}

/** The air quality over a window inside the one `held` covers, or null with no reading in it. */
export function narrowAqi(held: AqiResult, startMs: number, endMs: number): AqiResult {
  const series = held?.series
  if (!series) return null
  const payload = { hourly: { time: series.times.map((t) => t / 1000), us_aqi: series.aqi } }
  const metrics = aqiMetrics(payload, startMs, endMs)
  return metrics && { ...metrics, series: aqiSeries(payload, startMs, endMs) }
}

/**
 * The cloud column over a window inside the one `held` covers. Reduced here
 * because `cloudMetrics` walks humidities, which the held answer no longer
 * has; the rule is its own, over the decks it already found.
 */
export function narrowCloud(held: CloudResult, startMs: number, endMs: number): CloudResult {
  const series = held?.series
  if (!series) return null
  const cut = <T>(values: readonly T[]) => hoursIn(values, series.times, startMs, endMs)
  const times = cut(series.times)
  if (times.length === 0) return null
  const deck = cut(series.cloud_deck_ft)
  const known = deck.filter((d): d is number => d !== null)
  const none = known.length === 0
  return {
    cloud_deck_min_ft: none ? null : known.reduce((a, b) => Math.min(a, b)),
    cloud_deck_max_ft: none ? null : known.reduce((a, b) => Math.max(a, b)),
    cloud_deck_avg_ft: none ? null : roundHalfEven(known.reduce((a, b) => a + b) / known.length, 0),
    series: {
      times,
      cloud_deck_ft: deck,
      ...(series.cloud_top_ft ? { cloud_top_ft: cut(series.cloud_top_ft) } : {}),
    },
  }
}
