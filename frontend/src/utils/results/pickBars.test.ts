import { describe, expect, it } from 'vitest'
import type { DestinationResult, HourlySeries } from '../../types'
import { resultRow, series } from '../../testSupport/fixtures'
import { HOUR_MS } from '../forecastWindow'
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import { scoreRows } from '../score/windowScore'
import { type PickBars, barHeight, pickBars } from './pickBars'

// Friday, July 9, 2027, midnight in Vitest's zone, America/Los_Angeles.
const FRIDAY = Date.UTC(2027, 6, 9, 7)
const hours = (n: number, from = FRIDAY) => Array.from({ length: n }, (_, i) => from + i * HOUR_MS)
const fair = (n: number, over: Partial<HourlySeries> = {}) => {
  const all = (v: number) => Array.from({ length: n }, () => v)
  return series({ wind_mph: all(5), temp_f: all(62), precip_in: all(0), aqi: all(20), cloud_deck_ft: all(CLOUD_DECK_CEILING_FT), ...over })
}
const scored = (times: number[], over: Partial<HourlySeries> = {}, row: Partial<DestinationResult> = {}) =>
  scoreRows([resultRow({ latitude: 48.8, longitude: -121.7, elevation_ft: 6000, series: fair(times.length, over), ...row })], times)[0]
const SCORE = { byScore: true, sortBy: 'wind_avg_mph', over: 'window' } as const
const WIND = { ...SCORE, byScore: false } as const
const labels = (b: PickBars) => b.groups.map((g) => g.label)
const lit = (b: PickBars) => b.groups.map((g) => g.bars.filter((h) => h.lit).length)

describe('the bars of a window', () => {
  const times = hours(48)
  // Saturday calm, so the best window is in it.
  const row = scored(times, { wind_mph: times.map((_, i) => (i < 24 ? 25 : 5)) })

  it('are its daylight hours by the score, a group a day, the best window lit', () => {
    const bars = pickBars(row, times, SCORE)
    expect(labels(bars)).toEqual(['Fri', 'Sat'])
    expect(lit(bars)).toEqual([0, 8])
    expect(bars.groups[0].bars.length).toBeLessThan(20)
    expect(bars.ends).toBeNull()
  })

  it('are every hour by a metric, with the same window lit', () => {
    const bars = pickBars(row, times, WIND)
    expect(bars.groups.map((g) => g.bars.length)).toEqual([24, 24])
    expect(bars.groups.map((g) => g.bars[0].value)).toEqual([25, 5])
    expect(lit(bars)).toEqual([0, 8])
  })

  it('leave a day too short for its name without one', () => {
    const late = hours(26, FRIDAY + 22 * HOUR_MS)
    expect(labels(pickBars(scored(late), late, WIND))).toEqual([null, 'Sat'])
  })

  it('are a bar a day past a week, between the first date and the last', () => {
    const long = hours(24 * 9)
    const wind = { wind_mph: long.map((_, i) => (i % 24 < 12 ? 10 : 20)) }
    const bars = pickBars(scored(long, wind), long, WIND)
    expect(bars.groups).toHaveLength(1)
    expect(bars.groups[0].bars.map((h) => h.value)).toEqual(Array(9).fill(15))
    expect(lit(bars)).toEqual([1])
    expect(bars.ends).toEqual(['Jul 9', 'Jul 17'])
    // The score's is its best hour, as the table's strip has it.
    const best = pickBars(scored(long, { wind_mph: long.map((_, i) => (i % 24 < 12 ? 30 : 5)) }), long, SCORE)
    expect(best.groups[0].bars[0].value).toBe(100)
  })

  it('hold the newest snow depth past the last day analyzed, and leave out an hour with no number', () => {
    const deep = scored(times, { snow_depth_in: times.map((_, i) => (i < 24 ? 12 : null)) })
    expect(pickBars(deep, times, { ...WIND, sortBy: 'snow_depth_avg_in' }).groups[1].bars[0].value).toBe(12)
    const gaps = scored(times, { aqi: times.map((_, i) => (i < 24 ? 30 : null)) })
    expect(labels(pickBars(gaps, times, { ...WIND, sortBy: 'aqi_avg' }))).toEqual(['Fri'])
    expect(pickBars(resultRow(), times, WIND)).toEqual({ groups: [], ends: null })
  })
})

describe('the bars of one hour', () => {
  const at = [FRIDAY + 22 * HOUR_MS]
  const ahead = { times: hours(12, at[0]), series: fair(12, { wind_mph: Array.from({ length: 12 }, (_, i) => 5 + i * 3) }) }
  const row = scored(at, {}, { ahead })

  it('are that hour lit and the ones after it, dark ones too', () => {
    const wind = pickBars(row, at, { ...WIND, over: 'current' })
    expect(wind.groups[0].bars.map((h) => h.value)).toEqual(ahead.series.wind_mph)
    expect(wind.groups[0].bars.map((h) => h.lit)).toEqual([true, ...Array(11).fill(false)])
    expect(wind.ends?.map((e) => e.replace(/\s/g, ' '))).toEqual(['Now', '9 AM'])
    const score = pickBars(row, at, { ...SCORE, over: 'current' })
    expect(score.groups[0].bars).toHaveLength(12)
    expect(Math.round(score.groups[0].bars[0].value)).toBe(row.score)
    expect(score.groups[0].bars[11].value).toBeLessThan(60)
  })

  it('open on the hour itself where it is not now, and stand alone with none fetched after it', () => {
    const picked = pickBars(row, at, { ...WIND, over: 'hour' })
    expect(picked.ends?.[0].replace(/\s/g, ' ')).toBe('10 PM')
    const alone = pickBars(scored(at), at, { ...SCORE, over: 'current' })
    expect(alone.groups[0].bars).toHaveLength(1)
    expect(alone.groups[0].bars[0]).toMatchObject({ value: 100, lit: true })
    expect(alone.ends).toEqual(['Now', ''])
  })
})

describe('barHeight', () => {
  const bars = (...values: number[]): PickBars => ({ groups: [{ bars: values.map((value) => ({ value, lit: false })), label: null }], ends: null })

  it('is one scale for every card', () => {
    const wind = barHeight([bars(10, 20), bars(40)], false, 'wind_avg_mph')
    expect([wind(0), wind(20), wind(40)]).toEqual([8, 54, 100])
    expect(barHeight([bars(10)], true, 'wind_avg_mph')(100)).toBe(100)
  })

  it('runs a temperature and a height between their lowest and highest', () => {
    const temp = barHeight([bars(-10, 30)], false, 'temp_min_f')
    expect([temp(-10), temp(30)]).toEqual([8, 100])
    expect(barHeight([bars(5000, 5000)], false, 'freeze_avg_ft')(5000)).toBe(100)
    expect(barHeight([bars(0, 0)], false, 'precip_total_in')(0)).toBe(8)
  })
})
