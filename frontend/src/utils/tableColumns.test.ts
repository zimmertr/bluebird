import { describe, it, expect } from 'vitest'
import { resultRow } from '../testSupport/fixtures'
import {
  columnFamily,
  groupEdges,
  headerGroups,
  moveGroup,
  stepGroup,
  stepTarget,
  subHeaderCol,
  CLOSURE_KEY,
  COLUMNS,
  HAZARDS_COL,
  HAZARDS_KEY,
  linkSortKey,
  orderWithHazards,
  withHazardsKey,
  MODEL_KEY,
  isSortKey,
  applyColumnOrder,
  moveColumn,
  stepColumn,
  WILDFIRE_KEY,
  displayedColumns,
  pointModeColumns,
  orderColumns,
  visibleColumns,
  withModelColumn,
  heightDependentKey,
  TERRAIN_HEIGHT_MARK,
  TERRAIN_HEIGHT_NOTE,
  readAtTerrainHeight,
  isNumberColumn,
  headerLines,
  stickOffsets,
  ELEVATION_COL,
  MODEL_COL,
  SCORE_COL,
  SOURCE_COL,
  SOURCE_KEY,
  TYPE_COL,
  fileWithSource,
  orderWithSource,
  typeAndSourceLast,
} from './tableColumns'
import { FAMILY_KEYS, RANKED_FAMILIES, familyOf, NOUN } from '../metrics'
import { UNAVAILABLE } from './unavailableCell'
import { SortBy } from '../types'

// The identity columns, which describe the destination rather than its
// weather and so have no weather layer to open.
const LEAD = new Set(['name', 'type', 'elevation_ft'])

// The real column set, not a copy of its keys. The list used to be declared in
// ResultsTable and restated here, which meant this suite could pass against a
// table that had gained or lost a column. It is a module export now (the CSV
// export writes the same columns), so the fixture can be the thing itself.
const KEYS = COLUMNS.map((c) => c.key)
// Each family's columns, in the order the canonical list holds the families:
// the panel's, alphabetical by noun (record 0222), and inside each family
// Avg, Min, Max, then a Total (record 0395).
const AQI_KEYS = ['aqi_avg', 'aqi_min', 'aqi_max']
// The cloud deck's three columns (#670).
const CLOUD_KEYS = ['cloud_deck_avg_ft', 'cloud_deck_min_ft', 'cloud_deck_max_ft']
const FREEZE_KEYS = ['freeze_avg_ft', 'freeze_min_ft', 'freeze_max_ft']
const PRECIP_KEYS = ['precip_avg_in_hr', 'precip_min_in_hr', 'precip_max_in_hr', 'precip_total_in']
// Snowfall's four (#678), in precipitation's shape.
const SNOWFALL_KEYS = ['snowfall_avg_in_hr', 'snowfall_min_in_hr', 'snowfall_max_in_hr', 'snowfall_total_in'] as const
// Snow depth's three (#849), in temperature's shape.
const SNOW_DEPTH_KEYS = ['snow_depth_avg_in', 'snow_depth_min_in', 'snow_depth_max_in'] as const
const TEMP_KEYS = ['temp_avg_f', 'temp_min_f', 'temp_max_f']
const WIND_KEYS = ['wind_avg_mph', 'wind_min_mph', 'wind_max_mph']

const keys = (sortBy: SortBy) => orderColumns(COLUMNS, sortBy).map((c) => c.key)

const METRICS: SortBy[] = [
  'precip_total_in',
  'wind_avg_mph',
  'temp_avg_f',
  'freeze_min_ft',
  'snowfall_total_in',
  'snow_depth_max_in',
  'aqi_avg',
]

describe('COLUMNS', () => {
  it('leads with the identity columns and names every one of them', () => {
    expect(KEYS.slice(0, 3)).toEqual(['name', 'type', 'elevation_ft'])
    for (const col of COLUMNS) expect(col.label).not.toBe('')
  })

  // Only where a display formatter would be unparseable or would editorialize.
  // Type keeps OSM's own word, lower-case, because a caller re-importing the
  // file wants the value the API uses rather than the one the table
  // title-cases for reading. Elevation, the three freezing-level columns and
  // the three cloud-deck columns and the snow depth are grouped numbers, and a grouped number
  // puts a comma inside a comma-separated cell. Adding another means a file
  // cell changed shape.
  it('overrides the display formatter for exactly the columns that need it', () => {
    expect(COLUMNS.filter((c) => c.csv).map((c) => c.key)).toEqual(['type', 'elevation_ft', ...CLOUD_KEYS, ...FREEZE_KEYS, ...SNOW_DEPTH_KEYS])
  })

  // The header's two lines (record 0304): a metric's name over the unit it
  // declares, the Elevation and Wildfire columns' over theirs, and one line
  // for a column with no unit.
  it('splits a header into its name and its unit', () => {
    const col = (key: string) => COLUMNS.find((c) => c.key === key)!
    expect(headerLines(col('freeze_min_ft'))).toEqual({ name: `${NOUN.freeze} min`, unit: 'ft' })
    expect(headerLines(col('precip_avg_in_hr'))).toEqual({ name: `${NOUN.precip} avg`, unit: 'in/hr' })
    expect(headerLines(ELEVATION_COL)).toEqual({ name: 'Elevation', unit: 'ft' })
    expect(headerLines(HAZARDS_COL)).toEqual({ name: 'Hazards', unit: null })
    expect(headerLines(TYPE_COL)).toEqual({ name: 'Type', unit: null })
    expect(headerLines(COLUMNS[0])).toEqual({ name: 'Name', unit: null })
  })

  // A blank cell is how a spreadsheet spells "no value", which is the truth
  // for every metric but two: a freezing level is absent because the model
  // carries no such variable, and a snow depth because the destination is
  // outside the snow grid, and the file is read detached from the app that
  // could say so. A cloud deck joined them in record 0350, when its column
  // failed and the run landed without it. So the nine declare the mark the
  // screen uses and nothing else does.
  it('declares a file mark for exactly the columns that can be unavailable', () => {
    expect(COLUMNS.filter((c) => c.csvNull).map((c) => c.key)).toEqual([
      'cloud_deck_avg_ft',
      'cloud_deck_min_ft',
      'cloud_deck_max_ft',
      'freeze_avg_ft',
      'freeze_min_ft',
      'freeze_max_ft',
      ...SNOW_DEPTH_KEYS,
    ])
    for (const col of COLUMNS.filter((c) => c.csvNull)) {
      expect(col.csvNull).toBe(UNAVAILABLE)
    }
  })

  // Every metric column opens the same map at the same place, on the layer
  // that shows what the column measures. `deg0` is Windy's own id for the
  // zero-degree isotherm, which is the freezing level under another name.
  it('points every metric column at its own Windy layer', () => {
    const layers = new Map(COLUMNS.map((c) => [c.key, c.windyLayer]))
    expect(layers.get('freeze_min_ft')).toBe('deg0')
    expect(layers.get('freeze_max_ft')).toBe('deg0')
    expect(layers.get('freeze_avg_ft')).toBe('deg0')
    // Windy's new-snow accumulation, read off a live Windy tab on 2026-10-07
    // (#678): the token whose name Windy shows as "New snow".
    for (const key of SNOWFALL_KEYS) expect(layers.get(key)).toBe('snowAccu')
    for (const key of SNOW_DEPTH_KEYS) expect(layers.get(key)).toBe('snowcover')
    for (const col of COLUMNS) {
      if (LEAD.has(col.key as string)) continue
      expect(col.windyLayer, `${col.key} links to no layer`).toBeTruthy()
    }
  })
})

// The window-mode headers are composed from metrics.ts like every other
// family's, precipitation's shape on snowfall's noun (#678).
describe('the snowfall headers', () => {
  it('reads a total in inches and three rates in inches per hour', () => {
    const labels = new Map(COLUMNS.map((c) => [c.key, c.label]))
    expect(labels.get('snowfall_total_in')).toBe('Snowfall total (in)')
    expect(labels.get('snowfall_avg_in_hr')).toBe('Snowfall avg (in/hr)')
    expect(labels.get('snowfall_min_in_hr')).toBe('Snowfall min (in/hr)')
    expect(labels.get('snowfall_max_in_hr')).toBe('Snowfall max (in/hr)')
  })
})

describe('orderColumns', () => {
  it('keeps the canonical order when ranking by AQI (already first)', () => {
    expect(keys('aqi_avg')).toEqual(KEYS)
    expect(KEYS).toEqual([
      'name',
      'type',
      'elevation_ft',
      ...AQI_KEYS,
      ...CLOUD_KEYS,
      ...FREEZE_KEYS,
      ...PRECIP_KEYS,
      ...SNOW_DEPTH_KEYS,
      ...SNOWFALL_KEYS,
      ...TEMP_KEYS,
      ...WIND_KEYS,
    ])
  })

  it('moves the precipitation group right after the identity columns when ranking by it', () => {
    expect(keys('precip_total_in')).toEqual([
      'name',
      'type',
      'elevation_ft',
      ...PRECIP_KEYS,
      ...AQI_KEYS,
      ...CLOUD_KEYS,
      ...FREEZE_KEYS,
      ...SNOW_DEPTH_KEYS,
      ...SNOWFALL_KEYS,
      ...TEMP_KEYS,
      ...WIND_KEYS,
    ])
  })

  it('moves the temperature trio up, other groups keeping their relative order', () => {
    expect(keys('temp_avg_f')).toEqual([
      'name',
      'type',
      'elevation_ft',
      ...TEMP_KEYS,
      ...AQI_KEYS,
      ...CLOUD_KEYS,
      ...FREEZE_KEYS,
      ...PRECIP_KEYS,
      ...SNOW_DEPTH_KEYS,
      ...SNOWFALL_KEYS,
      ...WIND_KEYS,
    ])
  })

  // The column order is a reading order and has nothing to do with the color a
  // cell carries.
  it('moves the freezing-level trio up when ranking by it', () => {
    expect(keys('freeze_min_ft').slice(0, 6)).toEqual([
      'name',
      'type',
      'elevation_ft',
      'freeze_avg_ft',
      'freeze_min_ft',
      'freeze_max_ft',
    ])
    expect(keys('freeze_min_ft')).toHaveLength(KEYS.length)
  })

  it('always leads with the identity columns, for every metric', () => {
    for (const m of METRICS) {
      expect(keys(m).slice(0, 3)).toEqual(['name', 'type', 'elevation_ft'])
      expect(keys(m)).toHaveLength(KEYS.length)
    }
  })
})

// #586, record 0239: a phone's screen order. The desk's is the one above,
// unchanged, and the CSV always reads it.
describe('orderColumns, ranked first', () => {
  const phone = (sortBy: SortBy) => orderColumns(COLUMNS, sortBy, true).map((c) => c.key)

  it('stands the ranked group directly after Name, ahead of Type and Elevation', () => {
    expect(phone('precip_total_in')).toEqual([
      'name',
      ...PRECIP_KEYS,
      'type',
      'elevation_ft',
      ...AQI_KEYS,
      ...CLOUD_KEYS,
      ...FREEZE_KEYS,
      ...SNOW_DEPTH_KEYS,
      ...SNOWFALL_KEYS,
      ...TEMP_KEYS,
      ...WIND_KEYS,
    ])
  })

  it('puts Model after the ranked group and ahead of Type while comparing', () => {
    const cols = withModelColumn(orderColumns(COLUMNS, 'wind_avg_mph', true), true, 'wind_avg_mph').map((c) => c.key)
    expect(cols.slice(0, 7)).toEqual(['name', ...WIND_KEYS, MODEL_KEY, 'type', 'elevation_ft'])
  })

  it('collapses the same way in a point sample', () => {
    expect(orderColumns(pointModeColumns(COLUMNS), 'wind_avg_mph', true).map((c) => c.key)).toEqual([
      'name',
      'wind_avg_mph',
      'type',
      'elevation_ft',
      'aqi_avg',
      'cloud_deck_avg_ft',
      'freeze_avg_ft',
      'precip_avg_in_hr',
      'snow_depth_avg_in',
      'snowfall_avg_in_hr',
      'temp_avg_f',
    ])
  })

  it('reaches displayedColumns and visibleColumns, which default to the desk order', () => {
    expect(displayedColumns(false, 'temp_avg_f', true).map((c) => c.key)).toEqual(phone('temp_avg_f'))
    expect(displayedColumns(false, 'temp_avg_f').map((c) => c.key)).toEqual(keys('temp_avg_f'))
    expect(visibleColumns(false, 'temp_avg_f', new Set(['name', 'type']), true).map((c) => c.key)).toEqual([
      'name',
      ...TEMP_KEYS,
      'type',
    ])
  })

  // A stored order is a list of keys, so one dragged on either screen lays
  // over the other's base: named keys lead in the list's order.
  it('lays a phone-made order over the desk base and the reverse', () => {
    const phoneOrder = phone('precip_total_in')
    expect(applyColumnOrder(orderColumns(COLUMNS, 'precip_total_in'), phoneOrder).map((c) => c.key)).toEqual(phoneOrder)
    const deskOrder = keys('precip_total_in')
    expect(applyColumnOrder(orderColumns(COLUMNS, 'precip_total_in', true), deskOrder).map((c) => c.key)).toEqual(deskOrder)
  })
})

describe('pointModeColumns', () => {
  it('collapses each metric group to its single representative column', () => {
    expect(pointModeColumns(COLUMNS).map((c) => c.key)).toEqual([
      'name',
      'type',
      'elevation_ft',
      'aqi_avg',
      'cloud_deck_avg_ft',
      'freeze_avg_ft',
      'precip_avg_in_hr',
      // Collapsed onto its rate, as precipitation is (#678).
      'snow_depth_avg_in',
      'snowfall_avg_in_hr',
      'temp_avg_f',
      'wind_avg_mph',
    ])
  })

  it('drops the aggregate qualifier from the headers', () => {
    const labels = new Map(pointModeColumns(COLUMNS).map((c) => [c.key, c.label]))
    expect(labels.get('precip_avg_in_hr')).toBe('Precipitation (in/hr)')
    expect(labels.get('temp_avg_f')).toBe('Temperature (°F)')
    expect(labels.get('wind_avg_mph')).toBe('Wind (mph)')
    expect(labels.get('freeze_avg_ft')).toBe('Freezing level (ft)')
    expect(labels.get('snowfall_avg_in_hr')).toBe('Snowfall (in/hr)')
    expect(labels.get('aqi_avg')).toBe('AQI')
    expect(labels.get('cloud_deck_avg_ft')).toBe('Cloud deck (ft)')
    // No aggregate means no separator to hang one off.
    for (const label of labels.values()) expect(label).not.toContain('·')
    // Identity columns keep their labels untouched.
    expect(labels.get('name')).toBe('Name')
  })

  it('composes with orderColumns — the ranked metric still leads', () => {
    expect(orderColumns(pointModeColumns(COLUMNS), 'wind_avg_mph').map((c) => c.key)).toEqual([
      'name',
      'type',
      'elevation_ft',
      'wind_avg_mph',
      'aqi_avg',
      'cloud_deck_avg_ft',
      'freeze_avg_ft',
      'precip_avg_in_hr',
      'snow_depth_avg_in',
      'snowfall_avg_in_hr',
      'temp_avg_f',
    ])
  })
})

// The table and the CSV export both read this, and a file whose columns
// disagreed with the screen's would be a quiet bug rather than a visible one.
describe('displayedColumns', () => {
  it('is the point-sample collapse and the ranked-group lift, composed', () => {
    for (const m of METRICS) {
      expect(displayedColumns(false, m)).toEqual(orderColumns(COLUMNS, m))
      expect(displayedColumns(true, m)).toEqual(orderColumns(pointModeColumns(COLUMNS), m))
    }
  })

  // Measured rather than named: the collapse is keyed on the window covering one
  // hourly stamp, not on a mode, so "a day narrowed to one hour" collapses too.
  it('collapses a point sample and nothing else', () => {
    expect(displayedColumns(true, 'precip_total_in')).toHaveLength(11)
    expect(displayedColumns(false, 'precip_total_in')).toHaveLength(KEYS.length)
  })

  // #683: every analysis fetches the cloud column, so its three columns are
  // listed under every ranking, and a cloud ranking leads with them.
  it('lists the cloud columns under every ranking', () => {
    const keysOf = displayedColumns(false, 'precip_total_in').map((c) => c.key)
    expect(keysOf).toHaveLength(KEYS.length)
    for (const key of CLOUD_KEYS) expect(keysOf).toContain(key)
    const ranked = displayedColumns(false, 'cloud_deck_min_ft').map((c) => c.key)
    expect(ranked.slice(3, 6)).toEqual(CLOUD_KEYS)
  })
})

describe('visibleColumns', () => {
  it('returns all columns when visibleKeys is null (default)', () => {
    const all = displayedColumns(false, 'precip_total_in')
    const visible = visibleColumns(false, 'precip_total_in', null)
    expect(visible).toEqual(all)
  })

  it('filters to only visible keys, but force-shows the ranked group', () => {
    const keys = new Set(['name', 'elevation_ft', 'precip_total_in'])
    const visible = visibleColumns(false, 'precip_total_in', keys)
    // Ranked group includes all precip columns, so they all appear
    expect(visible.map((c) => c.key)).toEqual([
      'name',
      'elevation_ft',
      'precip_avg_in_hr',
      'precip_min_in_hr',
      'precip_max_in_hr',
      'precip_total_in',
    ])
  })

  it('always includes the ranked metric group even if not in visibleKeys', () => {
    const keys = new Set(['name', 'elevation_ft'])
    const visible = visibleColumns(false, 'precip_total_in', keys)
    expect(visible.map((c) => c.key)).toContain('precip_total_in')
    expect(visible.map((c) => c.key)).toContain('precip_avg_in_hr')
    expect(visible.map((c) => c.key)).toContain('precip_max_in_hr')
  })

  it('respects both visibility and force-shown constraints', () => {
    const keys = new Set(['name', 'temp_min_f'])
    const visible = visibleColumns(false, 'aqi_avg', keys)
    const visibleKeys = visible.map((c) => c.key)

    expect(visibleKeys).toContain('name')
    expect(visibleKeys).toContain('temp_min_f')
    // AQI is the ranked group, should be force-shown
    expect(visibleKeys).toContain('aqi_avg')
    expect(visibleKeys).toContain('aqi_max')
  })
})

// The wildfire column (#256): defined here so the table and the CSV share one
// header, appended by the caller once the fire check has answered rather than
// riding in COLUMNS, whose keys all index a DestinationResult.
describe('the metric order', () => {
  // One order on every surface: the panel's, alphabetical by noun (record 0222).
  it('lists the metric families in the panel\'s order', () => {
    const families = COLUMNS.filter((c) => c.unit !== undefined).map((c) => familyOf(c.key as string))
    expect([...new Set(families)]).toEqual([...RANKED_FAMILIES])
  })
})

describe('isNumberColumn', () => {
  // The columns the table stands at the cell's end (record 0222).
  it('holds the elevation and every metric, and no word column', () => {
    expect(isNumberColumn(ELEVATION_COL)).toBe(true)
    const metricKeys = new Set<string>(Object.values(FAMILY_KEYS).flat())
    for (const col of COLUMNS.filter((c) => metricKeys.has(c.key as string))) {
      expect(isNumberColumn(col), col.key).toBe(true)
    }
    // The score's badge leads a strip that can be shorter on one row than the
    // next, so it stands at the cell's start (TJ, 2026-12-11).
    for (const col of [TYPE_COL, MODEL_COL, HAZARDS_COL, SCORE_COL, COLUMNS.find((c) => c.key === 'name')!]) {
      expect(isNumberColumn(col), col.key).toBe(false)
    }
  })
})

// One column for every hazard (#1155, record 0499), where Wildfire,
// Closure and Avalanche danger stood.
describe('HAZARDS_COL', () => {
  it('carries the approved label under its virtual key', () => {
    expect(HAZARDS_COL.key).toBe(HAZARDS_KEY)
    expect(HAZARDS_COL.label).toBe('Hazards')
  })

  it('is not part of the row-backed column set, and a header click can sort on it', () => {
    expect(COLUMNS.map((c) => c.key)).not.toContain(HAZARDS_KEY)
    expect(displayedColumns(false, 'precip_total_in').map((c) => c.key)).not.toContain(HAZARDS_KEY)
    expect(isSortKey(HAZARDS_KEY)).toBe(true)
  })

  // An old link's header sort on a retired column opens on Hazards.
  it('reads a link sort on a retired column as a sort on Hazards', () => {
    for (const key of [WILDFIRE_KEY, CLOSURE_KEY, 'avalanche']) {
      expect(isSortKey(key)).toBe(false)
      expect(linkSortKey(key)).toBe(HAZARDS_KEY)
    }
    expect(linkSortKey('precip_total_in')).toBe('precip_total_in')
    expect(linkSortKey('not_a_column')).toBeNull()
  })
})

describe('withHazardsKey', () => {
  it('shows Hazards where either retired column was shown, and drops both keys', () => {
    expect([...withHazardsKey(new Set(['name', WILDFIRE_KEY, CLOSURE_KEY]))]).toEqual(['name', HAZARDS_KEY])
    expect([...withHazardsKey(new Set(['name', CLOSURE_KEY]))]).toEqual(['name', HAZARDS_KEY])
    expect([...withHazardsKey(new Set(['name', WILDFIRE_KEY]))]).toEqual(['name', HAZARDS_KEY])
  })

  it('keeps it hidden for a reader who hid both', () => {
    expect([...withHazardsKey(new Set(['name', 'type']))]).toEqual(['name', 'type'])
  })
})

describe('orderWithHazards', () => {
  it('stands Hazards at the first of the retired columns\' places', () => {
    expect(orderWithHazards(['name', WILDFIRE_KEY, 'type', CLOSURE_KEY])).toEqual(['name', HAZARDS_KEY, 'type'])
    expect(orderWithHazards(['name', CLOSURE_KEY, 'type', WILDFIRE_KEY])).toEqual(['name', HAZARDS_KEY, 'type'])
    expect(orderWithHazards([CLOSURE_KEY, 'name'])).toEqual([HAZARDS_KEY, 'name'])
  })

  it('leaves an order that names Hazards, or neither, as it is', () => {
    const named = ['name', HAZARDS_KEY]
    expect(orderWithHazards(named)).toBe(named)
    const neither = ['name', 'type']
    expect(orderWithHazards(neither)).toBe(neither)
    expect(orderWithHazards(null)).toBeNull()
  })
})

// #673: the cells a row cannot print until its elevation lookup answers.
describe('heightDependentKey', () => {
  it('names the elevation and every wind, temperature and cloud column', () => {
    for (const key of ['elevation_ft', 'wind_max_mph', 'temp_min_f', 'cloud_deck_avg_ft']) {
      expect(heightDependentKey(key)).toBe(true)
    }
  })

  it('leaves the identity, Hazards and the metrics that stand at no elevation', () => {
    // Snowfall is the cell's surface value at the destination, like the rain
    // (#678), where the snow depth it replaced was read at the elevation.
    for (const key of ['name', 'type', 'precip_total_in', 'snowfall_total_in', 'aqi_max', 'freeze_min_ft', HAZARDS_KEY, MODEL_KEY]) {
      expect(heightDependentKey(key)).toBe(false)
    }
  })
})

// The table and the CSV are handed the same rows — one per destination per
// model — so the column that says which model a row is has to come from one
// derivation or the file repeats every destination unexplained.
describe('the Model column', () => {
  const cols = displayedColumns(false, 'precip_total_in')

  it('leaves the columns alone when nothing is compared', () => {
    expect(withModelColumn(cols, false).map((c) => c.key)).toEqual(cols.map((c) => c.key))
  })

  // Against the name it qualifies: a comparison repeats one destination's name
  // down consecutive rows and the model is what tells those repeats apart.
  it('sits directly after Name', () => {
    const keys = withModelColumn(cols, true).map((c) => c.key)
    expect(keys.indexOf(MODEL_KEY)).toBe(keys.indexOf('name') + 1)
    expect(keys[keys.indexOf(MODEL_KEY) + 1]).toBe('type')
  })

  it('adds the column once and drops nothing', () => {
    const keys = withModelColumn(cols, true).map((c) => c.key)
    expect(keys.filter((k) => k === MODEL_KEY)).toHaveLength(1)
    expect(keys.length).toBe(cols.length + 1)
    for (const col of cols) expect(keys).toContain(col.key)
  })

  // The Hazards column is appended last by the caller, so the insertion must
  // not move it or trip over its virtual key.
  it('keeps a trailing Hazards column last', () => {
    const keys = withModelColumn([...cols, HAZARDS_COL], true).map((c) => c.key)
    expect(keys[keys.length - 1]).toBe(HAZARDS_KEY)
  })

  // Name is hideable like every other column, and the insertion has to land
  // somewhere rather than run off the end when it is off.
  it('leads the columns when Name is not shown', () => {
    const noName = cols.filter((c) => c.key !== 'name')
    expect(withModelColumn(noName, true).map((c) => c.key)).toEqual([
      MODEL_KEY,
      ...noName.map((c) => c.key),
    ])
  })
})

// The reader's own column order (#360). Pure here, because Vitest runs this
// repository in the node environment and a reorder left inside the table or
// the picker could not be tested at all.
// #1129, record 0494: how a row got onto the report. Virtual like the flags,
// placed by the screen and by the file each in its own way.
describe('the Source column', () => {
  const keys = (list: readonly { key: string }[]) => list.map((c) => c.key)

  it('is a virtual column headed Source that a header click can sort on', () => {
    expect(SOURCE_COL).toEqual({ key: SOURCE_KEY, label: 'Source' })
    expect(isSortKey(SOURCE_KEY)).toBe(true)
    // Not in the canonical list, which the marker card's grid and a single
    // hour's collapse read.
    expect(KEYS).not.toContain(SOURCE_KEY)
    expect(columnFamily(SOURCE_KEY)).toBeNull()
    expect(isNumberColumn(SOURCE_COL)).toBe(false)
  })

  // The screen: Type leaves the lead for the end, Source beside it, at a
  // desk's order and at a phone's.
  it('stands Type after the last metric on screen, with Source beside it', () => {
    for (const rankedFirst of [false, true]) {
      const cols = displayedColumns(false, 'temp_avg_f', rankedFirst)
      const screen = keys(typeAndSourceLast(cols, true))
      expect(screen.slice(-2)).toEqual(['type', SOURCE_KEY])
      expect(screen.slice(0, -2)).toEqual(keys(cols).filter((k) => k !== 'type'))
      expect(keys(typeAndSourceLast(cols, false)).slice(-1)).toEqual(['type'])
    }
    // Source still closes the columns where the reader hid Type.
    const hidden = displayedColumns(false, null).filter((c) => c.key !== 'type')
    expect(keys(typeAndSourceLast(hidden, true)).slice(-2)).toEqual([hidden[hidden.length - 1].key, SOURCE_KEY])
  })

  // The file: Type stays right after Name, and Source goes beside it.
  it('writes Source after Type in the file, which keeps Type after Name', () => {
    const file = keys(fileWithSource(displayedColumns(false, 'temp_avg_f')))
    expect(file.slice(0, 4)).toEqual(['name', 'type', SOURCE_KEY, 'elevation_ft'])
    expect(keys(fileWithSource([{ key: 'name', label: 'Name' }]))).toEqual(['name', SOURCE_KEY])
  })

  it('puts Source beside Type in an order stored before it existed, and leaves any other alone', () => {
    expect(orderWithSource(['elevation_ft', 'type', 'name'])).toEqual(['elevation_ft', 'type', SOURCE_KEY, 'name'])
    const own = [SOURCE_KEY, 'name', 'type']
    expect(orderWithSource(own)).toBe(own)
    const typeless = ['name', 'elevation_ft']
    expect(orderWithSource(typeless)).toBe(typeless)
    expect(orderWithSource(null)).toBeNull()
  })
})

describe('a column order the reader set', () => {
  const cols = (...keys: string[]) => keys.map((key) => ({ key }))
  const keys = (list: { key: string }[]) => list.map((c) => c.key)

  it('leaves the columns alone when nothing has been ordered', () => {
    const given = cols('name', 'type', 'wind')
    expect(keys(applyColumnOrder(given, null))).toEqual(['name', 'type', 'wind'])
    expect(keys(applyColumnOrder(given, []))).toEqual(['name', 'type', 'wind'])
  })

  it('puts the named columns in the order given', () => {
    expect(keys(applyColumnOrder(cols('name', 'type', 'wind'), ['wind', 'name', 'type']))).toEqual([
      'wind',
      'name',
      'type',
    ])
  })

  // The stored list cannot know about a column that did not exist when it was
  // written: a new metric, the wildfire column, Model arriving with a
  // comparison. An unnamed column keeps its place after the named ones rather
  // than disappearing or jumping to the front.
  it('keeps a column the order does not name, after the ones it does', () => {
    expect(keys(applyColumnOrder(cols('name', 'model', 'type'), ['type', 'name']))).toEqual([
      'type',
      'name',
      'model',
    ])
  })

  it('ignores a key the columns no longer hold', () => {
    expect(keys(applyColumnOrder(cols('name', 'wind'), ['wind', 'gone', 'name']))).toEqual([
      'wind',
      'name',
    ])
  })

  it('never drops or duplicates a column', () => {
    const given = cols('a', 'b', 'c', 'd')
    const out = keys(applyColumnOrder(given, ['d', 'b']))
    expect(out.length).toBe(4)
    expect(new Set(out).size).toBe(4)
  })
})

describe('moving one column', () => {
  const ORDER = ['name', 'type', 'elevation_ft', 'wind']

  it('drops the column where the target sits, going right', () => {
    expect(moveColumn(ORDER, 'name', 'elevation_ft')).toEqual([
      'type',
      'elevation_ft',
      'name',
      'wind',
    ])
  })

  it('drops the column where the target sits, going left', () => {
    expect(moveColumn(ORDER, 'wind', 'type')).toEqual(['name', 'wind', 'type', 'elevation_ft'])
  })

  // A caller compares by reference to decide whether to write, so a move that
  // moves nothing has to return the list it was given.
  it('returns the same list when nothing moved', () => {
    expect(moveColumn(ORDER, 'name', 'name')).toBe(ORDER)
    expect(moveColumn(ORDER, 'name', 'gone')).toBe(ORDER)
    expect(moveColumn(ORDER, 'gone', 'name')).toBe(ORDER)
  })

  it('moves one step at a time for a keyboard', () => {
    expect(stepColumn(ORDER, 'type', 1)).toEqual(['name', 'elevation_ft', 'type', 'wind'])
    expect(stepColumn(ORDER, 'type', -1)).toEqual(['type', 'name', 'elevation_ft', 'wind'])
  })

  // A column that jumps from the last place to the first reads as a bug, not
  // as a move.
  it('does not wrap at either end', () => {
    expect(stepColumn(ORDER, 'name', -1)).toBe(ORDER)
    expect(stepColumn(ORDER, 'wind', 1)).toBe(ORDER)
    expect(stepColumn(ORDER, 'gone', 1)).toBe(ORDER)
  })
})


// #457: no header names a datum. The wind and temperature columns carried
// `at elevation`, `at 10 meters` and `at 2 meters` (#361, #443) until a
// measurement showed Open-Meteo lapses the surface reading to the coordinate's
// own 90 m DEM height by default, so every metric column stands at the
// destination's elevation and the phrase separated nothing. The method lives
// in docs/DATA.md; this is the check that keeps it off the headers, the file
// and the popup, which all read these labels.
describe('no header names a datum', () => {
  const DATUM = /\bat (elevation|\d+ meters)\b/
  const rankings: SortBy[] = ['precip_total_in', 'temp_avg_f', 'wind_avg_mph']

  it('keeps every label bare, windowed and collapsed alike', () => {
    for (const pointSample of [false, true]) {
      for (const sortBy of rankings) {
        for (const col of displayedColumns(pointSample, sortBy)) {
          expect(col.label).not.toMatch(DATUM)
        }
      }
    }
  })

  it('keeps the visible columns bare too', () => {
    const keys = new Set<string>(['name', 'wind_avg_mph', 'temp_min_f'])
    for (const col of visibleColumns(false, 'precip_total_in', keys)) {
      expect(col.label).not.toMatch(DATUM)
    }
  })
})

// The whole column set is derived from the metric vocabulary, so adding a
// metric to `metrics.ts` and to `COLUMNS` is meant to be the whole job: it then
// reaches the table, the CSV and a marker's popup without any of the three
// naming it (TJ, 2026-09-14). These guard the two places where a new family
// could still be dropped on the floor in silence.
describe('a new metric family needs no second list', () => {
  it('gives every family a column per rankable aggregate', () => {
    const byFamily = new Map<string, string[]>()
    for (const col of COLUMNS) {
      const key = col.key as string
      if (key === 'name' || key === 'type' || key === 'elevation_ft') continue
      const family = familyOf(key)
      byFamily.set(family, [...(byFamily.get(family) ?? []), key])
    }
    // Read off RANKED_FAMILIES rather than a list written here, so a family
    // added there and not to COLUMNS fails this rather than shipping a metric
    // with no column.
    expect([...byFamily.keys()].sort()).toEqual([...RANKED_FAMILIES].sort())
    for (const family of RANKED_FAMILIES) {
      expect(byFamily.get(family)!.sort()).toEqual([...FAMILY_KEYS[family]].sort())
    }
  })

  // `pointModeColumns` keeps the columns it has a collapsed label for, so a
  // family with no entry does not merely lose its aggregate word — it vanishes
  // from a Current lookup entirely, on the screen, in the file and in the card.
  it('collapses every family to exactly one column for a point sample', () => {
    const collapsed = pointModeColumns(COLUMNS).filter(
      (c) => !['name', 'type', 'elevation_ft'].includes(c.key as string),
    )
    expect(collapsed).toHaveLength(RANKED_FAMILIES.length)
    expect(collapsed.map((c) => familyOf(c.key as string)).sort()).toEqual(
      [...RANKED_FAMILIES].sort(),
    )
    // And the collapsed label is the family's own noun, composed rather than
    // spelled, so a renamed metric renames its column here too.
    for (const col of collapsed) {
      expect(col.label.startsWith(NOUN[familyOf(col.key as string)])).toBe(true)
    }
  })
})

// A place with no recorded elevation shows the terrain height its numbers were
// read at (decision 0116). One predicate for the table and the file, a dagger
// so the note cannot be confused with the model coverage note's asterisk, and
// the maintainer's words after it.
describe('the terrain height mark', () => {
  it('names a row with no recorded elevation and a terrain height, and no other', () => {
    expect(readAtTerrainHeight(resultRow({ elevation_ft: null, terrain_ft: 7119 }))).toBe(true)
    expect(readAtTerrainHeight(resultRow({ elevation_ft: 7300, terrain_ft: 7119 }))).toBe(false)
    expect(readAtTerrainHeight(resultRow({ elevation_ft: null }))).toBe(false)
    expect(readAtTerrainHeight(resultRow({ elevation_ft: null, terrain_ft: null }))).toBe(false)
  })

  it('opens the note with the dagger and uses no dash', () => {
    expect(TERRAIN_HEIGHT_MARK).toBe('†')
    expect(TERRAIN_HEIGHT_NOTE.startsWith(`${TERRAIN_HEIGHT_MARK} `)).toBe(true)
    expect(TERRAIN_HEIGHT_NOTE).not.toMatch(/[—–]/)
  })
})

// A metric's columns under one heading (PR 1048, task 8).
describe('header groups', () => {
  const COLS = displayedColumns(false, 'wind_avg_mph')
  const groups = headerGroups(COLS)

  it('names each metric once over its columns, and lets every other column stand alone', () => {
    expect(groups.find((g) => g.family === 'cloud_deck')!.label).toBe('Cloud deck (ft)')
    expect(groups.find((g) => g.family === 'cloud_deck')!.cols).toHaveLength(3)
    expect(groups.filter((g) => g.family === null).map((g) => g.label)).toEqual(['Name', 'Type', 'Elevation (ft)'])
    expect(groups.flatMap((g) => g.cols)).toEqual(COLS)
  })

  // Precipitation and snowfall report rates and a total, so the heading names
  // the hourly unit once and the total alone names its own (#1130).
  it('names the aggregate under a metric, and a unit only where it is not the heading\'s', () => {
    const cloud = groups.find((g) => g.family === 'cloud_deck')!
    expect(cloud.unit).toBe('ft')
    expect(cloud.cols.map((c) => subHeaderCol(c, cloud).label)).toEqual(['Avg', 'Min', 'Max'])
    const precip = groups.find((g) => g.family === 'precip')!
    expect(precip.label).toBe('Precipitation (in/hr)')
    expect(precip.cols.map((c) => subHeaderCol(c, precip).label)).toEqual(['Avg', 'Min', 'Max', 'Total (in)'])
    const snowfall = groups.find((g) => g.family === 'snowfall')!
    expect(snowfall.label).toBe('Snowfall (in/hr)')
    expect(snowfall.cols.map((c) => subHeaderCol(c, snowfall).label)).toEqual(['Avg', 'Min', 'Max', 'Total (in)'])
    // A column under a heading keeps its full label, which is its accessible
    // name, the Columns menu's row and the CSV's heading.
    expect(precip.cols.map((c) => c.label)).toEqual([
      'Precipitation avg (in/hr)',
      'Precipitation min (in/hr)',
      'Precipitation max (in/hr)',
      'Precipitation total (in)',
    ])
  })

  // The heading's unit is the family's, not the first column's: a reader can
  // stand the total first, and the heading must not then say inches.
  it('reads a mixed run\'s unit from the family, whichever column leads', () => {
    const precip = groups.find((g) => g.family === 'precip')!
    const totalFirst = [...precip.cols].reverse()
    const [run] = headerGroups(totalFirst)
    expect(run.label).toBe('Precipitation (in/hr)')
    expect(run.cols.map((c) => subHeaderCol(c, run).label)).toEqual(['Total (in)', 'Max', 'Min', 'Avg'])
    // Two rates with the total hidden share a unit, and the heading is the same.
    const [rates] = headerGroups(precip.cols.filter((c) => c.unit !== 'in'))
    expect(rates.label).toBe('Precipitation (in/hr)')
    expect(rates.cols.map((c) => subHeaderCol(c, rates).label)).toEqual(['Avg', 'Min', 'Max'])
  })

  it('names no unit over a metric that has none', () => {
    const aqi = groups.find((g) => g.family === 'aqi')!
    expect(aqi.label).toBe('AQI')
    expect(aqi.cols.map((c) => subHeaderCol(c, aqi).label)).toEqual(['Avg', 'Min', 'Max'])
  })

  it('stands a metric with one column alone under its own label', () => {
    const point = headerGroups(displayedColumns(true, 'wind_avg_mph'))
    expect(point.every((g) => g.cols.length === 1 && g.label === g.cols[0].label)).toBe(true)
  })

  // A line down each run's edges (record 0388): its first column's left and
  // its last column's right, the right left out where the next run draws
  // its own left, and nothing on a column that stands alone.
  it('marks where each run starts and ends', () => {
    const edges = groupEdges(COLS)
    for (const group of groups) {
      const keys = group.cols.map((c) => c.key as string)
      if (keys.length < 2) {
        expect(keys.every((k) => !edges.has(k))).toBe(true)
        continue
      }
      expect(edges.get(keys[0])).toBe('start')
      const next = groups[groups.indexOf(group) + 1]
      expect(edges.get(keys[keys.length - 1])).toBe(next && next.cols.length > 1 ? undefined : 'end')
      expect(keys.slice(1, -1).every((k) => !edges.has(k))).toBe(true)
    }
    expect([...edges.values()]).toContain('end')
  })

  it('heads each part of a parted metric', () => {
    const parted = headerGroups([COLS.find((c) => c.key === 'wind_avg_mph')!, COLS[0], COLS.find((c) => c.key === 'wind_max_mph')!])
    expect(parted.map((g) => g.family)).toEqual(['wind', null, 'wind'])
  })

  it('knows no family for a column that stands alone', () => {
    expect(columnFamily('name')).toBeNull()
    expect(columnFamily('score')).toBeNull()
    expect(columnFamily('aqi_max')).toBe('aqi')
  })
})

describe('moveGroup', () => {
  const ORDER = ['name', 'type', 'wind_avg_mph', 'wind_max_mph', 'wind_min_mph', 'aqi_avg', 'aqi_max', 'aqi_min', 'elevation_ft']

  it('carries a metric\'s columns past the next metric to the right', () => {
    expect(moveGroup(ORDER, 'wind_avg_mph', 'aqi_max')).toEqual([
      'name', 'type', 'aqi_avg', 'aqi_max', 'aqi_min', 'wind_avg_mph', 'wind_max_mph', 'wind_min_mph', 'elevation_ft',
    ])
  })

  it('stands a column moved left before the metric it lands on', () => {
    expect(moveGroup(ORDER, 'elevation_ft', 'aqi_min')).toEqual([
      'name', 'type', 'wind_avg_mph', 'wind_max_mph', 'wind_min_mph', 'elevation_ft', 'aqi_avg', 'aqi_max', 'aqi_min',
    ])
  })

  it('joins a parted metric where it lands', () => {
    const parted = ['wind_avg_mph', 'name', 'wind_max_mph', 'type']
    expect(moveGroup(parted, 'wind_avg_mph', 'type')).toEqual(['name', 'type', 'wind_avg_mph', 'wind_max_mph'])
  })

  it('is no move onto its own metric, and hands back the same list', () => {
    expect(moveGroup(ORDER, 'wind_avg_mph', 'wind_min_mph')).toBe(ORDER)
    expect(moveGroup(ORDER, 'name', 'nowhere')).toBe(ORDER)
  })

  it('steps one column or metric at a time, and nowhere past either end', () => {
    expect(stepTarget(ORDER, 'type', 1)).toBe('wind_avg_mph')
    expect(stepGroup(ORDER, 'type', 1)).toEqual([
      'name', 'wind_avg_mph', 'wind_max_mph', 'wind_min_mph', 'type', 'aqi_avg', 'aqi_max', 'aqi_min', 'elevation_ft',
    ])
    expect(stepTarget(ORDER, 'aqi_max', -1)).toBe('wind_min_mph')
    expect(stepGroup(ORDER, 'name', -1)).toBe(ORDER)
    expect(stepGroup(ORDER, 'elevation_ft', 1)).toBe(ORDER)
  })
})

// A stuck column stands at the summed widths of the stuck ones before it
// (record 0397): a desk's box, rank and name, a phone's name alone.
describe('stickOffsets', () => {
  it('stands each stuck column after the ones before it', () => {
    expect(
      stickOffsets([
        { kind: 'box', width: 28 },
        { kind: 'rank', width: 32 },
        { kind: 'name', width: 140 },
      ]),
    ).toEqual({ box: 0, rank: 28, name: 60 })
    expect(stickOffsets([{ kind: 'name', width: 122 }])).toEqual({ name: 0 })
    expect(stickOffsets([])).toEqual({})
  })
})
