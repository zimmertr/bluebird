/**
 * How a card says when: the date and time a source measured, a detection's
 * day and hour, and how long ago a frame was. Its own module because the
 * layers' readers ask for words and nothing else of a card.
 */
import { isFiniteNumber } from '../numbers'
import { utcDayKey } from '../calendar/calendarDates'

/**
 * Epoch ms as a Date, or null where there is no instant to name: no stamp, a
 * stamp that is not a finite number, or one past Date's range (9e15 is
 * finite and still an Invalid Date, which prints as `Invalid Date` rather than
 * throwing). Every card stamp is read through it, so an unreadable one leaves
 * its line off rather than saying so on the card.
 */
export function dateOfMs(ms: number | null | undefined): Date | null {
  if (!isFiniteNumber(ms)) return null
  const d = new Date(ms)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * Epoch ms as the date and time a card's fine print says, in the reader's own
 * zone and locale, or null to leave the line off. Falls back to a bare ISO
 * date where the locale cannot format it, so it never throws.
 */
export function updatedAt(ms: number | null | undefined): string | null {
  const d = dateOfMs(ms)
  if (d === null) return null
  try {
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return utcDayKey(d.getTime())
  }
}

/**
 * A date and a time with no year, as a card says when something was seen:
 * `Oct 29, 10:12 AM` in the reader's own zone and locale. A plume's window
 * and a fire detection both read it (#799), since each is hours old at most
 * and a year beside it would be noise.
 */
export function monthDayTime(d: Date): string {
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

const MINUTE_MS = 60 * 1000

/**
 * How long ago something was seen, in the words the radar card's frame
 * already wore (`now`, `40 min ago`) and in hours from the first one
 * (`1 hour ago`, `3 hours ago`), each count rounded down, so a reading is
 * never called newer than it is. A stamp ahead of the reader's clock, which
 * a slow clock can give, reads `now`.
 */
export function ageAgo(ageMs: number): string {
  const minutes = Math.floor(ageMs / MINUTE_MS)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
}
