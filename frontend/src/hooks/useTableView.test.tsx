import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { type TableViewInputs, useTableView } from './useTableView'
import { NAME_DEFAULT_PX } from '../utils/columnResize'
import type { FireProximity } from './useFireProximity'
import type { AvalancheRatings } from './useAvalancheRatings'
import type { ClosureProximity } from './useClosureProximity'
import {
  analyzedSnapshot,
  avalancheZone,
  closureWarning,
  fireWarning,
  forecastModel,
  resultRow,
  weatherResult,
} from '../testSupport/fixtures'
import { chartKey } from '../utils/chart/chartData'
import { type ModelRow, pairKey } from '../utils/model/modelCompare'
import { geoKey } from '../utils/points'
import { rankText } from '../utils/results/resultsCells'
import { CLOSURE_KEY, HAZARDS_KEY, MODEL_KEY, RANK_KEY, SOURCE_KEY, WILDFIRE_KEY } from '../utils/tableColumns'
import type { PointSection } from '../utils/pointReadout'
import { type ViewPrefs, readViewPrefs } from '../utils/viewPrefs'

// The file a download would save, kept rather than handed to the browser, so a
// test can read the order it leaves in.
const downloads = vi.hoisted(() => [] as string[])
vi.mock('../utils/exportCsv', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/exportCsv')>()),
  downloadCsv: (csv: string) => {
    downloads.push(csv)
  },
}))

const NEAR = resultRow({ name: 'Near', latitude: 47.1, longitude: -121.1 })
const FAR = resultRow({ name: 'Far', latitude: 47.2, longitude: -121.2 })
const CLEAR = resultRow({ name: 'Clear', latitude: 47.3, longitude: -121.3 })
const ROWS = [CLEAR, FAR, NEAR]
const FIRE: FireProximity = {
  status: 'ready',
  warnings: new Map([
    [geoKey(NEAR.latitude, NEAR.longitude), fireWarning({ miles: 2 })],
    [geoKey(FAR.latitude, FAR.longitude), fireWarning({ miles: 8 })],
  ]),
  uncovered: new Set(),
}
// The avalanche layer off, and on with a rating for two of the three rows.
const AVALANCHE_OFF: AvalancheRatings = { on: false, status: 'ready', ratings: new Map() }
const AVALANCHE_ON: AvalancheRatings = {
  on: true,
  status: 'ready',
  ratings: new Map([
    [geoKey(NEAR.latitude, NEAR.longitude), { level: 2, zone: avalancheZone() }],
    [geoKey(FAR.latitude, FAR.longitude), { level: 3, zone: avalancheZone() }],
  ]),
}
// Two rows inside two different closures, named so their alphabetical order
// is the reverse of the rows' own, and one cleared row.
const CLOSURE: ClosureProximity = {
  status: 'ready',
  warnings: new Map([
    [geoKey(NEAR.latitude, NEAR.longitude), closureWarning({ name: 'Zigzag Closure' })],
    [geoKey(FAR.latitude, FAR.longitude), closureWarning({ name: 'Eagle Creek Closure' })],
  ]),
  uncovered: new Set(),
}
const MODELS = [forecastModel({ id: 'gfs_seamless', label: 'NOAA GFS' })]
const REPORT = analyzedSnapshot()
const NOTHING_STORED: ViewPrefs = { modeChosen: null, columns: null, modelColumn: null, columnOrder: null, legendOpen: null, sectionsOpen: null, controlsTab: null, chartLayout: null, showPlayer: null, layerOpacity: null, playbackSpeed: null }
const NO_PENDING: TableViewInputs['pending'] = []
const NO_SOURCES: TableViewInputs['sources'] = new Map()
const NO_PENDING_ROWS: TableViewInputs['pendingRows'] = []
const NO_SHARED: TableViewInputs['shared'] = new Set()
const NO_SHOWN: TableViewInputs['shownModels'] = []
const NO_RESULTS: TableViewInputs['compareResults'] = {}
const NO_ENDS: TableViewInputs['compareReachEnds'] = {}
const BY_NAME: TableViewInputs['detailSort'] = { key: 'name', dir: 'asc' }
// The ranking's own order: what the table holds while nobody clicked a header.
const RANKED: TableViewInputs['detailSort'] = { key: 'precip_total_in', dir: 'asc' }

function inputs(over: Partial<TableViewInputs> = {}): TableViewInputs {
  return {
    storedView: NOTHING_STORED,
    isDesktop: true,
    results: ROWS,
    detailSort: BY_NAME,
    sortBy: 'precip_total_in',
    byScore: false,
    sortDesc: false,
    pointSample: false,
    analyzed: REPORT,
    models: MODELS,
    forecastModel: 'gfs_seamless',
    comparingRows: false,
    shownModels: NO_SHOWN,
    compareResults: NO_RESULTS,
    compareReachEnds: NO_ENDS,
    pending: NO_PENDING,
    pendingRows: NO_PENDING_ROWS,
    shared: NO_SHARED,
    fire: FIRE,
    closure: CLOSURE,
    avalanche: AVALANCHE_OFF,
    sources: NO_SOURCES,
    ...over,
  }
}

const keys = (cols: readonly { key: string }[]) => cols.map((c) => c.key)

beforeEach(() => {
  localStorage.clear()
  downloads.length = 0
})

describe('useTableView', () => {
  // The Columns picker's Reset all (record 0209): greyed while the boxes show
  // the default, which is read off the boxes rather than the stored answers,
  // so a reader who ticked every box back by hand is at the default too; the
  // Model column's three-valued answer is forgotten with the rest.
  it('knows when the columns stand at their default, and puts them back there', () => {
    const { result } = renderHook(() => useTableView(inputs()))
    expect(result.current.columnsAtDefault).toBe(true)
    const all = () => new Set(result.current.pickerVisibleKeys)
    const without = (key: string) => new Set([...all()].filter((k) => k !== key))
    act(() => result.current.handleVisibilityChange(without('type')))
    expect(result.current.columnsAtDefault).toBe(false)
    expect(result.current.pickerVisibleKeys.has('type')).toBe(false)
    act(() => result.current.handleVisibilityChange(new Set([...all(), 'type'])))
    expect(result.current.columnsAtDefault).toBe(true)
    // The Model column on with one model is a choice too.
    act(() => result.current.handleVisibilityChange(new Set([...all(), MODEL_KEY])))
    expect(result.current.columnsAtDefault).toBe(false)
    act(() => result.current.handleVisibilityChange(without('elevation_ft')))
    act(() => result.current.resetColumns())
    expect(result.current.columnsAtDefault).toBe(true)
    expect(result.current.pickerVisibleKeys.has('elevation_ft')).toBe(true)
    expect(result.current.pickerVisibleKeys.has(MODEL_KEY)).toBe(false)
    expect(readViewPrefs().columns).toBeNull()
    expect(readViewPrefs().modelColumn).toBeNull()
  })

  // The order the reader dragged comes back on a reload, and a new ranking
  // throws it away. An effect keyed on the ranking also runs on mount, which
  // is the case the skip exists for.
  it('keeps a stored order on mount and drops it when the ranking changes', () => {
    const { result } = renderHook(() => useTableView(inputs()))
    const auto = keys(result.current.allColumns)
    const dragged = [auto[1], auto[0], ...auto.slice(2)]
    const stored = { ...NOTHING_STORED, columnOrder: dragged }
    const { result: view, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs({ storedView: stored }),
    })
    expect(keys(view.current.allColumns)).toEqual(dragged)
    expect(readViewPrefs().columnOrder).toEqual(dragged)
    rerender(inputs({ storedView: stored, sortBy: 'temp_avg_f' }))
    expect(readViewPrefs().columnOrder).toBeNull()
    expect(keys(view.current.allColumns)).not.toEqual(dragged)
  })

  it('moves a column within the full list and stores the move', () => {
    const { result } = renderHook(() => useTableView(inputs()))
    const [first, second] = keys(result.current.tableColumns)
    act(() => result.current.handleColumnMove(second, first))
    expect(keys(result.current.tableColumns).slice(0, 2)).toEqual([second, first])
    expect(readViewPrefs().columnOrder?.slice(0, 2)).toEqual([second, first])
  })

  // Name opens at its measured 25 characters at a desk, and at its widest
  // name on a phone, which the cell caps (#696; record 0142); a width the
  // reader sets is held at either.
  it('opens Name sized at a desk and natural on a phone', () => {
    const desk = renderHook(() => useTableView(inputs()))
    expect(desk.result.current.tableColWidths).toEqual({ name: NAME_DEFAULT_PX })
    const phone = renderHook(() => useTableView(inputs({ isDesktop: false })))
    expect(phone.result.current.tableColWidths).toEqual({})
    act(() => phone.result.current.setTableColWidths({ name: 140 }))
    expect(phone.result.current.tableColWidths).toEqual({ name: 140 })
  })

  // #586, record 0239: a phone's screen stands the ranked group right after
  // Name, Model behind it, while a desk and the file keep the standard order.
  it('orders a phone screen ranked-first and leaves the desk and the file alone', async () => {
    const PRECIP = ['precip_avg_in_hr', 'precip_min_in_hr', 'precip_max_in_hr', 'precip_total_in']
    const desk = renderHook(() => useTableView(inputs({ comparingRows: true })))
    expect(keys(desk.result.current.tableColumns).slice(0, 3)).toEqual(['name', MODEL_KEY, 'elevation_ft'])
    const phone = renderHook(() => useTableView(inputs({ isDesktop: false, comparingRows: true })))
    expect(keys(phone.result.current.tableColumns).slice(0, 7)).toEqual(['name', ...PRECIP, MODEL_KEY, 'elevation_ft'])
    await act(() => phone.result.current.handleDownloadCsv())
    const header = downloads[0].split('\r\n')[0]
    expect(header.indexOf('Type')).toBeLessThan(header.indexOf('Precipitation'))
  })

  // #1129, record 0494: Type stands after the last metric with Source beside
  // it, ahead of Hazards, at a desk and on a phone alike, and the file
  // keeps Type after Name with Source beside it whatever the screen shows.
  it('stands Type and Source after the metrics on screen and after Name in the file', async () => {
    const TAIL = ['wind_max_mph', 'type', SOURCE_KEY, HAZARDS_KEY]
    const desk = renderHook(() => useTableView(inputs()))
    expect(keys(desk.result.current.tableColumns).slice(-4)).toEqual(TAIL)
    expect(keys(desk.result.current.allColumns).slice(-4)).toEqual(TAIL)
    const phone = renderHook(() => useTableView(inputs({ isDesktop: false })))
    expect(keys(phone.result.current.tableColumns).slice(-4)).toEqual(TAIL)
    await act(() => desk.result.current.handleDownloadCsv())
    const header = downloads[0].split('\r\n')[0].slice(1).split(',')
    expect(header.slice(0, 2)).toEqual(['Rank', 'Name'])
    expect(header.indexOf('Source')).toBe(header.indexOf('Type') + 1)
    expect(header.indexOf('Elevation (ft)')).toBe(header.indexOf('Source') + 1)
  })

  // Source is shown until the reader hides it, and Reset all brings it back.
  it('shows Source by default and hides it from the Columns menu', () => {
    const { result } = renderHook(() => useTableView(inputs()))
    expect(result.current.pickerVisibleKeys.has(SOURCE_KEY)).toBe(true)
    const shown = new Set(result.current.pickerVisibleKeys)
    shown.delete(SOURCE_KEY)
    act(() => result.current.handleVisibilityChange(shown))
    expect(keys(result.current.tableColumns)).not.toContain(SOURCE_KEY)
    expect(keys(result.current.allColumns)).toContain(SOURCE_KEY)
    expect(result.current.columnsAtDefault).toBe(false)
    act(() => result.current.resetColumns())
    expect(keys(result.current.tableColumns)).toContain(SOURCE_KEY)
  })

  // An order saved before the column existed still wins, and Source lands
  // beside Type wherever that reader stood Type.
  it('puts Source beside Type in an order stored before Source existed', () => {
    const stored = { ...NOTHING_STORED, columnOrder: ['type', 'name'] }
    const { result } = renderHook(() => useTableView(inputs({ storedView: stored })))
    expect(keys(result.current.tableColumns).slice(0, 3)).toEqual(['type', SOURCE_KEY, 'name'])
    const own = { ...NOTHING_STORED, columnOrder: [SOURCE_KEY, 'name', 'type'] }
    const kept = renderHook(() => useTableView(inputs({ storedView: own })))
    expect(keys(kept.result.current.tableColumns).slice(0, 3)).toEqual([SOURCE_KEY, 'name', 'type'])
  })

  // The Source key is virtual and sorts by the cell's own line, with a row
  // no input names last in both directions.
  it('sorts the Source column by its line with unnamed rows last', () => {
    const sources: TableViewInputs['sources'] = new Map([
      [geoKey(NEAR.latitude, NEAR.longitude), ['The Bulger List', 'Area 1']],
      [geoKey(FAR.latitude, FAR.longitude), ['Area 1']],
    ])
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs({ sources, detailSort: { key: SOURCE_KEY, dir: 'asc' } }),
    })
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Far', 'Near', 'Clear'])
    rerender(inputs({ sources, detailSort: { key: SOURCE_KEY, dir: 'desc' } }))
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Near', 'Far', 'Clear'])
    expect(result.current.rowSources).toBe(sources)
  })

  // The file names every source, where the screen shows the first and a count.
  it('writes every source of a row into the file', async () => {
    const sources: TableViewInputs['sources'] = new Map([
      [geoKey(NEAR.latitude, NEAR.longitude), ['The Bulger List', 'Area 1']],
    ])
    const { result } = renderHook(() => useTableView(inputs({ sources })))
    await act(() => result.current.handleDownloadCsv())
    const lines = downloads[0].split('\r\n')
    const at = lines[0].slice(1).split(',').indexOf('Source')
    const near = lines.find((line) => line.split(',')[1] === 'Near')!
    expect(near.split(',')[at]).toBe('The Bulger List; Area 1')
  })

  // Under the score no metric leads a phone's screen nor stays shown when
  // hidden, whatever `sortBy` still holds (TJ, 2026-12-11).
  it('puts no metric up front, nor holds one on screen, while the score ranks', () => {
    const phone = renderHook(() => useTableView(inputs({ isDesktop: false, comparingRows: true, byScore: true })))
    expect(keys(phone.result.current.tableColumns).slice(0, 3)).toEqual(['name', MODEL_KEY, 'elevation_ft'])
    const hidden = renderHook(() =>
      useTableView(inputs({ byScore: true, storedView: { ...NOTHING_STORED, columns: new Set(['name', 'type']) } })),
    )
    expect(keys(hidden.result.current.tableColumns).some((k) => k.startsWith('precip_'))).toBe(false)
  })

  // A first drag on a phone moves within the phone's order, so the rest of the
  // screen stays where it was rather than snapping back to the desk's.
  it('keeps a phone screen ranked-first after a first drag', () => {
    const { result } = renderHook(() => useTableView(inputs({ isDesktop: false })))
    const before = keys(result.current.tableColumns)
    // Type stands after the metrics (#1129), so the move is to the left and
    // lands ahead of Elevation.
    act(() => result.current.handleColumnMove('type', 'elevation_ft'))
    const after = keys(result.current.tableColumns)
    expect(after.slice(0, 5)).toEqual(before.slice(0, 5))
    expect(after.indexOf('type')).toBe(after.indexOf('elevation_ft') - 1)
  })

  // The file keeps the standard column order whatever the reader dragged, so a
  // script reading it finds every column in the same place each time.
  it('downloads the standard column order after a drag', async () => {
    const { result } = renderHook(() => useTableView(inputs()))
    const headerNow = async () => {
      await act(() => result.current.handleDownloadCsv())
      return downloads[downloads.length - 1].split('\r\n')[0]
    }
    const before = await headerNow()
    act(() => result.current.handleColumnMove('elevation_ft', 'name'))
    expect(keys(result.current.tableColumns).indexOf('elevation_ft')).toBeLessThan(keys(result.current.tableColumns).indexOf('name'))
    expect(await headerNow()).toBe(before)
  })

  // A point-sample flip relabels the metric columns under the same keys, so
  // their widths reopen; the identity columns keep theirs.
  it('keeps only the identity widths across a point-sample flip', () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs(),
    })
    act(() => result.current.setTableColWidths({ name: 200, elevation_ft: 90, temp_avg_f: 120 }))
    rerender(inputs({ pointSample: true }))
    expect(result.current.tableColWidths).toEqual({ name: 200, elevation_ft: 90 })
  })

  // Unanswered, the Model column follows the model count. Once the reader
  // unticks it, it stays off whatever the count does.
  it('follows the model count for the Model column until the reader answers', () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs(),
    })
    expect(result.current.pickerVisibleKeys.has(MODEL_KEY)).toBe(false)
    rerender(inputs({ comparingRows: true }))
    expect(result.current.pickerVisibleKeys.has(MODEL_KEY)).toBe(true)
    expect(keys(result.current.tableColumns)).toContain(MODEL_KEY)
    const without = new Set(result.current.pickerVisibleKeys)
    without.delete(MODEL_KEY)
    act(() => result.current.handleVisibilityChange(without))
    expect(keys(result.current.tableColumns)).not.toContain(MODEL_KEY)
    expect(readViewPrefs().modelColumn).toBe(false)
  })

  it('hides a column the picker unticks, and stores the choice', () => {
    const { result } = renderHook(() => useTableView(inputs()))
    const without = new Set(result.current.pickerVisibleKeys)
    without.delete(HAZARDS_KEY)
    act(() => result.current.handleVisibilityChange(without))
    expect(keys(result.current.tableColumns)).not.toContain(HAZARDS_KEY)
    expect(readViewPrefs().columns?.has(HAZARDS_KEY)).toBe(false)
  })

  // A single hour shows one column a metric, under its average's key, while
  // the choice is kept in a window's columns (record 0477).
  describe('a choice made across a single hour and a window', () => {
    const WIND = ['wind_avg_mph', 'wind_min_mph', 'wind_max_mph']
    const wind = (cols: readonly { key: string }[]) => keys(cols).filter((k) => WIND.includes(k))
    const view = (over: Partial<TableViewInputs>) =>
      renderHook((p: TableViewInputs) => useTableView(p), { initialProps: inputs(over) })
    const press = (current: ReturnType<typeof useTableView>, key: string) => {
      const next = new Set(current.pickerVisibleKeys)
      if (!next.delete(key)) next.add(key)
      act(() => current.handleVisibilityChange(next))
    }

    it('shows a metric over an hour when any of its columns was kept', () => {
      const storedView = { ...NOTHING_STORED, columns: new Set(['name', 'wind_max_mph']) }
      const { result, rerender } = view({ storedView, pointSample: true })
      expect(wind(result.current.tableColumns)).toEqual(['wind_avg_mph'])
      expect(keys(result.current.tableColumns)).not.toContain('temp_avg_f')
      rerender(inputs({ storedView }))
      expect(wind(result.current.tableColumns)).toEqual(['wind_max_mph'])
    })

    it('keeps every other column of a window after one untick over an hour', () => {
      const { result, rerender } = view({ pointSample: true })
      const before = keys(view({}).result.current.tableColumns)
      press(result.current, 'type')
      rerender(inputs())
      expect(keys(result.current.tableColumns)).toEqual(before.filter((k) => k !== 'type'))
    })

    it('hides and returns all of a metric, and leaves a metric nobody pressed alone', () => {
      const storedView = { ...NOTHING_STORED, columns: new Set(['name', 'wind_max_mph', 'temp_min_f']) }
      const { result, rerender } = view({ storedView, pointSample: true })
      press(result.current, 'wind_avg_mph')
      expect(wind(result.current.tableColumns)).toEqual([])
      expect(readViewPrefs().columns).toEqual(new Set(['name', 'temp_min_f']))
      press(result.current, 'wind_avg_mph')
      rerender(inputs({ storedView }))
      expect(wind(result.current.tableColumns)).toEqual(WIND)
      expect(keys(result.current.tableColumns)).toContain('temp_min_f')
      expect(keys(result.current.tableColumns)).not.toContain('temp_avg_f')
    })

    it('stands at the default over an hour until a box is unticked', () => {
      const { result } = view({ pointSample: true })
      expect(result.current.columnsAtDefault).toBe(true)
      press(result.current, 'wind_avg_mph')
      expect(result.current.columnsAtDefault).toBe(false)
      press(result.current, 'wind_avg_mph')
      expect(result.current.columnsAtDefault).toBe(true)
    })

    it('keeps a metric together over a window after a move over an hour', () => {
      const { result, rerender } = view({ pointSample: true })
      act(() => result.current.handleColumnMove('wind_avg_mph', 'elevation_ft'))
      expect(keys(result.current.tableColumns).slice(0, 3)).toEqual(['name', 'wind_avg_mph', 'elevation_ft'])
      rerender(inputs())
      expect(keys(result.current.tableColumns).slice(0, 5)).toEqual(['name', ...WIND, 'elevation_ft'])
    })
  })

  // The Hazards key is virtual: it sorts by the row's warnings, the gravest
  // first, then the most, and a row warned of nothing last either way (#1155).
  it('sorts the Hazards column gravest first, then by count, with clear rows last', () => {
    const warned = (kind: PointSection['kind']) => (): PointSection => ({ kind, layer: kind, title: '', warning: true, rows: [], source: '' })
    const now = Date.now()
    const fire: FireProximity = {
      ...FIRE,
      warnings: new Map([
        [geoKey(NEAR.latitude, NEAR.longitude), fireWarning({ section: warned('fire') })],
        [geoKey(FAR.latitude, FAR.longitude), fireWarning({ section: warned('fire') })],
      ]),
    }
    const closure: ClosureProximity = {
      ...CLOSURE,
      warnings: new Map([[geoKey(NEAR.latitude, NEAR.longitude), closureWarning({ section: warned('closure-area') })]]),
    }
    // High at Far: one warning more than the fire, and the gravest.
    const high = avalancheZone({ danger_level: 4, valid_from: now - 3_600_000, valid_until: now + 86_400_000 })
    const avalanche: AvalancheRatings = { on: true, status: 'ready', ratings: new Map([[geoKey(FAR.latitude, FAR.longitude), { level: 4, zone: high }]]) }
    const at = (dir: 'asc' | 'desc') => inputs({ fire, closure, avalanche, detailSort: { key: HAZARDS_KEY, dir } })
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), { initialProps: at('asc') })
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Far', 'Near', 'Clear'])
    rerender(at('desc'))
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Near', 'Far', 'Clear'])
    // The layer off, no rating sorts a row: the two warnings at Near lead.
    rerender(inputs({ fire, closure, avalanche: AVALANCHE_OFF, detailSort: { key: HAZARDS_KEY, dir: 'asc' } }))
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Near', 'Far', 'Clear'])
  })

  // A header sort reorders the rows, and each keeps the rank the ranking gave
  // it, the number its marker wears (#579). The same rows come back while
  // nothing they are made from changes, so the memoized table does not redraw.
  it('keeps the ranking rank on each row through a header sort, on the same objects', () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs({ detailSort: { key: 'name', dir: 'desc' } }),
    })
    const first = result.current.tableRows
    expect(first.map((r) => [r.name, rankText(r, 0)])).toEqual([
      ['Near', '3'],
      ['Far', '2'],
      ['Clear', '1'],
    ])
    rerender(inputs({ detailSort: { key: 'name', dir: 'desc' } }))
    expect(result.current.tableRows[0]).toBe(first[0])
  })

  // The # header is a sort of its own (#698): ascending reads the ranking's
  // order and descending reverses it, each row keeping its stamped rank.
  it('sorts by the # header in either direction', () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs({ detailSort: { key: RANK_KEY, dir: 'asc' } }),
    })
    const read = () => result.current.tableRows.map((r) => [r.name, rankText(r, 0)])
    expect(read()).toEqual([
      ['Clear', '1'],
      ['Far', '2'],
      ['Near', '3'],
    ])
    rerender(inputs({ detailSort: { key: RANK_KEY, dir: 'desc' } }))
    expect(read()).toEqual([
      ['Near', '3'],
      ['Far', '2'],
      ['Clear', '1'],
    ])
  })

  // The download leaves in the order on screen, the # header's reverse too.
  it('downloads the rows in the # header order', async () => {
    const { result } = renderHook(() => useTableView(inputs({ detailSort: { key: RANK_KEY, dir: 'desc' } })))
    await act(() => result.current.handleDownloadCsv())
    expect(downloads).toHaveLength(1)
    // A ranked row's line opens with its rank and its name.
    const rows = downloads[0]
      .split(/\r?\n/)
      .filter((line) => /^\d+,/.test(line))
      .map((line) => line.split(',').slice(0, 2).join(','))
    expect(rows).toEqual(['3,Near', '2,Far', '1,Clear'])
  })

  // The Elevation column sorts by the number its cell shows (decision 0116): a
  // place with no recorded elevation sorts by the terrain height it was read
  // at, and only a row with neither lands last.
  it('sorts the Elevation column by the height shown, terrain height included', () => {
    const rows = [
      resultRow({ name: 'Placed', latitude: 47.4, longitude: -121.4, elevation_ft: 9000 }),
      resultRow({ name: 'Terrain', latitude: 47.5, longitude: -121.5, elevation_ft: null, terrain_ft: 7119 }),
      resultRow({ name: 'Blank', latitude: 47.6, longitude: -121.6, elevation_ft: null }),
    ]
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs({ results: rows, detailSort: { key: 'elevation_ft', dir: 'asc' } }),
    })
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Terrain', 'Placed', 'Blank'])
    rerender(inputs({ results: rows, detailSort: { key: 'elevation_ft', dir: 'desc' } }))
    expect(result.current.tableRows.map((r) => r.name)).toEqual(['Placed', 'Terrain', 'Blank'])
  })

  // One column for every hazard (#1155, record 0499), where Wildfire and
  // Closure stood, with avalanche danger in its cells while that layer is on.
  it('shows the Hazards column last and by default, and lists it in the picker', () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), { initialProps: inputs() })
    expect(keys(result.current.tableColumns).slice(-1)).toEqual([HAZARDS_KEY])
    expect(keys(result.current.allColumns)).toContain(HAZARDS_KEY)
    expect(result.current.pickerVisibleKeys.has(HAZARDS_KEY)).toBe(true)
    for (const gone of [WILDFIRE_KEY, CLOSURE_KEY, 'avalanche']) {
      expect(keys(result.current.allColumns)).not.toContain(gone)
    }
    // The layer moves what the cells say, never the columns.
    const before = keys(result.current.tableColumns)
    rerender(inputs({ avalanche: AVALANCHE_ON }))
    expect(keys(result.current.tableColumns)).toEqual(before)
    expect(result.current.columnsAtDefault).toBe(true)
  })

  it('stands Hazards at the first place of the columns it replaced in an order stored before it', () => {
    const stored = { ...NOTHING_STORED, columnOrder: ['name', WILDFIRE_KEY, 'type', CLOSURE_KEY] }
    const { result } = renderHook(() => useTableView(inputs({ storedView: stored })))
    expect(keys(result.current.tableColumns).slice(0, 4)).toEqual(['name', HAZARDS_KEY, 'type', SOURCE_KEY])
  })

  it('shows Hazards for a reader whose stored set showed either column it replaced', () => {
    const { result } = renderHook(() => useTableView(inputs({ storedView: { ...NOTHING_STORED, columns: new Set(['name', HAZARDS_KEY]) } })))
    expect(keys(result.current.tableColumns)).toContain(HAZARDS_KEY)
  })

  // The file keeps each check as a column of its own, the avalanche danger
  // filled only while its layer is on.
  it('downloads the checks as four columns, the avalanche danger only while its layer is on', async () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), { initialProps: inputs() })
    await act(() => result.current.handleDownloadCsv())
    const header = downloads[0].split('\r\n')[0].slice(1).split(',')
    expect(header.slice(-4)).toEqual(['Wildfire (mi)', 'Closure', 'Avalanche danger', 'Air quality'])
    expect(downloads[0]).not.toContain('until')
    const now = Date.now()
    const held = avalancheZone({ valid_from: now - 3_600_000, valid_until: now + 86_400_000 })
    rerender(inputs({ avalanche: { on: true, status: 'ready', ratings: new Map([[geoKey(NEAR.latitude, NEAR.longitude), { level: 3, zone: held }]]) } }))
    await act(() => result.current.handleDownloadCsv())
    const near = downloads[1].split('\r\n').find((line) => line.includes(',Near,'))!
    // Quoted, because the date holds a comma.
    expect(near).toMatch(/,"Considerable until [^"]+",$/)
  })

  it('labels the analyzed model rather than the panel one', () => {
    const models = [...MODELS, forecastModel({ id: 'icon_seamless', label: 'DWD ICON' })]
    const { result } = renderHook(() => useTableView(inputs({ models, forecastModel: 'icon_seamless' })))
    expect(result.current.analysisModelLabel).toBe('NOAA GFS')
    expect(result.current.partialNote).toBeNull()
  })

  // #803, W3: the archive answers with no model, so the column's dash says so
  // rather than crediting the picker's model with a reanalysis.
  it('labels no model over an archive report', () => {
    const archive = { ...REPORT, windowSource: 'archive' as const }
    const { result } = renderHook(() => useTableView(inputs({ analyzed: archive })))
    expect(result.current.analysisModelLabel).toBeNull()
  })

  // A chip promotion moves the panel's ranking model ahead of the report. The
  // rows stay the report's until the next Analyze: the analyzed model's rows
  // lead each group, and the model promoted out of the comparison has none.
  it('keeps the analyzed model rows after the panel ranking moves to another model', () => {
    const models = [
      ...MODELS,
      forecastModel({ id: 'ecmwf_ifs025', label: 'ECMWF IFS' }),
      forecastModel({ id: 'jma_seamless', label: 'JMA GSM' }),
    ]
    const shown = [
      { id: 'gfs_seamless', label: 'NOAA GFS', note: null },
      { id: 'jma_seamless', label: 'JMA GSM', note: null },
    ]
    const fetched = Object.fromEntries(ROWS.map((r) => [pairKey('jma_seamless', chartKey(r)), weatherResult()]))
    const { result } = renderHook(() =>
      useTableView(
        inputs({
          models,
          forecastModel: 'ecmwf_ifs025',
          comparingRows: true,
          shownModels: shown,
          compareResults: fetched,
          detailSort: RANKED,
        }),
      ),
    )
    const labels = result.current.tableRows.map((r) => (r as ModelRow).modelLabel)
    expect(labels.filter((l) => l === 'NOAA GFS')).toHaveLength(ROWS.length)
    expect(labels.filter((l) => l === 'JMA GSM')).toHaveLength(ROWS.length)
    expect(labels).not.toContain('ECMWF IFS')
  })

  // Under the ranking's own order a comparison reads one place at a time,
  // the report's row first, as `modelRowsFor` hands them over, and so it does
  // under the # header. Any other header click is what sorts across places.
  it('keeps compared rows grouped by destination in ranked order and under the # header', () => {
    const models = [...MODELS, forecastModel({ id: 'jma_seamless', label: 'JMA GSM' })]
    const shown = [
      { id: 'gfs_seamless', label: 'NOAA GFS', note: null },
      { id: 'jma_seamless', label: 'JMA GSM', note: null },
    ]
    // Ranked lowest first by precipitation, with JMA wetter than every GFS
    // row, so a sort on the ranking key would put all of GFS ahead of all of
    // JMA.
    const ranked = [
      resultRow({ name: 'A', latitude: 47.1, longitude: -121.1, precip_total_in: 0.1 }),
      resultRow({ name: 'B', latitude: 47.2, longitude: -121.2, precip_total_in: 0.2 }),
    ]
    const fetched = Object.fromEntries(
      ranked.map((r) => [pairKey('jma_seamless', chartKey(r)), weatherResult({ precip_total_in: 1 })]),
    )
    const base = inputs({
      results: ranked,
      models,
      comparingRows: true,
      shownModels: shown,
      compareResults: fetched,
      detailSort: RANKED,
    })
    const read = (rows: readonly unknown[]) =>
      rows.map((r) => `${(r as ModelRow).name} ${(r as ModelRow).modelLabel}`)
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: base,
    })
    expect(read(result.current.tableRows)).toEqual(['A NOAA GFS', 'A JMA GSM', 'B NOAA GFS', 'B JMA GSM'])
    rerender({ ...base, detailSort: { key: 'precip_total_in', dir: 'desc' } })
    expect(read(result.current.tableRows)).toEqual(['A JMA GSM', 'B JMA GSM', 'B NOAA GFS', 'A NOAA GFS'])
    // The # header sorts on the rank each place's rows share, and the sort is
    // stable, so a place's rows stay together, the report's row first, in
    // either direction (#698).
    rerender({ ...base, detailSort: { key: RANK_KEY, dir: 'asc' } })
    expect(read(result.current.tableRows)).toEqual(['A NOAA GFS', 'A JMA GSM', 'B NOAA GFS', 'B JMA GSM'])
    rerender({ ...base, detailSort: { key: RANK_KEY, dir: 'desc' } })
    expect(read(result.current.tableRows)).toEqual(['B NOAA GFS', 'B JMA GSM', 'A NOAA GFS', 'A JMA GSM'])
  })

  // The memoized table compares its props by reference, so a render that
  // changes nothing must hand it the same values and callbacks.
  it('keeps every value and callback across a render that changes nothing', () => {
    const { result, rerender } = renderHook((p: TableViewInputs) => useTableView(p), {
      initialProps: inputs(),
    })
    const before = result.current
    rerender(inputs())
    const after = result.current
    for (const name of [
      'tableRows',
      'tableColumns',
      'allColumns',
      'rowSources',
      'pickerVisibleKeys',
      'tableColWidths',
      'setTableColWidths',
      'legend',
      'handleColumnMove',
      'handleVisibilityChange',
      'handleDownloadCsv',
    ] as const) {
      expect(after[name], name).toBe(before[name])
    }
  })
})
