import { describe, expect, it } from 'vitest'
import { HOURLY_STRIP_DAYS, stripDays, tableStrip } from './scoreStrip'

const HOUR = 3_600_000
// Seattle's longitude, whose solar day turns near 08:00 UTC.
const LON = -122.3

describe('stripDays', () => {
  it('keeps the lit scored hours, grouped by solar day, marking the best stretch', () => {
    const t0 = Date.UTC(2026, 11, 12, 16)
    const times = [0, 1, 2, 24, 25].map((h) => t0 + h * HOUR)
    const row = {
      longitude: LON,
      score_hours: [80, null, 60, 90, 70],
      score_lit: [true, true, false, true, true],
      best_start_ms: times[3],
      best_end_ms: times[4] + HOUR,
    }
    expect(stripDays(row, times)).toEqual([
      [{ score: 80, best: false }],
      [
        { score: 90, best: true },
        { score: 70, best: true },
      ],
    ])
  })

  it('draws nothing for a row with no scored hours', () => {
    expect(stripDays({ longitude: LON }, [])).toEqual([])
  })
})

describe('tableStrip', () => {
  const day = (scores: number[], best = false) => scores.map((score) => ({ score, best }))

  it('keeps an hour a bar up to a week', () => {
    const week = Array.from({ length: HOURLY_STRIP_DAYS }, () => day([10, 20]))
    expect(tableStrip(week)).toEqual(week)
  })

  it('draws a day a bar past a week, at its best hour', () => {
    const days = Array.from({ length: HOURLY_STRIP_DAYS + 1 }, (_, i) => day([10, 30 + i], i === 2))
    const strip = tableStrip(days)
    expect(strip).toHaveLength(HOURLY_STRIP_DAYS + 1)
    expect(strip[2]).toEqual([{ score: 32, best: true }])
    expect(strip[0]).toEqual([{ score: 30, best: false }])
  })
})
