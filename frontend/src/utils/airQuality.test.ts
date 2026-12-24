import { describe, expect, it } from 'vitest'
import { AQI_WARN_ABOVE, aqiCategory, aqiWarns } from './airQuality'

// The warning for unhealthy air, which a Summary card labels (#1134, record 0489).
describe('aqiWarns', () => {
  it('warns over the boundary and not on it', () => {
    expect(AQI_WARN_ABOVE).toBe(150)
    expect(aqiWarns(150)).toBe(false)
    expect(aqiWarns(151)).toBe(true)
    expect(aqiWarns(0)).toBe(false)
    expect(aqiWarns(500)).toBe(true)
  })

  // Past the air quality horizon, or after a failed fetch, nothing was
  // checked: no warning, and nothing that reads as clear either.
  it('does not warn where there is no AQI', () => {
    expect(aqiWarns(null)).toBe(false)
    expect(aqiWarns(undefined)).toBe(false)
  })
})

describe('aqiCategory', () => {
  it("names the EPA's category from Unhealthy up, each from the AQI it starts above", () => {
    expect([151, 200].map(aqiCategory)).toEqual(['Unhealthy', 'Unhealthy'])
    expect([201, 300].map(aqiCategory)).toEqual(['Very unhealthy', 'Very unhealthy'])
    expect([301, 500].map(aqiCategory)).toEqual(['Hazardous', 'Hazardous'])
  })

  it('names none for air that does not warn', () => {
    expect([null, undefined, 0, 100, 150].map(aqiCategory)).toEqual([null, null, null, null, null])
  })
})
