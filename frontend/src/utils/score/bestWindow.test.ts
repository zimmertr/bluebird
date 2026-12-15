import { describe, expect, it } from 'vitest'
import { bestWindowLabel, bestWindowShort, longerThanAWeek, sharedBestWindow } from './bestWindow'

// Vitest runs in America/Los_Angeles, so these are the reader's own hours.
describe('bestWindowLabel', () => {
  it('names the day and the hours, to the instant after the last hour', () => {
    const start = new Date(2026, 11, 12, 8).getTime()
    const end = new Date(2026, 11, 12, 16).getTime()
    expect(bestWindowLabel(start, end)).toBe('Sat, Dec 12, 8 AM to 4 PM')
  })

  it('reads one hour as its own hour to the next', () => {
    const start = new Date(2026, 11, 14, 11).getTime()
    expect(bestWindowLabel(start, start + 3_600_000)).toBe('Mon, Dec 14, 11 AM to 12 PM')
  })
})

// The table's column and the headline over it (PR 1048, task 8).
describe('the table\'s best window', () => {
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime()
  const row = (day: number, from: number, to: number) => ({ best_start_ms: at(day, from), best_end_ms: at(day, to) })

  it('names the weekday, or the date past a week', () => {
    expect(bestWindowShort(at(12, 8), at(12, 16), false)).toBe('Sat 8 AM to 4 PM')
    expect(bestWindowShort(at(12, 8), at(12, 16), true)).toBe('Dec 12 8 AM to 4 PM')
  })

  it('counts a window as past a week from its first hour to its last', () => {
    expect(longerThanAWeek([at(1, 0), at(7, 23)])).toBe(false)
    expect(longerThanAWeek([at(1, 0), at(8, 0)])).toBe(true)
    expect(longerThanAWeek([at(1, 0)])).toBe(false)
  })

  it('names the stretch at least half the rows share, and nothing otherwise', () => {
    const rows = [row(12, 8, 16), row(12, 8, 16), row(13, 9, 17), { best_start_ms: null, best_end_ms: null }]
    expect(sharedBestWindow(rows, false)).toBe('Sat, 8 AM to 4 PM')
    expect(sharedBestWindow([row(12, 8, 16), row(14, 9, 17), row(14, 9, 17)], false)).toBe('Mon, 9 AM to 5 PM')
    expect(sharedBestWindow([row(12, 8, 16), row(13, 9, 17), row(14, 10, 18)], false)).toBeNull()
    expect(sharedBestWindow([row(12, 8, 16)], false)).toBeNull()
  })
})
