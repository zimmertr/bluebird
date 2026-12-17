import { describe, it, expect } from 'vitest'
import { NO_VALUE, fillColor, resultsFeatureCollection, snowRankCredited, windArrowsShowing } from './resultFeatures'
import { SCORE_SCALE, colorOnScale, markerColor } from './colors'
import type { DestinationResult } from '../types'
import { resultRow, series } from '../testSupport/fixtures'

// The coordinates are spelled out because this suite asserts that a feature
// carries them unrounded, first at five places and then at nine.
function result(overrides: Partial<DestinationResult> = {}): DestinationResult {
  return resultRow({
    name: 'Estes Butte Lookout Site',
    latitude: 47.99505,
    longitude: -120.79303,
    elevation_ft: 5397,
    temp_min_f: 44.2,
    temp_max_f: 74.9,
    temp_avg_f: 62.1,
    wind_min_mph: 1,
    wind_max_mph: 10,
    wind_avg_mph: 6.4,
    aqi_avg: 121,
    aqi_min: 149,
    aqi_max: 149,
    ...overrides,
  })
}

describe('resultsFeatureCollection', () => {
  // The regression this guards: geometry read back from a clicked feature is
  // snapped to the tile grid, so the popup keys its fire-warning lookup (and
  // shows its coordinate readout) from these exact-coordinate properties.
  it('carries exact coordinates in properties', () => {
    const props = resultsFeatureCollection([result()], 'precip_total_in').features[0].properties!
    expect(props.lat).toBe(47.99505)
    expect(props.lon).toBe(-120.79303)
  })

  it('preserves full coordinate precision, not just five places', () => {
    const props = resultsFeatureCollection(
      [result({ latitude: 47.995051234, longitude: -120.793034567 })],
      'precip_total_in',
    ).features[0].properties!
    expect(props.lat).toBe(47.995051234)
    expect(props.lon).toBe(-120.793034567)
  })

  it('numbers ranks from 1 in array order', () => {
    const fc = resultsFeatureCollection([result(), result({ name: 'Bandit Peak' })], 'precip_total_in')
    expect(fc.features.map((f) => f.properties!.rank)).toEqual(['1', '2'])
  })

  // The popup reads its numbers straight back off the feature, so a metric it
  // draws has to travel here. The freezing level rides like the air-quality
  // pair: present when the model answered, absent otherwise, because absent is
  // the null the popup turns into its mark.
  it('carries the freezing level only where the model published one', () => {
    const answered = resultsFeatureCollection([result({ freeze_min_ft: 9843 })], 'precip_total_in')
    expect(answered.features[0].properties!.freeze_min).toBe(9843)
    const silent = resultsFeatureCollection([result()], 'precip_total_in')
    expect(silent.features[0].properties!.freeze_min).toBeUndefined()
  })

  it('greys a marker whose sort metric is null', () => {
    const props = resultsFeatureCollection([result({ aqi_avg: null })], 'aqi_avg').features[0].properties!
    expect(props.color).toBe(NO_VALUE)
  })

  // ── Playback (#121) ────────────────────────────────────────────────────
  //
  // Scrubbing recolors the markers to one hour of the report. Row membership,
  // ranking and the table never move: this is marker presentation and nothing
  // else.

  const hourly = (overrides: Partial<DestinationResult> = {}) =>
    result({
      series: series({
        // A dry hour, then a downpour, then dry again.
        precip_in: [0, 0.4, 0],
        temp_f: [50, 52, 51],
        wind_mph: [3, 30, 4],
        freeze_ft: [9000, 9200, null],
        // A dusting, then a dump, then a gap the model left blank.
        snowfall_in: [0.1, 2.5, null],
        aqi: [40, null, 45],
        wind_dir_deg: [0, 90, null],
      }),
      ...overrides,
    })

  it('colors a marker by the hour under the playhead, not by the window', () => {
    const dry = resultsFeatureCollection([hourly()], 'precip_total_in', true, 0)
    const wet = resultsFeatureCollection([hourly()], 'precip_total_in', true, 1)
    expect(dry.features[0].properties!.color).not.toBe(wet.features[0].properties!.color)
  })

  it('reads precipitation on the RATE scale during playback', () => {
    // 0.4 in one hour is a downpour and 0.4" over a window is not much rain.
    // Scoring the hour on the window scale would say they were the same
    // weather, which is the whole reason hourlyScale exists.
    const wet = resultsFeatureCollection([hourly()], 'precip_total_in', true, 1)
    const asWindowTotal = resultsFeatureCollection(
      [result({ precip_total_in: 0.4 })],
      'precip_total_in',
    )
    expect(wet.features[0].properties!.color).not.toBe(
      asWindowTotal.features[0].properties!.color,
    )
  })

  // The depth series stops at the newest day analyzed, and an hour past it
  // reads that newest depth, so a marker scrubbed into next week keeps the
  // colour its column ranks it by (#849).
  it('holds the newest snow depth on every hour past it', () => {
    const snowy = (hour: number) =>
      resultsFeatureCollection(
        [result({ series: series({ snow_depth_in: [2, 50] }), snow_depth_max_in: 50 })],
        'snow_depth_max_in',
        true,
        hour,
      ).features[0].properties!.color
    expect(snowy(0)).toBe(markerColor(2, 'snow_depth_max_in'))
    expect(snowy(1)).toBe(markerColor(50, 'snow_depth_max_in'))
    expect(snowy(5)).toBe(markerColor(50, 'snow_depth_max_in'))
    expect(snowy(0)).not.toBe(snowy(5))
  })

  it('greys a snow depth hour before any day was measured', () => {
    const props = resultsFeatureCollection(
      [result({ series: series({ snow_depth_in: [null, 30] }) })],
      'snow_depth_max_in',
      true,
      0,
    ).features[0].properties!
    expect(props.color).toBe(NO_VALUE)
  })

  it('greys an hour with no value rather than scoring it as zero', () => {
    const props = resultsFeatureCollection([hourly()], 'aqi_avg', true, 1).features[0].properties!
    expect(props.color).toBe(NO_VALUE)
  })

  it('points the wind arrow downwind, the way the wind is going', () => {
    // Open-Meteo reports the direction the wind blows FROM, so a 90° reading is
    // an easterly and the arrow points west.
    const props = resultsFeatureCollection([hourly()], 'wind_avg_mph', true, 1).features[0]
      .properties!
    expect(props.bearing).toBe(270)
  })

  it('omits the bearing where there is none, so the arrow layer draws nothing', () => {
    // A gap in the series, and a series with no bearings at all. A 0 here
    // would draw a confident arrow pointing north.
    const gap = resultsFeatureCollection([hourly()], 'wind_avg_mph', true, 2).features[0]
    expect(gap.properties!.bearing).toBeUndefined()
    const serverRow = resultsFeatureCollection(
      [
        hourly({
          series: series({ precip_in: [0], temp_f: [50], wind_mph: [3], freeze_ft: [9000], snowfall_in: [0], aqi: [40] }),
        }),
      ],
      'wind_avg_mph',
      true,
      0,
    ).features[0]
    expect(serverRow.properties!.bearing).toBeUndefined()
  })

  it('carries no bearing at all when playback is off', () => {
    const props = resultsFeatureCollection([hourly()], 'wind_avg_mph').features[0].properties!
    expect(props.bearing).toBeUndefined()
  })

  it('omits the rank for unranked (searched) destinations', () => {
    const fc = resultsFeatureCollection(
      [result(), result({ name: 'Bandit Peak' })],
      'precip_total_in',
      false,
    )
    // No "#N" — searched destinations sit outside the sort and the limit.
    expect(fc.features.map((f) => f.properties!.rank)).toEqual(['', ''])
    // Still metric-colored like ranked results.
    expect(fc.features[0].properties!.color).not.toBe(NO_VALUE)
  })
})

// Snowfall plays back the way precipitation does (#678): an hour of it is a
// rate, so a total ranking reads the hour under the playhead on the snowfall
// rate scale rather than holding the window's colour, as snow depth did.
describe('fillColor under a snowfall ranking', () => {
  const snowy = result({
    snowfall_total_in: 2.6,
    // A dusting, then a dump, then a gap the model left blank.
    series: series({ snowfall_in: [0.1, 2.5, null] }),
  })

  it('colors by the hour under the playhead, on the rate scale', () => {
    expect(fillColor(snowy, 'snowfall_total_in', null)).toBe(markerColor(2.6, 'snowfall_total_in'))
    expect(fillColor(snowy, 'snowfall_total_in', 1)).toBe(markerColor(2.5, 'snowfall_avg_in_hr'))
    expect(fillColor(snowy, 'snowfall_total_in', 0)).not.toBe(fillColor(snowy, 'snowfall_total_in', 1))
  })

  it('takes the no-value fill for an hour the model left blank', () => {
    expect(fillColor(snowy, 'snowfall_total_in', 2)).toBe(NO_VALUE)
  })
})

// NOHRSC is credited while its snow depth colours the markers (record 0453).
describe('snowRankCredited', () => {
  it('credits a snow depth ranking with rows, and nothing else', () => {
    expect(snowRankCredited('snow_depth_max_in', false, 3)).toBe(true)
    expect(snowRankCredited('snow_depth_max_in', false, 0)).toBe(false)
    expect(snowRankCredited('snow_depth_max_in', true, 3)).toBe(false)
    expect(snowRankCredited('precip_total_in', false, 3)).toBe(false)
  })
})

describe('windArrowsShowing', () => {
  it('draws arrows for a wind ranking under the playhead and at no other time', () => {
    expect(windArrowsShowing('wind_avg_mph', 3)).toBe(true)
    expect(windArrowsShowing('wind_avg_mph', 0)).toBe(true)
    expect(windArrowsShowing('wind_avg_mph', null)).toBe(false)
    expect(windArrowsShowing('precip_total_in', 3)).toBe(false)
  })

  it('draws arrows under every wind ranking, not the average alone', () => {
    expect(windArrowsShowing('wind_min_mph', 3)).toBe(true)
    expect(windArrowsShowing('wind_max_mph', 3)).toBe(true)
    expect(windArrowsShowing('wind_max_mph', null)).toBe(false)
  })
})

// The score ranks the field (record 0359): a marker wears its score on the
// score's scale, that hour's during playback, and the neutral fill with none.
describe('fillColor under the score', () => {
  it('colours a marker by its score, an hour of it during playback, and neutrally with none', () => {
    const row = { ...resultRow(), score: 82, score_hours: [10, 55] }
    expect(fillColor(row, 'wind_max_mph', null, true)).toBe(colorOnScale(82, SCORE_SCALE))
    expect(fillColor(row, 'wind_max_mph', 1, true)).toBe(colorOnScale(55, SCORE_SCALE))
    expect(fillColor({ ...row, score: null }, 'wind_max_mph', null, true)).toBe(NO_VALUE)
    expect(fillColor(row, 'wind_max_mph', 5, true)).toBe(NO_VALUE)
    expect(fillColor(row, 'wind_max_mph', null, true)).not.toBe(fillColor(row, 'wind_max_mph', null))
  })
})
