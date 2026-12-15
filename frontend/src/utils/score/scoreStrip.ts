import { solarDay } from './daylight'

/**
 * The score strip's hours (records 0366 and PR 1048 task 8): every daylight
 * hour of a row's window that has a score, grouped by the destination's own
 * solar day, each marked in or out of the best stretch. The marker card draws
 * them as bars in HTML and the results table's score cell as elements, so
 * the two cannot group a day differently.
 */
export interface StripBar {
  score: number
  best: boolean
}

interface StripRow {
  longitude: number
  score_hours?: readonly (number | null)[] | null
  score_lit?: readonly boolean[] | null
  best_start_ms?: number | null
  best_end_ms?: number | null
}

export function stripDays(row: StripRow, times: readonly number[]): StripBar[][] {
  const hours = row.score_hours
  const lit = row.score_lit
  if (!hours || !lit) return []
  const start = row.best_start_ms ?? null
  const end = row.best_end_ms ?? null
  const days: StripBar[][] = []
  let dayOf: number | null = null
  hours.forEach((score, i) => {
    const t = times[i]
    if (score == null || !lit[i] || t === undefined) return
    const day = solarDay(t, row.longitude)
    if (day !== dayOf) {
      days.push([])
      dayOf = day
    }
    days[days.length - 1].push({ score, best: start !== null && end !== null && t >= start && t < end })
  })
  return days
}

/** The most days a table cell draws an hour at a time. */
export const HOURLY_STRIP_DAYS = 7

/**
 * The table's strip: an hour a bar for up to a week, and past it one bar a
 * day, at the day's best hour, marked best where the best stretch falls in
 * it, so a 16-day window fits a cell.
 */
export function tableStrip(days: readonly StripBar[][]): StripBar[][] {
  if (days.length <= HOURLY_STRIP_DAYS) return days.map((d) => [...d])
  return days.map((d) => [{ score: Math.max(...d.map((h) => h.score)), best: d.some((h) => h.best) }])
}
