import { FUTURE_LIMIT_DAYS } from '../calendar/calendarBand'
import { utcDayKey } from '../calendar/calendarDates'
import { DAY_MS, HOUR_MS, type WindowLimits, isPointSample, windowSource } from '../forecastWindow'

/**
 * The hours after a report of one hour (record 0480). Such a report ranks on
 * that hour alone, and a Summary card draws the ones after it, so a reader sees
 * whether it is getting better or worse. They come in the request the hour
 * does: Open-Meteo prices any window up to 14 days as one, so twelve hours cost
 * what one costs (`callWeight`).
 */
export const HOURS_AHEAD = 12

/**
 * The end a run fetches to: the window's own, or for one hour the end of the
 * `HOURS_AHEAD`th. One hour stays one hour where the longer window would be
 * answered by another endpoint, or would reach past the last date Open-Meteo
 * accepts, which refuses the whole request.
 */
export function fetchEndMs(startMs: number, endMs: number, nowMs: number, limits?: WindowLimits): number {
  if (!isPointSample(startMs, endMs)) return endMs
  const ahead = endMs + (HOURS_AHEAD - 1) * HOUR_MS
  const sameSource = windowSource(startMs, ahead, nowMs, limits) === windowSource(startMs, endMs, nowMs, limits)
  return sameSource && utcDayKey(ahead) <= utcDayKey(nowMs + FUTURE_LIMIT_DAYS * DAY_MS) ? ahead : endMs
}
