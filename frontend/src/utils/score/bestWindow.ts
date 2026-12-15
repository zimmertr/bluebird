import { DAY_MS } from '../forecastWindow'

/**
 * The best stretch a score was made from, in words (record 0366): the day and
 * its hours, `Sat, Dec 12, 8 AM to 4 PM`, in the reader's own zone and
 * locale, as every time on a card is. The end is the instant after the
 * stretch's last hour, so an 8-hour stretch from 8 AM reads to 4 PM.
 */
export function bestWindowLabel(startMs: number, endMs: number): string {
  const start = new Date(startMs)
  const day = start.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
  const hour = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric' })
  return `${day}, ${hour(start)} to ${hour(new Date(endMs))}`
}

/** The best stretch's name, on the card and over the table's column (record 0366). */
export const BEST_WINDOW = 'Best window'

const WEEK_MS = 7 * DAY_MS

/**
 * Whether a window's hours reach past a week, where a weekday no longer
 * names one day and the table names the date instead (PR 1048, task 8).
 */
export function longerThanAWeek(times: readonly number[]): boolean {
  return times.length > 1 && times[times.length - 1] - times[0] >= WEEK_MS
}

/** The day a stretch is on: its weekday, or its date in a window past a week. */
function dayName(startMs: number, byDate: boolean): string {
  return new Date(startMs).toLocaleDateString([], byDate ? { month: 'short', day: 'numeric' } : { weekday: 'short' })
}

const hourName = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric' })

/**
 * The best stretch in the table's column (PR 1048, task 8): `Sat 8 AM to 4
 * PM`, the date standing for the weekday past a week (`Dec 12 8 AM to 4 PM`).
 */
export function bestWindowShort(startMs: number, endMs: number, byDate: boolean): string {
  return `${dayName(startMs, byDate)} ${hourName(startMs)} to ${hourName(endMs)}`
}

/**
 * The best stretch most of the rows share, as the headline over the table
 * names it (`Sat, 8 AM to 4 PM`), or null when no stretch is shared by at
 * least half the rows that have one, or fewer than two rows have one.
 */
export function sharedBestWindow(
  rows: readonly { best_start_ms?: number | null; best_end_ms?: number | null }[],
  byDate: boolean,
): string | null {
  const counts = new Map<string, number>()
  let scored = 0
  for (const row of rows) {
    if (row.best_start_ms == null || row.best_end_ms == null) continue
    scored++
    const label = `${dayName(row.best_start_ms, byDate)}, ${hourName(row.best_start_ms)} to ${hourName(row.best_end_ms)}`
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  if (scored < 2) return null
  let best: [string, number] | null = null
  for (const entry of counts) if (best === null || entry[1] > best[1]) best = entry
  return best !== null && best[1] * 2 >= scored ? best[0] : null
}
