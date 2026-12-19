import { describe, expect, it } from 'vitest'
import { ageAgo, dateOfMs, monthDayTime, updatedAt } from './cardDates'

// The reader's locale and zone decide the rendering, so only its two halves
// are asserted.
describe('updatedAt', () => {
  it("formats a source's time with its date, and answers nothing without one", () => {
    expect(updatedAt(Date.UTC(2026, 9, 16, 12))).toMatch(/2026.*\d:\d\d/)
    for (const ms of [null, undefined, Number.NaN, 9e15]) expect(updatedAt(ms)).toBeNull()
  })
})

// A plume's window and a fire detection are hours old at most, so the year
// is left off (#799). America/Los_Angeles, the zone the suite runs in.
describe('monthDayTime', () => {
  it('names the month, the day and the time, and no year', () => {
    expect(monthDayTime(new Date(Date.UTC(2026, 9, 29, 17, 12)))).toMatch(/^Oct 29, 10:12\s?AM$/)
  })
})

// The radar frame's words, and a fire detection's, which runs to hours (#799).
describe('ageAgo', () => {
  const MIN = 60 * 1000
  it.each([
    [0, 'now'],
    [59 * 1000, 'now'],
    [-10 * MIN, 'now'],
    [MIN, '1 min ago'],
    [40 * MIN, '40 min ago'],
    [59 * MIN + 59 * 1000, '59 min ago'],
    [60 * MIN, '1 hour ago'],
    [119 * MIN, '1 hour ago'],
    [120 * MIN, '2 hours ago'],
    [47 * 60 * MIN + 59 * MIN, '47 hours ago'],
  ])('reads %d ms as %j', (ms, words) => {
    expect(ageAgo(ms)).toBe(words)
  })
})

describe('dateOfMs', () => {
  it('is the instant a finite stamp inside the range names', () => {
    expect(dateOfMs(Date.UTC(2026, 9, 16, 12))?.toISOString()).toBe('2026-10-16T12:00:00.000Z')
    expect(dateOfMs(0)?.getTime()).toBe(0)
  })

  it('is null for no stamp, a stamp that is no number, and one past the range', () => {
    for (const ms of [null, undefined, Number.NaN, Infinity, 9e15, -9e15]) expect(dateOfMs(ms)).toBeNull()
  })
})
