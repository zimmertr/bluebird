import { describe, it, expect } from 'vitest'
import { popupGrid, popupGroups, popupIdentity } from './popupRows'
import {
  COLUMNS,
  MODEL_COL,
  SOURCE_COL,
  WILDFIRE_COL,
  CLOSURE_COL,
  displayedColumns,
  visibleColumns,
  withScoreColumn,
} from '../tableColumns'
import { AGGREGATE, FAMILY_KEYS, NOUN, RANKED_FAMILIES, UNIT } from '../../metrics'
import type { DestinationResult } from '../../types'
import { resultRow } from '../../testSupport/fixtures'
import { cellTint } from '../results/resultsCells'

// Every aggregate differs, so a test can tell which column a value came from.
const row = resultRow({
  osm_id: 'node/1',
  latitude: 46.851731,
  longitude: -121.760395,
  elevation_ft: 14406,
  precip_total_in: 0.123,
  precip_avg_in_hr: 0.0041,
  precip_min_in_hr: 0.0,
  precip_max_in_hr: 0.0092,
  temp_min_f: 21.4,
  temp_max_f: 38.9,
  temp_avg_f: 30.1,
  wind_min_mph: 3.2,
  wind_max_mph: 41.8,
  wind_avg_mph: 18.5,
  freeze_min_ft: 9843,
  freeze_max_ft: 12100,
  freeze_avg_ft: 10800,
  aqi_avg: 42,
  aqi_min: 18,
  aqi_max: 91,
})

const labelsOf = (cols: readonly { label: string }[]) => cols.map((c) => c.label)

describe('popupGroups over a date range', () => {
  const cols = displayedColumns(false, 'precip_total_in')

  // The score and its best window stand in the table beside the name, and in
  // the card's own score section, never in its grid of families (record 0367).
  it('leaves the score and its best window out of the grid', () => {
    const groups = popupGroups(row, withScoreColumn(cols, true))
    expect(groups.map((g) => g.label)).toEqual(popupGroups(row, cols).map((g) => g.label))
  })

  // The card says what a place is and never how it got here (record 0494):
  // the table's columns reach the card with Source among them.
  it('leaves the Source column out of the grid', () => {
    const groups = popupGroups(row, [...cols, SOURCE_COL])
    expect(groups.map((g) => g.label)).toEqual(popupGroups(row, cols).map((g) => g.label))
  })

  it('groups a family under one heading with its shared unit', () => {
    const groups = popupGroups(row, cols)
    const temp = groups.find((g) => g.label.startsWith(NOUN.temp))!
    expect(temp.label).toBe(`${NOUN.temp} (${UNIT.temp})`)
    expect(temp.single).toBe(false)
    expect(temp.values.map((v) => v.aggregate)).toEqual([
      AGGREGATE.average,
      AGGREGATE.minimum,
      AGGREGATE.maximum,
    ])
    // The unit is on the heading, so no value repeats it.
    expect(temp.values.map((v) => v.text)).toEqual(['30.1', '21.4', '38.9'])
  })

  it('drops the unit from an AQI heading, which has none', () => {
    const groups = popupGroups(row, cols)
    const aqi = groups.find((g) => g.label.startsWith(NOUN.aqi))!
    expect(aqi.label).toBe(NOUN.aqi)
    expect(aqi.values.map((v) => v.text)).toEqual(['42', '18', '91'])
  })

  // Precipitation's columns do not share a unit: the window total is inches
  // and the other three are a rate. The label names the rate and the total
  // stands in the Total column with no unit, which a reader takes from the
  // column (TJ, 2026-10-08).
  it('names the rate on a family whose total is in a unit of its own', () => {
    const groups = popupGroups(row, cols)
    const precip = groups.find((g) => g.label.startsWith(NOUN.precip))!
    expect(precip.label).toBe(`${NOUN.precip} (in/hr)`)
    expect(precip.values.map((v) => [v.text, v.unit])).toEqual([
      ['0.004', null],
      ['0.000', null],
      ['0.009', null],
      ['0.123', null],
    ])
    // A family that shares one leaves it to the heading.
    const temp = groups.find((g) => g.label.startsWith(NOUN.temp))!
    expect(temp.values.every((v) => v.unit === null)).toBe(true)
  })

  // A fact about the place rather than a forecast, so it moved to the line
  // under the name (TJ, 2026-10-08).
  it('leaves the elevation out of the grid', () => {
    const groups = popupGroups(row, cols)
    expect(groups.some((g) => g.label.startsWith('Elevation'))).toBe(false)
  })

  it('links every value the table links, at the same layer', () => {
    const groups = popupGroups(row, cols, { modelId: 'gfs_seamless' })
    const precip = groups.find((g) => g.label.startsWith(NOUN.precip))!
    for (const v of precip.values) expect(v.href).toContain('rain')
  })
})

describe('popupGroups over a Current lookup', () => {
  const cols = displayedColumns(true, 'precip_total_in')

  // The whole of the bug this file was written for: a one-hour window makes
  // every aggregate the same number, so the table collapses each family to one
  // column and drops the aggregate word. The popup used to print "total",
  // "avg", "min" and "max" over four copies of one value.
  it('shows one value per family, with no aggregate word', () => {
    const groups = popupGroups(row, cols)
    for (const g of groups) {
      expect(g.single).toBe(true)
      expect(g.values).toHaveLength(1)
      expect(g.values[0].aggregate).toBeNull()
    }
    expect(labelsOf(groups.map((g) => ({ label: g.label })))).toEqual([
      NOUN.aqi,
      `${NOUN.cloud_deck} (${UNIT.cloud_deck})`,
      `${NOUN.freeze} (${UNIT.freeze})`,
      `${NOUN.precip} (in/hr)`,
      // One day's depth, which an hour reads as one number (#849).
      `${NOUN.snow_depth} (${UNIT.snow_depth})`,
      // An hour of new snow is a rate, as an hour of rain is (#678).
      `${NOUN.snowfall} (in/hr)`,
      `${NOUN.temp} (${UNIT.temp})`,
      `${NOUN.wind} (${UNIT.wind})`,
    ])
  })
})

describe('popupGroups follows the table', () => {
  // Which families show follows the table; their order does not. A to Z,
  // whatever the ranking (TJ, 2026-10-08).
  it('orders the families alphabetically rather than by the ranking', () => {
    const groups = popupGroups(row, displayedColumns(false, 'wind_max_mph'))
    const labels = groups.map((g) => g.label)
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })))
    expect(labels[0]).toBe(NOUN.aqi)
  })

  it('drops a value the Columns picker hides', () => {
    const visible = new Set(
      COLUMNS.map((c) => c.key as string).filter((k) => k !== 'temp_min_f'),
    )
    const groups = popupGroups(row, visibleColumns(false, 'precip_total_in', visible))
    const temp = groups.find((g) => g.label.startsWith(NOUN.temp))!
    expect(temp.values.map((v) => v.aggregate)).toEqual([AGGREGATE.average, AGGREGATE.maximum])
  })

  it('drops a family whose every column is hidden', () => {
    const visible = new Set(
      COLUMNS.map((c) => c.key as string).filter((k) => !k.startsWith('aqi')),
    )
    const groups = popupGroups(row, visibleColumns(false, 'precip_total_in', visible))
    expect(groups.some((g) => g.label.startsWith(NOUN.aqi))).toBe(false)
  })

  // A family narrowed to one aggregate keeps that column's own header, which
  // already names the metric, the aggregate and the unit.
  it('reads a single surviving aggregate as its own column header', () => {
    const visible = new Set(
      COLUMNS.map((c) => c.key as string).filter(
        (k) => !k.startsWith('temp') || k === 'temp_max_f',
      ),
    )
    const groups = popupGroups(row, visibleColumns(false, 'precip_total_in', visible))
    const temp = groups.find((g) => g.label.startsWith(NOUN.temp))!
    expect(temp.single).toBe(true)
    expect(temp.label).toBe(`${NOUN.temp} ${AGGREGATE.maximum.toLowerCase()} (${UNIT.temp})`)
  })

  // #457: the heading is the bare noun and the shared unit, with nothing else
  // inside the noun phrase.
  it('heads a group with the bare noun and unit', () => {
    const groups = popupGroups(row, displayedColumns(false, 'precip_total_in'))
    const wind = groups.find((g) => g.label.startsWith(NOUN.wind))!
    expect(wind.label).toBe(`${NOUN.wind} (${UNIT.wind})`)
  })

  // The two flags are the popup's amber banners, not measurements among the
  // metrics, and the model rides above the rule beside the type.
  it('never groups the wildfire, closure or model columns', () => {
    const cols = [...displayedColumns(false, 'precip_total_in'), WILDFIRE_COL, CLOSURE_COL, MODEL_COL]
    const groups = popupGroups(row, cols)
    expect(groups.some((g) => g.label === WILDFIRE_COL.label)).toBe(false)
    expect(groups.some((g) => g.label === CLOSURE_COL.label)).toBe(false)
    expect(groups.some((g) => g.label === MODEL_COL.label)).toBe(false)
  })
})

describe('popupGroups missing values', () => {
  // A null never reaches a formatter: Number(null).toFixed(1) is "0.0", which
  // is a reading the forecast never gave.
  it('draws a missing AQI as the dash the table draws', () => {
    const bare = { ...row, aqi_avg: null, aqi_min: null, aqi_max: null } as DestinationResult
    const groups = popupGroups(bare, displayedColumns(false, 'precip_total_in'))
    const aqi = groups.find((g) => g.label.startsWith(NOUN.aqi))!
    expect(aqi.values.map((v) => v.text)).toEqual(['—', '—', '—'])
  })

  // A model that publishes no freezing level is a different statement from a
  // missing hour, and it keeps the table's N/A mark. It carries no link: there
  // is nothing for Windy to show.
  it('marks an unpublished freezing level N/A and unlinked', () => {
    const bare = {
      ...row,
      freeze_min_ft: null,
      freeze_max_ft: null,
      freeze_avg_ft: null,
    } as DestinationResult
    const groups = popupGroups(bare, displayedColumns(false, 'precip_total_in'))
    const freeze = groups.find((g) => g.label.startsWith(NOUN.freeze))!
    expect(freeze.values.map((v) => v.text)).toEqual(['N/A', 'N/A', 'N/A'])
    expect(freeze.values.every((v) => v.href === null)).toBe(true)
  })
})

describe('popupIdentity', () => {
  it('title-cases the type the way the table column does', () => {
    const id = popupIdentity(row, displayedColumns(false, 'precip_total_in'))
    expect(id.type).toBe('Peak')
  })

  it('names no model while one model answered every row', () => {
    const id = popupIdentity(row, displayedColumns(false, 'precip_total_in'), 'GFS Seamless')
    expect(id.model).toBeNull()
  })

  it('names the row’s own model while a comparison is up', () => {
    const compared = { ...row, modelId: 'ecmwf_ifs025', modelLabel: 'ECMWF' } as DestinationResult
    const cols = [...displayedColumns(false, 'precip_total_in'), MODEL_COL]
    expect(popupIdentity(compared, cols).model).toBe('ECMWF')
  })

  // The elevation sits on the type's line as `14,406 ft` (TJ, 2026-10-08).
  it('gives the elevation with its unit, when the place has one', () => {
    const cols = displayedColumns(false, 'precip_total_in')
    expect(popupIdentity(row, cols).elevation).toBe('14,406 ft')
    expect(popupIdentity({ ...row, elevation_ft: null }, cols).elevation).toBeNull()
  })

  it('gives no elevation when the reader hid the column', () => {
    const cols = displayedColumns(false, 'precip_total_in').filter((c) => c.key !== 'elevation_ft')
    expect(popupIdentity(row, cols).elevation).toBeNull()
  })
})


// TJ's standing expectation for this surface: add a ranking metric to Bluebird
// Forecast and it appears in a marker's popup too, with nothing here edited
// (2026-09-14). The popup walks the results table's columns and buckets them by
// `familyOf`, so that holds by construction — these fail if it ever stops.
describe('a new metric family reaches the popup on its own', () => {
  it('gives every family a group over a date range', () => {
    const groups = popupGroups(row, displayedColumns(false, 'precip_total_in'))
    const metricGroups = groups.filter((g) => !g.label.startsWith('Elevation'))
    // Derived from the vocabulary, never from a list written in this file.
    expect(metricGroups).toHaveLength(RANKED_FAMILIES.length)
    for (const family of RANKED_FAMILIES) {
      expect(
        metricGroups.some((g) => g.label.startsWith(NOUN[family])),
        `no popup group for ${family}`,
      ).toBe(true)
    }
  })

  it('shows every rankable aggregate a family has', () => {
    const cols = displayedColumns(false, 'precip_total_in')
    const groups = popupGroups(row, cols)
    for (const family of RANKED_FAMILIES) {
      const group = groups.find((g) => g.label.startsWith(NOUN[family]))!
      expect(group.values, `wrong count for ${family}`).toHaveLength(
        FAMILY_KEYS[family].length,
      )
    }
    // And nothing the table shows is left out: every metric column on screen
    // has exactly one value on the card.
    const shown = cols.filter((c) => !['name', 'type', 'elevation_ft'].includes(c.key as string))
    const values = groups.filter((g) => !g.label.startsWith('Elevation')).flatMap((g) => g.values)
    expect(values).toHaveLength(shown.length)
  })

  it('gives every family exactly one value over a Current lookup', () => {
    const groups = popupGroups(row, displayedColumns(true, 'precip_total_in'))
    const metricGroups = groups.filter((g) => !g.label.startsWith('Elevation'))
    expect(metricGroups).toHaveLength(RANKED_FAMILIES.length)
    for (const g of metricGroups) expect(g.values).toHaveLength(1)
  })

  // Every group heading is composed from the vocabulary, so renaming a metric
  // or its unit in metrics.ts renames it here with no edit to the popup.
  it('composes every heading from the metric vocabulary', () => {
    const groups = popupGroups(row, displayedColumns(false, 'precip_total_in'))
    for (const g of groups.filter((x) => !x.label.startsWith('Elevation'))) {
      const family = RANKED_FAMILIES.find((f) => g.label.startsWith(NOUN[f]))!
      const unit = UNIT[family]
      // The noun with its shared unit, or, where a window total is in the
      // unit and the other columns are a rate (precipitation, snowfall), the
      // noun with the rate.
      expect([NOUN[family], `${NOUN[family]} (${unit})`, `${NOUN[family]} (${unit}/hr)`]).toContain(g.label)
    }
  })

  // A new family takes its alphabetical place, whatever the report ranks by.
  it('keeps one order whichever family the report is ranked by', () => {
    const orders = RANKED_FAMILIES.map((family) =>
      popupGroups(row, displayedColumns(false, FAMILY_KEYS[family][0])).map((g) => g.label),
    )
    for (const order of orders) expect(order).toEqual(orders[0])
  })
})

// TJ, 2026-10-08: the popup is a grid at every width, a row per family and a
// column per aggregate, with the aggregate words said once.
describe('popupGrid', () => {
  const cols = displayedColumns(false, 'precip_total_in')

  // In the table's order, Avg first by default, the total last (record 0257).
  it('heads the columns in the table\'s order, the total last', () => {
    const grid = popupGrid(popupGroups(row, cols))
    expect(grid.columns).toEqual([AGGREGATE.average, AGGREGATE.minimum, AGGREGATE.maximum, AGGREGATE.total])
    // AQI's own columns lead with Avg; its cells follow the grid's order.
    const aqi = grid.rows.find((r) => r.label === NOUN.aqi)!
    expect(aqi.kind).toBe('aggregates')
    if (aqi.kind !== 'aggregates') return
    // A family with no total leaves the Total column empty.
    expect(aqi.cells.map((c) => c?.text ?? null)).toEqual(['42', '18', '91', null])
  })

  // One line for a family with a window total, the total last (TJ,
  // 2026-10-08), rather than a total line with the rates under it.
  it('puts a window total in the last column of its family’s line', () => {
    const grid = popupGrid(popupGroups(row, cols))
    const precip = grid.rows.filter((r) => r.label.startsWith(NOUN.precip))
    expect(precip).toHaveLength(1)
    expect(precip[0]).toMatchObject({ kind: 'aggregates', label: `${NOUN.precip} (in/hr)` })
    if (precip[0].kind !== 'aggregates') return
    expect(precip[0].cells.map((c) => c?.text)).toEqual(['0.004', '0.000', '0.009', '0.123'])
  })

  it('has no elevation line', () => {
    const grid = popupGrid(popupGroups(row, cols))
    expect(grid.rows.some((r) => r.label.startsWith('Elevation'))).toBe(false)
  })

  it('heads no columns over a Current lookup, where each family is one number', () => {
    const grid = popupGrid(popupGroups(row, displayedColumns(true, 'precip_total_in')))
    expect(grid.columns).toEqual([])
    expect(grid.rows.every((r) => r.kind === 'value')).toBe(true)
  })

  it('drops a column the reader hid everywhere, and leaves a hole where one family hid it', () => {
    const noAvg = cols.filter((c) => !(c.key as string).includes('avg'))
    expect(popupGrid(popupGroups(row, noAvg)).columns).toEqual([
      AGGREGATE.minimum,
      AGGREGATE.maximum,
      AGGREGATE.total,
    ])
    const noTempMax = cols.filter((c) => c.key !== 'temp_max_f')
    const temp = popupGrid(popupGroups(row, noTempMax)).rows.find((r) => r.label.startsWith(NOUN.temp))!
    if (temp.kind !== 'aggregates') throw new Error('temperature is a grid row')
    expect(temp.cells.map((c) => c?.text ?? null)).toEqual(['30.1', '21.4', null, null])
  })

  // The two edges of the cloud deck's walk print as bounds through the
  // column's own formatter, so the popup says what the table says (TJ,
  // 2026-10-08).
  it('prints the edges of the cloud deck as bounds', () => {
    const edges = { ...row, cloud_deck_min_ft: 364, cloud_deck_max_ft: 30066, cloud_deck_avg_ft: 11850 }
    const deck = popupGrid(popupGroups(edges, cols)).rows.find((r) => r.label.startsWith(NOUN.cloud_deck))!
    if (deck.kind !== 'aggregates') throw new Error('the cloud deck is a grid row')
    expect(deck.cells.map((c) => c?.text ?? null)).toEqual(['11,850', '≤364', '≥30,000', null])
  })

  // Three bounds side by side are wider than the card, so a deck that held at
  // one edge all window says it once, across the columns.
  it('prints a bound held all window once', () => {
    for (const [ft, text] of [[30066, '≥30,000'], [364, '≤364']] as const) {
      const held = { ...row, cloud_deck_min_ft: ft, cloud_deck_max_ft: ft, cloud_deck_avg_ft: ft }
      const deck = popupGrid(popupGroups(held, cols)).rows.find((r) => r.label.startsWith(NOUN.cloud_deck))!
      if (deck.kind !== 'value') throw new Error('a held bound is one value')
      expect(deck.cell.text).toBe(text)
    }
  })

  // Only a bound collapses: three equal heights are three readings, and a
  // calm hour's equal numbers keep their columns like any other row.
  it('keeps three equal heights in their columns', () => {
    const flat = { ...row, cloud_deck_min_ft: 8000, cloud_deck_max_ft: 8000, cloud_deck_avg_ft: 8000 }
    const deck = popupGrid(popupGroups(flat, cols)).rows.find((r) => r.label.startsWith(NOUN.cloud_deck))!
    if (deck.kind !== 'aggregates') throw new Error('equal heights stay a grid row')
    expect(deck.cells.map((c) => c?.text ?? null)).toEqual(['8,000', '8,000', '8,000', null])
  })

  // The card marks the number the report ranks by (TJ, 2026-10-08), so it
  // says why its destination stands where it does.
  it('marks the number the report ranks by, and no other', () => {
    const grid = popupGrid(popupGroups(row, cols, { rankedBy: 'wind_max_mph' }))
    const ranked = grid.rows.flatMap((r) => (r.kind === 'aggregates' ? r.cells : [r.cell])).filter((c) => c?.ranked)
    expect(ranked.map((c) => c!.text)).toEqual(['41.8'])
  })

  it('marks nothing without a ranking', () => {
    const grid = popupGrid(popupGroups(row, cols))
    expect(grid.rows.flatMap((r) => (r.kind === 'aggregates' ? r.cells : [r.cell])).some((c) => c?.ranked)).toBe(false)
  })

  // A held bound says the three numbers once, so the one cell carries the
  // mark whichever of the three the ranking read.
  it('keeps the mark on a bound held all window', () => {
    const held = { ...row, cloud_deck_min_ft: 30066, cloud_deck_max_ft: 30066, cloud_deck_avg_ft: 30066 }
    for (const rankedBy of ['cloud_deck_min_ft', 'cloud_deck_max_ft', 'cloud_deck_avg_ft'] as const) {
      const deck = popupGrid(popupGroups(held, cols, { rankedBy })).rows.find((r) => r.label.startsWith(NOUN.cloud_deck))!
      if (deck.kind !== 'value') throw new Error('a held bound is one value')
      expect(deck.cell.ranked).toBe(true)
    }
  })

  // Over a Current lookup each family is one number, and the ranked family's
  // is the one marked.
  it('marks a Current lookup’s ranked family', () => {
    // The table collapses the family to its Avg column, which is not the
    // ranked key, and the one number still carries the mark.
    const point = displayedColumns(true, 'temp_max_f')
    expect(point.some((c) => c.key === 'temp_max_f')).toBe(false)
    const grid = popupGrid(popupGroups(row, point, { rankedBy: 'temp_max_f' }))
    const marked = grid.rows.filter((r) => r.kind === 'value' && r.cell.ranked)
    expect(marked.map((r) => r.label.startsWith(NOUN.temp))).toEqual([true])
  })
})

// The ranked family wears the results table's colours (#740): each number is
// scored by `cellTint`, the table's own, on its own column's scale, and
// every other family stays plain.
describe('popupGroups colours the ranked family', () => {
  // A wet hour: heavy on the hourly scale, light as a window's whole total.
  const wet = { ...row, precip_max_in_hr: 0.3 }
  const tintOf = (key: string, pointSample: boolean) =>
    cellTint(key, wet[key as keyof DestinationResult], new Set(FAMILY_KEYS.precip), pointSample)!
  it('tints every number in the ranked family, and only those', () => {
    const groups = popupGroups(row, displayedColumns(false, 'precip_total_in'), { rankedBy: 'precip_total_in' })
    for (const g of groups) {
      const ranked = g.label.startsWith(NOUN.precip)
      for (const v of g.values) expect(v.tint !== null, `${g.label} ${v.aggregate}`).toBe(ranked)
    }
  })

  it('scores a one-hour window on the window scale, as the table does', () => {
    const groups = (pointSample: boolean) =>
      popupGroups(wet, displayedColumns(false, 'precip_total_in'), { rankedBy: 'precip_total_in', pointSample })
    const max = (pointSample: boolean) =>
      groups(pointSample)
        .find((g) => g.label.startsWith(NOUN.precip))!
        .values.find((v) => v.aggregate === AGGREGATE.maximum)!.tint
    expect(max(false)).toEqual(tintOf('precip_max_in_hr', false))
    expect(max(true)).toEqual(tintOf('precip_max_in_hr', true))
    expect(max(true)).not.toEqual(max(false))
  })
})

// The card warns of unhealthy air on the number the table warns on (#1134).
describe('the air warning on a card', () => {
  const cols = displayedColumns(false, 'wind_avg_mph')
  const aqiOf = (groups: ReturnType<typeof popupGroups>) => groups.find((g) => g.label.startsWith(NOUN.aqi))!

  it('marks the worst hour over 150, on Max alone', () => {
    const warned = aqiOf(popupGroups(resultRow({ aqi_avg: 120, aqi_min: 80, aqi_max: 162 }), cols))
    expect(warned.values.map((v) => [v.aggregate, v.warned])).toEqual([
      [AGGREGATE.average, null],
      [AGGREGATE.minimum, null],
      [AGGREGATE.maximum, 'Unhealthy'],
    ])
    const grid = popupGrid(popupGroups(resultRow({ aqi_avg: 120, aqi_min: 80, aqi_max: 162 }), cols))
    const line = grid.rows.find((r) => r.label === NOUN.aqi)!
    expect(line.kind === 'aggregates' && line.cells.map((c) => c?.warned ?? null)).toEqual(
      grid.columns.map((a) => (a === AGGREGATE.maximum ? 'Unhealthy' : null)),
    )
  })

  it('marks nothing at 150, and nothing where there is no AQI', () => {
    for (const aqi_max of [150, null]) {
      const group = aqiOf(popupGroups(resultRow({ aqi_avg: aqi_max, aqi_min: aqi_max, aqi_max }), cols))
      expect(group.values.every((v) => !v.warned)).toBe(true)
    }
  })

  // A reader who hides Max gets no triangle on another AQI number.
  it('marks no other column once Max is hidden', () => {
    const hidden = cols.filter((c) => c.key !== 'aqi_max')
    const group = aqiOf(popupGroups(resultRow({ aqi_avg: 160, aqi_min: 155, aqi_max: 162 }), hidden))
    expect(group.values.every((v) => !v.warned)).toBe(true)
  })

  it("marks the one AQI number of a single hour's card", () => {
    const point = displayedColumns(true, 'wind_avg_mph')
    const group = aqiOf(popupGroups(resultRow({ aqi_avg: 201, aqi_min: 201, aqi_max: 201 }), point, { pointSample: true }))
    expect(group.values.map((v) => v.warned)).toEqual(['Very unhealthy'])
  })
})
