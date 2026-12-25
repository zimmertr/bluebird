// How a window says its own dates on screen: the results header's caption,
// the snapshot caption, and the archive seam line under Analyze, with the one
// rule that decides whether a date carries its year.

import { DAY_MS, FALLBACK_WINDOW_LIMITS, archiveSeamMs, type WindowLimits } from '../forecastWindow'
import { addDays, dayDate, dayKey } from './calendarDates'
import type { SelectionKind } from './calendarSelection'

function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/**
 * Does a window need its year spelled out?
 *
 * The archive reaches a year back (#123), so a report can describe last
 * September while the panel sits in this one, and "Sat, Sep 13" is then a date
 * the reader cannot place. The test is the WINDOW's years against the reader's,
 * either end of it: a window that ends in this year still started in another.
 *
 * One predicate for the results header and the panel's seam notice, so the two
 * can never disagree about whether a date carries its year.
 */
export function needsYear(startMs: number, endMs: number, now: Date): boolean {
  const year = now.getFullYear()
  return new Date(startMs).getFullYear() !== year || new Date(endMs).getFullYear() !== year
}

// The year sits after the day with no comma before it: `Intl` writes "Sep 13,
// 2025" for `year: 'numeric'`, and inside a phrase that already separates its
// parts with commas a third one reads as another field.
function withYear(text: string, ms: number, year: boolean): string {
  return year ? `${text} ${new Date(ms).getFullYear()}` : text
}

/** A month and day, as the seam notice names the two days it falls between. */
function monthDay(ms: number, year = false): string {
  return withYear(
    new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' }),
    ms,
    year,
  )
}

function namedDay(ms: number, year = false): string {
  return withYear(
    new Date(ms).toLocaleDateString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }),
    ms,
    year,
  )
}

/**
 * A window in words: "Mon, Aug 3", "Mon, Aug 3 to Fri, Aug 7", "Mon, Aug 3,
 * 6:00 AM to 6:00 PM".
 *
 * The clock is left out exactly when it says nothing — a selection covering
 * whole calendar days — and the second date is left out when both ends land on
 * one. Written with "to" rather than a dash so it reads aloud.
 *
 * Both ends carry the year, or neither does (`needsYear`): one date wearing a
 * year beside one without would read as a range that spans the New Year.
 */
export function windowPhrase(
  startMs: number,
  endMs: number,
  pointSample: boolean,
  now: Date = new Date(),
): string {
  const year = needsYear(startMs, endMs, now)
  const day = (ms: number) => namedDay(ms, year)
  if (pointSample) return `${day(startMs)}, ${clockTime(startMs)}`
  const sameDay = day(startMs) === day(endMs)
  if (isWholeDaySpan(startMs, endMs)) {
    return sameDay ? day(startMs) : `${day(startMs)} to ${day(endMs)}`
  }
  if (sameDay) return `${day(startMs)}, ${clockTime(startMs)} to ${clockTime(endMs)}`
  return `${day(startMs)}, ${clockTime(startMs)} to ${day(endMs)}, ${clockTime(endMs)}`
}

// Half a year: inside it, a New Year is the one nearest today.
const HALF_YEAR_MS = 183 * DAY_MS

/**
 * Does a span cross the New Year nearest today? In the last week of December
 * `Dec 28–Jan 3` can only be this one, so the glance leaves both years out
 * (TJ, 2026-12-23; record 0497): spelt `Dec 28 2026–Jan 3 2027` the window
 * filled the controls button and its model's name was cut away. A span across
 * an older New Year, which the archive reaches, keeps its years, since
 * without them it would read as the coming one.
 */
function crossesNearestNewYear(start: Date, end: Date, now: Date): boolean {
  if (end.getFullYear() !== start.getFullYear() + 1) return false
  return Math.abs(now.getTime() - new Date(end.getFullYear(), 0, 1).getTime()) < HALF_YEAR_MS
}

/**
 * A window as the controls say it in a glance (PR 1048): the chip that opens
 * a shut card and the collapsed Forecast heading. "Dec 9–13", "Dec 30–Jan 2",
 * one day as "Dec 12", and one hour as "Dec 12, 9 AM". No weekday and no
 * clock for a span, and an en dash rather than "to" (TJ, 2026-12-11), because
 * the words share the search pill with the field and its magnifier; the
 * calendar's own field and the results bar say the rest.
 *
 * A window in another year carries it, by the results bar's rule
 * (`needsYear`), except a span across the New Year nearest today, which says
 * neither year (`crossesNearestNewYear`).
 */
export function shortWindow(startMs: number, endMs: number, pointSample: boolean, now: Date = new Date()): string {
  const start = new Date(startMs)
  const end = new Date(endMs)
  const year = needsYear(startMs, endMs, now) && !crossesNearestNewYear(start, end, now)
  if (pointSample) {
    const hour = start.toLocaleTimeString([], { hour: 'numeric' })
    return `${monthDay(startMs, year)}, ${hour}`
  }
  if (start.toDateString() === end.toDateString()) return monthDay(startMs, year)
  // The month is said once when both ends share it: "Dec 9–13".
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()
  const last = sameMonth ? withYear(String(end.getDate()), endMs, year) : monthDay(endMs, year)
  return `${monthDay(startMs, year && !sameMonth)}–${last}`
}

/**
 * The analyzed window, stated on screen over the results.
 *
 * A multi-hour analysis used to carry no caption at all, so someone opening a
 * shared link had nothing on screen telling them which days they were reading.
 * The click-time sample keeps its own wording: it says when it was taken, where
 * a chosen window simply names itself. It is read off the moment the report
 * committed (`asOfMs`), so every committed run moves it, one that fetched
 * nothing included, to the minute: seconds were tried and dropped by the
 * maintainer (2026-10-14), since the Analyze button's pressed state is what
 * answers a press. The window carries no "for": it sits
 * under the line it qualifies rather than after it, so the preposition had
 * nothing to attach to and was costing a phone real width.
 */
export function windowCaption(
  kind: SelectionKind,
  startMs: number,
  endMs: number,
  pointSample: boolean,
  now: Date = new Date(),
  asOfMs: number = startMs,
): string {
  if (kind === 'now') return `as of ${clockTime(asOfMs)}`
  return windowPhrase(startMs, endMs, pointSample, now)
}

/**
 * Where a window crossing the archive boundary is joined, in words (#123).
 *
 * The two dates are the archive's last local day and the forecast endpoint's
 * first, which are consecutive and both whole: the browser joins the two
 * fetches at `archiveSeamMs`, the local midnight that starts the day the
 * boundary instant falls in, so no local day is split between them (#579). So
 * the reader is told the truth about which day their report changes source
 * on, in their own zone, rather than about a UTC instant.
 *
 * The year rule is the results header's, from `needsYear` above, keyed on the
 * WINDOW rather than on the seam: a report of last September carries the year in
 * both places or in neither.
 */
export function archiveSeamPhrase(
  startMs: number,
  endMs: number,
  modelLabel: string,
  now: Date = new Date(),
  limits: WindowLimits = FALLBACK_WINDOW_LIMITS,
): string {
  // Through this module's own day helpers rather than millisecond arithmetic: a
  // local day is 23 or 25 hours on a DST transition, and subtracting 86,400,000
  // ms from a local midnight lands on the wrong date across one of them.
  const boundaryDay = dayKey(new Date(archiveSeamMs(now.getTime(), limits)))
  const firstForecastDay = dayDate(boundaryDay).getTime()
  const lastArchiveDay = dayDate(addDays(boundaryDay, -1)).getTime()
  const year = needsYear(startMs, endMs, now)
  return (
    `Archive data to ${monthDay(lastArchiveDay, year)}, ` +
    `${modelLabel} from ${monthDay(firstForecastDay, year)}.`
  )
}

/**
 * Does this window cover whole calendar days, local? True when it runs from
 * midnight to the last minute of a day, which is what an un-narrowed day
 * selection produces — and what lets the caption above leave the clock out.
 */
export function isWholeDaySpan(startMs: number, endMs: number): boolean {
  const s = new Date(startMs)
  const e = new Date(endMs)
  return (
    s.getHours() === 0 && s.getMinutes() === 0 && e.getHours() === 23 && e.getMinutes() === 59
  )
}
