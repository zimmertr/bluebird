import { describe, expect, it } from 'vitest'
import {
  AGGREGATE,
  DEFAULT_FAMILY_KEY,
  FAMILY_KEYS,
  MetricFamily,
  NOUN,
  RANKED_FAMILIES,
  RANKING_KEYS,
  UNIT,
  aggregateToken,
  familyOf,
  formatPrecipRate,
  formatPrecipTotal,
  metricLabel,
  rankedNoun,
  rankedPhrase,
  rankedOver,
  rankingTitle,
  resultsHeading,
  windowAggregate,
} from './metrics'
import { COLUMNS, LEAD_KEYS } from './utils/tableColumns'
import { formatMetricValue } from './utils/chart/chartData'
import { SortBy } from './types'
// `?raw` gives us each file's text without executing it, so the precision
// guard below stays a pure node test with no DOM.
import appSource from './App.tsx?raw'
import controlPanelSource from './components/ControlPanel.tsx?raw'
import destinationsSource from './components/DestinationsSection.tsx?raw'
import forecastSectionSource from './components/ForecastSection.tsx?raw'
import metricsTableSource from './components/MetricsTable.tsx?raw'
import panelFooterSource from './components/PanelFooter.tsx?raw'
import panelMessagesSource from './utils/panelMessages.ts?raw'
import resultsTableSource from './components/ResultsTable.tsx?raw'
import resultsTableHeaderSource from './components/ResultsTableHeader.tsx?raw'
import resultsTableRowSource from './components/ResultsTableRow.tsx?raw'
import resultsCellsSource from './utils/results/resultsCells.ts?raw'
import timeSeriesChartSource from './components/TimeSeriesChart.tsx?raw'
import timelineTransportSource from './components/TimelineTransport.tsx?raw'
import mapLegendSource from './components/MapLegend.tsx?raw'
import mapStageSource from './components/MapStage.tsx?raw'
import resultsBarSource from './components/ResultsBar.tsx?raw'
import chartDataSource from './utils/chart/chartData.ts?raw'
import colorsSource from './utils/colors.ts?raw'
import destinationCardSource from './utils/destinationCard.ts?raw'
import popupRowsSource from './utils/popup/popupRows.ts?raw'
import resultsCsvSource from './utils/results/resultsCsv.ts?raw'
import tableColumnsSource from './utils/tableColumns.ts?raw'
import freezingLevelSource from './utils/freezingLevel.ts?raw'

describe('the rankable keys', () => {
  // Every aggregate column the table shows is rankable, and nothing else is:
  // the per-family lists mirror the table's column set, and the flat list is
  // derived from them. The order is alphabetical by display word, so every
  // dropdown opens with the same word first (TJ, 2026-08-22).
  it('offers exactly the aggregate columns per family, alphabetically', () => {
    expect(FAMILY_KEYS.precip).toEqual([
      'precip_avg_in_hr',
      'precip_max_in_hr',
      'precip_min_in_hr',
      'precip_total_in',
    ])
    expect(FAMILY_KEYS.wind).toEqual(['wind_avg_mph', 'wind_max_mph', 'wind_min_mph'])
    expect(FAMILY_KEYS.temp).toEqual(['temp_avg_f', 'temp_max_f', 'temp_min_f'])
    expect(FAMILY_KEYS.freeze).toEqual(['freeze_avg_ft', 'freeze_max_ft', 'freeze_min_ft'])
    // Precipitation's four, because new snow is reduced the way rain is (#678).
    expect(FAMILY_KEYS.snowfall).toEqual([
      'snowfall_avg_in_hr',
      'snowfall_max_in_hr',
      'snowfall_min_in_hr',
      'snowfall_total_in',
    ])
    expect(FAMILY_KEYS.aqi).toEqual(['aqi_avg', 'aqi_max', 'aqi_min'])
    expect(FAMILY_KEYS.cloud_deck).toEqual(['cloud_deck_avg_ft', 'cloud_deck_max_ft', 'cloud_deck_min_ft'])
    for (const family of RANKED_FAMILIES) {
      const words = FAMILY_KEYS[family].map(windowAggregate)
      expect(words).toEqual([...words].sort())
    }
  })

  // The rows are alphabetical by the noun each one shows, so the check reads
  // NOUN rather than a second hand-written list: renaming a noun then moves its
  // row instead of silently leaving the table out of order (#341).
  it('keeps the metric rows alphabetical by their nouns', () => {
    const nouns = RANKED_FAMILIES.map((f) => NOUN[f])
    expect(nouns).toEqual([...nouns].sort((a, b) => a.localeCompare(b, 'en')))
  })

  it('derives RANKING_KEYS from the family lists', () => {
    expect(RANKING_KEYS).toEqual(RANKED_FAMILIES.flatMap((f) => FAMILY_KEYS[f]))
    expect(RANKING_KEYS).toHaveLength(26)
  })

  // The pre-#291 rankable four: what each row holds until the user says
  // otherwise, so a fresh session ranks exactly as it always has. The freezing
  // level has no such history and defaults to its minimum instead, which is
  // the overnight refreeze the metric was added to answer (#295).
  it('defaults every family to its historical representative key', () => {
    expect(DEFAULT_FAMILY_KEY).toEqual({
      precip: 'precip_total_in',
      wind: 'wind_avg_mph',
      temp: 'temp_avg_f',
      freeze: 'freeze_min_ft',
      // The window's total, as precipitation's is: how much fell (#678).
      snowfall: 'snowfall_total_in',
      // The deepest day of the window (#849).
      snow_depth: 'snow_depth_max_in',
      aqi: 'aqi_avg',
      // #670, TJ's default: the lowest deck, the hour the cloud came closest
      // to the ground.
      cloud_deck: 'cloud_deck_min_ft',
    })
    for (const family of RANKED_FAMILIES) {
      expect(FAMILY_KEYS[family]).toContain(DEFAULT_FAMILY_KEY[family])
    }
  })

  it('keys every family entry to its own family', () => {
    for (const family of RANKED_FAMILIES) {
      for (const key of FAMILY_KEYS[family]) expect(familyOf(key)).toBe(family)
    }
  })
})

describe('aggregateToken', () => {
  // Every key yields the token of the aggregate it is built from. Asserted
  // against the aggregate each key carries rather than against a hand-written
  // list in row order, which only measured how the rows happen to be sorted:
  // alphabetizing them (#341) failed this test while nothing about the tokens
  // had changed.
  it('reads the reduction out of every ranking key', () => {
    const TOKENS: Record<string, string> = {
      [AGGREGATE.total]: 'total',
      [AGGREGATE.average]: 'avg',
      [AGGREGATE.minimum]: 'min',
      [AGGREGATE.maximum]: 'max',
    }

    expect(RANKING_KEYS).toHaveLength(26)
    for (const key of RANKING_KEYS) {
      expect(aggregateToken(key)).toBe(TOKENS[windowAggregate(key)])
    }
    // Precipitation and snowfall are the two families with a fourth, and the
    // only Totals: both are amounts that add up over the window.
    expect(RANKING_KEYS.filter((k) => aggregateToken(k) === 'total')).toEqual([
      'precip_total_in',
      'snowfall_total_in',
    ])
  })

  it('throws on a key with no aggregate segment', () => {
    expect(() => aggregateToken('elevation_ft' as SortBy)).toThrow(/elevation_ft/)
  })

  // Snow depth's one key from before #849 has no aggregate segment, so it is
  // read only through the link decoder's alias, never as a ranking key.
  it('throws on the retired snow depth key', () => {
    expect(() => aggregateToken('snow_depth_in' as SortBy)).toThrow(/snow_depth_in/)
  })
})

describe('the vocabulary', () => {
  it('names every metric in full, with no short form', () => {
    expect(Object.keys(NOUN).sort()).toEqual([
      'aqi',
      'cloud_deck',
      'freeze',
      'precip',
      'snow_depth',
      'snowfall',
      'temp',
      'wind',
    ])
    expect(NOUN.precip).toBe('Precipitation')
    expect(NOUN.temp).toBe('Temperature')
    expect(NOUN.wind).toBe('Wind')
    // Sentence case, like every other string in the app: it is a noun phrase
    // rather than a proper name, and the height it names is its second word.
    expect(NOUN.freeze).toBe('Freezing level')
    // Open-Meteo's own name for the variable, and one word (#678).
    expect(NOUN.snowfall).toBe('Snowfall')
    // Two words, so it is never read as new snow (#849).
    expect(NOUN.snow_depth).toBe('Snow depth')
    // The one initialism: a word people read as a word, not a clipped noun.
    // Deliberately not "AQI (PM2.5)" — air_quality.py fetches Open-Meteo's
    // `us_aqi`, the EPA index combined across every pollutant, so naming one
    // of them understated what the number covers.
    expect(NOUN.aqi).toBe('AQI')
    // The noun and unit TJ approved for #670.
    expect(NOUN.cloud_deck).toBe('Cloud deck')
    expect(UNIT.cloud_deck).toBe('ft')
  })

  // The approved wire keys lead with `cloud_deck`, so a family is a whole
  // prefix rather than the key's first word.
  it('reads a family whose id holds an underscore', () => {
    expect(familyOf('cloud_deck_min_ft')).toBe('cloud_deck')
    expect(familyOf('snow_depth_max_in')).toBe('snow_depth')
    expect(aggregateToken('snow_depth_min_in')).toBe('min')
    expect(aggregateToken('cloud_deck_max_ft')).toBe('max')
    expect(aggregateToken('cloud_deck_avg_ft')).toBe('avg')
    // #117's retired keys belong to no family (#670).
    expect(() => familyOf('cloud_base_min_ft')).toThrow(/cloud_base_min_ft/)
    expect(() => familyOf('cloud_cover_avg_pct')).toThrow(/cloud_cover_avg_pct/)
  })

  // Nouns are identity and spell out; aggregates are modifiers and wear the
  // short forms every spreadsheet taught. Single-sourcing, not length, is what
  // keeps the surfaces consistent.
  it('keeps the aggregates to their universal short forms', () => {
    expect(Object.values(AGGREGATE)).toEqual(['Total', 'Avg', 'Min', 'Max'])
  })

  it('gives every metric a unit but AQI, which has none', () => {
    for (const family of Object.keys(NOUN) as MetricFamily[]) {
      expect(typeof UNIT[family]).toBe('string')
    }
    expect(UNIT.aqi).toBe('')
    // The same unit and datum as the elevation column, because the reading is
    // the comparison between the two.
    expect(UNIT.freeze).toBe('ft')
    // Inches of snow, not of the water in it.
    expect(UNIT.snowfall).toBe('in')
    expect(UNIT.snow_depth).toBe('in')
  })
})

describe('familyOf', () => {
  // Every column the results table can show, so a new field cannot reach a
  // header without this module having a name for it.
  it('resolves every result field the table renders', () => {
    const fields = COLUMNS.filter((c) => !LEAD_KEYS.has(c.key as string)).map((c) => c.key as string)
    for (const field of fields) expect(() => familyOf(field)).not.toThrow()
  })

  // Identity columns are filtered out upstream; reaching here means a caller
  // is about to label a column it has no name for, which should be loud.
  it('throws on a key that names no metric', () => {
    expect(() => familyOf('elevation_ft')).toThrow(/elevation_ft/)
    expect(() => familyOf('name')).toThrow()
  })
})

describe('windowAggregate', () => {
  it('reads the display word off the key itself', () => {
    expect(windowAggregate('precip_total_in')).toBe('Total')
    expect(windowAggregate('wind_avg_mph')).toBe('Avg')
    expect(windowAggregate('wind_min_mph')).toBe('Min')
    expect(windowAggregate('temp_max_f')).toBe('Max')
    expect(windowAggregate('aqi_max')).toBe('Max')
  })

  it('answers with an AGGREGATE word for every rankable key', () => {
    for (const key of RANKING_KEYS) {
      expect(Object.values(AGGREGATE)).toContain(windowAggregate(key))
    }
  })
})

// The bar's title and the announcement a committed report makes read this
// one composition (#576).
describe('resultsHeading', () => {
  it('names the direction, the ranked metric and the count', () => {
    expect(resultsHeading('precip_total_in', false, 'window', '5 of 5', 0)).toBe('Lowest Total Precipitation (5 of 5)')
    expect(resultsHeading('wind_max_mph', true, 'window', '3 of 9', 0)).toBe('Highest Max Wind (3 of 9)')
    // Under the score (record 0361), whatever the metric says.
    expect(resultsHeading('wind_max_mph', true, 'window', '3 of 9', 0, true)).toBe('Highest Bluebird score (3 of 9)')
    expect(resultsHeading('wind_max_mph', false, 'window', null, 4, true)).toBe('Lowest Bluebird score (0 of 4)')
  })

  it('counts zero over the destinations waiting before any report', () => {
    expect(resultsHeading('temp_avg_f', false, 'window', null, 2)).toBe('Lowest Avg Temperature (0 of 2)')
  })
})

// The collapsed Metrics heading says the bar's title without its count (PR 1048).
describe('rankingTitle', () => {
  it('is the results title without the count', () => {
    expect(rankingTitle('precip_total_in', false, 'window')).toBe('Lowest Total Precipitation')
    expect(rankingTitle('wind_max_mph', true, 'window', true)).toBe('Highest Bluebird score')
    expect(rankingTitle('wind_max_mph', false, 'window', true)).toBe('Lowest Bluebird score')
  })
})

describe('rankedNoun', () => {
  it('qualifies a window ranking by its aggregate and leaves a picked hour bare', () => {
    expect(rankedNoun('precip_total_in', 'window')).toBe('Total Precipitation')
    expect(rankedNoun('temp_avg_f', 'window')).toBe('Avg Temperature')
    expect(rankedNoun('wind_max_mph', 'window')).toBe('Max Wind')
    expect(rankedNoun('temp_min_f', 'window')).toBe('Min Temperature')
    expect(rankedNoun('precip_total_in', 'hour')).toBe('Precipitation')
    expect(rankedNoun('wind_max_mph', 'hour')).toBe('Wind')
    expect(rankedNoun('aqi_avg', 'hour')).toBe('AQI')
    expect(rankedNoun('snowfall_total_in', 'window')).toBe('Total Snowfall')
    expect(rankedNoun('snowfall_total_in', 'hour')).toBe('Snowfall')
  })

  // The When switch's word, where a window says its aggregate (TJ, 2026-12-15).
  it('says Current for the hour it is now', () => {
    expect(rankedNoun('aqi_avg', 'current')).toBe('Current AQI')
    expect(rankingTitle('aqi_avg', false, 'current')).toBe('Lowest Current AQI')
    expect(resultsHeading('aqi_avg', false, 'current', '1 of 1', 0)).toBe('Lowest Current AQI (1 of 1)')
    // The score says it too, and names no aggregate over a window.
    expect(rankingTitle('aqi_avg', true, 'current', true)).toBe('Highest Current Bluebird score')
  })

  it('reads the span off the selection', () => {
    expect(rankedOver('now', true)).toBe('current')
    expect(rankedOver('days', true)).toBe('hour')
    expect(rankedOver('days', false)).toBe('window')
  })
})

describe('rankedPhrase', () => {
  it('reads inside a sentence, the aggregate whole and AQI still an initialism', () => {
    expect(rankedPhrase('precip_total_in', false, 'window')).toBe('lowest total precipitation')
    expect(rankedPhrase('wind_avg_mph', true, 'window')).toBe('highest average wind')
    expect(rankedPhrase('temp_min_f', true, 'window')).toBe('highest minimum temperature')
    expect(rankedPhrase('aqi_max', false, 'window')).toBe('lowest maximum AQI')
    expect(rankedPhrase('wind_avg_mph', false, 'current')).toBe('lowest wind')
  })
})

describe('metricLabel', () => {
  it('names the metric, then its aggregate in lower case, then the unit', () => {
    expect(metricLabel('precip', AGGREGATE.total)).toBe('Precipitation total (in)')
    expect(metricLabel('temp', AGGREGATE.minimum)).toBe('Temperature min (°F)')
    expect(metricLabel('wind', AGGREGATE.average)).toBe('Wind avg (mph)')
  })

  it('omits the parentheses for a metric with no unit', () => {
    expect(metricLabel('aqi', AGGREGATE.average)).toBe('AQI avg')
    expect(metricLabel('aqi')).toBe('AQI')
  })

  it('is the noun and the unit where there is no aggregate', () => {
    expect(metricLabel('temp')).toBe('Temperature (°F)')
  })

  it('takes an overriding unit for the columns reporting a rate', () => {
    expect(metricLabel('precip', AGGREGATE.average, 'in/hr')).toBe(
      'Precipitation avg (in/hr)',
    )
    expect(metricLabel('precip', undefined, 'in/hr')).toBe('Precipitation (in/hr)')
  })
})

// #395: one rainfall figure, one string, on every surface that prints it.
//
// The chart's tooltip spelled three digits and the table's rate cells spelled
// four, so a reader hovering an hour and reading the cell beside it got the
// same quantity at two lengths. Neither count was pinned, so neither was a
// decision. Three now is (TJ, 2026-09-15).
describe('precipitation formatting', () => {
  // The value the change is measured by: four digits made it 0.0125, three
  // make it 0.013.
  const RATE = 0.0125
  const rateCol = COLUMNS.find((c) => c.key === 'precip_avg_in_hr')!
  const totalCol = COLUMNS.find((c) => c.key === 'precip_total_in')!

  it('gives the table, the file and the chart one string for one value', () => {
    const onScreen = rateCol.format!(RATE)
    // What the export writes, derived the way resultsCsv.ts derives it: the
    // csv projection where a column has one, the display formatter otherwise.
    const inTheFile = (rateCol.csv ?? rateCol.format!)(RATE)
    const inTheTooltip = formatMetricValue(RATE, 'precip')

    expect(onScreen).toBe('0.013')
    expect(inTheFile).toBe(onScreen)
    expect(inTheTooltip).toBe(onScreen)
  })

  // The total and the rate are two quantities, and the digit count is the one
  // thing they share. A column of totals and a column of rates read side by
  // side, so a difference here is the same defect at one remove.
  it('prints a window total to the same digits as an hourly rate', () => {
    expect(totalCol.format!(RATE)).toBe(formatPrecipRate(RATE))
    expect(formatPrecipTotal(RATE)).toBe(formatPrecipRate(RATE))
  })

  // JS toFixed, not the round-half-even the aggregation uses: this rounds a
  // number the backend already rounded, and the two are separate matters.
  it('rounds a half up, the way toFixed does', () => {
    expect(formatPrecipRate(0.0005)).toBe('0.001')
  })

  // A zero is a reading rather than a gap, and it is the commonest value in
  // the minimum column: it has to carry its digits like any other.
  it('pads a zero out to the full width', () => {
    expect(formatPrecipRate(0)).toBe('0.000')
    expect(formatPrecipTotal(0)).toBe('0.000')
  })
})

// Every surface that composes a rainfall figure out of this module. The names
// these files print are held by an ESLint rule (#379); the digits are held by
// the guard below (#395), which reads the files as text.
const CONSUMERS: [string, string][] = [
  ['App.tsx', appSource],
  ['ControlPanel.tsx', controlPanelSource],
  // The panel's sections and the sentences under its button, which were one
  // file with it until the panel was split.
  ['DestinationsSection.tsx', destinationsSource],
  ['ForecastSection.tsx', forecastSectionSource],
  ['MetricsTable.tsx', metricsTableSource],
  ['PanelFooter.tsx', panelFooterSource],
  ['panelMessages.ts', panelMessagesSource],
  ['ResultsTable.tsx', resultsTableSource],
  // The table's body rows, and what each of their cells says.
  ['ResultsTableRow.tsx', resultsTableRowSource],
  ['resultsCells.ts', resultsCellsSource],
  // The table's header row, which draws every column's label.
  ['ResultsTableHeader.tsx', resultsTableHeaderSource],
  ['TimeSeriesChart.tsx', timeSeriesChartSource],
  ['TimelineTransport.tsx', timelineTransportSource],
  // The legend box, whose metric key names the ranked metric.
  ['MapLegend.tsx', mapLegendSource],
  // The map column, whose forecast player names the ranked metric.
  ['MapStage.tsx', mapStageSource],
  // The results bar, whose title names the ranked metric.
  ['ResultsBar.tsx', resultsBarSource],
  ['chartData.ts', chartDataSource],
  ['colors.ts', colorsSource],
  ['destinationCard.ts', destinationCardSource],
  // The popup's derivation, which composes a group's heading from the
  // vocabulary the way the columns compose a header (#370).
  ['popupRows.ts', popupRowsSource],
  // The seventh surface: a downloaded file is read in a spreadsheet, where
  // nothing around it says which app wrote the header.
  ['resultsCsv.ts', resultsCsvSource],
  ['tableColumns.ts', tableColumnsSource],
  // The one file that writes a whole SENTENCE about a metric (#295), which
  // is the same duty: it composes the noun from the vocabulary rather than
  // spelling it, so a renamed metric renames its own note.
  ['freezingLevel.ts', freezingLevelSource],
]

// The point of the module: a surface must compose its names from here rather
// than writing its own. Nothing in the type system enforces that — a string
// literal in JSX type-checks fine — so the guard reads the sources as text.
//
// Capitalisation is what keeps this from firing on code: field identifiers
// (`precip_total_in`, `tempAvgF`, `Math.min`) are lowercase or camel, and the
// abbreviations only ever appeared in display copy with a leading capital.
// A surface composes a rainfall figure from metrics.ts instead of
// picking a precision at the call site. Nothing in the type system can say
// this — `toFixed` is a method on every number — so it is read off the sources.
//
// Per line, because that is the shape both offending sites had: a column
// definition is one line, and the chart's branch is one line. The two halves
// have to meet on a line for the pattern to fire, which is what keeps it off
// prose that mentions one of them: the guard is about code that formats a
// rainfall number, not about a comment that names the method.
describe('no surface picks its own precipitation precision', () => {
  const OWN_PRECISION = /^.*precip.*\.toFixed\(.*$/im

  // Every assertion below is "this pattern found nothing", which an empty
  // string satisfies, so check the sources arrived before trusting them.
  it('reads every consumer it claims to lint', () => {
    for (const [name, source] of CONSUMERS) {
      expect(source.length, `${name} loaded empty`).toBeGreaterThan(500)
    }
    expect(CONSUMERS.map(([name]) => name)).toContain('App.tsx')
  })

  for (const [name, source] of CONSUMERS) {
    it(`leaves the digit count to metrics.ts in ${name}`, () => {
      expect(source.match(OWN_PRECISION), `${name} sets its own precision`).toBeNull()
    })
  }

  // The guard's own proof: it fires on the two lines it was written for, in
  // the shape they were in before #395. Without this the pattern could be
  // wrong in a way that makes every assertion above vacuously true.
  it('fires on the shapes it was written for', () => {
    const table = `  { key: 'precip_avg_in_hr', format: (v) => Number(v).toFixed(4) },`
    const chart = `  if (metric === 'precip') return v.toFixed(3)`
    expect(table).toMatch(OWN_PRECISION)
    expect(chart).toMatch(OWN_PRECISION)
  })
})
