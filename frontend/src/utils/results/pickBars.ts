import { type RankedOver, familyOf } from '../../metrics'
import type { DestinationResult, SortBy } from '../../types'
import { SCORE_SCALE, cellStyle, colorOnScale, scaleFor, scoreBadgeInk } from '../colors'
import { dayKey } from '../calendar/calendarDates'
import { valueAt } from '../chart/chartData'
import { heldDepthAt } from '../resultFeatures'
import { HOURLY_STRIP_DAYS } from '../score/scoreStrip'
import { scoreRow } from '../score/windowScore'

/**
 * A Summary card's bars (record 0480): what ranks the report, hour by hour,
 * the score or a metric. Over a window they are its hours, a group for each of
 * the reader's days, and the best window's are lit. A report of one hour lights
 * that hour and draws the ones after it (`row.ahead`).
 */
export interface PickBar {
  value: number
  lit: boolean
}

export interface PickBars {
  groups: { bars: PickBar[]; label: string | null }[]
  /** What the first and last bar stand for, where the groups have no label. */
  ends: readonly [string, string] | null
}

interface Ranking {
  byScore: boolean
  sortBy: SortBy
  over: RankedOver
}

interface Hour extends PickBar {
  t: number
}

// The share of a card a day needs for its weekday to fit under it: 24px of the
// 207 inside the narrowest card.
const LABEL_SHARE = 0.12

const hourName = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric' })
const dateName = (ms: number) => new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' })
const weekday = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: 'short' })

/** One hour of the metric; snow depth holds the newest day's past the last one analyzed, as a marker does. */
function metricAt(row: DestinationResult, sortBy: SortBy, i: number): number | null {
  const family = familyOf(sortBy)
  return family === 'snow_depth' ? (heldDepthAt(row, i) ?? row.snow_depth_avg_in) : valueAt(row, family, i)
}

/** The hours with a number, each lit or not. */
function hoursOf(row: DestinationResult, times: readonly number[], { byScore, sortBy, over }: Ranking): Hour[] {
  const grid = row.series_times ?? times
  const oneHour = over !== 'window'
  const held = (oneHour ? row.ahead : null) ?? { times: grid, series: row.series ?? null }
  const at = { ...row, series: held.series, series_times: [...held.times] }
  const scores = byScore ? (oneHour ? scoreRow(at, held.times).hours : row.score_hours) : null
  const start = row.best_start_ms ?? Infinity
  const end = row.best_end_ms ?? -Infinity
  return held.times.flatMap((t, i) => {
    // The score reads daylight alone; a metric has every hour.
    if (byScore && !oneHour && !row.score_lit?.[i]) return []
    const value = byScore ? scores?.[i] : metricAt(at, sortBy, i)
    return value == null ? [] : [{ t, value, lit: oneHour ? i === 0 : t >= start && t < end }]
  })
}

export function pickBars(row: DestinationResult, times: readonly number[], ranking: Ranking): PickBars {
  const hours = hoursOf(row, times, ranking)
  if (hours.length === 0) return { groups: [], ends: null }
  const first = hours[0].t
  const last = hours[hours.length - 1].t
  if (ranking.over !== 'window') {
    const from = ranking.over === 'current' ? 'Now' : hourName(first)
    return { groups: [{ bars: hours, label: null }], ends: [from, hours.length > 1 ? hourName(last) : ''] }
  }
  const days: Hour[][] = []
  let dayOf = ''
  for (const hour of hours) {
    const day = dayKey(new Date(hour.t))
    if (day !== dayOf) days.push([])
    dayOf = day
    days[days.length - 1].push(hour)
  }
  if (days.length <= HOURLY_STRIP_DAYS) {
    const label = (day: Hour[]) => (day.length >= hours.length * LABEL_SHARE ? weekday(day[0].t) : null)
    return { groups: days.map((day) => ({ bars: day, label: label(day) })), ends: null }
  }
  // Past a week a bar is a day: the score at its best hour, as the table's
  // strip has it, and a metric at its average.
  const bars = days.map((day) => {
    const values = day.map((h) => h.value)
    const value = ranking.byScore ? Math.max(...values) : values.reduce((a, b) => a + b, 0) / values.length
    return { value, lit: day.some((h) => h.lit) }
  })
  return { groups: [{ bars, label: null }], ends: [dateName(first), dateName(last)] }
}

/** The shortest bar, as a share of the strip, so the lowest value still shows. */
const MIN_BAR_PCT = 8

/**
 * How tall a value stands, in percent, on one scale for every card, so they
 * can be read across. A score is out of 100 and an amount starts at nothing.
 * A temperature and a height above sea level run between their own lowest and
 * highest, since a bar from zero would draw them all alike.
 */
export function barHeight(all: readonly PickBars[], byScore: boolean, sortBy: SortBy): (value: number) => number {
  const values = all.flatMap((b) => b.groups.flatMap((g) => g.bars.map((h) => h.value)))
  const level = !byScore && ['temp', 'freeze', 'cloud_deck'].includes(familyOf(sortBy))
  const foot = level ? Math.min(...values) : 0
  const top = byScore ? 100 : Math.max(...values)
  if (top <= foot) return () => (level ? 100 : MIN_BAR_PCT)
  return (value) => MIN_BAR_PCT + ((100 - MIN_BAR_PCT) * (value - foot)) / (top - foot)
}

/** The badge's colours: the score's own, or the ranked metric's as its cell wears it. */
export function badgeStyle(row: DestinationResult, sortBy: SortBy, byScore: boolean, pointSample: boolean) {
  if (byScore) {
    if (row.score == null) return undefined
    return { background: colorOnScale(row.score, SCORE_SCALE), color: scoreBadgeInk(row.score) }
  }
  const scale = scaleFor(sortBy, pointSample)
  const value = row[sortBy]
  return scale && value != null ? cellStyle(value, scale) : undefined
}
