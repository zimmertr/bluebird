import { describe, expect, it } from 'vitest'
import type { DestinationResult, HourlySeries } from '../../types'
import { resultRow, series } from '../../testSupport/fixtures'
import { HOUR_MS } from '../forecastWindow'
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import { byScore, scoreRows } from '../score/windowScore'
import { PICK_ARROWS_PX, PICK_MIN_PX, type SummaryInputs, paragraphOf, pickCount, picksOf, spreadOf } from './resultsSummary'

// Friday, July 9, 2027, midnight in Vitest's zone, America/Los_Angeles.
const FRIDAY = Date.UTC(2027, 6, 9, 7)
const hoursFrom = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i * HOUR_MS)
const ONE_DAY = hoursFrom(FRIDAY, 24)
const TWO_DAYS = hoursFrom(FRIDAY, 48)
const NOON = [FRIDAY + 12 * HOUR_MS]

// A clear, dry, calm, mild hour with clean air, which loses nothing.
interface Hour {
  wind: number
  temp: number
  precip: number
  aqi: number | null
  deck: number | null
  top: number | null
  snow: number | null
  freeze: number | null
}
const FAIR: Hour = { wind: 5, temp: 62, precip: 0, aqi: 24, deck: CLOUD_DECK_CEILING_FT, top: null, snow: null, freeze: null }

/** A destination at 6,000 ft whose weather is `by(day)` in every hour of that day. */
function place(name: string, times: number[], by: (day: number, hour: number) => Partial<Hour> = () => ({}), depth: number | null = null): DestinationResult {
  const hours = times.map((t) => {
    const i = Math.round((t - FRIDAY) / HOUR_MS)
    return { ...FAIR, ...by(Math.floor(i / 24), i % 24) }
  })
  const held: Partial<HourlySeries> = {
    wind_mph: hours.map((h) => h.wind),
    temp_f: hours.map((h) => h.temp),
    precip_in: hours.map((h) => h.precip),
    aqi: hours.map((h) => h.aqi),
    cloud_deck_ft: hours.map((h) => h.deck),
    cloud_top_ft: hours.map((h) => h.top),
    snowfall_in: hours.map((h) => h.snow),
    freeze_ft: hours.map((h) => h.freeze),
  }
  return resultRow({ snow_depth_avg_in: depth, name, latitude: 48.8 + name.charCodeAt(0) / 1000, longitude: -121.7, elevation_ft: 6000, series: series(held) })
}

/** The whole summary of these rows, scored and ranked, with every space a plain one. */
function report(rows: DestinationResult[], times: number[], over: Partial<SummaryInputs> = {}) {
  const ranked = scoreRows(rows, times).sort(byScore)
  const inputs: SummaryInputs = {
    rows: ranked,
    field: ranked,
    times,
    sortBy: 'precip_total_in',
    sortDesc: true,
    byScore: true,
    over: 'window',
    nowMs: FRIDAY - HOUR_MS,
    ...over,
  }
  const summary = { ...paragraphOf(inputs), picks: picksOf(inputs) }
  const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')
  return {
    raw: summary,
    lead: plain(summary.lead.map((p) => (typeof p === 'string' ? p : p.row.name)).join('')),
    picks: summary.picks.map((p) => ({ name: p.row.name, value: p.value, covers: p.covers, when: p.when && plain(p.when), weather: plain(p.weather) })),
    notes: summary.notes.map(plain),
  }
}

describe('a forecast that is good everywhere', () => {
  it('says so over the window, over one day and right now', () => {
    const three = (times: number[]) => ['A', 'B', 'C'].map((n) => place(n, times))
    const weather = 'All of them should be clear and dry with light wind.'
    expect(report(three(TWO_DAYS), TWO_DAYS).lead).toBe(
      `The forecast looks good for all destinations across your window. ${weather}`,
    )
    expect(report(three(ONE_DAY), ONE_DAY).lead).toBe(
      `The forecast looks good for all destinations on Friday, July 9. ${weather}`,
    )
    expect(report(three(NOON), NOON, { over: 'current' }).lead).toBe(
      'The forecast looks good for all destinations right now. All of them are clear and dry with light wind.',
    )
  })

  it('names the weather most of them share, and none where no more than half do', () => {
    const breezy = () => ({ wind: 14 })
    const most = [place('A', ONE_DAY), place('B', ONE_DAY), place('C', ONE_DAY, breezy)]
    expect(report(most, ONE_DAY).lead).toContain('Most of them should be clear and dry with light wind.')
    const split = [place('A', ONE_DAY), place('B', ONE_DAY, breezy)]
    expect(report(split, ONE_DAY).lead).toBe('The forecast looks good for both destinations on Friday, July 9.')
  })

  it('is not said when one day is bad, though every best window is good', () => {
    const rows = ['A', 'B'].map((n) => place(n, TWO_DAYS, (day) => (day === 0 ? { wind: 30 } : {})))
    expect(report(rows, TWO_DAYS).lead).not.toContain('looks good')
  })
})

describe('a forecast that is poor everywhere', () => {
  it('says so, then why, then the best of it', () => {
    const rows = [place('A', TWO_DAYS, () => ({ wind: 44 })), place('B', TWO_DAYS, () => ({ wind: 46 }))]
    expect(report(rows, TWO_DAYS).lead).toBe(
      'The forecast looks poor for both destinations across your window. ' +
        'Both of them have very strong wind from 44 to 46 mph. ' +
        'A scores highest at 18, on Friday, July 9 from 5 AM to 1 PM.',
    )
  })

  it('names no hours for the current one', () => {
    const lead = report([44, 46].map((wind, i) => place('AB'[i], NOON, () => ({ wind }))), NOON, { over: 'current' }).lead
    expect(lead).toMatch(/^The forecast looks poor for both destinations right now\. .* A scores highest at 18\.$/)
  })
})

describe('the best day', () => {
  const day = (fri: Partial<Hour>, sat: Partial<Hour>) => (d: number) => (d === 0 ? fri : sat)
  const windy = { wind: 25 }

  it('is named once, when most destinations or all of them share it', () => {
    const saturday = [
      place('A', TWO_DAYS, day(windy, { wind: 12 })),
      place('B', TWO_DAYS, day(windy, { wind: 16 })),
    ]
    const friday = place('C', TWO_DAYS, day({ wind: 14 }, windy))
    expect(report([...saturday, friday], TWO_DAYS).lead).toBe(
      'Saturday, July 10 is the best day for most destinations. ' +
        'A scores highest at 96 from 5 AM to 1 PM, when it should be clear and dry with light wind.',
    )
    expect(report(saturday, TWO_DAYS).lead).toMatch(/^Saturday, July 10 is the best day for both destinations\./)
  })

  it('goes with the top row where the destinations are split over it', () => {
    const rows = [
      place('A', TWO_DAYS, day(windy, { wind: 12 })),
      place('B', TWO_DAYS, day({ wind: 14 }, windy)),
    ]
    expect(report(rows, TWO_DAYS).lead).toBe(
      'The best day varies by destination. ' +
        'A scores highest at 96 on Saturday, July 10 from 5 AM to 1 PM, when it should be clear and dry with light wind.',
    )
  })

  // One day has no best one, and the window's own day needs no naming.
  it('is left out of a report of one day', () => {
    const rows = [place('A', ONE_DAY), place('B', ONE_DAY, () => windy)]
    expect(report(rows, ONE_DAY).lead).toBe(
      'A scores highest at 100 from 5 AM to 1 PM, when it should be clear and dry with light wind.',
    )
  })

  it('never breaks a line inside an hour', () => {
    const rows = [place('A', ONE_DAY), place('B', ONE_DAY, () => windy)]
    expect(report(rows, ONE_DAY).raw.lead.join('')).toContain('from 5\u00a0AM to 1\u00a0PM')
  })
})

describe('destinations that share the highest score', () => {
  it('names two and counts more', () => {
    const rows = ['A', 'B', 'C'].map((n) => place(n, ONE_DAY, () => ({ wind: 18 })))
    expect(report(rows.slice(0, 2), ONE_DAY).lead).toBe('Both destinations score 83.')
    expect(report(rows, ONE_DAY).lead).toBe('All destinations score 83.')
    const windier = ['D', 'E'].map((n, i) => place(n, ONE_DAY, () => ({ wind: 21 + i })))
    expect(report([...rows.slice(0, 2), windier[0]], ONE_DAY).lead).toMatch(/^A and B score highest at 83\./)
    expect(report([...rows, ...windier], ONE_DAY).lead).toMatch(/^A and 2 others score highest at 83\./)
  })
})

describe('the current hour', () => {
  it('says what the weather is', () => {
    const rows = [place('A', NOON), place('B', NOON, () => ({ wind: 30 }))]
    expect(report(rows, NOON, { over: 'current' }).lead).toBe(
      'A scores highest at 100. It is currently clear and dry with light wind.',
    )
  })

  it('has weather where no state of it can be named', () => {
    const wet = () => ({ deck: null, precip: 0.005 })
    const rows = [place('A', NOON, wet), place('B', NOON, () => ({ wind: 30 }))]
    expect(report([rows[0]], NOON, { over: 'current', nowMs: FRIDAY }).picks[0].weather).toBe('Light wind and a little rain.')
    expect(report([place('A', NOON, () => ({ ...wet(), precip: 0.009 }))], NOON, { over: 'current' }).lead).toBe(
      'A scores 81. It currently has light wind and a little rain.',
    )
  })
})

describe('a problem the destinations share', () => {
  it('is named with its range, and the sentence before leaves it out', () => {
    const rows = [
      place('A', ONE_DAY, () => ({ wind: 22 })),
      place('B', ONE_DAY, () => ({ wind: 26 })),
      place('C', ONE_DAY, () => ({ aqi: 120 })),
    ]
    expect(report(rows, ONE_DAY).lead).toBe(
      'A scores highest at 73 from 5 AM to 1 PM, when it should be clear and dry. ' +
        'However, most destinations have strong wind from 22 to 26 mph.',
    )
  })

  it('prints each kind in its own unit, and no range where they all agree', () => {
    const problem = (one: Partial<Hour>, two: Partial<Hour> = one) =>
      report([place('A', ONE_DAY, () => one), place('B', ONE_DAY, () => two)], ONE_DAY).lead.split('However, ')[1]
    expect(problem({ aqi: 110 }, { aqi: 130 })).toBe('both destinations have poor air quality with an AQI from 110 to 130.')
    expect(problem({ precip: 0.02 }, { precip: 0.03 })).toBe('both destinations have light rain from 0.020 to 0.030 in/hr.')
    expect(problem({ precip: 0.02, temp: 33 }, { precip: 0.03, temp: 33 })).toContain('light rain')
    expect(problem({ temp: 8 }, { temp: 12 })).toBe('both destinations have low temperatures from 8 to 12 °F.')
    expect(problem({ temp: 4 }, { temp: -3 })).toBe('both destinations have low temperatures from \u22123 to 4 °F.')
    expect(problem({ temp: 90 }, { temp: 92 })).toBe('both destinations have high temperatures from 90 to 92 °F.')
    expect(problem({ deck: 6500, top: 9000 })).toBe('they have low cloud.')
    expect(problem({ wind: 24 })).toBe('they have strong wind.')
  })

  it('names two at most, the costliest first', () => {
    const rows = ['A', 'B'].map((n) => place(n, ONE_DAY, () => ({ wind: 20, aqi: 100, temp: 90 })))
    expect(report(rows, ONE_DAY).lead).toContain('Both of them have high temperatures and moderate air quality.')
  })
})

describe('the words for the weather', () => {
  const words = (hour: Partial<Hour>) => report([place('A', ONE_DAY, () => hour)], ONE_DAY).picks[0].weather

  it('reads the sky from where the destination stands', () => {
    expect(words({ deck: 3000, top: 5000 })).toBe('Above the clouds and dry with light wind.')
    expect(words({ deck: 9000, top: 11000 })).toBe('Cloudy and dry with light wind.')
    expect(words({ deck: 7000, top: 11000 })).toBe('Under low cloud and dry with light wind.')
    expect(words({ deck: 4000, top: 8000 })).toBe('In the clouds and dry with light wind.')
    expect(words({ deck: null })).toBe('Dry with light wind.')
  })

  it('grades the cold, the heat, the wind, the rain, the snow and the air', () => {
    expect(words({ temp: 28 })).toBe('Clear, cold and dry with light wind.')
    expect(words({ temp: 12 })).toContain('very cold')
    expect(words({ temp: -5 })).toContain('bitterly cold')
    expect(words({ temp: 80 })).toContain('warm')
    expect(words({ temp: 90 })).toContain('hot')
    expect(words({ temp: 98 })).toContain('very hot')
    expect(words({ wind: 16 })).toContain('some wind')
    expect(words({ wind: 33 })).toContain('very strong wind')
    expect(words({ precip: 0.2 })).toBe('Clear with light wind and moderate rain.')
    expect(words({ precip: 0.4 })).toContain('heavy rain')
    expect(words({ precip: 0.005, temp: 30 })).toContain('a little snow')
    expect(words({ aqi: 80 })).toBe('Clear and dry with light wind and moderate air quality.')
    expect(words({ aqi: 170 })).toContain('very poor air quality')
  })

  // By what falls where the forecast says, and by the cold where it does not.
  it('calls it snow when most of it falls as snow', () => {
    expect(words({ precip: 0.05, temp: 34, snow: 0.35 })).toContain('light snow')
    expect(words({ precip: 0.05, temp: 30, snow: 0 })).toContain('light rain')
    expect(words({ precip: 0.05, temp: 33, snow: 0.1 })).toContain('light rain')
    const wet = ['A', 'B'].map((n) => place(n, ONE_DAY, () => ({ precip: 0.03, temp: 34, snow: 0.21 })))
    expect(report(wet, ONE_DAY).lead).toContain('light snow')
  })

  // The metrics the score does not read (the maintainer, 2026-12-18).
  it('gives the freezing level and the snow a sentence of their own', () => {
    const ground = (hour: Partial<Hour>, depth: number | null = null, times = ONE_DAY, over: Partial<SummaryInputs> = {}) =>
      report([place('A', times, () => hour, depth)], times, over).picks[0].weather.replace('Clear and dry with light wind.', '').trim()
    expect(ground({ freeze: 3412 })).toBe('The freezing level is 3,400 ft.')
    expect(ground({ freeze: 3412, snow: 0.3 }, 23.4)).toBe(
      'The freezing level is 3,400 ft, with 23 in of snow on the ground and 2.4 in of new snow.',
    )
    // Five of the eight models publish no freezing level.
    expect(ground({ snow: 0.3 }, 23.4)).toBe('23 in of snow on the ground and 2.4 in of new snow.')
    expect(ground({ snow: 0 }, 0.2)).toBe('')
    // The most the source holds, which the table prints as a bound.
    expect(ground({ snow: 0 }, 1290.04)).toBe('At least 1,290 in of snow on the ground.')
    // An hour's new snow is already the weather's `light snow`.
    expect(ground({ freeze: 3412, snow: 0.3 }, 23.4, NOON, { over: 'current' })).toBe(
      'The freezing level is 3,400 ft, with 23 in of snow on the ground.',
    )
    expect(ground({ freeze: 3412 }, null, ONE_DAY, { nowMs: ONE_DAY[23] + 2 * HOUR_MS })).toBe('The freezing level was 3,400 ft.')
  })
})

describe('a window already over', () => {
  const nowMs = TWO_DAYS[47] + 9 * HOUR_MS
  it('is told in the past', () => {
    const good = ['A', 'B'].map((n) => place(n, TWO_DAYS))
    expect(report(good, TWO_DAYS, { nowMs }).lead).toBe(
      'The forecast looked good for both destinations across your window. Both of them were clear and dry with light wind.',
    )
    const mixed = [place('A', TWO_DAYS, (d) => (d === 0 ? { wind: 25 } : {})), place('B', TWO_DAYS, () => ({ wind: 25 }))]
    expect(report(mixed, TWO_DAYS, { nowMs }).lead).toBe(
      'The best day varied by destination. ' +
        'A scored highest at 100 on Saturday, July 10 from 5 AM to 1 PM, when it was clear and dry with light wind.',
    )
    const windy = [22, 26].map((wind, i) => place('AB'[i], ONE_DAY, () => ({ wind })))
    expect(report(windy, ONE_DAY, { nowMs }).lead).toContain('However, both destinations had strong wind from 22 to 26 mph.')
  })
})

// A best window can be over while the forecast it came from still runs.
it('is told in the past where the best window is over and the forecast is not', () => {
  const rows = ['A', 'B'].map((n, i) => place(n, TWO_DAYS, (d) => ({ wind: d === 0 ? 16 + i : 25 })))
  expect(report(rows, TWO_DAYS, { nowMs: FRIDAY + 20 * HOUR_MS }).lead).toMatch(
    /^Friday, July 9 was the best day for both destinations\. A scored highest at \d+ from 5 AM to 1 PM, when it was clear/,
  )
})

describe('one destination', () => {
  const solo = (times: number[], hour: (day: number) => Partial<Hour>, over: Partial<SummaryInputs> = {}) =>
    report([place('Three Fingers', times, hour)], times, over).lead

  it('is named, and compared with nothing', () => {
    expect(solo(TWO_DAYS, (d) => ({ wind: d === 0 ? 30 : 22, temp: 12 }))).toMatch(
      /^Saturday, July 10 is the best day for Three Fingers\. It scores \d+ from 5 AM to 1 PM, when it should be clear and dry\. However, it has low temperatures and strong wind\.$/,
    )
    expect(solo(TWO_DAYS, () => ({}))).toBe(
      'The forecast looks good for Three Fingers across your window. It should be clear and dry with light wind.',
    )
    expect(solo(TWO_DAYS, () => ({ wind: 44 }))).toBe(
      'The forecast looks poor for Three Fingers across your window. It has very strong wind. It scores highest at 18, on Friday, July 9 from 5 AM to 1 PM.',
    )
    expect(solo(NOON, () => ({ wind: 44 }), { over: 'current' })).toBe(
      'The forecast looks poor for Three Fingers right now. It has very strong wind. It scores 18.',
    )
    const rows = [resultRow({ name: 'Three Fingers', temp_avg_f: 12 })]
    expect(report([], ONE_DAY, { rows, field: rows, byScore: false, sortBy: 'temp_avg_f' }).lead).toBe(
      'The average temperature at Three Fingers is 12.0 °F.',
    )
  })
})

// Every count of destinations over every kind of report, for the slips a
// sentence written for many makes over one or two (the maintainer, 2026-12-19).
it('counts its destinations right in every kind of report', () => {
  const names = ['Three Fingers', 'Mount Angeles', 'Mount Hood', 'Devils Thumb', 'Peak 5961']
  const weathers: ((i: number, day: number) => Partial<Hour>)[] = [
    () => ({}),
    () => ({ wind: 24 }),
    (i) => ({ wind: 22 + i, temp: 12 + i }),
    (i) => ({ wind: 40 + i }),
    () => ({ deck: 3000, top: 15000 }),
    (i) => (i === 0 ? {} : { wind: 33 }),
    (i, d) => ({ wind: d === i % 2 ? 14 : 25 }),
    () => ({ deck: null, aqi: null, freeze: null }),
  ]
  const kinds: [number[], Partial<SummaryInputs>][] = [
    [NOON, { over: 'current', nowMs: NOON[0] }],
    [NOON, { over: 'hour' }],
    [ONE_DAY, {}],
    [TWO_DAYS, {}],
    [TWO_DAYS, { nowMs: FRIDAY + 20 * HOUR_MS }],
    [TWO_DAYS, { nowMs: TWO_DAYS[47] + 9 * HOUR_MS }],
  ]
  const rankings: Partial<SummaryInputs>[] = [{}, { sortDesc: false }, { byScore: false, sortBy: 'wind_avg_mph' }]
  for (const n of [1, 2, 3, 5]) {
    for (const by of weathers) {
      for (const [times, kind] of kinds) {
        for (const ranking of rankings) {
          const { lead } = report(names.slice(0, n).map((name, i) => place(name, times, (d) => by(i, d))), times, { ...kind, ...ranking })
          expect(lead).not.toMatch(/'s |\b1 others|  |undefined|NaN|\.\./)
          if (n === 1) expect(lead).not.toMatch(/destinations|others|of them| lowest/)
          if (n === 2) expect(lead).not.toMatch(/\b(all|most) (destinations|of them)|others|average across/i)
          if (n > 2) expect(lead).not.toMatch(/\bboth\b/i)
          if (kind.over === 'current') expect(lead).not.toMatch(/should/)
        }
      }
    }
  }
})

describe('what the scores leave out', () => {
  it('says past dates carry no cloud', () => {
    const rows = [place('A', ONE_DAY, () => ({ deck: null }))]
    expect(report(rows, ONE_DAY, { nowMs: ONE_DAY[23] + 2 * HOUR_MS }).notes).toEqual([
      'Past dates have no cloud data, so these scores leave out visibility.',
    ])
    expect(report(rows, ONE_DAY).notes).toEqual([])
  })

  it('says where the air quality forecast ends, if daylight follows it', () => {
    const friday = [place('A', TWO_DAYS, (d) => (d === 0 ? {} : { aqi: null }))]
    expect(report(friday, TWO_DAYS).notes).toEqual([
      'The air quality forecast ends on Friday, July 9, so later scores leave it out.',
    ])
    const lateNight = [place('A', ONE_DAY, (_, h) => (h >= 23 ? { aqi: null } : {}))]
    expect(report(lateNight, ONE_DAY).notes).toEqual([])
  })
})

describe('a report some other number ranks', () => {
  it('says what the first row is first in', () => {
    const rows = [place('A', ONE_DAY), place('B', ONE_DAY)]
    const ranked = (over: Partial<SummaryInputs>) => report(rows, ONE_DAY, { byScore: false, ...over })
    expect(ranked({ sortDesc: false }).lead).toBe('The total precipitation at both destinations is 0.000 in.')
    expect(ranked({ sortBy: 'wind_avg_mph' }).lead).toBe('The average wind at both destinations is 0.0 mph.')
    expect(ranked({ sortDesc: false }).picks[0]).toMatchObject({ value: '0.000 in', when: 'Fri, Jul 9, 5 AM to 1 PM' })
    expect(ranked({ byScore: true, sortDesc: false }).lead).toBe('Both destinations score 100.')
  })

  const colder = (temps: (number | null)[], over: Partial<SummaryInputs> = {}) => {
    const rows = temps.map((t, i) => resultRow({ name: 'ABCDEFG'[i], latitude: 47 + i, temp_avg_f: t as number }))
    return report([], ONE_DAY, { rows, field: rows, sortBy: 'temp_avg_f', sortDesc: false, byScore: false, ...over })
  }

  it('gives the average and the other end, over the rows with a number', () => {
    expect(colder([-2.1, 5, 12.4, null]).lead).toBe(
      'A has the lowest average temperature at \u22122.1 °F. The average across the destinations is 5.1 °F. C has the highest at 12.4 °F.',
    )
    expect(colder([-2.1, 5]).lead).toBe('A has the lowest average temperature at \u22122.1 °F. B has the highest at 5.0 °F.')
    expect(colder([1, 5, 9, 9, 9]).lead).toMatch(/C and 2 others have the highest at 9\.0 °F\.$/)
    expect(colder([4, 4, 4]).lead).toBe('The average temperature at all destinations is 4.0 °F.')
  })

  it('is about the whole field where the rows are cut, linking only what is shown', () => {
    const field = [1, 2, 9].map((t, i) => resultRow({ name: 'ABC'[i], latitude: 47 + i, temp_avg_f: t }))
    const { lead, raw } = colder([], { rows: field.slice(0, 2), field })
    expect(lead).toBe('A has the lowest average temperature at 1.0 °F. The average across the destinations is 4.0 °F. C has the highest at 9.0 °F.')
    expect(raw.lead.filter((p) => typeof p !== 'string')).toHaveLength(1)
  })

  it('averages no value printed as a bound, and whole numbers to a whole number', () => {
    const decks = (...ft: number[]) => ft.map((v, i) => resultRow({ name: 'ABC'[i], latitude: 47 + i, cloud_deck_avg_ft: v }))
    const lead = (rows: DestinationResult[]) => colder([], { rows, field: rows, sortBy: 'cloud_deck_avg_ft', sortDesc: false }).lead
    expect(lead(decks(2000, 3000, 4001))).toContain('The average across the destinations is 3,000 ft.')
    expect(lead(decks(2000, 3000, CLOUD_DECK_CEILING_FT))).not.toContain('across')
  })

  it('says nothing over a metric the first row has no number for', () => {
    expect(report([place('A', ONE_DAY)], ONE_DAY, { byScore: false, sortBy: 'aqi_max' }).lead).toBe('')
  })
})

// Every destination on one line under the paragraph (record 0483).
describe('the line', () => {
  const temps = (...t: (number | null)[]) => t.map((v, i) => resultRow({ name: 'ABCDE'[i], latitude: 47 + i, temp_avg_f: v as number }))
  const inputs = (rows: DestinationResult[], over: Partial<SummaryInputs> = {}): SummaryInputs => ({
    rows, field: rows, times: ONE_DAY, sortBy: 'temp_avg_f', sortDesc: false, byScore: false, over: 'window', nowMs: FRIDAY, ...over,
  })

  // The way the cards run, first-ranked on the left (the maintainer, 2026-12-20).
  it('stands a score between 100 and 0, the highest on the left where the highest ranks first', () => {
    const rows = [72, 40, 9].map((score, i) => resultRow({ name: 'ABC'[i], latitude: 47 + i, score }))
    const spread = spreadOf(inputs(rows, { byScore: true, sortDesc: true }))!
    expect(spread.dots.map((d) => [d.row.name, d.rank, Math.round(d.at), d.value])).toEqual([['A', 0, 28, '72'], ['B', 1, 60, '40'], ['C', 2, 91, '9']])
    expect(spread.ends).toEqual(['100', '0'])
    const lowest = spreadOf(inputs(rows.slice().reverse(), { byScore: true }))!
    expect(lowest.dots.map((d) => Math.round(d.at))).toEqual([9, 40, 72])
    expect(lowest.ends).toEqual(['0', '100'])
  })

  it("runs a metric from its lowest to its highest, leaving out a row with no number", () => {
    const spread = spreadOf(inputs(temps(-2, null, 8, 3)))!
    expect(spread.dots.map((d) => [d.row.name, d.rank, d.at])).toEqual([['A', 0, 0], ['C', 2, 100], ['D', 3, 50]])
    expect(spread.ends).toEqual(['\u22122.0 °F', '8.0 °F'])
    const warmest = spreadOf(inputs(temps(8, 3, -2), { sortDesc: true }))!
    expect(warmest.dots.map((d) => d.at)).toEqual([0, 50, 100])
    expect(warmest.ends).toEqual(['8.0 °F', '\u22122.0 °F'])
  })

  it('draws nothing for one destination, and every dot at one end where they agree', () => {
    expect(spreadOf(inputs(temps(4, null)))).toBeNull()
    expect(spreadOf(inputs(temps(4, 4)))!.dots.map((d) => d.at)).toEqual([0, 0])
  })
})

describe('the picks', () => {
  it('are as many rows as were asked for, each with its best window', () => {
    const rows = ['A', 'B', 'C', 'D', 'E', 'F'].map((n, i) => place(n, ONE_DAY, () => ({ wind: 11 + i })))
    const { picks } = report(rows, ONE_DAY, { count: 5 })
    expect(picks.map((p) => p.name)).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(picks[0]).toEqual({
      name: 'A',
      value: '98',
      covers: 'Best window',
      when: 'Fri, Jul 9, 5 AM to 1 PM',
      weather: 'Clear and dry with light wind.',
    })
  })

  it('are as many as the results have room for, with rows to turn to or without', () => {
    expect(pickCount(0, 20)).toBe(1)
    expect(pickCount(895, 20)).toBe(1)
    expect([1024, 1440, 1860, 2560, 3440].map((px) => pickCount(px, 20))).toEqual([3, 4, 6, 8, 12])
    // Six fit where six are all there are, and the arrows' room goes to them.
    expect(pickCount(6 * PICK_MIN_PX, 6)).toBe(6)
    expect(pickCount(6 * PICK_MIN_PX, 7)).toBe(5)
    expect(pickCount(6 * PICK_MIN_PX + PICK_ARROWS_PX, 7)).toBe(6)
    const rows = Array.from({ length: 9 }, (_, i) => place(`P${i}`, ONE_DAY))
    expect(report(rows, ONE_DAY, { start: 1, count: 7 }).picks).toHaveLength(7)
  })

  it('name the current hour as it is, and no hours for a row with no forecast', () => {
    expect(report([place('A', NOON)], NOON, { over: 'current' }).picks[0]).toMatchObject({
      covers: 'Right now',
      when: 'Fri, Jul 9, 12 PM to 1 PM',
    })
    const bare = report([resultRow({ name: 'Bare' })], ONE_DAY)
    expect(bare.lead).toBe('')
    expect(bare.picks).toEqual([{ name: 'Bare', value: '', covers: 'Best window', when: null, weather: '' }])
  })
})
