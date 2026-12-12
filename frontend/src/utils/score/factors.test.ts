import { describe, expect, it } from 'vitest'
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import {
  DANGEROUS_LOSS,
  FACTORS,
  LOSS_CURVES,
  SERIOUS_LOSS,
  SKY_CLEARANCE_FT,
  UNDER_DECK_LOSS,
  ramp,
  visibilityLoss,
} from './factors'

describe('ramp', () => {
  it('runs straight between its points and is flat past both ends', () => {
    expect(ramp(LOSS_CURVES.wind, 0)).toBe(0)
    expect(ramp(LOSS_CURVES.wind, 15)).toBeCloseTo(10.5)
    expect(ramp(LOSS_CURVES.wind, 25)).toBeCloseTo(35)
    expect(ramp(LOSS_CURVES.wind, 45)).toBeCloseTo(85)
    expect(ramp(LOSS_CURVES.wind, 80)).toBe(100)
  })

  it('answers a point with its own value exactly', () => {
    for (const curve of Object.values(LOSS_CURVES)) {
      for (const [reading, lost] of curve) expect(ramp(curve, reading)).toBe(lost)
    }
  })
})

// The approved table (record 0361), point by point. `docs/BLUEBIRD_SCORE.md`
// prints the same points and `scoreDoc.test.ts` holds the page to this code.
describe('the curves', () => {
  it('names the five factors in the order a card lists them', () => {
    expect(FACTORS).toEqual(['visibility', 'wind', 'temperature', 'precipitation', 'air'])
  })

  it('holds every point of the wind curve', () => {
    expect(LOSS_CURVES.wind).toEqual([
      [10, 0],
      [20, 21],
      [30, 49],
      [40, 70],
      [50, 100],
    ])
  })

  it('holds every point of the precipitation curve', () => {
    expect(LOSS_CURVES.precipitation).toEqual([
      [0, 0],
      [0.01, 21],
      [0.05, 49],
      [0.1, 70],
      [0.3, 100],
    ])
  })

  it('holds every point of the air quality curve', () => {
    expect(LOSS_CURVES.air).toEqual([
      [50, 0],
      [100, 28],
      [150, 56],
      [200, 70],
      [300, 100],
    ])
  })

  it('holds every point of the temperature curve', () => {
    expect(LOSS_CURVES.temperature).toEqual([
      [-20, 100],
      [-10, 70],
      [0, 50],
      [10, 30],
      [20, 15],
      [32, 5],
      [40, 0],
      [75, 0],
      [85, 15],
      [95, 45],
      [100, 70],
      [105, 100],
    ])
  })

  it('takes 70 at each serious mark and all 100 at each dangerous one', () => {
    expect(SERIOUS_LOSS).toBe(70)
    expect(DANGEROUS_LOSS).toBe(100)
    expect(ramp(LOSS_CURVES.wind, 40)).toBe(SERIOUS_LOSS)
    expect(ramp(LOSS_CURVES.wind, 50)).toBe(DANGEROUS_LOSS)
    expect(ramp(LOSS_CURVES.precipitation, 0.1)).toBe(SERIOUS_LOSS)
    expect(ramp(LOSS_CURVES.precipitation, 0.3)).toBe(DANGEROUS_LOSS)
    expect(ramp(LOSS_CURVES.air, 200)).toBe(SERIOUS_LOSS)
    expect(ramp(LOSS_CURVES.air, 300)).toBe(DANGEROUS_LOSS)
    expect(ramp(LOSS_CURVES.temperature, -10)).toBe(SERIOUS_LOSS)
    expect(ramp(LOSS_CURVES.temperature, -20)).toBe(DANGEROUS_LOSS)
    expect(ramp(LOSS_CURVES.temperature, 100)).toBe(SERIOUS_LOSS)
    expect(ramp(LOSS_CURVES.temperature, 105)).toBe(DANGEROUS_LOSS)
  })

  // A reading far past the serious mark used to cost what the mark did.
  it('costs a far colder hour more than a cold one, up to everything', () => {
    expect(ramp(LOSS_CURVES.temperature, -15)).toBeCloseTo(85)
    expect(ramp(LOSS_CURVES.temperature, -80)).toBe(100)
    expect(ramp(LOSS_CURVES.temperature, 120)).toBe(100)
  })

  it('costs nothing anywhere from 40 to 75 degrees', () => {
    for (const f of [40, 50, 60, 75]) expect(ramp(LOSS_CURVES.temperature, f)).toBe(0)
  })

  it('never takes less from a worse reading', () => {
    const rising = (curve: readonly (readonly [number, number])[]) =>
      curve.every(([, lost], i) => i === 0 || lost >= curve[i - 1][1])
    expect(rising(LOSS_CURVES.wind)).toBe(true)
    expect(rising(LOSS_CURVES.precipitation)).toBe(true)
    expect(rising(LOSS_CURVES.air)).toBe(true)
    // Temperature falls to its flat middle and rises out of it.
    const flat = LOSS_CURVES.temperature.findIndex(([, lost]) => lost === 0)
    expect(rising([...LOSS_CURVES.temperature.slice(0, flat + 1)].reverse())).toBe(true)
    expect(rising(LOSS_CURVES.temperature.slice(flat))).toBe(true)
  })
})

describe('visibilityLoss', () => {
  it('takes nothing under a dry column, whatever the elevation', () => {
    expect(visibilityLoss(8000, CLOUD_DECK_CEILING_FT, CLOUD_DECK_CEILING_FT)).toBe(0)
    expect(visibilityLoss(null, CLOUD_DECK_CEILING_FT, CLOUD_DECK_CEILING_FT)).toBe(0)
  })

  it('takes nothing from a destination above the cloud top', () => {
    expect(visibilityLoss(8000, 3000, 6000)).toBe(0)
  })

  it('takes 70 from a destination inside the cloud, and never more', () => {
    expect(visibilityLoss(8000, 7000, 9000)).toBe(SERIOUS_LOSS)
    expect(visibilityLoss(8000, 8000, 30000)).toBe(SERIOUS_LOSS)
    // A base below the destination with no top known is cloud at the destination.
    expect(visibilityLoss(8000, 7000, null)).toBe(SERIOUS_LOSS)
  })

  it('takes less the higher a deck stands overhead, and nothing from 5,000 ft', () => {
    expect(UNDER_DECK_LOSS).toBe(35)
    expect(SKY_CLEARANCE_FT).toBe(5000)
    expect(visibilityLoss(8000, 8001, 12000)).toBeCloseTo(35, 1)
    expect(visibilityLoss(8000, 9000, 12000)).toBeCloseTo(28)
    expect(visibilityLoss(8000, 10500, 12000)).toBeCloseTo(17.5)
    expect(visibilityLoss(8000, 13000, 16000)).toBe(0)
    expect(visibilityLoss(8000, 20000, 22000)).toBe(0)
  })

  it('says nothing for an hour with no cloud column', () => {
    expect(visibilityLoss(8000, null, null)).toBeNull()
    expect(visibilityLoss(8000, undefined, undefined)).toBeNull()
  })

  it('reads a deck as just overhead where no elevation is known', () => {
    expect(visibilityLoss(null, 4000, 6000)).toBe(UNDER_DECK_LOSS)
  })
})
