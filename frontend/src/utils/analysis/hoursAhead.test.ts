import { describe, expect, it } from 'vitest'
import { DAY_MS, HOUR_MS, MINUTE_MS } from '../forecastWindow'
import { HOURS_AHEAD, fetchEndMs } from './hoursAhead'

const NOW = Date.UTC(2027, 6, 9, 18, 20)
const HOUR = Date.UTC(2027, 6, 9, 18)

describe('fetchEndMs', () => {
  it('reaches the hours after a report of one hour, as many stamps as it says', () => {
    const end = fetchEndMs(HOUR, HOUR + MINUTE_MS, NOW)
    expect(end).toBe(HOUR + MINUTE_MS + 11 * HOUR_MS)
    expect(Math.floor((end - HOUR) / HOUR_MS) + 1).toBe(HOURS_AHEAD)
  })

  it("leaves a window's own end alone", () => {
    const end = HOUR + DAY_MS
    expect(fetchEndMs(HOUR, end, NOW)).toBe(end)
  })

  it('stays at the hour where the longer window would be refused or answered by another endpoint', () => {
    // The last date Open-Meteo accepts is 15 days out, and a later one refuses the request.
    const last = Date.UTC(2027, 6, 24, 20)
    expect(fetchEndMs(last, last + MINUTE_MS, NOW)).toBe(last + MINUTE_MS)
    expect(fetchEndMs(last - 12 * HOUR_MS, last - 12 * HOUR_MS + MINUTE_MS, NOW)).toBeGreaterThan(last - 12 * HOUR_MS + HOUR_MS)
    // An hour just inside the archive, whose next twelve would cross out of it.
    const day = (n: number) => HOUR - n * DAY_MS
    const crossing = Array.from({ length: 200 }, (_, i) => day(70) + i * 6 * HOUR_MS).filter(
      (t) => fetchEndMs(t, t + MINUTE_MS, NOW) === t + MINUTE_MS,
    )
    expect(crossing.length).toBeGreaterThan(0)
    expect(crossing.length).toBeLessThan(4)
  })
})
