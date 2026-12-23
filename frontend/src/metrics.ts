import { SortBy } from './types'
import type { SelectionKind } from './utils/calendar/calendarSelection'

/**
 * One vocabulary for the seven things Bluebird Forecast measures.
 *
 * Bluebird Forecast measures precipitation, temperature, wind, the freezing
 * level, snowfall, snow depth, air quality and the cloud deck, and names
 * them on six surfaces: the map legend, the ranking picker, the results header,
 * the results table, the forecast chart's radios, and a marker's popup. Before
 * this module each surface spelled them itself, so the same metric appeared as
 * "Current Wind", "Wind" and "Avg Wind" within one screen — nothing made two
 * spellings disagree visibly, so they drifted one commit at a time.
 *
 * The rule is that a surface never writes a metric's name. It composes one from
 * here, the same way it composes its type from `styles.ts` rather than picking
 * a size. The linter's metric-name ban reads the consuming files and fails on
 * a literal "Precip", "Temp" or "Avg", so the next drift is a red underline
 * rather than something you notice on the map months later.
 *
 * Two things deliberately live outside this module. Ranking *direction*
 * ("Highest" / "Lowest") is not a name, it is the second axis of the sort, and
 * it reads naturally only in the results header. And the map legend's band
 * numbers stay with the thresholds they name, in `colors.ts`, because a caption
 * that disagrees with its threshold is a bug the numbers should catch rather
 * than a wording choice — which since #454 they cannot, being the thresholds
 * themselves formatted by `legendRamp.ts`. The UNIT those numbers carry comes
 * from `UNIT` below even so, so the one place a metric's unit is decided is
 * still here.
 */

/**
 * The seven metrics, keyed the way the forecast chart already keyed them.
 *
 * Reusing those keys is what lets `chartData.ts` alias this type instead of
 * maintaining a parallel union and a mapping between the two.
 *
 * Every key a row carries leads with its family and `familyOf` reads that
 * prefix, so a family's name is also a reserved prefix: `freeze` can never be
 * the head of a key belonging to anything else. A family id may hold an
 * underscore (`cloud_deck`), because the prefix is matched whole rather than
 * split off at the first one.
 */
export type MetricFamily =
  | 'precip'
  | 'temp'
  | 'wind'
  | 'freeze'
  | 'snowfall'
  | 'snow_depth'
  | 'aqi'
  | 'cloud_deck'

/**
 * Every family, in no order that means anything. `familyOf` matches a key
 * against these as prefixes, which is what lets a family id hold more than one
 * word: the cloud deck's keys (`cloud_deck_min_ft`) are the wire names TJ
 * approved in #670.
 */
const FAMILIES: readonly MetricFamily[] = [
  'precip',
  'temp',
  'wind',
  'freeze',
  'snowfall',
  'snow_depth',
  'aqi',
  'cloud_deck',
]

/**
 * The families whose numbers are read at the destination's height: the wind
 * and temperature interpolated to its elevation, and the cloud deck walked
 * with its 2 m point at that height (#673). A row whose elevation lookup has
 * not answered carries provisional numbers in these columns, so they tick
 * until it does, and a ranking on one of them reorders once when it does.
 */
export const HEIGHT_FAMILIES: readonly MetricFamily[] = ['wind', 'temp', 'cloud_deck']

/**
 * The metric rows of the Metrics table, in the order they render: alphabetical
 * by the noun each one shows (TJ, 2026-09-14). Rows that all read the same
 * way have no natural sequence, so the order a reader can predict beats one
 * they have to learn — which is what the old order asked of them, having grown
 * out of the ranking radios and then kept the freezing level beside the
 * temperature it is a reading of (#295).
 *
 * `NOUN` is what the order is taken from, not these keys: the reader sorts by
 * what the row says, so `freeze` sits under `Freezing level`. `metrics.test.ts`
 * checks the list against `NOUN` rather than against a second hand-written
 * list, so a renamed noun moves its row.
 */
export const RANKED_FAMILIES: readonly MetricFamily[] = [
  'aqi',
  'cloud_deck',
  'freeze',
  'precip',
  'snow_depth',
  'snowfall',
  'temp',
  'wind',
]

/**
 * Each family's rankable keys, in the order its aggregate picker offers them
 * (#291). One key per aggregate column the table shows, so the picker and the
 * table cannot disagree about what a metric's choices are. The order is
 * alphabetical by display word (Avg, Max, Min, Total; TJ, 2026-08-22), so
 * every dropdown opens with the same word first.
 */
export const FAMILY_KEYS: Record<MetricFamily, readonly SortBy[]> = {
  precip: ['precip_avg_in_hr', 'precip_max_in_hr', 'precip_min_in_hr', 'precip_total_in'],
  wind: ['wind_avg_mph', 'wind_max_mph', 'wind_min_mph'],
  temp: ['temp_avg_f', 'temp_max_f', 'temp_min_f'],
  freeze: ['freeze_avg_ft', 'freeze_max_ft', 'freeze_min_ft'],
  snowfall: ['snowfall_avg_in_hr', 'snowfall_max_in_hr', 'snowfall_min_in_hr', 'snowfall_total_in'],
  // A level read once a day (#849), so temperature's three and no total.
  snow_depth: ['snow_depth_avg_in', 'snow_depth_max_in', 'snow_depth_min_in'],
  aqi: ['aqi_avg', 'aqi_max', 'aqi_min'],
  cloud_deck: ['cloud_deck_avg_ft', 'cloud_deck_max_ft', 'cloud_deck_min_ft'],
}

/**
 * The aggregate each family ranks by until the user says otherwise: the total
 * for precipitation, the window average for the rest. These were the only four
 * rankable keys before #291, which is why they are the defaults rather than a
 * new opinion. Snowfall takes precipitation's for precipitation's reason
 * (#678): how much fell over the window is the question it answers.
 */
export const DEFAULT_FAMILY_KEY: Record<MetricFamily, SortBy> = {
  precip: 'precip_total_in',
  wind: 'wind_avg_mph',
  temp: 'temp_avg_f',
  // The one default that is not a historical carry-over. The question this
  // metric was added to answer is the overnight refreeze (#295), and the
  // freezing level almost always bottoms out at night, so the window minimum
  // is the night's number without a local-night definition to get wrong.
  freeze: 'freeze_min_ft',
  snowfall: 'snowfall_total_in',
  // The deepest day: the most snow a trip in the window would meet (#849).
  snow_depth: 'snow_depth_max_in',
  aqi: 'aqi_avg',
  // The lowest deck is the question the metric exists for: the hour the cloud
  // came closest to the ground is the one a climber plans around, and a dry
  // column reads the ceiling, so Highest puts a clear window on top (TJ, #670).
  cloud_deck: 'cloud_deck_min_ft',
}

/**
 * Which end each family's ranking opens on (#1124, record 0492): true lists
 * the highest first. Each family keeps a direction of its own, so one pair of
 * Lowest and Highest buttons would otherwise open some rankings on their worst
 * end: less rain, wind, new snow, lying snow and a lower AQI are the ends a
 * reader looks for first, and so are a higher cloud deck, which is a clear
 * window (`DEFAULT_FAMILY_KEY`), a warmer day and a higher freezing level.
 * The maintainer chose all eight on 2026-12-22. The score opens highest
 * first and is no family (record 0440).
 */
export const DEFAULT_FAMILY_DESC: Record<MetricFamily, boolean> = {
  precip: false,
  wind: false,
  temp: true,
  freeze: true,
  snowfall: false,
  snow_depth: false,
  aqi: false,
  cloud_deck: true,
}

/**
 * Every key a report can be RANKED by: the values the URL's `sort` param
 * accepts, and the union the aggregate pickers choose from (#291).
 *
 * Derived from the per-family lists above rather than spelled again, so a key
 * cannot be rankable in the picker and unknown to the URL.
 */
export const RANKING_KEYS: readonly SortBy[] = RANKED_FAMILIES.flatMap(
  (family) => FAMILY_KEYS[family],
)

/**
 * The metric's name. Spelled out, with no short form anywhere.
 *
 * "AQI" is the exception that proves the rule: it is an initialism people read
 * as a word, not an abbreviation of one, and "Air Quality Index" is what the
 * legend would have to wrap to fit. It is also deliberately not "AQI (PM2.5)",
 * which the results header claimed for a while — `air_quality.py` fetches
 * Open-Meteo's `us_aqi`, the EPA index combined across every pollutant, so
 * naming one of them understated what the number covers.
 */
export const NOUN: Record<MetricFamily, string> = {
  precip: 'Precipitation',
  temp: 'Temperature',
  wind: 'Wind',
  freeze: 'Freezing level',
  // New snow over the window, Open-Meteo's own name for the variable (#678),
  // which no reader mistakes for the depth on the ground.
  snowfall: 'Snowfall',
  // Two words, because "Snow" alone would be a quantity of what: depth, water
  // equivalent, or new snow over the window. The analysis answers the first.
  snow_depth: 'Snow depth',
  aqi: 'AQI',
  cloud_deck: 'Cloud deck',
}

/**
 * The unit a metric is quoted in, empty where it has none.
 *
 * Callers append their own where a column reports a rate rather than the base
 * quantity — precipitation is inches in a window total but inches per hour in
 * the average and peak columns.
 */
export const UNIT: Record<MetricFamily, string> = {
  precip: 'in',
  temp: '°F',
  wind: 'mph',
  // Feet above sea level, the same unit and datum the elevation column uses,
  // because the whole reading is the comparison between the two.
  freeze: 'ft',
  // Inches of new snow, not of the water in it: the variable's own unit under
  // the `precipitation_unit=inch` every request sends.
  snowfall: 'in',
  // Inches of snow on the ground, a level rather than an amount, so an hour of
  // it reads in inches too.
  snow_depth: 'in',
  aqi: '',
  // Above sea level, like the freezing level and for its reason: the reading
  // is the comparison against the elevation column.
  cloud_deck: 'ft',
}

/**
 * The unit one hour of a family reads in. An amount that adds up over the
 * window is a total in `UNIT` and an hour of it is a rate, so precipitation
 * and snowfall say `in/hr` wherever an hour is shown: the chart's line, the
 * table's rate columns and the legend under playback (record 0222). Every
 * other family reads the same in an hour as over the window.
 */
export const HOURLY_UNIT: Record<MetricFamily, string> = {
  ...UNIT,
  precip: `${UNIT.precip}/hr`,
  snowfall: `${UNIT.snowfall}/hr`,
}

/**
 * How many digits a precipitation figure is printed to, on every surface
 * (#395).
 *
 * Three, for the window total and for the hourly rate alike (TJ, 2026-09-15).
 * The two used to be formatted apart — the table's rate columns at four
 * digits, the chart's tooltip at three — so hovering an hour and reading the
 * cell beside it gave one quantity two lengths, and nothing in the code or the
 * tests said which was meant.
 *
 * Three is the shorter of the pair, and it still resolves the scale these
 * numbers are read against: the rate cells are shaded on the National Weather
 * Service intensity classes, whose finest boundary is 0.01 in/hr (the rate
 * scale in `colors.ts`), so a digit here is a hundredth of the smallest
 * distinction the colour makes.
 */
const PRECIP_DIGITS = 3

/**
 * A window's precipitation total, in inches.
 *
 * Two named functions rather than one, because they print two quantities and a
 * call site should say which. The digit count is shared today; parting them
 * again is then an edit to one constant rather than a hunt for `toFixed` at
 * four call sites, which is the state #395 found.
 *
 * `unknown` because a table cell's formatter is handed a raw field value. A
 * null never arrives: `resultsCsv.ts` and `popupRows.ts` each write their own
 * mark before they would call a formatter.
 */
export function formatPrecipTotal(v: unknown): string {
  return Number(v).toFixed(PRECIP_DIGITS)
}

/** An hour's precipitation, in inches per hour. Same digits as the total. */
export function formatPrecipRate(v: unknown): string {
  return Number(v).toFixed(PRECIP_DIGITS)
}

/**
 * How a value was reduced over the analysis window.
 *
 * The nouns above spell out because they are the identity of what's measured;
 * these wear their universal short forms because they are modifiers, and
 * spreadsheets and weather UIs long ago taught everyone to read them. What
 * keeps the surfaces consistent is not the length of these strings but their
 * address: they exist only here, and the linter's metric-name ban fails any
 * consumer that writes one by hand.
 */
export const AGGREGATE = {
  total: 'Total',
  average: 'Avg',
  minimum: 'Min',
  maximum: 'Max',
} as const

/**
 * The metric behind a ranking key or a result field: `temp_min_f` is
 * temperature, `precip_avg_in_hr` is precipitation, `snowfall_total_in` is
 * snowfall.
 *
 * Every one of those keys leads with its family, so the prefix is the answer.
 * Anything else is a caller mistake rather than a missing case — the table
 * pulls its identity columns out before it gets here — so this throws instead
 * of inventing a fallback that would ship a mislabelled column.
 */
export function familyOf(key: string): MetricFamily {
  const family = FAMILIES.find((f) => key.startsWith(`${f}_`))
  if (family !== undefined) return family
  throw new Error(`no metric family for "${key}"`)
}

/**
 * The reduction spelled inside a ranking key: `wind_max_mph` reduces by its
 * maximum, `precip_total_in` by its total.
 *
 * Every key writes its aggregate as its second segment, the same way it leads
 * with its family, so the token is the answer — a lookup table here would be a
 * second copy of the key list waiting to miss one. Throws on an unknown token
 * for the same reason `familyOf` does.
 */
export function aggregateToken(sortBy: SortBy): 'total' | 'avg' | 'min' | 'max' {
  const family = familyOf(sortBy)
  const token = sortBy.slice(family.length + 1).split('_')[0]
  if (token === 'total' || token === 'avg' || token === 'min' || token === 'max') return token
  throw new Error(`no aggregate in "${sortBy}"`)
}

/**
 * The aggregate a window-mode ranking used, as the display word the surfaces
 * compose: "Total" for `precip_total_in`, "Max" for `wind_max_mph`.
 *
 * Before #291 this was a rule (precipitation totals, everything else
 * averages); now every aggregate column is rankable, it is a reading of the
 * key itself.
 */
export function windowAggregate(sortBy: SortBy): string {
  const token = aggregateToken(sortBy)
  const word = {
    total: AGGREGATE.total,
    avg: AGGREGATE.average,
    min: AGGREGATE.minimum,
    max: AGGREGATE.maximum,
  } as const
  return word[token]
}

/**
 * The score's name, wherever it is named: the Metrics row, the column, the
 * results title, the legend and the card (record 0361). One of the two
 * phrases that say "Bluebird" without "Forecast", with "Bluebird day".
 */
export const SCORE_NOUN = 'Bluebird score'

/**
 * What a ranked number was read over: a `window` of hours, the `current` hour,
 * or one `hour` picked off the calendar, which is neither an aggregate nor now.
 */
export type RankedOver = 'window' | 'current' | 'hour'

/** `RankedOver` off a selection's kind and whether it is one hour (`isPointSample`). */
export function rankedOver(kind: SelectionKind, pointSample: boolean): RankedOver {
  if (!pointSample) return 'window'
  return kind === 'now' ? 'current' : 'hour'
}

/**
 * The ranked metric as the results header names it: "Total Precipitation" over
 * a window, "Current Precipitation" for the hour it is now.
 *
 * `Current` is the When switch's own word, standing where a window's
 * aggregate does, so the two read as one form (the maintainer, 2026-12-15).
 * It was left out while the header's caption said "as of 12:09 PM" beside it,
 * and the same words head the Metrics section, which has no caption. An hour
 * picked off the calendar keeps the bare name: it is not now, and one hour
 * has no aggregate.
 */
export function rankedNoun(sortBy: SortBy, over: RankedOver): string {
  const noun = NOUN[familyOf(sortBy)]
  if (over === 'window') return `${windowAggregate(sortBy)} ${noun}`
  return over === 'current' ? `Current ${noun}` : noun
}

/**
 * The ranking inside a sentence of the results' summary (#956): "lowest total
 * precipitation", "highest average wind". The aggregate is spelled whole here,
 * because a sentence has the room a column header does not, and one hour has no
 * aggregate to name.
 */
export function rankedPhrase(sortBy: SortBy, sortDesc: boolean, over: RankedOver): string {
  return `${sortDesc ? 'highest' : 'lowest'} ${sentenceNoun(sortBy, over)}`
}

/** The ranked number alone inside a sentence: "average temperature". */
export function sentenceNoun(sortBy: SortBy, over: RankedOver): string {
  const family = familyOf(sortBy)
  const noun = family === 'aqi' ? NOUN.aqi : NOUN[family].toLowerCase()
  const whole = { total: 'total', avg: 'average', min: 'minimum', max: 'maximum' } as const
  const aggregate = over === 'window' ? `${whole[aggregateToken(sortBy)]} ` : ''
  return `${aggregate}${noun}`
}

/**
 * What ranks the field, in the words the results bar's title opens with:
 * "Highest Bluebird score", "Lowest Total Precipitation". The score says
 * `Current` over the hour it is now, as a metric does (TJ, 2026-12-16), and
 * stands bare over a window, which it has no aggregate of. The collapsed
 * Metrics heading says the same words, so the two cannot drift (PR 1048).
 */
export function rankingTitle(
  sortBy: SortBy,
  sortDesc: boolean,
  over: RankedOver,
  // The score ranks the field in place of `sortBy` (record 0359).
  byScore = false,
): string {
  const score = over === 'current' ? `Current ${SCORE_NOUN}` : SCORE_NOUN
  return `${sortDesc ? 'Highest' : 'Lowest'} ${byScore ? score : rankedNoun(sortBy, over)}`
}

/**
 * The results bar's title: the direction, the ranked metric and the count,
 * "Lowest Total Precipitation (5 of 5)". Before any report the count is a zero
 * over the destinations waiting, so the bar reads the same before and after.
 *
 * One spelling, because two surfaces say it: the bar shows it, and a committed
 * report announces it to a screen reader (#576). A second composition of the
 * same words is a second place for them to drift.
 */
export function resultsHeading(
  sortBy: SortBy,
  sortDesc: boolean,
  over: RankedOver,
  rowCount: string | null,
  pendingCount: number,
  byScore = false,
): string {
  const count = rowCount ?? `0 of ${pendingCount}`
  return `${rankingTitle(sortBy, sortDesc, over, byScore)} (${count})`
}

/**
 * A metric named alongside its unit, for the surfaces that tabulate rather
 * than rank: "Precipitation total (in)", "AQI avg", "Wind (mph)". One phrase,
 * the aggregate in lower case after the noun, with no separator glyph (PR
 * 1048, task 9): the table's two-row header shows the aggregate on a line of
 * its own, and everywhere else, a file's heading, a lone column, the Columns
 * menu, the phrase reads as words.
 *
 * The aggregate is optional because two callers have none. A point-sample
 * analysis collapses its avg/min/max triplets to one column — they would be
 * the same hour three times — and the forecast chart plots the raw hourly
 * series, which is the value before any aggregate is taken.
 *
 * The unit defaults to the metric's own but is overridable, because a column
 * can report a rate rather than the base quantity: precipitation is inches in
 * a window total and inches per hour in the average and peak columns.
 *
 * Nothing else goes inside the noun phrase. The wind and temperature headers
 * used to carry the datum their numbers came from (`at elevation`, `at 2
 * meters`), until #457 measured that Open-Meteo lapses the surface reading to
 * the coordinate's own 90 m DEM height by default: every metric column stands
 * at the destination's elevation, so a datum on two of them read as a
 * difference in place where the difference is the method. `docs/DATA.md`
 * carries the method, as it does the grid's terrain-height caveat.
 */
export function metricLabel(
  family: MetricFamily,
  aggregate?: string | null,
  unit: string = UNIT[family],
): string {
  const noun = NOUN[family]
  const named = aggregate ? `${noun} ${aggregate.toLowerCase()}` : noun
  return unit ? `${named} (${unit})` : named
}
