import { describe, expect, it } from 'vitest'
import { bestWindowLabel } from './bestWindow'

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
