import { describe, expect, it, vi } from 'vitest'
import {
  isWholeDaySpan,
  windowCaption,
  windowPhrase,
  archiveSeamPhrase,
  needsYear,
  shortWindow,
} from './calendarPhrases'

// Local noon on a Wednesday in July, well inside the servable band. Every
// horizon assertion below is measured from here.
const NOW = new Date(2026, 6, 15, 12, 0)

describe('saying what is selected', () => {
  const localMs = (s: string) => Date.parse(s)

  it('leaves the clock out of a whole-day window', () => {
    expect(
      windowPhrase(localMs('2026-07-15T00:00'), localMs('2026-07-15T23:59'), false, NOW),
    ).toBe('Wed, Jul 15')
    expect(
      windowPhrase(localMs('2026-07-15T00:00'), localMs('2026-07-19T23:59'), false, NOW),
    ).toBe('Wed, Jul 15 to Sun, Jul 19')
  })

  it('names both hours on a narrowed day, and the second date only when it differs', () => {
    expect(
      windowPhrase(localMs('2026-07-15T06:00'), localMs('2026-07-15T18:00'), false, NOW),
    ).toBe('Wed, Jul 15, 6:00 AM to 6:00 PM')
    expect(
      windowPhrase(localMs('2026-07-15T06:00'), localMs('2026-07-19T18:00'), false, NOW),
    ).toBe('Wed, Jul 15, 6:00 AM to Sun, Jul 19, 6:00 PM')
  })

  it('states a single moment once', () => {
    expect(
      windowPhrase(localMs('2026-07-15T06:00'), localMs('2026-07-15T06:00'), true, NOW),
    ).toBe('Wed, Jul 15, 6:00 AM')
  })

  it('captions the current hour by when it was taken, and a window by what it covers', () => {
    expect(
      windowCaption('now', localMs('2026-07-15T12:34'), localMs('2026-07-15T12:34'), true, NOW),
    ).toBe('as of 12:34 PM')
    // The commit's own moment, to the minute (TJ, 2026-10-14): a later run,
    // which reused every forecast, still moves it off the sample's hour.
    const at = localMs('2026-07-15T12:41') + 17_000
    expect(
      windowCaption('now', localMs('2026-07-15T12:34'), localMs('2026-07-15T12:34'), true, NOW, at),
    ).toBe('as of 12:41 PM')
    expect(
      windowCaption('days', localMs('2026-07-15T00:00'), localMs('2026-07-19T23:59'), false, NOW),
    ).toBe('Wed, Jul 15 to Sun, Jul 19')
  })

  it('recognizes a whole-day span by its edges', () => {
    expect(isWholeDaySpan(localMs('2026-07-15T00:00'), localMs('2026-07-15T23:59'))).toBe(true)
    expect(isWholeDaySpan(localMs('2026-07-15T00:00'), localMs('2026-07-15T18:00'))).toBe(false)
    expect(isWholeDaySpan(localMs('2026-07-15T06:00'), localMs('2026-07-15T23:59'))).toBe(false)
  })
})

// The archive reaches a year back (#123), so a report can describe last
// September while the panel sits in this one — and "Sat, Sep 13" is then a date
// the reader cannot place. The clock is injected, because a test that reads the
// wall clock would start passing for the wrong reason each New Year.
describe('a window in another year', () => {
  const localMs = (s: string) => Date.parse(s)

  it('spells the year on both ends of an hourly window', () => {
    expect(
      windowPhrase(localMs('2025-09-13T12:00'), localMs('2025-09-14T23:59'), false, NOW),
    ).toBe('Sat, Sep 13 2025, 12:00 PM to Sun, Sep 14 2025, 11:59 PM')
  })

  it('spells it on both ends of a whole-day window', () => {
    expect(
      windowPhrase(localMs('2025-09-14T00:00'), localMs('2025-09-16T23:59'), false, NOW),
    ).toBe('Sun, Sep 14 2025 to Tue, Sep 16 2025')
  })

  it('spells it on a single moment, and in the caption', () => {
    expect(
      windowPhrase(localMs('2025-09-13T12:00'), localMs('2025-09-13T12:00'), true, NOW),
    ).toBe('Sat, Sep 13 2025, 12:00 PM')
    expect(
      windowCaption('days', localMs('2025-09-14T00:00'), localMs('2025-09-16T23:59'), false, NOW),
    ).toBe('Sun, Sep 14 2025 to Tue, Sep 16 2025')
  })

  // Both ends or neither: one date wearing a year beside one without reads as a
  // range that spans the New Year, which is the one case it must be clearest on.
  it('spells it on both ends when only one of them is in another year', () => {
    expect(
      windowPhrase(localMs('2026-12-31T00:00'), localMs('2027-01-01T23:59'), false, NOW),
    ).toBe('Thu, Dec 31 2026 to Fri, Jan 1 2027')
    expect(needsYear(localMs('2026-12-31T00:00'), localMs('2027-01-01T23:59'), NOW)).toBe(true)
  })

  it('says nothing about the year a window shares with today', () => {
    expect(needsYear(localMs('2026-01-01T00:00'), localMs('2026-12-31T23:59'), NOW)).toBe(false)
  })
})

// Where a window crossing the archive boundary changes source. The two dates
// are consecutive local days: the browser joins its two fetches at the local
// midnight that starts the day the boundary instant falls in (#579). NOW is
// local noon on July 15 and the pinned zone is Pacific, so the boundary instant
// (2026-05-21T00:00Z) lands on the afternoon of May 20 there, and the join at
// that day's midnight makes May 20 the first day the forecast endpoint answers.
describe('naming the archive seam', () => {
  const localMs = (s: string) => Date.parse(s)

  it('names the last archive day and the first forecast day, with the model', () => {
    expect(
      archiveSeamPhrase(
        localMs('2026-05-18T00:00'),
        localMs('2026-05-22T23:59'),
        'NOAA GFS',
        NOW,
      ),
    ).toBe('Archive data to May 19, NOAA GFS from May 20.')
  })

  // The browser joins the two fetches at the local midnight before the UTC
  // boundary, so the two days named are whole on either side of UTC (#579).
  // East of it the boundary falls at 02:00 on May 21, which is that day's.
  it('names whole local days east of UTC too', () => {
    vi.stubEnv('TZ', 'Europe/Berlin')
    try {
      expect(
        archiveSeamPhrase(localMs('2026-05-18T00:00'), localMs('2026-05-22T23:59'), 'NOAA GFS', NOW),
      ).toBe('Archive data to May 20, NOAA GFS from May 21.')
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('carries the year when the window does', () => {
    const now = new Date(2026, 0, 15, 12, 0)
    expect(
      archiveSeamPhrase(
        localMs('2025-11-18T00:00'),
        localMs('2025-11-25T23:59'),
        'NOAA GFS',
        now,
      ),
    ).toBe('Archive data to Nov 19 2025, NOAA GFS from Nov 20 2025.')
  })
})

// The chip and the collapsed Forecast heading say a window in a glance (PR 1048).
describe('shortWindow', () => {
  const at = (s: string) => Date.parse(s)
  it('says a span by its dates, the month once when both ends share it', () => {
    expect(shortWindow(at('2026-07-15T00:00'), at('2026-07-19T23:59'), false, NOW)).toBe('Jul 15–19')
    expect(shortWindow(at('2026-07-30T00:00'), at('2026-08-02T23:59'), false, NOW)).toBe('Jul 30–Aug 2')
    // Narrowed hours say the same dates: the chip has no room for a clock.
    expect(shortWindow(at('2026-07-15T06:00'), at('2026-07-19T18:00'), false, NOW)).toBe('Jul 15–19')
  })

  it('says one day by its date and one hour with its clock', () => {
    expect(shortWindow(at('2026-07-15T00:00'), at('2026-07-15T23:59'), false, NOW)).toBe('Jul 15')
    const hour = new Date(2026, 6, 15, 9).toLocaleTimeString([], { hour: 'numeric' })
    expect(shortWindow(at('2026-07-15T09:00'), at('2026-07-15T09:00'), true, NOW)).toBe(`Jul 15, ${hour}`)
  })

  // The year rule is the results bar's (`needsYear`).
  it('carries the year for a window outside this one', () => {
    expect(shortWindow(at('2025-09-10T00:00'), at('2025-09-13T23:59'), false, NOW)).toBe('Sep 10–13 2025')
    expect(shortWindow(at('2025-12-30T00:00'), at('2026-01-02T23:59'), false, NOW)).toBe('Dec 30 2025–Jan 2 2026')
  })

  // TJ, 2026-12-23; record 0497: with both years the window filled the
  // controls button and the model's name was cut away.
  it('leaves the years out of a span across the New Year nearest today', () => {
    const december = new Date(2026, 11, 23, 12, 0)
    expect(shortWindow(at('2026-12-28T00:00'), at('2027-01-03T23:59'), false, december)).toBe('Dec 28–Jan 3')
    // Seen from the other side of it.
    expect(shortWindow(at('2026-12-28T00:00'), at('2027-01-03T23:59'), false, new Date(2027, 0, 2, 12, 0))).toBe('Dec 28–Jan 3')
    // Last New Year's, which the archive reaches from here, keeps both.
    expect(shortWindow(at('2025-12-28T00:00'), at('2026-01-03T23:59'), false, december)).toBe('Dec 28 2025–Jan 3 2026')
    // A day wholly in the coming year still carries it.
    expect(shortWindow(at('2027-01-02T00:00'), at('2027-01-02T23:59'), false, december)).toBe('Jan 2 2027')
  })
})
