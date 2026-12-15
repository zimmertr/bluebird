/**
 * The worked examples the Scoring page prints (record 0366), each a steady
 * hour at a destination `EXAMPLE_ELEVATION_FT` up, scored by the same curves
 * the app ranks with. `scoreDoc.test.ts` holds this list to the table in
 * `docs/BLUEBIRD_SCORE.md`, row for row, so the page, the doc and the code
 * say the same thing.
 */
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import { grouped } from '../numbers'
import { FACTORS, type Factor, LOSS_CURVES, ramp, visibilityLoss } from './factors'
import { hourScore } from './hourScore'

export const EXAMPLE_ELEVATION_FT = 8000

/** Where the cloud stands against the destination. */
export type ExampleSky = { kind: 'clear' } | { kind: 'in-cloud' } | { kind: 'above' } | { kind: 'under'; overheadFt: number }

export interface ScoreExample {
  sky: ExampleSky
  windMph: number
  tempF: number
  precipInHr: number
  aqi: number
}

const clear: ExampleSky = { kind: 'clear' }
const example = (sky: ExampleSky, windMph: number, tempF: number, precipInHr = 0, aqi = 30): ScoreExample => ({
  sky,
  windMph,
  tempF,
  precipInHr,
  aqi,
})

export const SCORE_EXAMPLES: readonly ScoreExample[] = [
  example(clear, 5, 50),
  example(clear, 5, 20),
  example(clear, 25, 50),
  example(clear, 45, 50),
  example(clear, 55, 50),
  example(clear, 5, 50, 0, 160),
  example(clear, 5, 50, 0, 250),
  example({ kind: 'in-cloud' }, 5, 50),
  example({ kind: 'above' }, 5, 50),
  example({ kind: 'under', overheadFt: 1000 }, 20, 32),
  example({ kind: 'under', overheadFt: 6000 }, 5, 50, 0.05),
  example({ kind: 'under', overheadFt: 6000 }, 5, 50, 0.2),
  example({ kind: 'in-cloud' }, 37, 20, 0.06),
  example(clear, 5, -10),
  example(clear, 5, -25),
  example(clear, 5, 92),
]

/** The sky in the page's words. */
export function skyWords(sky: ExampleSky): string {
  switch (sky.kind) {
    case 'clear':
      return 'Clear'
    case 'in-cloud':
      return 'In cloud'
    case 'above':
      return 'Above the cloud'
    case 'under':
      return `Cloud base ${grouped(sky.overheadFt)} ft overhead`
  }
}

/** The deck's base and top for a sky, around the example's elevation. */
function deckOf(sky: ExampleSky): { deck: number; top: number } {
  const e = EXAMPLE_ELEVATION_FT
  switch (sky.kind) {
    case 'clear':
      return { deck: CLOUD_DECK_CEILING_FT, top: CLOUD_DECK_CEILING_FT }
    case 'in-cloud':
      return { deck: e - 1000, top: e + 1000 }
    case 'above':
      return { deck: e - 5000, top: e - 2000 }
    case 'under':
      return { deck: e + sky.overheadFt, top: e + sky.overheadFt + 2000 }
  }
}

/**
 * An example's score and each factor's whole points, rounded as a card
 * rounds them: down, then the points still owed by largest remainder, so the
 * lines add up to 100 less the score.
 */
export function exampleScore(e: ScoreExample): { score: number; lost: Record<Factor, number> } {
  const { deck, top } = deckOf(e.sky)
  const hour = hourScore({
    visibility: visibilityLoss(EXAMPLE_ELEVATION_FT, deck, top),
    wind: ramp(LOSS_CURVES.wind, e.windMph),
    temperature: ramp(LOSS_CURVES.temperature, e.tempF),
    precipitation: ramp(LOSS_CURVES.precipitation, e.precipInHr),
    air: ramp(LOSS_CURVES.air, e.aqi),
  })!
  const score = Math.round(hour.score)
  const exact = (name: Factor) => hour.lost[name] ?? 0
  const lost = {} as Record<Factor, number>
  let given = 0
  for (const name of FACTORS) {
    lost[name] = Math.floor(exact(name))
    given += lost[name]
  }
  const owed = [...FACTORS].sort((a, b) => (exact(b) % 1) - (exact(a) % 1))
  for (let k = 0; given < 100 - score && k < owed.length; k++, given++) lost[owed[k]] += 1
  return { score, lost }
}
