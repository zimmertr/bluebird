import { DestinationResult, SortBy } from '../types'
import {
  AGGREGATE,
  FAMILY_KEYS,
  UNIT,
  familyOf,
  formatPrecipRate,
  formatPrecipTotal,
  HEIGHT_FAMILIES,
  HOURLY_UNIT,
  metricLabel,
  type MetricFamily,
  SCORE_NOUN,
  windowAggregate,
} from '../metrics'
import { AVALANCHE_LABEL } from './avalanche'
import { NO_VALUE_MARK, UNAVAILABLE } from './unavailableCell'
import { cloudDeckMark } from './cloudDeckMark'
import { grouped } from './numbers'
import { BEST_WINDOW } from './score/bestWindow'

/**
 * One column of the results table.
 *
 * `format` renders a cell on screen; `csv` renders the same value into a file,
 * and exists only where the two genuinely differ. They differ for exactly one
 * reason: a display formatter is free to write for a human reading a row, and a
 * file has to be parseable. Elevation is the case — `grouped()` puts a
 * thousands separator inside a comma-separated cell. Everything else formats
 * through `toFixed`, which is already safe, so it has no `csv` and the exporter
 * falls back to `format`. Nulls never reach either one: `resultsCsv.ts` writes
 * `csvNull` before it would call a formatter, where the table writes a dash,
 * and the parameter type says so, so a caller that forgot would fail the
 * typecheck rather than print a missing value as 0.
 *
 * `csvNull` is that empty cell's text, and it is empty for every column but
 * the freezing level's, snow depth's and the cloud deck's (record 0350). A blank is how a spreadsheet spells "no value",
 * which is the truth for a number the forecast simply lacks; a freezing level
 * is missing because the MODEL carries no such variable, which is a different
 * statement and the one the screen already makes with its mark.
 */
export type ColDef = {
  key:
    | keyof DestinationResult
    | typeof WILDFIRE_KEY
    | typeof CLOSURE_KEY
    | typeof AVALANCHE_KEY
    | typeof MODEL_KEY
    | typeof SOURCE_KEY
  label: string
  format?: (v: NonNullable<unknown>) => string
  csv?: (v: NonNullable<unknown>) => string
  csvNull?: string
  windyLayer?: string
  /**
   * The unit this column reports in, absent on the identity and virtual
   * columns and empty on a metric that has none.
   *
   * It was already inside `label`, and only there. The popup groups a family's
   * columns under one heading (#370), which needs the answer to "do these
   * columns share a unit" before it can decide whether the unit belongs on the
   * heading or on each value — and reading it back out of a finished label is
   * string surgery on a string only `metricLabel` knows how to join. So the
   * unit is declared, and the label is composed FROM it.
   */
  unit?: string
}

/**
 * The wildfire-proximity column (#256). Its key is virtual: the value lives in
 * useFireProximity's warning map rather than on the row, so every consumer
 * branches on the key before indexing a DestinationResult. It is not in
 * COLUMNS because its cells come from the fire lookup's state rather than the
 * report: useTableView appends it while it is shown, and the CSV appends it
 * only once the check answered. It is in the Columns picker since #288, shown
 * by default (decision 0023). The label is shared by the table and the CSV so
 * the two surfaces cannot name the same numbers differently.
 */
export const WILDFIRE_KEY = 'wildfire_mi'
export const WILDFIRE_COL: ColDef = { key: WILDFIRE_KEY, label: 'Wildfire (mi)' }

/**
 * The area-closure column (#550): whether a destination stands inside an
 * active Forest Service area closure. Virtual for the wildfire column's
 * reason (its value lives in useClosureProximity's warning map), and drawn
 * beside it, after it, because the two are the table's safety flags rather
 * than its measurements. Shown by default and hideable in the Columns picker,
 * as the wildfire column is since #288, and carried into the CSV on the same
 * terms. One label for the table and the file.
 */
export const CLOSURE_KEY = 'closure'
export const CLOSURE_COL: ColDef = { key: CLOSURE_KEY, label: 'Closure' }

/**
 * The avalanche danger column (#1062): the rating of the zone a destination
 * stands in. Virtual like the two above, its value living in
 * `useAvalancheRatings`. Unlike them it stands only while the Avalanche danger
 * layer is on, because no rating reaches the screen before the reader has
 * agreed to the layer's notice. So it is not one of `FLAG_COLS`: the Columns
 * picker never offers it, the layer's switch being its switch, and the CSV
 * never carries it, because a rating is good for about a day and a file is
 * read for longer than that with nothing to take it down.
 */
export const AVALANCHE_KEY = 'avalanche'
export const AVALANCHE_COL: ColDef = { key: AVALANCHE_KEY, label: AVALANCHE_LABEL }

/**
 * The columns with the avalanche danger ahead of Closure, while its layer is
 * on, or last where Closure is hidden. Closure is as wide as the longest order
 * in the report, so behind it the danger stood past a column of dashes, off
 * the screen (the maintainer, 2026-12-18). Placed after the reader's order is
 * applied, as the score is, so a stored order never has to know a column that
 * comes and goes with a layer.
 */
export function withAvalancheColumn(cols: readonly ColDef[], on: boolean): ColDef[] {
  if (!on) return [...cols]
  const at = cols.findIndex((c) => c.key === CLOSURE_KEY)
  const cut = at === -1 ? cols.length : at
  return [...cols.slice(0, cut), AVALANCHE_COL, ...cols.slice(cut)]
}

/**
 * The score (record 0359), a whole number from 0 to 100. Not in `COLUMNS`,
 * which are the metrics' and the Columns menu's: it stands right after the
 * name on every scored report, because it is the app's one answer to where to
 * go and the metric columns beside it are why.
 */
export const SCORE_KEY = 'score'
export const SCORE_COL: ColDef = {
  key: SCORE_KEY,
  label: SCORE_NOUN,
  format: (v) => String(Math.round(Number(v))),
  csv: (v) => String(Math.round(Number(v))),
}

/**
 * When the score's hours fall (PR 1048, task 8): `Sat 8 AM to 4 PM`, beside
 * the score it was made from. Keyed on the stretch's first hour, so a header
 * sort runs earliest first; the cell reads the last hour from the same row.
 */
export const BEST_WINDOW_KEY = 'best_start_ms'
export const BEST_WINDOW_COL: ColDef = { key: BEST_WINDOW_KEY, label: BEST_WINDOW }

/** The columns with the score and its best window after the name, on a report whose rows carry one. */
export function withScoreColumn(cols: readonly ColDef[], scored: boolean): ColDef[] {
  if (!scored) return [...cols]
  const at = cols.findIndex((c) => c.key === 'name')
  const cut = at === -1 ? 0 : at + 1
  return [...cols.slice(0, cut), SCORE_COL, BEST_WINDOW_COL, ...cols.slice(cut)]
}

/**
 * How a row got onto the report (#1129, record 0494): a ready-made list by
 * its name, an area by its name, `Search`, `Map` or `Coordinates`. Virtual like
 * the flags: the value is joined by coordinate beside the rows
 * (`rowSources.ts`), never carried on one, so every consumer branches on the
 * key before indexing a row. It is not in `COLUMNS`, which the marker card's
 * grid and a single hour's collapse read: `useTableView` stands it after Type
 * on screen (`typeAndSourceLast`) and the file writes it there
 * (`fileWithSource`).
 */
export const SOURCE_KEY = 'source'
export const SOURCE_COL: ColDef = { key: SOURCE_KEY, label: 'Source' }

/**
 * The screen's own order for the two words about a row (record 0494): Type
 * leaves the lead and stands after the last metric, Source beside it, ahead
 * of the flag columns the caller appends. At a desk and on a phone alike. A
 * reader scans the numbers first, and what a row is and where it came from
 * are read once, so they stand past the metrics, where they push no number
 * off the first screen. `source` is whether the Columns menu shows Source.
 */
export function typeAndSourceLast(cols: readonly ColDef[], source: boolean): ColDef[] {
  return [
    ...cols.filter((c) => c.key !== 'type'),
    ...cols.filter((c) => c.key === 'type'),
    ...(source ? [SOURCE_COL] : []),
  ]
}

/**
 * The file's columns with Source after Type (record 0494). The file keeps its
 * own order, whatever the screen's: Type right after Name and Source beside
 * it, since a script reads a row's identity before its numbers and a header
 * that followed the screen would move under it.
 */
export function fileWithSource(cols: readonly ColDef[]): ColDef[] {
  const at = cols.findIndex((c) => c.key === 'type')
  const cut = at === -1 ? cols.length : at + 1
  return [...cols.slice(0, cut), SOURCE_COL, ...cols.slice(cut)]
}

/**
 * A stored column order from before Source existed, with Source put beside
 * Type wherever the reader stood Type (record 0494). An order that names
 * Source, or names no Type, comes back as it is.
 */
export function orderWithSource(order: readonly string[] | null): readonly string[] | null {
  if (!order || order.includes(SOURCE_KEY)) return order
  const at = order.indexOf('type')
  return at === -1 ? order : [...order.slice(0, at + 1), SOURCE_KEY, ...order.slice(at + 1)]
}

/** The two safety-flag columns, in the order they close the table. */
export const FLAG_COLS: readonly ColDef[] = [WILDFIRE_COL, CLOSURE_COL]

/**
 * Which model a row's numbers came from, when more than one is selected.
 *
 * Virtual like the wildfire column, and for the same reason: the value is
 * something the browser knows about a row it is displaying rather than a field
 * the API answered with, so every consumer branches on the key before indexing
 * a `DestinationResult`. It rides on `ModelRow` (`modelCompare.ts`).
 *
 * Appears only while a comparison is up. With one model selected every row
 * would carry the same name, which is a column that says nothing and costs the
 * width of its widest label — and that label is a model name, the longest
 * strings the panel has.
 */
export const MODEL_KEY = 'model'
export const MODEL_COL: ColDef = { key: MODEL_KEY, label: 'Model' }

/**
 * The # header's sort (#698): the rows by their place in the ranking, the
 * `rank` `useTableView` stamps on each before any header sort moves it.
 *
 * A sort key with no column behind it. The # header is drawn apart from the
 * columns, because it is not one a reader can move, size or hide, so it never
 * joins `ColDef` or `COLUMNS`. Ascending puts the rows in the order the default
 * sort does (the ranked metric's column in the ranking's direction), and it is
 * still a sort of its own: the maintainer settled on 2026-10-08 that the table
 * sorts by the ranked metric's column until a reader clicks #, even when the
 * order comes out the same, so the arrow, `aria-sort` and a link's `tsort=rank`
 * say which header the reader chose.
 */
export const RANK_KEY = 'rank'

/** The header a detail sort is keyed on, and which way it runs. */
export type SortKey = ColDef['key'] | typeof RANK_KEY
export type SortDir = 'asc' | 'desc'

// Identity columns that always lead the table, ahead of any metric group.
// Exported because the Model column is inserted directly after them: it says
// which answer a row is, so it belongs with what identifies a row rather than
// among the numbers it qualifies.
export const LEAD_KEYS: ReadonlySet<string> = new Set(['name', 'type', 'elevation_ft'])

/**
 * Whether a column's value is read at the destination's height, and so is
 * not yet known for a row whose elevation lookup is still out (#673): the
 * elevation itself, and every metric in `HEIGHT_FAMILIES`. Read off the
 * family table rather than through `familyOf`, which throws on a lead or
 * virtual key.
 */
export function heightDependentKey(key: string): boolean {
  if (key === 'elevation_ft') return true
  // The score reads the wind, the temperature and the cloud at the
  // destination's height, so it waits for the lookup too (record 0362).
  if (key === SCORE_KEY || key === BEST_WINDOW_KEY) return true
  return HEIGHT_FAMILIES.some((family) => (FAMILY_KEYS[family] as readonly string[]).includes(key))
}

/**
 * The same columns with `Model` inserted, or unchanged when nothing is
 * compared.
 *
 * One derivation for both surfaces. The table and the CSV are given the same
 * ROWS — one per destination per model — so a file whose columns came from a
 * second spelling would repeat every destination with nothing saying which
 * answer each repeat is.
 *
 * Directly after `Name`, ahead of the rest of the identity columns (TJ,
 * 2026-09-14). A comparison repeats a destination's name down consecutive
 * rows, and the model is what tells those repeats apart, so it reads best
 * against the name it qualifies rather than after two columns that repeat with
 * it. Inserted here rather than declared in `COLUMNS` because it exists only
 * while a comparison is up, and it is not in the Columns picker for the same
 * reason — a column that cannot be turned off is one less thing to explain
 * than a column that appears in the picker only sometimes.
 *
 * `rankedBy`, given on a phone's screen, puts Model after that ranking's
 * columns instead, so the ranked value keeps the place beside Name that
 * `orderColumns`' `rankedFirst` gave it (#586). Model still stands ahead of
 * Type and Elevation there, because it still says which answer a row is.
 */
export function withModelColumn(cols: readonly ColDef[], comparing: boolean, rankedBy: SortBy | null = null): ColDef[] {
  if (!comparing) return [...cols]
  const at = cols.findIndex((c) => c.key === 'name')
  let cut = at === -1 ? 0 : at + 1
  if (rankedBy !== null) {
    const group = rankedGroup(rankedBy)
    while (cut < cols.length && group.has(cols[cut].key as string)) cut++
  }
  return [...cols.slice(0, cut), MODEL_COL, ...cols.slice(cut)]
}

/**
 * Every column a window-mode analysis can show, in canonical order.
 *
 * Headers name the metric and then how it was reduced over the window, split by
 * metrics.ts's separator so the eye doesn't have to find the seam. The rate
 * columns override the unit: precipitation is inches over a whole window but
 * inches per hour when averaged or peaked.
 *
 * This lives here rather than in ResultsTable because the table is no longer
 * the only surface that needs it: the CSV export writes the same columns, and a
 * second copy of the list is a second answer to "what does the report contain".
 */
/**
 * How high a destination is.
 *
 * Pulled out of `COLUMNS` and named because a second surface needs it: the
 * popup a clicked basemap peak opens has an elevation and no forecast, so it
 * has no column list to read one from. It spelled its own label and put the
 * unit in the value, which is how the two cards came to say the same fact two
 * ways (#370).
 */
export const ELEVATION_COL: ColDef = {
  key: 'elevation_ft',
  label: 'Elevation (ft)',
  format: (v) => grouped(Number(v)),
  csv: (v) => String(v),
}

/**
 * A row whose place has no recorded elevation reads its wind, temperature and
 * cloud deck at the terrain height Open-Meteo resolves for the
 * coordinate (`terrainFallbackFor` and the analysis's `terrainElevation` in
 * openMeteo.ts), and its Elevation cell shows that height rather than a blank
 * over numbers read somewhere, with the mark raised beside it and the note
 * once under the table (#673, decision 0116). A dagger because a compared row
 * can carry the Model cell's `*` at the same time, and two notes opening with
 * one sign would read as one. The file writes the height plain and puts the
 * mark on the Name cell, as the model mark rides the Model cell (#508), so
 * the Elevation column stays numbers a spreadsheet can sort. The wording is
 * the maintainer's (2026-10-07).
 */
export const TERRAIN_HEIGHT_MARK = '†'
export const TERRAIN_HEIGHT_NOTE = `${TERRAIN_HEIGHT_MARK} Elevation data is unavailable for this destination. This value is estimated based on nearby terrain.`

/**
 * Whether a column holds a number a reader compares down the table: the
 * elevation, the wildfire distance and every metric, which are the columns
 * whose header names a unit. The table stands these at the cell's end so their
 * digits line up (`TABLE.number`, record 0222). The wildfire cell's warning
 * sign leads its distance, so the digits still end on one edge. The score is
 * not one of them: its badge leads a strip of the window's daylight hours, and
 * a model whose forecast stops sooner draws a shorter strip, so a cell stood
 * at its end put that row's badge further right (TJ, 2026-12-11). At the
 * cell's start the badges stand in one column and the strips run on.
 */
export function isNumberColumn(col: ColDef): boolean {
  return col.key === ELEVATION_COL.key || col.key === WILDFIRE_KEY || col.unit !== undefined
}

/**
 * A header's two lines (#825; record 0304): the column's name over its unit,
 * so `Freezing level · Min (ft)` is `Freezing level · Min` over `ft` and the
 * column is as wide as its name rather than name and unit together. A metric
 * declares its unit (`unit`), and its label is composed from it by
 * `metricLabel`, so the name is that label less the ` (unit)` it was given.
 * The Elevation and Wildfire columns declare none, because the popup groups
 * values by `unit` and neither belongs in a group, so their unit is named here
 * beside their keys. Every other column (Name, Type, Model, Closure) has one
 * line.
 */
const IDENTITY_UNITS: Readonly<Record<string, string>> = { elevation_ft: 'ft', [WILDFIRE_KEY]: 'mi' }
export function headerLines(col: ColDef): { name: string; unit: string | null } {
  const unit = col.unit || IDENTITY_UNITS[col.key as string]
  const tail = unit ? ` (${unit})` : ''
  return unit && col.label.endsWith(tail)
    ? { name: col.label.slice(0, -tail.length), unit }
    : { name: col.label, unit: null }
}

/**
 * The height a row's Elevation cell shows: the recorded one, or the terrain
 * height its numbers were read at (decision 0116). The column sorts by it and
 * the elevation bound tests it, so both go by the number on screen.
 */
export function shownElevationFt(row: DestinationResult): number | null {
  return row.elevation_ft ?? row.terrain_ft ?? null
}

/** Whether a row's Elevation cell shows the terrain height its numbers were read at. */
export function readAtTerrainHeight(row: DestinationResult): boolean {
  return row.elevation_ft == null && row.terrain_ft != null
}

/**
 * Precipitation's other unit.
 *
 * The family reports a window TOTAL in inches and its three other columns as a
 * rate, so its columns do not share a unit (nor do snowfall's, below). Named here
 * because four column definitions and the popup's grouping rule all have to
 * agree on the spelling.
 */
const PRECIP_RATE = HOURLY_UNIT.precip
// Snowfall's, for the same reason: a total over the window and three rates.
const SNOWFALL_RATE = HOURLY_UNIT.snowfall

// A cloud deck at either edge of the walk prints as a bound rather than as the
// level's height (`cloudDeckMark`), on screen, in the popup that reads these
// formatters, and in the downloaded file, which groups no thousands.
const cloudDeckCell = (v: unknown): string => cloudDeckMark(v) ?? grouped(Number(v))
const cloudDeckCsv = (v: unknown): string => cloudDeckMark(v, false) ?? String(v)

// What a row *is*, which stopped being obvious the moment one polygon
// could return peaks and lakes together. It leads with the identity
// columns rather than sitting among the metrics, because it describes the
// destination rather than its weather, and it is the same word the popups
// and the OSM query use. Title-cased for display; the CSV keeps the raw
// value, which is what an API caller and a re-import both expect. Named,
// like `ELEVATION_COL`, because the clicked feature's popup spells its kind
// through this format too (#712).
export const TYPE_COL: ColDef = {
  key: 'type',
  label: 'Type',
  format: (v) => (typeof v === 'string' && v ? v[0].toUpperCase() + v.slice(1) : NO_VALUE_MARK),
  csv: (v) => (typeof v === 'string' ? v : ''),
}

const wholeInches = (v: unknown) => grouped(Math.round(Number(v)))

export const COLUMNS: ColDef[] = [
  { key: 'name', label: 'Name' },
  TYPE_COL,
  ELEVATION_COL,
  // The metrics in the panel's order, alphabetical by the noun each family
  // shows (`RANKED_FAMILIES`), so the table, its Columns menu, the chart's
  // list and the panel name them in one order (record 0222).
  // Inside each family one aggregate order, Avg, Min, Max, then a window
  // Total where there is one, so the table, the Columns menu, the file and
  // the card's grid, which reads its heads off this list, agree (TJ, PR 1048,
  // 2026-12-11; record 0395).
  { key: 'aqi_avg', unit: UNIT.aqi, label: metricLabel('aqi', AGGREGATE.average), format: (v) => Number(v).toFixed(0), windyLayer: 'pm2p5' },
  { key: 'aqi_min', unit: UNIT.aqi, label: metricLabel('aqi', AGGREGATE.minimum), format: (v) => Number(v).toFixed(0), windyLayer: 'pm2p5' },
  { key: 'aqi_max', unit: UNIT.aqi, label: metricLabel('aqi', AGGREGATE.maximum), format: (v) => Number(v).toFixed(0), windyLayer: 'pm2p5' },
  // The cloud deck (#117, #670) is feet above sea level and grouped like the
  // elevation it is read against; Windy's nearest layer is its cloud base,
  // `cbase`.
  { key: 'cloud_deck_avg_ft', unit: UNIT.cloud_deck, label: metricLabel('cloud_deck', AGGREGATE.average), format: cloudDeckCell, csv: cloudDeckCsv, csvNull: UNAVAILABLE, windyLayer: 'cbase' },
  { key: 'cloud_deck_min_ft', unit: UNIT.cloud_deck, label: metricLabel('cloud_deck', AGGREGATE.minimum), format: cloudDeckCell, csv: cloudDeckCsv, csvNull: UNAVAILABLE, windyLayer: 'cbase' },
  { key: 'cloud_deck_max_ft', unit: UNIT.cloud_deck, label: metricLabel('cloud_deck', AGGREGATE.maximum), format: cloudDeckCell, csv: cloudDeckCsv, csvNull: UNAVAILABLE, windyLayer: 'cbase' },
  // The freezing level is feet above sea level, formatted like the elevation
  // column, because the reading IS the comparison between the two. Null is the
  // five-model case (#295) and both surfaces draw it as N/A — the table with
  // the note in freezingLevel.ts, the file through `csvNull` — rather than the
  // dash a genuine gap gets; no formatter is handed a null, which `ColDef`'s
  // type holds. Windy's own name for the layer is its zero-degree isotherm,
  // `deg0`.
  { key: 'freeze_avg_ft', unit: UNIT.freeze, label: metricLabel('freeze', AGGREGATE.average), format: (v) => grouped(Number(v)), csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'deg0' },
  { key: 'freeze_min_ft', unit: UNIT.freeze, label: metricLabel('freeze', AGGREGATE.minimum), format: (v) => grouped(Number(v)), csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'deg0' },
  { key: 'freeze_max_ft', unit: UNIT.freeze, label: metricLabel('freeze', AGGREGATE.maximum), format: (v) => grouped(Number(v)), csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'deg0' },
  { key: 'precip_avg_in_hr', unit: PRECIP_RATE, label: metricLabel('precip', AGGREGATE.average, PRECIP_RATE), format: formatPrecipRate, windyLayer: 'rain' },
  { key: 'precip_min_in_hr', unit: PRECIP_RATE, label: metricLabel('precip', AGGREGATE.minimum, PRECIP_RATE), format: formatPrecipRate, windyLayer: 'rain' },
  { key: 'precip_max_in_hr', unit: PRECIP_RATE, label: metricLabel('precip', AGGREGATE.maximum, PRECIP_RATE), format: formatPrecipRate, windyLayer: 'rain' },
  { key: 'precip_total_in', unit: UNIT.precip, label: metricLabel('precip', AGGREGATE.total, UNIT.precip), format: formatPrecipTotal, windyLayer: 'rain' },
  // Snow on the ground over the window's days (#849), in temperature's order.
  // Whole inches, grouped like the elevation column beside which it is read:
  // the analysis resolves 1 km, and a tenth of an inch on a summit would be a
  // precision nothing measured. Null is the row outside the grid or with no
  // depth held, and both surfaces draw it as N/A, never the dash a missing
  // hour gets. Windy's own name for the layer is `snowcover`.
  { key: 'snow_depth_avg_in', unit: UNIT.snow_depth, label: metricLabel('snow_depth', AGGREGATE.average), format: wholeInches, csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'snowcover' },
  { key: 'snow_depth_min_in', unit: UNIT.snow_depth, label: metricLabel('snow_depth', AGGREGATE.minimum), format: wholeInches, csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'snowcover' },
  { key: 'snow_depth_max_in', unit: UNIT.snow_depth, label: metricLabel('snow_depth', AGGREGATE.maximum), format: wholeInches, csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'snowcover' },
  // New snow over the window (#678), shaped like precipitation's group: a
  // total in inches, three rates in inches per hour, at precipitation's
  // digits. A null is an hour the forecast left blank (HRRR past its hour 45),
  // so it draws the dash a missing hour gets. Windy's layer is its new-snow
  // accumulation, `snowAccu` (read off a live Windy tab 2026-10-07: the token
  // whose `trans` is NEWSNOW, and the URL rewrites to /-New-snow-snowAccu).
  { key: 'snowfall_avg_in_hr', unit: SNOWFALL_RATE, label: metricLabel('snowfall', AGGREGATE.average, SNOWFALL_RATE), format: formatPrecipRate, windyLayer: 'snowAccu' },
  { key: 'snowfall_min_in_hr', unit: SNOWFALL_RATE, label: metricLabel('snowfall', AGGREGATE.minimum, SNOWFALL_RATE), format: formatPrecipRate, windyLayer: 'snowAccu' },
  { key: 'snowfall_max_in_hr', unit: SNOWFALL_RATE, label: metricLabel('snowfall', AGGREGATE.maximum, SNOWFALL_RATE), format: formatPrecipRate, windyLayer: 'snowAccu' },
  { key: 'snowfall_total_in', unit: UNIT.snowfall, label: metricLabel('snowfall', AGGREGATE.total, UNIT.snowfall), format: formatPrecipTotal, windyLayer: 'snowAccu' },
  { key: 'temp_avg_f', unit: UNIT.temp, label: metricLabel('temp', AGGREGATE.average), format: (v) => Number(v).toFixed(1), windyLayer: 'temp' },
  { key: 'temp_min_f', unit: UNIT.temp, label: metricLabel('temp', AGGREGATE.minimum), format: (v) => Number(v).toFixed(1), windyLayer: 'temp' },
  { key: 'temp_max_f', unit: UNIT.temp, label: metricLabel('temp', AGGREGATE.maximum), format: (v) => Number(v).toFixed(1), windyLayer: 'temp' },
  { key: 'wind_avg_mph', unit: UNIT.wind, label: metricLabel('wind', AGGREGATE.average), format: (v) => Number(v).toFixed(1), windyLayer: 'wind' },
  { key: 'wind_min_mph', unit: UNIT.wind, label: metricLabel('wind', AGGREGATE.minimum), format: (v) => Number(v).toFixed(1), windyLayer: 'wind' },
  { key: 'wind_max_mph', unit: UNIT.wind, label: metricLabel('wind', AGGREGATE.maximum), format: (v) => Number(v).toFixed(1), windyLayer: 'wind' },
]

// Every key a header click can sort on: the table's columns, the five
// virtual ones and the # header's. A link's `tsort` is checked against it, so
// a hand-edited key the table has no header for is dropped rather than sorting
// by nothing.
const SORT_KEYS: ReadonlySet<string> = new Set([
  ...COLUMNS.map((c) => c.key),
  WILDFIRE_KEY,
  CLOSURE_KEY,
  AVALANCHE_KEY,
  MODEL_KEY,
  SOURCE_KEY,
  RANK_KEY,
])

/** Whether a string names a column the table can sort on. */
export function isSortKey(key: string): key is SortKey {
  return SORT_KEYS.has(key)
}

/**
 * Order the table's columns so the ranked metric's group comes right after the
 * identity columns, an AQI ranking leading with its columns straight after
 * "#, Name, Type, Elevation (ft)", while the remaining groups keep their
 * canonical relative order. (No metric names in this comment: the
 * metrics.test.ts source lint scans comments too.)
 *
 * `rankedFirst` stands the ranked group directly after Name instead, ahead of
 * Type and Elevation (#586). A phone's first view holds the rank, the name and
 * about one column more, and that column has to be the value the rows are
 * ranked by. The flag names the order rather than the device, so this stays a
 * pure function and the caller, which knows the width, decides; the maintainer
 * kept the desk on the first order (2026-10-29), and the CSV never takes this
 * one, so a file reads the same from either device.
 */
export function orderColumns<T extends { key: string }>(columns: T[], rankedBy: SortBy | null, rankedFirst = false): T[] {
  const group = rankedGroup(rankedBy)
  const ranked = columns.filter((c) => !LEAD_KEYS.has(c.key) && group.has(c.key))
  const rest = columns.filter((c) => !LEAD_KEYS.has(c.key) && !group.has(c.key))
  if (!rankedFirst) return [...columns.filter((c) => LEAD_KEYS.has(c.key)), ...ranked, ...rest]
  const name = columns.filter((c) => c.key === 'name')
  const lead = columns.filter((c) => LEAD_KEYS.has(c.key) && c.key !== 'name')
  return [...name, ...ranked, ...lead, ...rest]
}

// A point-sample analysis covers a single hourly stamp, so its avg/min/max
// triplets are the same number three times — collapse each metric group to one
// representative column and drop the window-total/aggregate labels from the
// headers.
const POINT_LABELS: Record<string, string> = {
  precip_avg_in_hr: metricLabel('precip', undefined, PRECIP_RATE),
  temp_avg_f: metricLabel('temp'),
  wind_avg_mph: metricLabel('wind'),
  freeze_avg_ft: metricLabel('freeze'),
  snowfall_avg_in_hr: metricLabel('snowfall', undefined, SNOWFALL_RATE),
  snow_depth_avg_in: metricLabel('snow_depth'),
  aqi_avg: metricLabel('aqi'),
  cloud_deck_avg_ft: metricLabel('cloud_deck'),
}

/**
 * Reduce the full window-mode column set to the single-value columns a
 * point-sample analysis shows: identity columns plus one column per metric,
 * relabeled without the aggregate qualifier.
 */
export function pointModeColumns<T extends { key: string; label: string }>(columns: T[]): T[] {
  return columns
    .filter((c) => LEAD_KEYS.has(c.key) || c.key in POINT_LABELS)
    .map((c) => (c.key in POINT_LABELS ? { ...c, label: POINT_LABELS[c.key] } : c))
}

/**
 * The columns the report actually shows, given how it was analyzed and what it
 * is ranked by: the point-sample collapse, then the ranked group pulled to the
 * front (directly after Name with `rankedFirst`, the phone's screen order).
 *
 * Both compositions above were spelled out at one call site inside the table
 * until the CSV export needed the same answer. A file whose columns disagreed
 * with the screen's would be a quiet bug rather than a visible one, so the two
 * read from one function instead of from two copies of one expression.
 *
 * `pointSample` is measured, not named. This used to take the analysis mode and
 * collapse whenever it was not 'window', which worked only while two of three
 * pickers existed to mean "one hour". A calendar has no such mode: one hour is a
 * day narrowed to it (#166). So the caller counts the hourly stamps the window
 * covered (`isPointSample` in forecastWindow.ts) and passes the answer, which is
 * the honest question anyway — the columns collapse exactly when the aggregates
 * would be one value three times.
 *
 * Every metric column is listed for every report: an analysis fetches every
 * column, the cloud deck included since #683, so there is no report a column
 * would say nothing about.
 */
export function displayedColumns(pointSample: boolean, rankedBy: SortBy | null, rankedFirst = false): ColDef[] {
  return orderColumns(pointSample ? pointModeColumns(COLUMNS) : COLUMNS, rankedBy, rankedFirst)
}

/**
 * The columns of the metric that ranks the rows, which the table shows
 * whatever the reader hid and a phone stands after Name. None while the
 * Bluebird score ranks (`rankedBy` null): `sortBy` then still holds the last
 * metric picked, AQI by default, and its columns were locked on in the
 * Columns menu and stood up front on a phone (TJ, 2026-12-11). The score's
 * own column is always shown, after Name (`withScoreColumn`).
 */
export function rankedGroup(rankedBy: SortBy | null): Set<string> {
  return new Set<string>(rankedBy === null ? [] : FAMILY_KEYS[familyOf(rankedBy)])
}

/**
 * Columns visible on screen, filtered by user visibility choices.
 * Ranked metric columns are always visible (force-shown). CSV gets the full set.
 */
export function visibleColumns(
  pointSample: boolean,
  rankedBy: SortBy | null,
  visibleKeys?: Set<string> | null,
  rankedFirst = false,
): ColDef[] {
  const allCols = displayedColumns(pointSample, rankedBy, rankedFirst)
  if (!visibleKeys) return allCols
  const group = rankedGroup(rankedBy)
  return allCols.filter((c) => visibleKeys.has(c.key) || group.has(c.key))
}

/**
 * The columns a reader chose, as a report of this shape shows them.
 *
 * The choice is kept in a window's columns, and a single hour shows one column
 * a metric, under its average's key. So over an hour a metric is shown when
 * any of its columns was chosen: read by the average's key alone, a reader who
 * kept only `Max` lost the metric whole.
 */
export function shownKeys(chosen: ReadonlySet<string>, pointSample: boolean): Set<string> {
  const shown = new Set(chosen)
  if (!pointSample) return shown
  for (const key of Object.keys(POINT_LABELS)) {
    if (familyKeysOf(key).some((k) => chosen.has(k))) shown.add(key)
  }
  return shown
}

/**
 * The Columns picker's answer over a single hour, put back into a window's
 * columns: a metric whose box changed takes or loses all of its columns, and
 * one whose box did not keeps the columns it had. Storing the picker's set as
 * it stands would leave the next window report with averages alone.
 */
export function choiceFromPoint(chosen: ReadonlySet<string>, picked: ReadonlySet<string>): Set<string> {
  const before = shownKeys(chosen, true)
  const next = new Set([...picked].filter((key) => columnFamily(key) === null))
  for (const key of Object.keys(POINT_LABELS)) {
    const changed = before.has(key) !== picked.has(key)
    for (const k of familyKeysOf(key)) {
      if (changed ? picked.has(key) : chosen.has(k)) next.add(k)
    }
  }
  return next
}

/** Every column of the metric this column belongs to. */
function familyKeysOf(key: string): readonly string[] {
  return FAMILY_KEYS[familyOf(key as SortBy)]
}

/**
 * The reader's own column order, applied to whatever columns a surface is
 * showing.
 *
 * `order` is a list of keys, not a map of positions: a column the list does not
 * name keeps its place relative to the columns that were already after it,
 * which is what lets the automatic order add a column (a new metric, the
 * wildfire column, Model appearing with a comparison) without the stored list
 * needing to know about it.
 *
 * Named columns lead, in the list's order. Everything else follows in the order
 * it arrived. `null` means the reader has not ordered anything, and the columns
 * come back untouched.
 */
export function applyColumnOrder<T extends { key: string }>(
  cols: readonly T[],
  order: readonly string[] | null,
): T[] {
  if (!order || order.length === 0) return [...cols]
  const rank = new Map(order.map((key, at) => [key, at]))
  const named = cols.filter((c) => rank.has(c.key))
  const rest = cols.filter((c) => !rank.has(c.key))
  named.sort((a, b) => rank.get(a.key)! - rank.get(b.key)!)
  return [...named, ...rest]
}

/**
 * One column moved to where another one sits.
 *
 * Takes and returns the whole key list rather than a pair of indices, because
 * the list is what is stored and a surface that computed indices would have to
 * agree with this file about what it was indexing.
 *
 * A move onto a column's own place, or onto a key the list does not hold, is
 * not a move: the same list comes back, so a caller can compare by reference
 * and skip the write.
 */
export function moveColumn(
  order: readonly string[],
  fromKey: string,
  toKey: string,
): readonly string[] {
  const from = order.indexOf(fromKey)
  const to = order.indexOf(toKey)
  if (from === -1 || to === -1 || from === to) return order
  const next = [...order]
  next.splice(from, 1)
  next.splice(to, 0, fromKey)
  return next
}

/**
 * The same move by one step, which is what a keyboard sends.
 *
 * A step past either end is not a move, for the reason above: the list comes
 * back unchanged rather than wrapping, because a column that jumps from the
 * last place to the first reads as a bug rather than as a move.
 */
export function stepColumn(
  order: readonly string[],
  key: string,
  delta: -1 | 1,
): readonly string[] {
  const at = order.indexOf(key)
  if (at === -1) return order
  const to = at + delta
  if (to < 0 || to >= order.length) return order
  return moveColumn(order, key, order[to])
}

/**
 * The metric family a column belongs to, or null for a column that stands
 * alone: the name, the type, the elevation, the score, the model and the two
 * flags. Read off the family table rather than through `familyOf`, which
 * throws on a key outside it.
 */
export function columnFamily(key: string): MetricFamily | null {
  for (const family of Object.keys(FAMILY_KEYS) as MetricFamily[]) {
    if ((FAMILY_KEYS[family] as readonly string[]).includes(key)) return family
  }
  return null
}

/**
 * A run of the header (PR 1048, task 8): one column that stands alone, or a
 * metric's columns side by side under one heading that names the metric and
 * its unit (`Cloud deck (ft)`), with `Avg`, `Min` and `Max` under it.
 * Precipitation and snowfall report a total in inches and rates in inches per
 * hour, so their heading carries the hourly unit most of their columns read in
 * (`Precipitation (in/hr)`, #1130) and the total alone names its own under it
 * (`Total (in)`). The hourly unit comes from the family (`HOURLY_UNIT`), never
 * from the run's first column, because a reader can stand the total first.
 *
 * Runs, not families: a reader's stored order from before the grouping can
 * part a family's columns, and each part then gets a heading of its own until
 * a move joins them (`moveGroup`). A family with one column on screen (a
 * single hour, or the rest hidden) stands alone under its full label.
 */
export interface HeaderGroup {
  family: MetricFamily | null
  cols: ColDef[]
  /** The heading over the run; the column's own label for one that stands alone. */
  label: string
  /**
   * The unit the heading names over a run of several columns, which a column
   * under it then leaves out: the one they share, or the family's hourly unit
   * where they differ. Undefined on a column that stands alone, whose own
   * label is the heading.
   */
  unit: string | undefined
}

export function headerGroups(cols: readonly ColDef[]): HeaderGroup[] {
  const groups: HeaderGroup[] = []
  for (const col of cols) {
    const family = columnFamily(col.key as string)
    const last = groups[groups.length - 1]
    if (family !== null && last?.family === family) last.cols.push(col)
    else groups.push({ family, cols: [col], label: col.label, unit: undefined })
  }
  for (const group of groups) {
    if (group.family === null || group.cols.length === 1) continue
    const units = new Set(group.cols.map((c) => c.unit))
    group.unit = units.size === 1 ? [...units][0] : HOURLY_UNIT[group.family]
    group.label = metricLabel(group.family, null, group.unit)
  }
  return groups
}

/**
 * A grouped column's heading under its metric's: the aggregate alone, or the
 * aggregate and the column's unit where that is not the one the heading names
 * (`Total (in)` under `Precipitation (in/hr)`). Its accessible name stays the
 * full label, so a screen reader still hears which metric a sorted column is.
 */
export function subHeaderCol(col: ColDef, group: HeaderGroup): ColDef {
  const aggregate = windowAggregate(col.key as SortBy)
  return !col.unit || col.unit === group.unit
    ? { ...col, label: aggregate, unit: undefined }
    : { ...col, label: `${aggregate} (${col.unit})` }
}

/**
 * Where a metric's run of columns starts and ends, which the table draws as a
 * line down the header and every row (PR 1048, 2026-12-11; record 0388), so a
 * `Min` reads as its own metric's rather than its neighbour's. A run's first
 * column takes the line on its left and its last on its right, unless the
 * next run starts there with a line of its own. A column that stands alone
 * takes none: its heading already spans the header's two rows.
 */
export type GroupEdge = 'start' | 'end'

export function groupEdges(cols: readonly ColDef[]): ReadonlyMap<string, GroupEdge> {
  const groups = headerGroups(cols)
  const edges = new Map<string, GroupEdge>()
  groups.forEach((group, i) => {
    if (group.cols.length < 2) return
    const first = group.cols[0].key as string
    const last = group.cols[group.cols.length - 1].key as string
    edges.set(first, 'start')
    if ((groups[i + 1]?.cols.length ?? 0) < 2) edges.set(last, 'end')
  })
  return edges
}

/** The keys a move carries along with `key`: its family's, wherever they stand, or the key alone. */
function blockOf(order: readonly string[], key: string): string[] {
  const family = columnFamily(key)
  return family === null ? [key] : order.filter((k) => columnFamily(k) === family)
}

/**
 * A column moved to where another sits, carrying the rest of its metric with
 * it (PR 1048, task 8): a metric's columns move together, and land together
 * before the target's block when moved left and after it when moved right.
 * The order inside a block is kept. A move onto its own block is not a move,
 * and the same list comes back, as `moveColumn`'s does.
 */
export function moveGroup(order: readonly string[], fromKey: string, toKey: string): readonly string[] {
  if (!order.includes(fromKey) || !order.includes(toKey)) return order
  const moving = blockOf(order, fromKey)
  const target = blockOf(order, toKey)
  if (moving.includes(toKey)) return order
  const rightward = order.indexOf(fromKey) < order.indexOf(toKey)
  const rest = order.filter((k) => !moving.includes(k))
  const at = rightward ? rest.indexOf(target[target.length - 1]) + 1 : rest.indexOf(target[0])
  const next = [...rest.slice(0, at), ...moving, ...rest.slice(at)]
  return next.every((k, i) => k === order[i]) ? order : next
}

/**
 * The same move by one block, which is what a keyboard sends: past the next
 * column or metric in that direction, or nowhere at either end.
 */
export function stepGroup(order: readonly string[], key: string, delta: -1 | 1): readonly string[] {
  const neighbour = stepTarget(order, key, delta)
  return neighbour === null ? order : moveGroup(order, key, neighbour)
}

/** The column a one-block step lands on, which is what a surface names to `moveGroup`, or null at either end. */
export function stepTarget(order: readonly string[], key: string, delta: -1 | 1): string | null {
  const at = blockOf(order, key).map((k) => order.indexOf(k))
  if (at.includes(-1)) return null
  return order[(delta === 1 ? Math.max(...at) : Math.min(...at)) + delta] ?? null
}

/** The attribute a stuck header cell carries, naming which column it is (record 0397). */
export const STICK_ATTR = 'data-stick'

/** The columns that can stand while the table scrolls sideways, in their order across it. */
export type StickKind = 'box' | 'rank' | 'name'

/**
 * Where each stuck column stands: the summed widths of the stuck columns
 * before it, in the order they are handed over, which is their order across
 * the table (record 0397). A column that does not stick at this width is left
 * out by the caller, so a phone's name, the one column it sticks, stands at 0.
 */
export function stickOffsets(cells: readonly { kind: StickKind; width: number }[]): Partial<Record<StickKind, number>> {
  const out: Partial<Record<StickKind, number>> = {}
  let at = 0
  for (const { kind, width } of cells) {
    out[kind] = at
    at += width
  }
  return out
}
