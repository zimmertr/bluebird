import { describe, expect, it } from 'vitest'
import { resultRow, series } from '../../testSupport/fixtures'
import type { DestinationResult } from '../../types'
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import { FACTORS } from './factors'
import {
  DEFAULT_TRIP_HOURS,
  SCORE_PARTS,
  TRIP_HOURS,
  byScore,
  scoreComparator,
  scoreRow,
  scoreRows,
  tripHoursOf,
} from './windowScore'

// Mount Rainier in July: the sun is up from about 12:20 to 04:05 UTC, sixteen
// hours the score reads, and the mountain's own day turns over a little after
// 08:00 UTC.
const H = 3_600_000
const START = Date.UTC(2026, 6, 10, 0)
const HOURS = 48
const times = Array.from({ length: HOURS }, (_, i) => START + i * H)
const hourUtc = (i: number) => new Date(times[i]).getUTCHours()
const CLEAR = CLOUD_DECK_CEILING_FT

interface Hour {
  temp?: number
  wind?: number
  precip?: number
  aqi?: number | null
  deck?: number | null
  top?: number | null
}

/** A 14,000 ft summit whose every hour is fine but for what `at` says of it. */
function row(at: (i: number) => Hour = () => ({}), grid: readonly number[] = times, over: Partial<DestinationResult> = {}) {
  const hours = grid.map((_, i) => ({ temp: 50, wind: 5, precip: 0, aqi: 20, deck: CLEAR, top: CLEAR, ...at(i) }))
  return resultRow({
    elevation_ft: 14_000,
    series: series({
      temp_f: hours.map((h) => h.temp),
      wind_mph: hours.map((h) => h.wind),
      precip_in: hours.map((h) => h.precip),
      aqi: hours.map((h) => h.aqi),
      snowfall_in: hours.map(() => 0),
      cloud_deck_ft: hours.map((h) => h.deck),
      cloud_top_ft: hours.map((h) => h.top),
    }),
    ...over,
  })
}

const windyBut = (calm: (i: number) => boolean) => row((i) => ({ wind: calm(i) ? 5 : 35 }))
const lostSum = (lost: Record<string, number | null>) =>
  Object.values(lost).reduce<number>((a, b) => a + (b ?? 0), 0)

describe('the trip lengths', () => {
  it('are 4, 8, 12 and 16 hours, and a visit opens on 8', () => {
    expect(TRIP_HOURS).toEqual([4, 8, 12, 16])
    expect(DEFAULT_TRIP_HOURS).toBe(8)
  })

  it('read anything that is not one as the default', () => {
    expect(tripHoursOf(12)).toBe(12)
    expect(tripHoursOf(5)).toBe(8)
    expect(tripHoursOf('12')).toBe(8)
    expect(tripHoursOf(undefined)).toBe(8)
  })
})

describe('scoreRow', () => {
  it('scores a calm, clear, dry, mild window 100 and takes nothing', () => {
    const out = scoreRow(row(), times)
    expect(out.score).toBe(100)
    expect(out.exact).toBe(100)
    for (const name of FACTORS) expect(out.lost[name]).toBe(0)
  })

  it('finds the best stretch of daylight as long as the trip', () => {
    // Calm from 14:00 to 22:00 UTC on the second day only, windy otherwise.
    const out = scoreRow(windyBut((i) => i >= 38 && i < 46), times)
    expect(out.best).toEqual([38, 46])
    expect(out.bestStartMs).toBe(times[38])
    expect(out.bestEndMs).toBe(times[45] + H)
    expect(out.score).toBe(100)
  })

  it('is the average of that stretch alone', () => {
    // 35 mph takes 59.5, so a windy hour scores 40.5: four calm hours and
    // four windy ones average 70.25.
    const out = scoreRow(windyBut((i) => i >= 40 && i < 44), times)
    expect(out.exact).toBeCloseTo(70.25)
    expect(out.score).toBe(70)
    expect(out.lost.wind).toBe(30)
  })

  it('scores a longer good stretch higher, and a shorter trip finds the short one', () => {
    const fourCalm = windyBut((i) => i >= 40 && i < 44)
    const eightCalm = windyBut((i) => i >= 38 && i < 46)
    expect(scoreRow(eightCalm, times).score).toBeGreaterThan(scoreRow(fourCalm, times).score!)
    const short = scoreRow(fourCalm, times, 4)
    expect(short.score).toBe(100)
    expect(short.best).toEqual([40, 44])
  })

  it('stretches to the trip the reader picked', () => {
    for (const trip of TRIP_HOURS.filter((t) => t <= 12)) {
      const out = scoreRow(row(), times, trip)
      expect(out.best![1] - out.best![0]).toBe(trip)
    }
  })

  it('leaves the night out of the score', () => {
    // Calm all night and windy all day scores as the windy day it is.
    const nightCalm = scoreRow(windyBut((i) => hourUtc(i) >= 5 && hourUtc(i) < 12), times)
    const allWindy = scoreRow(windyBut(() => false), times)
    expect(nightCalm.score).toBe(allWindy.score)
    expect(nightCalm.lit.filter(Boolean).length).toBeGreaterThan(20)
    expect(nightCalm.lit[8]).toBe(false)
  })

  it('keeps a stretch inside one of the destination\'s own days', () => {
    const out = scoreRow(row(), times, 16)
    const [a, b] = out.best!
    // Every hour of it is lit, and none of the night between two days is in it.
    for (let i = a; i < b; i++) expect(out.lit[i]).toBe(true)
    expect(b - a).toBeLessThanOrEqual(16)
  })

  it('reads temperature hour by hour inside the stretch', () => {
    // 20 degrees for half the stretch and 50 for the rest: 15 points from
    // four hours of eight is 7.5 a stretch.
    const out = scoreRow(row((i) => ({ temp: i >= 38 && i < 42 ? 20 : 50, wind: i >= 38 && i < 46 ? 5 : 45 })), times)
    expect(out.best).toEqual([38, 46])
    expect(out.exact).toBeCloseTo(92.5)
    expect(out.score).toBe(93)
    expect(out.lost.temperature).toBe(7)
  })

  it('takes 70 from a destination inside the cloud', () => {
    const out = scoreRow(row(() => ({ deck: 12_000, top: 16_000 })), times)
    expect(out.score).toBe(30)
    expect(out.lost.visibility).toBe(70)
  })

  it('answers null for a row with no forecast', () => {
    const out = scoreRow(resultRow({ series: undefined }), times)
    expect(out.score).toBeNull()
    expect(out.best).toBeNull()
    for (const name of SCORE_PARTS) expect(out.lost[name]).toBeNull()
  })
})

describe('a day shorter than the trip', () => {
  // Fairbanks on the December solstice has under four hours of daylight.
  const winter = Array.from({ length: 48 }, (_, i) => Date.UTC(2026, 11, 20, 0) + i * H)
  const fairbanks = { latitude: 64.84, longitude: -147.72, elevation_ft: 450 }

  it('is scored whole', () => {
    const out = scoreRow(row(() => ({ temp: 0 }), winter, fairbanks), winter)
    const [a, b] = out.best!
    const day = out.lit.filter(Boolean).length / 2
    expect(b - a).toBeLessThan(DEFAULT_TRIP_HOURS)
    expect(b - a).toBe(day)
    // 0 degrees takes 50 in every hour of it.
    expect(out.score).toBe(50)
    expect(out.lost.temperature).toBe(50)
  })

  it('cannot be outranked by the remnant of a day at the window\'s edge', () => {
    // The window opens two hours before the first sunset: those two hours are
    // perfect and every hour of the next day is breezy. The stretch is eight
    // hours of the full day, not the two that happen to be left of the first.
    const late = Array.from({ length: 30 }, (_, i) => Date.UTC(2026, 6, 10, 2) + i * H)
    const out = scoreRow(row((i) => ({ wind: i < 2 ? 5 : 20 }), late), late)
    expect(out.lit[0]).toBe(true)
    expect(out.lit[1]).toBe(true)
    expect(out.best![1] - out.best![0]).toBe(8)
    expect(out.best![0]).toBeGreaterThan(2)
    expect(out.score).toBe(79)
  })
})

describe('a window with no daylight', () => {
  it('is scored on every hour rather than none', () => {
    // 05:00 to 09:00 UTC is ten at night to two in the morning there, inside
    // one of the mountain's own days.
    const night = times.filter((t) => new Date(t).getUTCHours() >= 5 && new Date(t).getUTCHours() < 9).slice(0, 4)
    const out = scoreRow(row(() => ({}), night), night)
    expect(out.score).toBe(100)
    expect(out.lit).toEqual([true, true, true, true])
    expect(out.best).toEqual([0, 4])
  })
})

// What a card shows behind its badge (record 0361): whole points a factor,
// which add up to exactly what the badge lost.
describe('the points a card lists', () => {
  it('names the factor that cost the row its score', () => {
    const out = scoreRow(windyBut(() => false), times)
    expect(out.score).toBe(41)
    expect(out.lost).toEqual({ visibility: 0, wind: 59, temperature: 0, precipitation: 0, air: 0 })
  })

  it('shares out 100 where a storm would take more', () => {
    // In cloud, 37 mph, 20 degrees and 0.06 in/hr would take 70, 63.7, 15 and
    // 53.2: each line is its share of the 100 there is.
    const out = scoreRow(row(() => ({ deck: 12_000, top: 16_000, wind: 37, temp: 20, precip: 0.06 })), times)
    expect(out.score).toBe(0)
    expect(out.rawLost).toBeCloseTo(201.9)
    expect(out.lost).toEqual({ visibility: 35, wind: 32, temperature: 7, precipitation: 26, air: 0 })
  })

  it('adds up to 100 minus the score for any row', () => {
    // A field of rows with nothing in common, from a fixed seed.
    let seed = 1048
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed / 2147483648
    }
    for (let n = 0; n < 200; n++) {
      const r = row(() => ({
        temp: -30 + next() * 140,
        wind: next() * 60,
        precip: next() < 0.6 ? 0 : next() * 0.35,
        aqi: next() < 0.15 ? null : next() * 320,
        deck: next() < 0.3 ? CLEAR : 9_000 + next() * 12_000,
        top: 22_000,
      }))
      for (const trip of TRIP_HOURS) {
        const out = scoreRow(r, times, trip)
        expect(lostSum(out.lost), `row ${n}, ${trip} hr`).toBe(100 - out.score!)
        for (const name of FACTORS) {
          const points = out.lost[name]
          if (points !== null) expect(Number.isInteger(points) && points >= 0).toBe(true)
        }
      }
    }
  })

  it('costs nothing for a factor the forecast never gave, and says so with null', () => {
    const out = scoreRow(row(() => ({ aqi: null, wind: 25 })), times)
    expect(out.lost.air).toBeNull()
    expect(out.lost.wind).toBe(35)
    expect(out.score).toBe(65)
  })

  it('reads a row with no cloud column on what the forecast does say', () => {
    const out = scoreRow(row(() => ({ deck: null, top: null })), times)
    expect(out.lost.visibility).toBeNull()
    expect(out.score).toBe(100)
  })
})

describe('byScore', () => {
  const scored = (r: DestinationResult, trip = DEFAULT_TRIP_HOURS) => scoreRows([r], times, trip)[0]

  it('puts the higher score first', () => {
    const fine = scored(row())
    const windy = scored(windyBut(() => false))
    expect([windy, fine].sort(byScore)).toEqual([fine, windy])
  })

  it('ranks two rows the rounding leaves level by the average before it', () => {
    const a = scored(row(() => ({ wind: 20.1 })))
    const b = scored(row(() => ({ wind: 20.15 })))
    expect(a.score).toBe(b.score)
    expect([b, a].sort(byScore)).toEqual([a, b])
  })

  it('ranks a field of zeros by what each lost before the floor', () => {
    const storm = scored(row(() => ({ deck: 12_000, top: 16_000, wind: 37, temp: 20, precip: 0.06 })))
    const gale = scored(row(() => ({ wind: 55, temp: 30 })))
    expect(storm.score).toBe(0)
    expect(gale.score).toBe(0)
    expect([storm, gale].sort(byScore)).toEqual([gale, storm])
  })

  it('puts a row with no score last', () => {
    const none = scored(resultRow({ series: undefined }))
    const zero = scored(row(() => ({ wind: 60 })))
    expect([none, zero].sort(byScore)).toEqual([zero, none])
    expect(byScore(none, none)).toBe(0)
  })

  it('turns over with the ranking, a row with no score still last', () => {
    const none = scored(resultRow({ series: undefined }))
    const zero = scored(row(() => ({ wind: 60 })))
    const fine = scored(row())
    expect([none, fine, zero].sort(scoreComparator(false))).toEqual([zero, fine, none])
    expect([none, zero, fine].sort(scoreComparator(true))).toEqual([fine, zero, none])
    const storm = scored(row(() => ({ deck: 12_000, top: 16_000, wind: 37, temp: 20, precip: 0.06 })))
    const gale = scored(row(() => ({ wind: 55, temp: 30 })))
    expect([gale, storm].sort(scoreComparator(false))).toEqual([storm, gale])
  })
})

// The markers read the score's hours during playback, and a card its points,
// so a scored row carries them beside its score.
describe('scoreRows', () => {
  it('lays each row’s score, best stretch, hours and points on a copy of it', () => {
    const r = windyBut((i) => i >= 38 && i < 46)
    const [out] = scoreRows([r], times)
    const direct = scoreRow(r, times)
    expect(out).not.toBe(r)
    expect(out.score).toBe(direct.score)
    expect(out.score_exact).toBe(direct.exact)
    expect(out.score_raw_lost).toBe(direct.rawLost)
    expect(out.best_start_ms).toBe(direct.bestStartMs)
    expect(out.best_end_ms).toBe(direct.bestEndMs)
    expect(out.score_hours).toEqual(direct.hours)
    expect(out.score_lit).toEqual(direct.lit)
    expect(out.score_lost).toEqual(direct.lost)
  })

  it('scores on the trip it is handed', () => {
    const r = windyBut((i) => i >= 40 && i < 44)
    expect(scoreRows([r], times, 4)[0].score).toBe(100)
    expect(scoreRows([r], times, 8)[0].score).toBe(70)
  })
})
