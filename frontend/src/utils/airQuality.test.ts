import { describe, expect, it } from 'vitest'
import { AQI_WARN_ABOVE, aqiCategory, aqiCellWarning, aqiWarnKey, aqiWarns } from './airQuality'

// The triangle for unhealthy air (#1134, record 0489).
describe('aqiWarns', () => {
  it('warns over the boundary and not on it', () => {
    expect(AQI_WARN_ABOVE).toBe(150)
    expect(aqiWarns(150)).toBe(false)
    expect(aqiWarns(151)).toBe(true)
    expect(aqiWarns(0)).toBe(false)
    expect(aqiWarns(500)).toBe(true)
  })

  // Past the air quality horizon, or after a failed fetch, nothing was
  // checked: no triangle, and nothing that reads as clear either.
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

describe('the one AQI column that wears the triangle', () => {
  it('is Max over a window and the single AQI column of one hour', () => {
    expect(aqiWarnKey(false)).toBe('aqi_max')
    expect(aqiWarnKey(true)).toBe('aqi_avg')
  })

  // A reader who hides Max sees no triangle: no other column takes it.
  it('warns on that column alone, by the worst hour', () => {
    const row = { aqi_max: 162 }
    expect(aqiCellWarning('aqi_max', row, false)).toBe('Unhealthy')
    expect(aqiCellWarning('aqi_avg', row, false)).toBeNull()
    expect(aqiCellWarning('aqi_min', row, false)).toBeNull()
    expect(aqiCellWarning('wind_max_mph', row, false)).toBeNull()
    expect(aqiCellWarning('aqi_avg', row, true)).toBe('Unhealthy')
    expect(aqiCellWarning('aqi_max', row, true)).toBeNull()
    expect(aqiCellWarning('aqi_max', { aqi_max: 150 }, false)).toBeNull()
    expect(aqiCellWarning('aqi_max', { aqi_max: null }, false)).toBeNull()
  })
})
