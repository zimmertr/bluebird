// Several models' answers over the charted destinations (issue #232).
//
// A drill-down rather than a knob: it changes nothing about the ranking, the
// markers, the CSV's numbers or `present.ts`. Every charted destination is drawn under
// every picked model, so the chart holds one line per pair.
//
// Which models are picked is panel state, held beside the ranking model in the
// model picker and carried in the link. Everything here is pure, so it is
// testable under the node-env Vitest. The fetching lives in
// hooks/useModelCompare.ts and the drawing in the chart.

import { DestinationResult, HourlySeries } from '../../types'
import { ChartLine, chartKey, collidingType, comparedLineLabel, gridRemapper, lineSuffix, modelSuffix } from '../chart/chartData'
import { HOUR_MS, floorHour } from '../forecastWindow'
import { listPhrase } from '../notices'
import { geoKey } from '../points'
import type { WeatherResult } from '../openMeteo'
import type { WeatherSeries } from '../openMeteoAggregate'

/**
 * The last hour a model can answer inside the analyzed window: the window's
 * end, or the nearest model's reach, whichever comes first.
 *
 * Two readers, and neither of them cuts a line (#493). The fetch asks each
 * compared model only for the hours it has, which is a spend decision: past
 * its reach a model answers nulls that still cost a weighted call. The chart
 * and the table read the same instant to SAY where a model stops, with a
 * dashed line and a mark on the Model cell, because hiding the longer models'
 * hours to make the lines end together hid real data and left the table's
 * ragged aggregates standing anyway. Only the far end moves: `forecast_hours` counts hours ahead
 * of NOW, and a window in the past is answered by every model alike.
 */
export function compareEndMs(
  windowEndMs: number,
  forecastHours: readonly number[],
  nowMs: number,
): number {
  let end = windowEndMs
  // A reach lands on the hour the fetch stops at, not on the minute "now"
  // happened to be: the request is stamped in whole hours (`utcHour`), so the
  // last hour a model answers is the one its reach falls in, and a mark at
  // 16:11 would date data that stops at 16:00.
  for (const hours of forecastHours) end = Math.min(end, floorHour(nowMs + hours * HOUR_MS))
  return end
}

/**
 * Does a model that stops at `endMs` leave out any hour of the window?
 *
 * Compared on the hourly grid, because a window's end is a minute (a range
 * ends at 23:59, a single hour at :01 past) and a reach is an hour: a model
 * whose last hour is the window's last hour covers the window, although that
 * hour starts before the window's final minute.
 */
export function endsInsideWindow(endMs: number, windowEndMs: number): boolean {
  return endMs < floorHour(windowEndMs)
}

/**
 * Has the panel picked a model the analysis never bought?
 *
 * The live/commit split the rest of the app already draws, applied to the
 * comparison: DROPPING a model is pure re-presentation, because its line is
 * drawn from numbers already in hand and unticking it only stops drawing them,
 * while ADDING one is a fetch per charted destination. So a tick after an
 * analysis reports through `commitNeeded` and an untick applies at once — the
 * same asymmetry as narrowing versus widening the elevation band.
 */
export function compareAdded(
  analyzed: readonly string[],
  panel: readonly string[],
): boolean {
  return panel.some((id) => !analyzed.includes(id))
}

/**
 * The identity of one (model, destination) pair — how a fetched forecast is
 * filed and found again.
 *
 * A pair rather than a location: the same destination is fetched once per
 * picked model, and the same model once per charted destination.
 */
export function pairKey(modelId: string, destinationKey: string): string {
  return `${modelId}|${destinationKey}`
}

/**
 * The place a chart line is about, by the key its marker is known by
 * (`geoKey`): a line's own key is its full coordinates (`chartKey`), behind a
 * model's while several are compared (`compareSeries`).
 */
export function placeOfLine(lineKey: string): string {
  const [latitude, longitude] = lineKey.slice(lineKey.lastIndexOf('|') + 1).split(',')
  return geoKey(Number(latitude), Number(longitude))
}

/**
 * What colour one (destination, model) pair wears. **The one derivation.**
 *
 * A colour identifies a LINE, and a line is a pair: two places under two
 * models is four lines in four colours. Two surfaces show that — the chart
 * draws the lines, and the results table's chart checkbox stands beside the
 * row that produces one — so both call THIS rather than each indexing the map
 * their own way. Two lookups over one map is one spelling away from two
 * answers, which is the class of bug `fillColor` is shared to prevent.
 *
 * `fallback` is the DESTINATION's own colour: the hue its marker and its table
 * checkbox already wear. It is the right answer wherever a pair has none — a
 * report with one model selected, a row nobody has charted, and the one frame
 * before the allocator has run.
 */
export function pairColor(
  colors: Readonly<Record<string, string>>,
  modelId: string | undefined,
  destinationKey: string,
  fallback: string,
): string {
  if (!modelId) return fallback
  return colors[pairKey(modelId, destinationKey)] ?? fallback
}

/**
 * One place a compared model is fetched FOR: everything the request needs and
 * nothing the chart does.
 *
 * Separate from `CompareDestination` because the fetch now covers every
 * DISPLAYED row, where the chart draws only the charted ones. A row nobody has
 * charted still needs its numbers, because the results table shows one row per
 * model and a blank there would read as a forecast rather than as an absence.
 */
export interface ComparePoint {
  /** `chartKey`: the coordinate identity a colour, a selection and a pair key by. */
  key: string
  latitude: number
  longitude: number
  elevationFt: number | null
  /**
   * Read at the terrain height when `elevationFt` is null, as the ranked row
   * was (`terrainFallbackFor` in openMeteo.ts, #545). Carried rather than
   * re-derived so a compared line and its ranked row cannot disagree.
   */
  terrainFallback: boolean
}

/** One charted destination, as the chart's lines need it. */
export interface CompareDestination extends ComparePoint {
  /** Its place in the ranking, which is what the label leads with. */
  rank: number
  name: string
  /**
   * Its Type column word while another place on screen shares its name, and
   * null otherwise (`collidingType`, #715), which the label names beside the
   * model.
   */
  typeWord?: string | null
  /** Its line colour, the one it already wears in the table and on the map. */
  color: string
}

/** One model on the chart. Its lines take a colour per DESTINATION, not per model. */
export interface CompareModel {
  id: string
  label: string
}

/**
 * The EXTRA models the chart is drawing: selected in the panel, bought by the
 * last Analyze, published by this deployment, and never the ranking model,
 * which is on the chart by being the report.
 *
 * Pure and shared, because two callers need the same answer from different
 * places: the hook, which fetches and draws them, and `useChartCompare.ts`, which
 * allocates a colour per (destination, model) pair before the hook composes a
 * line. Two spellings of this filter would put a line on the chart with no
 * colour allocated, or a colour allocated for a line nobody draws.
 *
 * Panel order, so the pairs are allocated in the order the picker reads.
 */
export function drawnModelIds(
  picked: readonly string[],
  fetchable: readonly string[],
  published: readonly { id: string }[],
  rankingModel: string | null,
): string[] {
  return picked.filter(
    (id) =>
      id !== rankingModel &&
      fetchable.includes(id) &&
      published.some((m) => m.id === id),
  )
}

/**
 * Every (model, destination) pair a chart draws, model by model in the order
 * given, so the allocator hands out colours in the order the picker reads.
 */
export function pairKeysFor(
  modelIds: readonly string[],
  destinationKeys: readonly string[],
): string[] {
  return modelIds.flatMap((id) => destinationKeys.map((key) => pairKey(id, key)))
}

/**
 * The colour of every charted pair: what the session allocator handed out,
 * with the RANKING model's pairs seeded from their destinations' own colours.
 *
 * The seed is what makes a chart with nothing compared draw exactly as it
 * always did: the ranking model's line for a destination wears the hue its
 * marker and its table checkbox already wear. Without a ranking model (no
 * report yet) the allocation stands as it is.
 */
export function seedPairColors(
  allocated: Readonly<Record<string, string>>,
  rankingModel: string | undefined,
  destinations: readonly { key: string; color: string }[],
): Record<string, string> {
  const seeded: Record<string, string> = { ...allocated }
  if (rankingModel) {
    for (const d of destinations) seeded[pairKey(rankingModel, d.key)] = d.color
  }
  return seeded
}

/**
 * One fetched model's hourly series on the chart's grid.
 *
 * The values arrive from `weatherSeries` — the same vector-pinned aggregation
 * the analysis itself runs, reached through the same `fetchWeather` — so a
 * compared line and a re-analysis under that model cannot disagree about a
 * number. This only re-indexes them by timestamp, the way a pinned row is
 * re-indexed, since a model whose reach ends inside the window covers fewer
 * hours than the grid.
 *
 * `aqi` is all nulls and that is not a gap: air quality comes from CAMS
 * whatever forecast model ranks the field, so there is no second answer to
 * compare. The chart withdraws the comparison on that metric rather than
 * drawing lines that could only be identical.
 */
export function modelSeriesOnGrid(
  fetched: WeatherSeries | null | undefined,
  times: readonly number[],
): HourlySeries | null {
  if (!fetched) return null
  const remap = gridRemapper(fetched.times, times)
  return {
    precip_in: remap(fetched.precip_in),
    temp_f: remap(fetched.temp_f),
    wind_mph: remap(fetched.wind_mph),
    // The freezing level rides too: three of the eight models publish it, and a
    // compared line under one that does not is a line of nulls, drawn as nothing.
    freeze_ft: remap(fetched.freeze_ft),
    // Snowfall is each model's own answer, so unlike snow depth it compares.
    snowfall_in: remap(fetched.snowfall_in),
    aqi: times.map(() => null),
  }
}

/**
 * Every line a comparison draws: one per (destination, model) pair.
 *
 * Models outer and destinations inner, so the lines leave in the order the
 * chips read and the ranking model's lines lead. **Every line has a colour of
 * its own**: `colors` is keyed by `pairKey`, so nine lines are nine colours,
 * and the pairs for the RANKING model are seeded with their destinations' own
 * colours — the hue the marker and the table checkbox already wear — so a
 * chart with nothing compared draws exactly as it always did. A pair with no
 * colour yet falls back to its destination's, which is the closest true thing
 * to say for the one frame before the allocator has run. The label names rank,
 * destination and model on every entry, which is how a line is identified. A
 * pair with no series draws nothing rather than a flat zero — a model
 * Open-Meteo has no data for at that spot must not look like a forecast of
 * calm — and the note beside the metric buttons is what says so.
 *
 * `series` is keyed by `pairKey`, which is what lets the ranking model ride
 * this same product: its numbers are already held per destination, so the
 * caller seeds them under its own id and nothing here has to know which pairs
 * cost a fetch and which did not.
 *
 * `rankingModel` marks that model's pairs `ranked`, which is what keeps the
 * compared lines from setting the chart's extreme line (`extremeValue`): the
 * field is ranked on the ranking model's numbers, so only its lines count.
 */
export function compareSeries(
  destinations: readonly CompareDestination[],
  models: readonly CompareModel[],
  series: Readonly<Record<string, HourlySeries | null>>,
  colors: Readonly<Record<string, string>>,
  rankingModel: string,
): ChartLine[] {
  const lines: ChartLine[] = []
  for (const model of models) {
    for (const destination of destinations) {
      const pair = pairKey(model.id, destination.key)
      const held = series[pair]
      if (!held) continue
      lines.push({
        // Prefixed so a pair's key can never collide with a destination's,
        // which is a bare coordinate pair.
        key: `model:${pair}`,
        label: comparedLineLabel(destination.rank, destination.name, model.label, destination.typeWord),
        color: pairColor(colors, model.id, destination.key, destination.color),
        series: held,
        ranked: model.id === rankingModel,
      })
    }
  }
  return lines
}

/**
 * One table row, tagged with the model its numbers came from.
 *
 * The tag rides beside `DestinationResult` rather than on it, because that
 * type is the API's response shape and a model is a thing the browser knows
 * about a row it is displaying. `tableColumns.ts` reads it through a virtual
 * key, the way the wildfire distance does.
 */
export interface ModelRow extends DestinationResult {
  modelId: string
  modelLabel: string
  /**
   * Where the DESTINATION placed in the ranking, which every one of its model
   * rows shares.
   *
   * The table numbers its rows by position when there is one row per
   * destination and the two are the same thing. They stop being the same thing
   * here: eight rows for one place would count off 1 to 8 and read as eight
   * places. The number is the destination's, so it repeats down its group.
   */
  rank: number
  /**
   * Where this model's forecast ends, set only when that is before the
   * analyzed window's end. Its weather aggregates then cover fewer hours than
   * the ranking model's row beside it, which the table and the file mark with
   * `*` on the row's Model cell, and the file dates in its metadata block.
   * Absent on the ranking model's row: the calendar clamps the window to that
   * model's reach, so it always covers it.
   */
  coverageEndMs?: number
}

/**
 * Does this row's model end inside the window? Then its weather aggregates
 * cover fewer hours than the ranking model's row beside it. The mark goes on
 * the row's Model cell rather than on each number: one mark per row names the
 * model it is about, and a number stays a number, on screen and in the file.
 */
export function isPartialRow(row: DestinationResult): boolean {
  return (row as ModelRow).coverageEndMs !== undefined
}

/**
 * The line under the results table, and the row in the file's metadata block,
 * when a displayed row is marked. It names no model: the Model cell of every
 * marked row already does, so the note stays one fixed line whatever the
 * model count. It states the cause rather than the effect, because "fewer
 * hours" left the reader to guess why.
 */
export const PARTIAL_COVERAGE_NOTE = "* Data is aggregated over a subset of the forecast window due to the model's limited range."

/** One compared model that ends inside the window, and where. */
export interface ModelEnd {
  label: string
  endMs: number
}

/**
 * The models that end early among the rows on display, in the order given.
 *
 * `order` is the picker's order, which is the order the footnote and the
 * file's metadata rows name them in. Read off the rows rather than off the
 * selection, so a model with no row on screen (hidden, or with no data at any
 * displayed spot) is named by neither.
 */
export function partialModels(
  order: readonly CompareModel[],
  rows: readonly DestinationResult[],
): ModelEnd[] {
  const ends = new Map<string, number>()
  for (const row of rows) {
    const end = (row as ModelRow).coverageEndMs
    if (end !== undefined) ends.set((row as ModelRow).modelId, end)
  }
  return order.flatMap((m) => {
    const endMs = ends.get(m.id)
    return endMs === undefined ? [] : [{ label: m.label, endMs }]
  })
}

/** One dashed line on the chart, and the model names its label carries. */
export interface ModelEndLine {
  endMs: number
  label: string
}

/**
 * The chart's end lines: one per instant, not one per model.
 *
 * Two models with one reach end on the same hour, and two lines there would
 * draw on top of each other with their labels overprinted. One line whose
 * label names both says the same thing legibly. First-seen order, so the
 * names read in the order given, which is the picker's.
 */
export function modelEndLines(ends: readonly ModelEnd[]): ModelEndLine[] {
  const byEnd = new Map<number, string[]>()
  for (const { label, endMs } of ends) {
    const labels = byEnd.get(endMs)
    if (labels) labels.push(label)
    else byEnd.set(endMs, [label])
  }
  return [...byEnd].map(([endMs, labels]) => ({ endMs, label: listPhrase(labels) }))
}

/**
 * Every displayed row under every selected model: the results table's rows
 * when a comparison is up.
 *
 * **Grouped by destination, not by model.** A reader comparing models is
 * asking "what do they say about THIS place", so the eight answers belong
 * next to each other; sorting a metric column afterwards interleaves them,
 * which is the reader's choice rather than the default: the table keeps this
 * order until a header click (`tableRows` in `useTableView.ts`).
 *
 * The ranking model's row is the report's own — it is already in hand, it
 * already ranked, and re-deriving it from a second fetch could only disagree
 * with the ranking. Every other row takes the destination's identity from the
 * report and its weather from that model's own aggregates, which the compare
 * fetch already computes and used to discard.
 *
 * **Air quality is copied, not fetched again.** It comes from one source
 * whatever model ranks the field, so a compared row carries the same numbers
 * as the report's, which is the truth rather than a blank.
 *
 * A pair with nothing fetched contributes NO row. A model outside its domain
 * at that spot has no numbers, and a row of zeros there would read as a
 * forecast of calm; the comparison's note, beside the chart and under the
 * results bar while the chart is not on screen, is what says a model came
 * back empty. So a destination need not appear once per model — it appears once
 * per model that answered.
 *
 * `ends` holds, by model id, where each compared model ends when that is
 * inside the window. A row from such a model carries it as `coverageEndMs`.
 */
export function modelRowsFor(
  rows: readonly DestinationResult[],
  models: readonly CompareModel[],
  rankingId: string,
  fetched: Readonly<Record<string, WeatherResult>>,
  keyOf: (row: DestinationResult) => string,
  ends: Readonly<Record<string, number>> = {},
): ModelRow[] {
  const out: ModelRow[] = []
  rows.forEach((row, at) => {
    const rank = at + 1
    for (const model of models) {
      if (model.id === rankingId) {
        out.push({ ...row, rank, modelId: model.id, modelLabel: model.label })
        continue
      }
      const held = fetched[pairKey(model.id, keyOf(row))]
      if (!held) continue
      const { series, ...aggregates } = held
      out.push({
        ...row,
        // The weather aggregates are this model's. Everything the spread above
        // leaves standing is the destination's own — name, type, coordinates,
        // elevation — plus the AQI aggregates, which are not in `aggregates`
        // and must not be: one source answers them whatever model ranks.
        ...aggregates,
        // The hourly AQI column rides as nulls on the model's own grid, for
        // the reason `modelSeriesOnGrid` gives: the numbers exist, but on the
        // report's grid rather than this one, and re-indexing them here to
        // carry a value no surface reads would be work in aid of a duplicate.
        series: series ? { ...series, aqi: series.times.map(() => null) } : null,
        series_times: series?.times,
        rank,
        modelId: model.id,
        modelLabel: model.label,
        ...(ends[model.id] !== undefined ? { coverageEndMs: ends[model.id] } : {}),
      })
    }
  })
  return out
}

/**
 * One chip in the chart-only legend.
 *
 * `row` is what the chip acts on. Its toggle and its removal key on the
 * DESTINATION (`chartKey`), the same as the table row's checkbox and ×, so a
 * pair's chip shows, hides or removes that place under every model. There is
 * no per-pair hide state: hiding one model already has a control, the Models
 * popover, and a second one here would be state the table and the link do not
 * know about.
 */
export interface LegendEntry {
  key: string
  row: DestinationResult
  /**
   * The bracketed half of the label (the model, the type when the name is
   * shared, or both), or null for a chip that needs neither. It rides apart
   * from `row.name` because the chip truncates the name and never this; the
   * two concatenate to `modelNamed(name, modelLabel, type)` or
   * `lineNamed(name, type)`.
   */
  suffix: string | null
}

/**
 * The chart-only legend: one chip per row the table would show in Split, then
 * the pending destinations no analysis has covered. The rows come in
 * `modelRowsFor`'s order (ranking order, grouped by destination, the ranking
 * model's row first in each group) rather than the table's, which follows a
 * detail sort the chart has no use for.
 *
 * The legend stands in for the table's checkbox column where that column is
 * not drawn, so it lists what that column lists. The chart draws one line per
 * (destination, model) pair, and a compared table shows one row per pair that
 * answered, so reading the same rows gives one chip per line and no chip for a
 * model that drew nothing at that place.
 *
 * `comparing` names the model on each compared chip. With one model shown,
 * every chip would carry the same model name, so the label stays the bare
 * name. `shared` names the type on each chip whose name another place on
 * screen also has (#715). React keys stay unique per chip: a destination
 * repeats once per model, so a compared row keys on its pair.
 */
export function legendEntries(
  rows: readonly DestinationResult[],
  pending: readonly DestinationResult[],
  comparing: boolean,
  shared: ReadonlySet<string>,
): LegendEntry[] {
  const plain = (row: DestinationResult): LegendEntry => ({
    key: chartKey(row),
    row,
    suffix: lineSuffix(collidingType(row, shared), null) || null,
  })
  const entries = rows.map((row): LegendEntry => {
    const { modelId, modelLabel } = row as Partial<ModelRow>
    if (comparing && modelId && modelLabel) {
      return {
        key: `model:${pairKey(modelId, chartKey(row))}`,
        row,
        suffix: modelSuffix(modelLabel, collidingType(row, shared)),
      }
    }
    return plain(row)
  })
  return [...entries, ...pending.map(plain)]
}
