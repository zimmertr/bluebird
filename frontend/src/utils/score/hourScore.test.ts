import { describe, expect, it } from 'vitest'
import { FACTOR_FLOOR, SCORE_WEIGHTS, hourScore } from './hourScore'

describe('hourScore', () => {
  it('scores a perfect hour 100', () => {
    expect(hourScore({ sky: 1, wind: 1, comfort: 1, dry: 1, air: 1 })).toBeCloseTo(100)
  })

  it('lets one ruined factor sink the hour', () => {
    const inCloud = hourScore({ sky: 0, wind: 1, comfort: 1, dry: 1, air: 1 })
    // 0.05 ^ 0.4 is about 0.30.
    expect(inCloud).toBeCloseTo(100 * FACTOR_FLOOR ** 0.4, 5)
    expect(inCloud).toBeLessThan(31)
  })

  it('leaves out a factor with no answer and weighs the rest', () => {
    const noAir = hourScore({ sky: 1, wind: 0.5, comfort: 1, dry: 1, air: null })
    expect(noAir).toBeCloseTo(100 * 0.5 ** (0.2 / 0.9), 5)
  })

  it('has no score for an hour no factor answered', () => {
    expect(hourScore({})).toBeNull()
    expect(hourScore({ sky: null, wind: null })).toBeNull()
  })
})

describe('the weights', () => {
  it('sum to one', () => {
    expect(Object.values(SCORE_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1)
  })
})
