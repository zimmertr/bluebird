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
} from '../metrics'
import { NO_VALUE_MARK, UNAVAILABLE } from './unavailableCell'
import { cloudDeckMark } from './cloudDeckMark'
import { grouped } from './numbers'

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
  key: keyof DestinationResult | typeof WILDFIRE_KEY | typeof CLOSURE_KEY | typeof MODEL_KEY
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
 * The score under the reader's lens (record 0307), a whole number from 0 to
 * 100. Not in `COLUMNS`: it stands only while a lens ranks the field, right
 * after the name, because it is the number the order is.
 */
export const SCORE_KEY = 'score'
export const SCORE_COL: ColDef = {
  key: SCORE_KEY,
  label: 'Score',
  format: (v) => String(Math.round(Number(v))),
  csv: (v) => String(Math.round(Number(v))),
}

/**
 * The score's header named for the lens that made it (`Bluebird`, `Calm
 * summit`), at either width and in the file (record 0333), so the number says
 * what kind of day it scores. `Score` is the column's name only where no lens
 * is named.
 */
export function labelScore(cols: readonly ColDef[], label: string): ColDef[] {
  return cols.map((c) => (c.key === SCORE_KEY && c.label !== label ? { ...c, label } : c))
}

/** The columns with the score after the name while a lens ranks the field. */
export function withScoreColumn(cols: readonly ColDef[], scored: boolean): ColDef[] {
  if (!scored) return [...cols]
  const at = cols.findIndex((c) => c.key === 'name')
  const cut = at === -1 ? 0 : at + 1
  return [...cols.slice(0, cut), SCORE_COL, ...cols.slice(cut)]
}

/**
 * The hours a row's score was made from, drawn as a strip of days under the
 * days' names (record 0320). Keyed on the row's own `score_hours`, which is
 * not a sort key, so its header sorts nothing.
 */
export const HOURS_COL: ColDef = { key: 'score_hours', label: 'Hours' }

/** The two values the compact table keeps beside the ranking (record 0320). */
const COMPACT_KEYS: readonly ColDef['key'][] = ['wind_max_mph', 'temp_min_f']

/**
 * The prototype's short headers for those two in the compact table (record
 * 0326): the full table's `Wind · Max (mph)` and `Temperature · Min (°F)` ran
 * the column past its edge at 44% of a 1389px window. The full table behind
 * the expand button keeps the long names, since it shows every aggregate.
 */
const COMPACT_LABELS: Partial<Record<ColDef['key'], string>> = {
  wind_max_mph: 'Wind (mph)',
  temp_min_f: 'Low (°F)',
}

/**
 * The compact table's columns (record 0320): the name, then what ranks the
 * field (the score and its hours while a lens ranks, the ranked metric
 * otherwise), then the highest wind and the lowest temperature, the two a
 * reader checks first on a summit. Every other column waits behind the
 * column's expand button. A phone's rows stop after the ranking (record
 * 0330), the prototype's `# name score days`, since the two values would
 * squeeze the name to a few letters at 360px.
 */
export function compactColumns(sortBy: SortBy, scored: boolean, phone = false): ColDef[] {
  const byKey = (key: ColDef['key']) => COLUMNS.find((c) => c.key === key)
  const lead = scored ? [SCORE_COL, HOURS_COL] : [byKey(sortBy)]
  const rest = (phone ? [] : COMPACT_KEYS).filter((k) => scored || k !== sortBy).map((k) => {
    const col = byKey(k)
    const label = COMPACT_LABELS[k]
    return col && label ? { ...col, label } : col
  })
  return [byKey('name'), ...lead, ...rest].filter((c): c is ColDef => c !== undefined)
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
    const group = new Set<string>(FAMILY_KEYS[familyOf(rankedBy)])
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
 * sign leads its distance, so the digits still end on one edge.
 */
export function isNumberColumn(col: ColDef): boolean {
  return col.key === ELEVATION_COL.key || col.key === WILDFIRE_KEY || col.key === SCORE_KEY || col.unit !== undefined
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
  { key: 'aqi_avg', unit: UNIT.aqi, label: metricLabel('aqi', AGGREGATE.average), format: (v) => Number(v).toFixed(0), windyLayer: 'pm2p5' },
  { key: 'aqi_min', unit: UNIT.aqi, label: metricLabel('aqi', AGGREGATE.minimum), format: (v) => Number(v).toFixed(0), windyLayer: 'pm2p5' },
  { key: 'aqi_max', unit: UNIT.aqi, label: metricLabel('aqi', AGGREGATE.maximum), format: (v) => Number(v).toFixed(0), windyLayer: 'pm2p5' },
  // The cloud deck (#117, #670) is feet above sea level and grouped like the
  // elevation it is read against; Windy's nearest layer is its cloud base,
  // `cbase`.
  { key: 'cloud_deck_min_ft', unit: UNIT.cloud_deck, label: metricLabel('cloud_deck', AGGREGATE.minimum), format: cloudDeckCell, csv: cloudDeckCsv, csvNull: UNAVAILABLE, windyLayer: 'cbase' },
  { key: 'cloud_deck_max_ft', unit: UNIT.cloud_deck, label: metricLabel('cloud_deck', AGGREGATE.maximum), format: cloudDeckCell, csv: cloudDeckCsv, csvNull: UNAVAILABLE, windyLayer: 'cbase' },
  { key: 'cloud_deck_avg_ft', unit: UNIT.cloud_deck, label: metricLabel('cloud_deck', AGGREGATE.average), format: cloudDeckCell, csv: cloudDeckCsv, csvNull: UNAVAILABLE, windyLayer: 'cbase' },
  // The freezing level is feet above sea level, formatted like the elevation
  // column, because the reading IS the comparison between the two. Null is the
  // five-model case (#295) and both surfaces draw it as N/A — the table with
  // the note in freezingLevel.ts, the file through `csvNull` — rather than the
  // dash a genuine gap gets; no formatter is handed a null, which `ColDef`'s
  // type holds. Windy's own name for the layer is its zero-degree isotherm,
  // `deg0`.
  { key: 'freeze_min_ft', unit: UNIT.freeze, label: metricLabel('freeze', AGGREGATE.minimum), format: (v) => grouped(Number(v)), csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'deg0' },
  { key: 'freeze_max_ft', unit: UNIT.freeze, label: metricLabel('freeze', AGGREGATE.maximum), format: (v) => grouped(Number(v)), csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'deg0' },
  { key: 'freeze_avg_ft', unit: UNIT.freeze, label: metricLabel('freeze', AGGREGATE.average), format: (v) => grouped(Number(v)), csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'deg0' },
  { key: 'precip_total_in', unit: UNIT.precip, label: metricLabel('precip', AGGREGATE.total, UNIT.precip), format: formatPrecipTotal, windyLayer: 'rain' },
  { key: 'precip_avg_in_hr', unit: PRECIP_RATE, label: metricLabel('precip', AGGREGATE.average, PRECIP_RATE), format: formatPrecipRate, windyLayer: 'rain' },
  { key: 'precip_min_in_hr', unit: PRECIP_RATE, label: metricLabel('precip', AGGREGATE.minimum, PRECIP_RATE), format: formatPrecipRate, windyLayer: 'rain' },
  { key: 'precip_max_in_hr', unit: PRECIP_RATE, label: metricLabel('precip', AGGREGATE.maximum, PRECIP_RATE), format: formatPrecipRate, windyLayer: 'rain' },
  // Snow on the ground over the window's days (#849), in temperature's order.
  // Whole inches, grouped like the elevation column beside which it is read:
  // the analysis resolves 1 km, and a tenth of an inch on a summit would be a
  // precision nothing measured. Null is the row outside the grid or with no
  // depth held, and both surfaces draw it as N/A, never the dash a missing
  // hour gets. Windy's own name for the layer is `snowcover`.
  { key: 'snow_depth_min_in', unit: UNIT.snow_depth, label: metricLabel('snow_depth', AGGREGATE.minimum), format: wholeInches, csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'snowcover' },
  { key: 'snow_depth_max_in', unit: UNIT.snow_depth, label: metricLabel('snow_depth', AGGREGATE.maximum), format: wholeInches, csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'snowcover' },
  { key: 'snow_depth_avg_in', unit: UNIT.snow_depth, label: metricLabel('snow_depth', AGGREGATE.average), format: wholeInches, csv: (v) => String(v), csvNull: UNAVAILABLE, windyLayer: 'snowcover' },
  // New snow over the window (#678), shaped like precipitation's group: a
  // total in inches, three rates in inches per hour, at precipitation's
  // digits. A null is an hour the forecast left blank (HRRR past its hour 45),
  // so it draws the dash a missing hour gets. Windy's layer is its new-snow
  // accumulation, `snowAccu` (read off a live Windy tab 2026-10-07: the token
  // whose `trans` is NEWSNOW, and the URL rewrites to /-New-snow-snowAccu).
  { key: 'snowfall_total_in', unit: UNIT.snowfall, label: metricLabel('snowfall', AGGREGATE.total, UNIT.snowfall), format: formatPrecipTotal, windyLayer: 'snowAccu' },
  { key: 'snowfall_avg_in_hr', unit: SNOWFALL_RATE, label: metricLabel('snowfall', AGGREGATE.average, SNOWFALL_RATE), format: formatPrecipRate, windyLayer: 'snowAccu' },
  { key: 'snowfall_min_in_hr', unit: SNOWFALL_RATE, label: metricLabel('snowfall', AGGREGATE.minimum, SNOWFALL_RATE), format: formatPrecipRate, windyLayer: 'snowAccu' },
  { key: 'snowfall_max_in_hr', unit: SNOWFALL_RATE, label: metricLabel('snowfall', AGGREGATE.maximum, SNOWFALL_RATE), format: formatPrecipRate, windyLayer: 'snowAccu' },
  { key: 'temp_min_f', unit: UNIT.temp, label: metricLabel('temp', AGGREGATE.minimum), format: (v) => Number(v).toFixed(1), windyLayer: 'temp' },
  { key: 'temp_max_f', unit: UNIT.temp, label: metricLabel('temp', AGGREGATE.maximum), format: (v) => Number(v).toFixed(1), windyLayer: 'temp' },
  { key: 'temp_avg_f', unit: UNIT.temp, label: metricLabel('temp', AGGREGATE.average), format: (v) => Number(v).toFixed(1), windyLayer: 'temp' },
  { key: 'wind_min_mph', unit: UNIT.wind, label: metricLabel('wind', AGGREGATE.minimum), format: (v) => Number(v).toFixed(1), windyLayer: 'wind' },
  { key: 'wind_max_mph', unit: UNIT.wind, label: metricLabel('wind', AGGREGATE.maximum), format: (v) => Number(v).toFixed(1), windyLayer: 'wind' },
  { key: 'wind_avg_mph', unit: UNIT.wind, label: metricLabel('wind', AGGREGATE.average), format: (v) => Number(v).toFixed(1), windyLayer: 'wind' },
]

// Every key a header click can sort on: the table's columns, the three
// virtual ones and the # header's. A link's `tsort` is checked against it, so
// a hand-edited key the table has no header for is dropped rather than sorting
// by nothing.
const SORT_KEYS: ReadonlySet<string> = new Set([
  ...COLUMNS.map((c) => c.key),
  WILDFIRE_KEY,
  CLOSURE_KEY,
  MODEL_KEY,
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
export function orderColumns<T extends { key: string }>(columns: T[], sortBy: SortBy, rankedFirst = false): T[] {
  const group = new Set<string>(FAMILY_KEYS[familyOf(sortBy)])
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
export function displayedColumns(pointSample: boolean, sortBy: SortBy, rankedFirst = false): ColDef[] {
  return orderColumns(pointSample ? pointModeColumns(COLUMNS) : COLUMNS, sortBy, rankedFirst)
}

/**
 * Columns visible on screen, filtered by user visibility choices.
 * Ranked metric columns are always visible (force-shown). CSV gets the full set.
 */
export function visibleColumns(
  pointSample: boolean,
  sortBy: SortBy,
  visibleKeys?: Set<string> | null,
  rankedFirst = false,
): ColDef[] {
  const allCols = displayedColumns(pointSample, sortBy, rankedFirst)
  if (!visibleKeys) return allCols
  const group = new Set<string>(FAMILY_KEYS[familyOf(sortBy)])
  return allCols.filter((c) => visibleKeys.has(c.key) || group.has(c.key))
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
