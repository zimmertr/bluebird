import { DestinationResult, HourlySeries, SortBy } from '../../types'
import { cloudDeckMark } from '../cloudDeckMark'
import { HOURLY_UNIT, MetricFamily, RANKED_FAMILIES, familyOf, formatPrecipRate, metricLabel } from '../../metrics'
import { setKey } from '../points'
import { SCORE_COL, TYPE_COL } from '../tableColumns'
import { clamp, grouped as groupDigits } from '../numbers'
import { HOUR_MS } from '../forecastWindow'

/**
 * What this chart can plot: the Bluebird score's hours (PR 1048) and every
 * family, each an hourly series. Snow depth's is its daily analyses spread
 * over each day's hours, and stops at the newest day analyzed (#849).
 */
export type ChartMetric = MetricFamily | 'score'

const SERIES_FIELD: Record<ChartMetric, keyof HourlySeries> = {
  precip: 'precip_in',
  temp: 'temp_f',
  wind: 'wind_mph',
  freeze: 'freeze_ft',
  snowfall: 'snowfall_in',
  snow_depth: 'snow_depth_in',
  aqi: 'aqi',
  cloud_deck: 'cloud_deck_ft',
  score: 'score',
}

/** An hour's unit on the chart; the score has none, being points out of 100. */
export function hourlyUnit(metric: ChartMetric): string {
  return metric === 'score' ? '' : HOURLY_UNIT[metric]
}

// The chart's metric select, in option order: the panel's, alphabetical by noun
// (record 0222). No aggregate: these plot the raw hourly series, so a point is
// that hour's own value rather than anything reduced over the window, and its
// unit is an hour's (`in/hr` for precipitation, where the window's is `in`).
// The score leads, as its row leads the Metrics table (PR 1048).
export const CHART_METRICS: { key: ChartMetric; label: string }[] = [
  { key: 'score', label: SCORE_COL.label },
  ...RANKED_FAMILIES.map((key) => ({ key, label: metricLabel(key, null, HOURLY_UNIT[key]) })),
]

// The chart opens on whatever metric the results were ranked by.
//
// Read off the ranking key's own family rather than matched against a list of
// keys: since #291 a family has three or four rankable keys, and a list
// naming one of them each opened the precipitation chart for the other two.
export function metricForSort(sortBy: SortBy): ChartMetric {
  return familyOf(sortBy)
}

/**
 * The chart's metric slots (#499), top left first: one to four distinct
 * metrics, each drawn as its own panel. No slot is the ranking's (PR 1048),
 * and the last one left cannot be taken away (record 0390).
 */
export type ChartMetrics = readonly ChartMetric[]

/**
 * The most panels a desk draws (#499; TJ 2026-10-29): four is a 2x2 grid,
 * past which each panel at a laptop's chart height is shorter than its own
 * axis labels can stand in.
 */
export const MAX_CHART_PANELS = 4

/** The slots a session opens on: the score alone, the ranking it opens on (PR 1048). */
export const DEFAULT_CHART: ChartMetrics = ['score']

/** The chart metric a ranking draws: the score's hours, or the ranked metric's family (record 0400). */
export function rankedChartMetric(sortBy: SortBy, byScore: boolean): ChartMetric {
  return byScore ? 'score' : familyOf(sortBy)
}

/**
 * A link's slots under the ranking it opens on (record 0400): `ranked` moves
 * to the first slot, or is drawn there, the last slot giving way at
 * `MAX_CHART_PANELS`, so an old link that named another first still opens
 * with the ranking's chart leading. A list it already leads comes back as it
 * was. A ranking that changes later takes the slot (`followRanking`).
 */
export function leadWith(metrics: ChartMetrics, ranked: ChartMetric): ChartMetrics {
  if (metrics[0] === ranked) return metrics
  const rest = metrics.filter((m) => m !== ranked)
  return [ranked, ...rest].slice(0, MAX_CHART_PANELS)
}

/**
 * A new ranking takes the first slot from the one before it, as production
 * has it (record 0290): the old ranking's chart goes, and where the reader
 * had already drawn the new one elsewhere the two trade places (`pickMetric`),
 * so a change of ranking moves the chart rather than adding one (the
 * maintainer, 2026-12-11). A list it already leads comes back as it was.
 */
export function followRanking(metrics: ChartMetrics, ranked: ChartMetric): ChartMetrics {
  if (metrics[0] === ranked) return metrics
  if (metrics.length === 0) return [ranked]
  return pickMetric(metrics, 0, ranked)
}

/**
 * Put a metric in slot `index`, from its picker. One rule for every slot: a
 * metric another slot already holds swaps the two rather than drawing one
 * family twice. Answers the same list when nothing moves, so a memoized chart
 * is handed the value it already has. The ranking's panel is `held` (record
 * 0400): its slot takes no other metric, and no other slot takes it, since
 * either would move it from the lead.
 */
export function pickMetric(metrics: ChartMetrics, index: number, metric: ChartMetric, held?: ChartMetric): ChartMetrics {
  if (index < 0 || index >= metrics.length || metrics[index] === metric) return metrics
  if (held !== undefined && (metrics[index] === held || metric === held)) return metrics
  const next = [...metrics]
  const other = metrics.indexOf(metric)
  if (other >= 0) next[other] = metrics[index]
  next[index] = metric
  return next
}

/** Add a slot holding the first family of `CHART_METRICS` not drawn yet, up to `MAX_CHART_PANELS`. */
export function addMetric(metrics: ChartMetrics): ChartMetrics {
  if (metrics.length >= MAX_CHART_PANELS) return metrics
  const unused = CHART_METRICS.find((m) => !metrics.includes(m.key))
  return unused ? [...metrics, unused.key] : metrics
}

/**
 * Take slot `index` away, any slot but the ranking's while it ranks (`held`,
 * record 0400) and the last one left (record 0390). An empty chart greyed
 * `Chart` and `Both` and left only the Metrics table's small chart buttons to
 * bring one back.
 */
export function removeMetric(metrics: ChartMetrics, index: number, held?: ChartMetric): ChartMetrics {
  if (index < 0 || index >= metrics.length || metrics.length <= 1 || metrics[index] === held) return metrics
  return metrics.filter((_, i) => i !== index)
}

/**
 * Move the panel in slot `from` to slot `to` (#499; TJ 2026-10-30), the
 * others closing up behind it, so the panels follow the row's new order.
 * Nothing moves into or out of the ranking's slot, which leads (`held`,
 * record 0400). A move that changes nothing hands the same list back.
 */
export function moveMetric(metrics: ChartMetrics, from: number, to: number, held?: ChartMetric): ChartMetrics {
  if (from < 0 || from >= metrics.length || to < 0 || to >= metrics.length || from === to) return metrics
  const lead = held === undefined ? -1 : metrics.indexOf(held)
  if (lead >= 0 && (from === lead || to === lead)) return metrics
  const next = metrics.slice()
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

/**
 * Draw every family in `keys`, or take each away (`on` false), from the
 * Metrics table's chart toggles (record 0290). One press is one key; a Shift
 * press is the range it reaches (record 0209). Drawing appends in the order
 * given and stops at `MAX_CHART_PANELS`, so a range past the cap draws what
 * fits; taking away skips the ranking's (`held`, record 0400) and stops at
 * the last one left (record 0390). A press that changes nothing hands the
 * same list back.
 */
export function chartFamilies(metrics: ChartMetrics, keys: readonly ChartMetric[], on: boolean, held?: ChartMetric): ChartMetrics {
  let next = metrics
  for (const key of keys) {
    const at = next.indexOf(key)
    if (on && at < 0 && next.length < MAX_CHART_PANELS) next = [...next, key]
    else if (!on && at >= 0 && next.length > 1 && key !== held) next = next.filter((_, i) => i !== at)
  }
  return next
}

/** Whether a link's word names a chart metric. */
export function isChartMetric(raw: string): raw is ChartMetric {
  return CHART_METRICS.some((m) => m.key === raw)
}

// Coordinate-based identity: it survives the table's client-side re-sorting and
// keys a line to a destination.
//
// Deliberately NOT `geoKey`, which every other coordinate identity in the app
// is. This one keys what the reader picked — a colour, a ticked box, a compared
// model's row group — and two destinations a metre apart are two of those.
// points.ts carries the full reasoning.
export function chartKey(row: DestinationResult): string {
  return `${row.latitude},${row.longitude}`
}

// Identity of the SET of destinations the chart tracks, order-independent.
//
// useChartSelection's debut effect keys on this string, never on the array that
// holds the rows. `chartCandidates` in useChartCompare is a fresh array whenever the
// displayed rows or the pending list are re-derived, which is once per keystroke
// in the coordinates box and once per live knob change, so an effect keyed on
// the reference scanned for debuts over a set that had not changed at all.
export function candidateSetKey(rows: DestinationResult[]): string {
  return setKey(rows, chartKey)
}

// The rows the chart has never seen, in list order and at most one per
// coordinate key. `charted` is the "ever charted" memory (useChartSelection's
// colorByKey): a key in it already owns a color, so it never debuts twice, and a
// box the user unchecked is never re-checked by a later report.
//
// Pure and separate from the hook because the node-env Vitest has no DOM to
// render a hook in, so a decision left inside one is untestable by construction.
export function debutRows(
  rows: DestinationResult[],
  charted: Readonly<Record<string, number>>,
): DestinationResult[] {
  const seen = new Set<string>()
  return rows.filter((r) => {
    const key = chartKey(r)
    if (charted[key] !== undefined || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// The inclusive run of rows between two chart keys in the given display order —
// for shift-click range selection. Order-agnostic (anchor may be above or below
// the target); empty if either key isn't in the list.
export function rowsBetween(
  ordered: DestinationResult[],
  anchorKey: string,
  targetKey: string,
): DestinationResult[] {
  const a = ordered.findIndex((r) => chartKey(r) === anchorKey)
  const b = ordered.findIndex((r) => chartKey(r) === targetKey)
  if (a === -1 || b === -1) return []
  const [lo, hi] = a < b ? [a, b] : [b, a]
  return ordered.slice(lo, hi + 1)
}

/**
 * A function re-indexing any array from one timestamp grid onto another.
 *
 * The position map is built once and closed over, because every caller remaps
 * three or four arrays that share a grid: rebuilding it per array would be the
 * same map four times. Hours the source does not cover come back null, which is
 * what keeps a series fetched for a different window from showing wrong-time
 * data — the chart breaks its line at a null rather than bridging it.
 */
export function gridRemapper(
  from: readonly number[],
  to: readonly number[],
): (values: readonly (number | null)[]) => (number | null)[] {
  const pos = new Map<number, number>()
  from.forEach((t, j) => {
    if (!pos.has(t)) pos.set(t, j)
  })
  return (values) =>
    to.map((t) => {
      const j = pos.get(t)
      return j == null ? null : values[j] ?? null
    })
}

// Re-index a row's series onto the target grid by timestamp. Ranked rows share
// the grid already (no series_times) and return unchanged; a pinned row carries
// its own series_times and is remapped — grid hours the pin doesn't cover stay
// null (gaps), so a pin fetched for a different window can't show wrong-time data.
export function alignRowToGrid(row: DestinationResult, times: number[]): DestinationResult {
  const st = row.series_times
  if (!row.series || !st) return row
  const remap = gridRemapper(st, times)
  return {
    ...row,
    series: {
      precip_in: remap(row.series.precip_in),
      temp_f: remap(row.series.temp_f),
      wind_mph: remap(row.series.wind_mph),
      freeze_ft: remap(row.series.freeze_ft),
      snowfall_in: remap(row.series.snowfall_in),
      aqi: remap(row.series.aqi),
      // Present only on a report that fetched the cloud column (#117), and
      // spread for the reason the bearings below are.
      ...(row.series.cloud_deck_ft ? { cloud_deck_ft: remap(row.series.cloud_deck_ft) } : {}),
      // Client-populated like the bearings (#849), and spread for their reason.
      ...(row.series.snow_depth_in ? { snow_depth_in: remap(row.series.snow_depth_in) } : {}),
      // Remapped rather than dropped, and spread so a row that never carried
      // bearings still carries no key. The chart does not read them, but the
      // forecast grid aligns its cells through here (#246) and a silently
      // dropped series would take that layer's wind arrows with it.
      ...(row.series.wind_dir_deg ? { wind_dir_deg: remap(row.series.wind_dir_deg) } : {}),
      // The score's hours (PR 1048), client-populated and spread for the same reason.
      ...(row.series.score ? { score: remap(row.series.score) } : {}),
    },
  }
}

// Aggregate selection over the chartable rows for the header "select all" box:
// 'all' when every row is charted, 'none' when none are, 'some' otherwise (the
// checkbox's indeterminate dash). Empty input is 'none'. A click targets the
// opposite of 'all' — select everything unless everything's already selected.
export function selectionState(
  rows: DestinationResult[],
  isSelected: (row: DestinationResult) => boolean,
): 'all' | 'some' | 'none' {
  if (rows.length === 0) return 'none'
  let selected = 0
  for (const row of rows) if (isSelected(row)) selected++
  if (selected === 0) return 'none'
  if (selected === rows.length) return 'all'
  return 'some'
}

/**
 * Anything the chart can read an hourly value out of.
 *
 * A destination row is one. So is a compared model's line (#232), which is the
 * reason this is a shape rather than `DestinationResult`: on a one-destination
 * chart a line is a model rather than a place, and neither the reader of a
 * value nor the y-axis has any business knowing which it has.
 */
export interface SeriesHolder {
  series?: HourlySeries | null
}

/**
 * One plotted line: what identifies it, what it is called, what colour it
 * draws in, and its values on the chart's grid.
 *
 * The key is the Recharts `dataKey`, so it has to be unique across everything
 * on the chart at once — a destination keys by coordinate (`chartKey`), a
 * (destination, model) pair by a prefixed pair id, and the two namespaces
 * cannot collide.
 */
export interface ChartLine extends SeriesHolder {
  key: string
  label: string
  /**
   * Every line is solid and colour is the only channel it carries, so every
   * line has one no other line is wearing. With no comparison up that is the
   * destination's colour; under one the ranking model's lines keep it and
   * every other (destination, model) pair takes its own from the session
   * allocator (`allocateColors` in `chartColors.ts`).
   */
  color: string
  /**
   * Whether this line is one the field is ranked on: a destination's own row,
   * or a (destination, ranking model) pair under a comparison. Only these can
   * set the extreme line (`extremeValue`), because a compared model's lines
   * are not what the table ranks, and a line at one of their values would
   * mark a number the ranking never read. Absent means not ranked.
   */
  ranked?: boolean
}

/**
 * The names more than one place on screen answers to (#715).
 *
 * A crag is often named for the peak it stands on (6 of the 104 crags and
 * areas in the issue's Cascades box were, measured 2026-10-15), and with
 * Peaks and Crags both ticked the two are two rows of one name. The table has
 * a Type column to tell them apart; a chart line, a legend chip and the hover
 * box have only the name, so each names the type as well while this set holds
 * the name. Counted by place (`chartKey`) rather than by row, because a
 * comparison repeats a place once per model, and one place is no collision
 * with itself.
 */
export function sharedNames(rows: readonly DestinationResult[]): ReadonlySet<string> {
  const places = new Map<string, Set<string>>()
  for (const row of rows) {
    const keys = places.get(row.name) ?? new Set<string>()
    keys.add(chartKey(row))
    places.set(row.name, keys)
  }
  return new Set([...places].filter(([, keys]) => keys.size > 1).map(([name]) => name))
}

/**
 * The type a row's name carries on the chart: its Type column word while
 * another place on screen shares its name, and null otherwise, so a name no
 * one shares reads exactly as it always did.
 */
export function collidingType(row: Pick<DestinationResult, 'name' | 'type'>, shared: ReadonlySet<string>): string | null {
  return shared.has(row.name) ? (TYPE_COL.format?.(row.type) ?? row.type) : null
}

/**
 * The parenthetical that tells one line from another: the type when a name is
 * shared, the model under a comparison, and both in one pair of brackets,
 * type first, when both apply — `(Crag, NOAA GFS)`. Empty when neither does.
 * Every name the chart prints composes through this, so the lines, the hover
 * box and the legend chips cannot spell it differently.
 */
export function lineSuffix(type: string | null, modelLabel: string | null): string {
  const parts = [type, modelLabel].filter((p): p is string => !!p)
  return parts.length > 0 ? ` (${parts.join(', ')})` : ''
}

/** A plain line's name: `The Tooth (Crag)` on a collision, the bare name otherwise. */
export function lineNamed(name: string, type: string | null): string {
  return `${name}${lineSuffix(type, null)}`
}

/**
 * One entry's name while a comparison is up: `1. Mount Rainier (NOAA GFS)`,
 * or `1. The Tooth (Crag, NOAA GFS)` when another place shares the name.
 *
 * Rank, destination, model, in that order, for EVERY line the chart draws —
 * the ranking model's own included. A key that named the destination on one
 * line and the model on the next was the #232 review's second finding: two
 * entries a reader has to hold different things in mind to tell apart are not
 * a comparison. The rank leads because it is what the table's first column
 * says, so a line can be found in the ranking without reading the name twice.
 *
 * Composed here rather than in the hook or the chart so the tooltip, the lines
 * and anything later cannot spell it three ways.
 */
export function comparedLineLabel(
  rank: number,
  name: string,
  modelLabel: string,
  type: string | null = null,
): string {
  return `${rank}. ${modelNamed(name, modelLabel, type)}`
}

/**
 * A destination named with the model its line came from: `Mount Rainier
 * (NOAA GFS)`. The hover box's name without the rank, for the chart-only
 * legend: its chips already stand in ranking order, and a chip truncates at a
 * fixed width, so a rank would spend that width on what the position says.
 * `comparedLineLabel` composes through this so the two cannot drift apart.
 */
export function modelNamed(name: string, modelLabel: string, type: string | null = null): string {
  return `${name}${modelSuffix(modelLabel, type)}`
}

/**
 * The bracketed half of `modelNamed`, on its own. The legend chip draws it in
 * a span that never shrinks beside a name that truncates, because the model
 * and the type are the part of the label that tells two chips apart.
 */
export function modelSuffix(modelLabel: string, type: string | null = null): string {
  return lineSuffix(type, modelLabel)
}

export function valueAt(row: SeriesHolder, metric: ChartMetric, i: number): number | null {
  const arr = row.series ? row.series[SERIES_FIELD[metric]] : undefined
  const v = arr ? arr[i] : null
  return v == null ? null : v
}

/**
 * One plotted hour, as the tooltip prints it.
 *
 * A point on this chart is a single hour's value, which is the number the
 * table's per-hour columns are the average, floor and peak OF — so the digits
 * come from the shared formatter rather than from a count spelled here (#395).
 * The tooltip and the cell beside it are read in the same glance.
 */
/**
 * A tooltip's value: the axis's format, except a cloud deck at either edge of
 * the walk, which prints as the bound it is (`cloudDeckMark`) rather than as a
 * level's height. Ungrouped, like the numbers beside it. The axis keeps the
 * plain format, because a tick is a round number on a scale, not a reading.
 */
export function formatTooltipValue(v: number, metric: ChartMetric): string {
  return (metric === 'cloud_deck' ? cloudDeckMark(v) : null) ?? formatMetricValue(v, metric)
}

/**
 * A card row's cells (#499): each drawn metric's value at the hour, through
 * its own formatter, top left panel first. Bare numbers, because the card's
 * header names each column with its unit; a metric with no value at that hour
 * is an empty cell, so the columns stay in step.
 */
export function cardCells(line: ChartLine, metrics: ChartMetrics, index: number): string[] {
  return metrics.map((m) => {
    const v = valueAt(line, m, index)
    return v === null ? '' : formatTooltipValue(v, m)
  })
}

export function formatMetricValue(v: number, metric: ChartMetric): string {
  // Whole points, as the table's score cell prints them.
  if (metric === 'score') return String(Math.round(v))
  if (metric === 'precip' || metric === 'snowfall') return formatPrecipRate(v)
  // Whole units: an AQI is an integer index, and a freezing level or a cloud
  // deck in feet carries no decimal the model could support.
  // Grouped in thousands, as the table and the marker popup print a height
  // (TJ 2026-10-30), so one number reads alike on all three.
  if (metric === 'aqi' || metric === 'freeze' || metric === 'cloud_deck') return groupDigits(Math.round(v))
  return v.toFixed(1)
}

// Above this span an axis tick names the date instead of the weekday. Two days
// is where a weekday stops identifying a day on its own: a 16-day range repeats
// every name, so "Mon 3 PM" appears twice with a week between them.
const AXIS_DATE_SPAN_MS = 48 * HOUR_MS

/**
 * An x-axis tick, labelled for the span it sits in. `spanMs` is the whole grid's
 * extent, so every tick on one axis is formatted the same way.
 *
 * Both forms keep the hour. Dropping it on the long form reads as an improvement
 * — past two days the ticks land hours apart within a single date — but Recharts
 * thins ticks by measuring the labels it is given, so identical short strings all
 * fit and the axis renders "Jul 30" eight times in a row. Keeping the hour makes
 * every tick distinct and lets that thinning do its job.
 *
 * A calendar makes a 16-day range two clicks (#166), where it used to mean typing
 * two datetimes, so the long-span case went from rare to ordinary.
 */
// One formatter per face, made on first use. `toLocaleString` with options
// builds a new Intl.DateTimeFormat on every call, and Recharts formats every
// candidate tick on every redraw to see which fit: at 15 days that was 17 ms
// of a 141 ms redraw (measured 2026-10-29, #499).
let dateTick: Intl.DateTimeFormat | undefined
let dayTick: Intl.DateTimeFormat | undefined

export function axisTimeLabel(t: number, spanMs: number): string {
  if (spanMs > AXIS_DATE_SPAN_MS) {
    dateTick ??= new Intl.DateTimeFormat([], { month: 'short', day: 'numeric', hour: 'numeric' })
    return dateTick.format(t)
  }
  dayTick ??= new Intl.DateTimeFormat([], { weekday: 'short', hour: 'numeric' })
  return dayTick.format(t)
}

/**
 * Where "now" falls on the chart's grid, or null when it falls outside it.
 *
 * The forecast endpoint serves history as well as forecast, so a window can span
 * the boundary and the chart is then plotting two different kinds of number:
 * what happened on the left, what is expected on the right. Marking the seam is
 * the only way that reads. Null for a grid entirely on one side, and for a
 * one-stamp point sample, where a line through the single dot says nothing.
 */
export function nowWithinGrid(times: number[], nowMs: number): number | null {
  if (times.length < 2) return null
  return nowMs >= times[0] && nowMs <= times[times.length - 1] ? nowMs : null
}

export type ChartPoint = { t: number } & Record<string, number | null>

// One object per timestamp — { t, [lineKey]: value|null, … } — the shape
// Recharts consumes, with a line per plotted series keyed by its own key.
// Nulls pass through so the line breaks at gaps (connectNulls={false}).
export function buildChartData(
  times: number[],
  lines: readonly ChartLine[],
  metric: ChartMetric,
): ChartPoint[] {
  return times.map((t, i) => {
    const point: ChartPoint = { t }
    for (const line of lines) point[line.key] = valueAt(line, metric, i)
    return point
  })
}

// Y range across the selected set. Magnitudes (precip/wind/AQI) floor at 0 so
// heights compare honestly; temperature floats to its own min. A small top pad
// keeps the tallest line off the frame. The same [min,max] drives the hover
// pixel→value inversion, so the focus math matches the rendered axis exactly.
export function computeYDomain(
  rows: readonly SeriesHolder[],
  metric: ChartMetric,
): [number, number] {
  let min = Infinity
  let max = -Infinity
  for (const row of rows) {
    const arr = row.series ? row.series[SERIES_FIELD[metric]] : undefined
    if (!arr) continue
    for (const v of arr) {
      if (v == null) continue
      if (v < min) min = v
      if (v > max) max = v
    }
  }
  // The score's scale is its own: 0 to 100 whatever the lines reach, so two
  // charts of it read alike (PR 1048).
  if (metric === 'score') return [0, 100]
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1]
  const floor = metric === 'temp' ? min : Math.min(0, min)
  if (min === max) {
    const lo = floor === max ? (metric === 'temp' ? floor - 1 : 0) : floor
    return [lo, max + 1]
  }
  return [floor, max + (max - floor) * 0.05]
}

/**
 * The families where 0 means none: no rain, no snow, calm air, clean air. A
 * `Lowest` ranking on any of them usually finds 0 at most hours of most lines,
 * so a line there marks the floor rather than anything worth finding, and a
 * dry `Highest` has nothing to mark either. Temperature, the freezing level
 * and the cloud deck are left out because each is a reading at every value:
 * 0 °F is a real coldest hour, a freezing level of 0 says the whole column is
 * below freezing, and the cloud deck is a height whose low end is cloud on the
 * ground rather than no cloud (its walk bottoms out at 364 ft, so it never
 * reads 0 in any case).
 */
const ZERO_IS_NONE: ReadonlySet<ChartMetric> = new Set<ChartMetric>(['precip', 'snowfall', 'wind', 'aqi'])

/**
 * The most extreme hourly value among the ranked lines (#699): the largest
 * when `highest`, the smallest otherwise. The chart draws it as one dashed
 * line across the plot, which passes through every hour that ties it, so the
 * answer is the value alone rather than where it falls.
 *
 * Null when no ranked line has a value, or when the extreme is 0 on a family
 * where 0 means none (`ZERO_IS_NONE`). Nulls are never candidates.
 *
 * Only `ranked` lines count: the caller hands in the lines it draws, so a
 * hidden row, chip or model is already gone, and a compared model's lines are
 * skipped here because the field is not ranked on them.
 */
export function extremeValue(
  lines: readonly ChartLine[],
  metric: ChartMetric,
  highest: boolean,
): number | null {
  const field = SERIES_FIELD[metric]
  let best: number | null = null
  for (const line of lines) {
    if (!line.ranked) continue
    const arr = line.series ? line.series[field] : undefined
    if (!arr) continue
    for (const v of arr) {
      if (v == null) continue
      if (best === null || (highest ? v > best : v < best)) best = v
    }
  }
  if (best === 0 && ZERO_IS_NONE.has(metric)) return null
  return best
}

/**
 * The extreme line's label: the value as the hover box prints it, then the
 * unit the metric select names, as in `75.4 mph`. No word around it: the line
 * is chrome, and the number is the whole of what it says.
 */
export function extremeLabel(v: number, metric: ChartMetric): string {
  const unit = hourlyUnit(metric)
  const value = formatTooltipValue(v, metric)
  return unit ? `${value} ${unit}` : value
}

// How far below the plot's top edge a line must sit before its label fits
// above it: Recharts sets a chrome label 5px off its line, and the 10px type
// stands about 8px over its baseline, so 14px leaves a pixel to spare.
const EXTREME_LABEL_ROOM_PX = 14

/**
 * Where the extreme line's label goes, from the line's own pixel height: above
 * the line at its right end, or below it when the line runs through the top
 * headroom, where a label above would leave the plot. Read in pixels at draw
 * time rather than off the domain, because the room a label needs is a fixed
 * number of pixels and the plot's height is the reader's to drag.
 *
 * Recharts names the positions from inside the line's box, which for a line
 * has no height: `insideBottomRight` stands on the line (above it) and
 * `insideTopRight` hangs from it (below it).
 */
export function extremeLabelPosition(
  lineY: number,
  plotTop: number,
): 'insideBottomRight' | 'insideTopRight' {
  return lineY - plotTop >= EXTREME_LABEL_ROOM_PX ? 'insideBottomRight' : 'insideTopRight'
}

// Map a pixel X within the plot area to an instant (left = tMin, right = tMax),
// the x mirror of pixelToValue below. A touch tap reaches the chart's click
// handler with no hover before it, so Recharts has no active label to hand
// over and the only place the tap names is the pixel it landed on.
export function pixelToTime(
  x: number,
  plotLeft: number,
  plotWidth: number,
  tMin: number,
  tMax: number,
): number {
  if (plotWidth <= 0) return tMin
  const frac = clamp((x - plotLeft) / plotWidth, 0, 1)
  return tMin + frac * (tMax - tMin)
}

// Map a pixel Y within the plot area to a data value (top = yMax, bottom = yMin).
export function pixelToValue(
  y: number,
  plotTop: number,
  plotHeight: number,
  yMin: number,
  yMax: number,
): number {
  if (plotHeight <= 0) return yMax
  const frac = clamp((y - plotTop) / plotHeight, 0, 1)
  return yMax - frac * (yMax - yMin)
}

// The key of the line closest (in value) to the cursor at a given time; nulls
// are skipped. Null when no line has a value there. Drives both the popped line
// and the bold tooltip entry from one computation.
export function nearestKey(
  valuesByKey: Record<string, number | null>,
  cursorValue: number,
): string | null {
  let best: string | null = null
  let bestDist = Infinity
  for (const key of Object.keys(valuesByKey)) {
    const v = valuesByKey[key]
    if (v == null) continue
    const d = Math.abs(v - cursorValue)
    if (d < bestDist) {
      bestDist = d
      best = key
    }
  }
  return best
}


// ── Tooltip capacity ───────────────────────────────────────────────────────
// The hover card is drawn inside the plotting area, so how many series it can
// list is bounded by that area's height rather than by a constant. At the
// chart panel's floor an eight-row card is taller than the chart itself and
// hangs over the results table below it.
//
// The two measurements are of the rendered card: a row is the 12px control
// step on its default line box, and the chrome is the card's rim, the header
// band with the hour (34px), the body's padding (14px), the heads row with
// its rule (20px: a 16px line, the 1px rule and its 3px margin), which every
// card carries since 2026-10-30, and the footer with "+N more" (27px), the
// card's anatomy since it took the marker popup's (#499; TJ 2026-10-29).
// Both are deliberately slight over-estimates, so the cap errs toward one row
// fewer rather than one row of overhang.
export const TOOLTIP_ROW_PX = 18
export const TOOLTIP_CHROME_PX = 98

// Eight is where the card stops being scannable, so height can only ever
// lower it. One is the floor: a tooltip listing nothing is worse than a
// tooltip that overhangs, and "+N more" still says what is missing.
export const TOOLTIP_MAX_ROWS = 8
export const TOOLTIP_MIN_ROWS = 1

export function tooltipCapacity(plotHeightPx: number): number {
  const fits = Math.floor((plotHeightPx - TOOLTIP_CHROME_PX) / TOOLTIP_ROW_PX)
  return clamp(fits, TOOLTIP_MIN_ROWS, TOOLTIP_MAX_ROWS)
}
