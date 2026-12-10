import { describe, expect, it } from 'vitest'
import { FACTORS } from './factors'
import { hourScore } from './hourScore'

const sum = (lost: Record<string, number | null>) =>
  Object.values(lost).reduce<number>((a, b) => a + (b ?? 0), 0)

describe('hourScore', () => {
  it('scores an hour nothing touched 100', () => {
    const hour = hourScore({ visibility: 0, wind: 0, temperature: 0, precipitation: 0, air: 0 })
    expect(hour?.score).toBe(100)
    expect(hour?.raw).toBe(0)
    for (const name of FACTORS) expect(hour?.lost[name]).toBe(0)
  })

  it('takes each factor\'s points from 100', () => {
    const hour = hourScore({ visibility: 28, wind: 21, temperature: 5, precipitation: 0, air: 0 })
    expect(hour?.score).toBe(46)
    expect(hour?.lost).toEqual({ visibility: 28, wind: 21, temperature: 5, precipitation: 0, air: 0 })
  })

  it('never goes below 0, and remembers what the hour would have lost', () => {
    const storm = hourScore({ visibility: 70, wind: 63.7, temperature: 15, precipitation: 53.2, air: 0 })
    expect(storm?.score).toBe(0)
    expect(storm?.raw).toBeCloseTo(201.9)
  })

  it('scales each share where the losses pass 100, so they still add up to 100', () => {
    const storm = hourScore({ visibility: 70, wind: 63.7, temperature: 15, precipitation: 53.2, air: 0 })!
    expect(sum(storm.lost)).toBeCloseTo(100)
    expect(storm.lost.visibility).toBeCloseTo((70 / 201.9) * 100)
    expect(storm.lost.wind).toBeCloseTo((63.7 / 201.9) * 100)
    expect(storm.lost.air).toBe(0)
  })

  it('keeps the shares as they are while the hour has points left', () => {
    const hour = hourScore({ visibility: 35, wind: 49, temperature: 15 })!
    expect(hour.score).toBeCloseTo(1)
    expect(sum(hour.lost)).toBeCloseTo(100 - hour.score)
  })

  it('costs nothing for a factor with no answer, and says so with null', () => {
    const hour = hourScore({ visibility: null, wind: 35, temperature: 0, precipitation: 0, air: null })
    expect(hour?.score).toBe(65)
    expect(hour?.lost.visibility).toBeNull()
    expect(hour?.lost.air).toBeNull()
    expect(hour?.lost.wind).toBe(35)
  })

  it('has no score for an hour no factor answered', () => {
    expect(hourScore({})).toBeNull()
    expect(hourScore({ visibility: null, wind: null })).toBeNull()
  })
})
