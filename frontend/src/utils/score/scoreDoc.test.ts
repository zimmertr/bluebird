// @ts-expect-error node builtin, untyped in this project
import { readFileSync } from 'fs'
// @ts-expect-error node builtin, untyped in this project
import { dirname, join } from 'path'
// @ts-expect-error node builtin, untyped in this project
import { fileURLToPath } from 'url'
import { describe, expect, it } from 'vitest'
import { resultRow, series } from '../../testSupport/fixtures'
import { SCORE_SCALE } from '../colors'
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import { FACTORS, type Factor, LOSS_CURVES, SERIOUS_LOSS, SKY_CLEARANCE_FT, UNDER_DECK_LOSS } from './factors'
import { DEFAULT_TRIP_HOURS, TRIP_HOURS, scoreRow } from './windowScore'
import { SCORE_EXAMPLES, exampleScore, skyWords } from './scoreExamples'

// `docs/BLUEBIRD_SCORE.md` is the rule as a reader checks it by hand, and this
// suite is what keeps it true: every curve the page prints is the curve the
// code reads, and every worked example is run through `scoreRow` and must come
// out at the score and the points the page says (record 0361).

const here = dirname(fileURLToPath(import.meta.url))
const doc: string = readFileSync(join(here, '..', '..', '..', '..', 'docs', 'BLUEBIRD_SCORE.md'), 'utf-8')

/** The body rows of the first table under a heading, as trimmed cells. */
function table(heading: string): string[][] {
  const at = doc.indexOf(`\n${heading}\n`)
  expect(at, `${heading} is on the page`).toBeGreaterThan(-1)
  const lines: string[] = doc.slice(at + heading.length + 2).split('\n')
  const first = lines.findIndex((line) => line.startsWith('|'))
  const rows: string[][] = []
  for (let i = first; i < lines.length && lines[i].startsWith('|'); i++) {
    rows.push(
      lines[i]
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
  }
  // The head and the rule under it are not rows.
  return rows.slice(2)
}

const number = (cell: string) => Number(cell.replace(/,/g, ''))

describe('the curves the page prints', () => {
  const CURVES: [string, Exclude<Factor, 'visibility'>][] = [
    ['### Wind', 'wind'],
    ['### Precipitation', 'precipitation'],
    ['### AQI', 'air'],
    ['### Temperature', 'temperature'],
  ]

  for (const [heading, factor] of CURVES) {
    it(`${heading.slice(4)} is the curve the code reads`, () => {
      expect(table(heading).map((row) => row.map(number))).toEqual(LOSS_CURVES[factor])
    })
  }

  it('prints what cloud costs', () => {
    const rows = table('### Visibility')
    expect(rows.map((row) => number(row[1]))).toEqual([0, 0, UNDER_DECK_LOSS, SERIOUS_LOSS])
    expect(rows[1][0]).toContain(`${SKY_CLEARANCE_FT.toLocaleString('en-US')} ft`)
  })

  it('names every trip length and the one a visit opens on', () => {
    expect(doc).toContain(`The trip length is ${DEFAULT_TRIP_HOURS} hours unless you pick `)
    const others = TRIP_HOURS.filter((hours) => hours !== DEFAULT_TRIP_HOURS)
    expect(doc).toContain(`unless you pick ${others.slice(0, -1).join(', ')} or ${others[others.length - 1]} `)
  })

  it('prints the ramp\'s stops', () => {
    expect(table('## Colours').map((row) => number(row[0]))).toEqual(SCORE_SCALE.thresholds)
  })
})

// Conditions held across the whole stretch at an 8,000 ft destination, as the
// page says. Mount Rainier's coordinates in July, so a full day of daylight.
const ELEVATION_FT = 8000
const H = 3_600_000
const times = Array.from({ length: 48 }, (_, i) => Date.UTC(2026, 6, 10, 0) + i * H)

/** The cloud deck's base and top for the page's words for a sky. */
function sky(words: string): { deck: number; top: number } {
  if (words === 'Clear') return { deck: CLOUD_DECK_CEILING_FT, top: CLOUD_DECK_CEILING_FT }
  if (words === 'In cloud') return { deck: ELEVATION_FT - 1000, top: ELEVATION_FT + 1000 }
  if (words === 'Above the cloud') return { deck: ELEVATION_FT - 5000, top: ELEVATION_FT - 2000 }
  const overhead = /^Cloud base ([\d,]+) ft overhead$/.exec(words)
  if (!overhead) throw new Error(`The page describes a sky this suite cannot build: ${words}`)
  const deck = ELEVATION_FT + number(overhead[1])
  return { deck, top: deck + 2000 }
}

const LABEL: Record<string, Factor> = {
  Visibility: 'visibility',
  Wind: 'wind',
  Temperature: 'temperature',
  Precipitation: 'precipitation',
  AQI: 'air',
}

/** `Visibility 28, Wind 21` as points a factor, every other factor at 0. */
function points(words: string): Record<Factor, number> {
  const out: Record<Factor, number> = { visibility: 0, wind: 0, temperature: 0, precipitation: 0, air: 0 }
  if (words === 'Nothing') return out
  for (const part of words.split(', ')) {
    const [label, lost] = part.split(' ')
    const factor = LABEL[label]
    if (!factor) throw new Error(`The page names a factor this suite does not know: ${label}`)
    out[factor] = Number(lost)
  }
  return out
}

describe('the worked examples the page prints', () => {
  const examples = table('## Worked Examples')

  it('are all here', () => {
    expect(examples).toHaveLength(16)
  })

  examples.forEach(([skyWords, wind, temp, precip, aqi, score, lost], n) => {
    it(`row ${n + 1}: ${skyWords}, ${wind} mph, ${temp}°F, ${precip} in/hr, AQI ${aqi} scores ${score}`, () => {
      const { deck, top } = sky(skyWords)
      const row = resultRow({
        elevation_ft: ELEVATION_FT,
        series: series({
          temp_f: times.map(() => Number(temp)),
          wind_mph: times.map(() => Number(wind)),
          precip_in: times.map(() => Number(precip)),
          aqi: times.map(() => Number(aqi)),
          snowfall_in: times.map(() => 0),
          cloud_deck_ft: times.map(() => deck),
          cloud_top_ft: times.map(() => top),
        }),
      })
      const out = scoreRow(row, times)
      expect(out.score).toBe(Number(score))
      expect(out.lost).toEqual(points(lost))
      // The lines of a card add up to what its badge lost.
      expect(Object.values(points(lost)).reduce((a, b) => a + b, 0)).toBe(100 - Number(score))
    })
  })
})

// The Scoring page draws its worked examples from `scoreExamples.ts` (record
// 0366); this holds that list to the page's table here, row for row, so the
// page in the app and this doc cannot disagree.
describe("the Scoring page's worked examples", () => {
  const WORD: Record<Factor, string> = {
    visibility: 'Visibility',
    wind: 'Wind',
    temperature: 'Temperature',
    precipitation: 'Precipitation',
    air: 'AQI',
  }
  it("are the doc's, scored the same", () => {
    const rows = SCORE_EXAMPLES.map((e) => {
      const { score, lost } = exampleScore(e)
      const parts = FACTORS.filter((f) => lost[f] > 0).map((f) => `${WORD[f]} ${lost[f]}`)
      return [
        skyWords(e.sky),
        String(e.windMph),
        String(e.tempF),
        String(e.precipInHr),
        String(e.aqi),
        String(score),
        parts.length ? parts.join(', ') : 'Nothing',
      ]
    })
    expect(rows).toEqual(table('## Worked Examples'))
  })
})
