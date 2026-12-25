import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { createRef } from 'react'
import { type ResultsViewInputs, useResultsView } from './useResultsView'
import type { MapViewHandle } from '../components/MapView'
import type { AnalyzeResponse } from '../types'
import {
  analyzedSnapshot,
  chartMetricsOf,
  closureWarning,
  fireWarning,
  forecastModel,
  pendingDestination,
  resultRow,
} from '../testSupport/fixtures'
import { FALLBACK_WINDOW_LIMITS } from '../utils/forecastWindow'
import type { ViewPrefs } from '../utils/viewPrefs'

// The three hooks this one composes have suites of their own. What this suite
// is about is the wiring: which of them hears what, and in which order.
const fed = vi.hoisted(() => ({ layout: [] as unknown[], chart: [] as unknown[], table: [] as unknown[] }))
const COMPARE = { shown: ['shown'], results: { r: 1 }, reachEnds: { e: 2 } }
vi.mock('./useResultsLayout', async () => {
  const { useCallback, useState } = await import('react')
  return {
    useResultsLayout: (inputs: unknown) => {
      fed.layout.push(inputs)
      // The collapse chevron's state, held as the real hook holds it, for the
      // phone's row tap (record 0143).
      const [resultsCollapsed, setCollapsed] = useState(false)
      const collapse = useCallback(() => setCollapsed(true), [])
      return { chartShowing: true, isDragging: false, resultsCollapsed, collapse }
    },
  }
})
vi.mock('./useChartCompare', () => ({
  useChartCompare: (inputs: unknown) => {
    fed.chart.push(inputs)
    return { compare: COMPARE, pendingRows: ['pending row'], comparingRows: true }
  },
}))
vi.mock('./useTableView', () => ({
  useTableView: (inputs: unknown) => {
    fed.table.push(inputs)
    return { tableColumns: [] }
  },
}))

const ROW = resultRow()
const NO_PENDING: ResultsViewInputs['pending'] = []
const ONE_PENDING: ResultsViewInputs['pending'] = [pendingDestination()]
const BY_NAME: ResultsViewInputs['detailSort'] = { key: 'name', dir: 'asc' }
const STORED: ViewPrefs = { modeChosen: 'table', columns: null, modelColumn: null, columnOrder: null, legendOpen: null, sectionsOpen: null, controlsTab: null, chartLayout: null, showPlayer: null, layerOpacity: null, playbackSpeed: null }
const MODELS = [forecastModel()]
const NO_MODELS: string[] = []
const TIMES = [0, 3_600_000]
const FIRE: ResultsViewInputs['fire'] = { status: 'ready', warnings: new Map([['k', fireWarning()]]), uncovered: new Set() }
const AVALANCHE: ResultsViewInputs['avalanche'] = { on: false, status: 'ready', ratings: new Map() }
const CLOSURE: ResultsViewInputs['closure'] = {
  status: 'ready',
  warnings: new Map([['k', closureWarning()]]),
  uncovered: new Set(),
}
const SOURCES: ResultsViewInputs['sources'] = new Map([['k', ['Search']]])
const REPORT = analyzedSnapshot()
const RESPONSE: AnalyzeResponse = { results: [], total_queried: 0, total_matched: 0 }

function inputs(over: Partial<ResultsViewInputs> = {}): ResultsViewInputs {
  return {
    showResults: true,
    response: null,
    results: [ROW],
    pending: NO_PENDING,
    detailSort: BY_NAME,
    storedView: STORED,
    isDesktop: true,
    bannerPx: 0,
    analysisSeq: 1,
    arriving: false,
    sortBy: 'precip_total_in',
    byScore: false,
    sortDesc: true,
    pointSample: true,
    analyzed: REPORT,
    models: MODELS,
    chartMetrics: chartMetricsOf(),
    forecastModel: 'gfs_seamless',
    comparedModels: NO_MODELS,
    times: TIMES,
    windowLimits: FALLBACK_WINDOW_LIMITS,
    fire: FIRE,
    closure: CLOSURE,
    avalanche: AVALANCHE,
    sources: SOURCES,
    mapRef: createRef<MapViewHandle>(),
    removeResult: () => {},
    ...over,
  }
}

const last = <T,>(list: unknown[]) => list[list.length - 1] as T

beforeEach(() => {
  fed.layout.length = 0
  fed.chart.length = 0
  fed.table.length = 0
})

describe('useResultsView', () => {
  // The results area shows while a report or a named destination has
  // something to say, and only while results are on screen at all.
  it('shows the table for a report or a pending destination', () => {
    const shown = (over: Partial<ResultsViewInputs>) => renderHook(() => useResultsView(inputs(over))).result.current.showTable
    expect(shown({ response: null, pending: NO_PENDING })).toBe(false)
    expect(shown({ response: RESPONSE, pending: NO_PENDING })).toBe(true)
    expect(shown({ response: null, pending: ONE_PENDING })).toBe(true)
    expect(shown({ showResults: false, response: RESPONSE })).toBe(false)
  })

  it('feeds the layout its stored mode and whether the table shows', () => {
    renderHook(() => useResultsView(inputs({ response: RESPONSE })))
    expect(last(fed.layout)).toMatchObject({ modeChosen: 'table', showTable: true, isDesktop: true, analysisSeq: 1 })
  })

  // A report of one hour has no line to chart (record 0464), and the
  // tutorial's demonstration answers for itself, never for the reader's own.
  it('tells the layout which report is one hour', () => {
    const hour = { ...RESPONSE, times: [0] }
    const window = { ...RESPONSE, times: TIMES }
    const heard = (over: Partial<ResultsViewInputs>) => {
      renderHook(() => useResultsView(inputs(over)))
      return last(fed.layout)
    }
    expect(heard({ response: null })).toMatchObject({ oneHour: false, ownOneHour: false })
    expect(heard({ response: hour })).toMatchObject({ oneHour: true, ownOneHour: true })
    expect(heard({ response: window })).toMatchObject({ oneHour: false, ownOneHour: false })
    expect(heard({ response: window, ownResponse: hour })).toMatchObject({ oneHour: false, ownOneHour: true })
  })

  // The chart hears whether the layout shows it, and the table hears the
  // chart's comparison: the order the three had in App.tsx.
  it('passes the layout to the chart and the comparison to the table', () => {
    renderHook(() => useResultsView(inputs()))
    expect(last(fed.chart)).toMatchObject({ chartShowing: true, times: TIMES, comparedModels: NO_MODELS })
    expect(last(fed.table)).toMatchObject({
      comparingRows: true,
      shownModels: COMPARE.shown,
      compareResults: COMPARE.results,
      compareReachEnds: COMPARE.reachEnds,
      pendingRows: ['pending row'],
      sortDesc: true,
      pointSample: true,
      fire: FIRE,
      closure: CLOSURE,
      avalanche: AVALANCHE,
      sources: SOURCES,
    })
  })

  // The table's rows are memoized, so its callbacks must keep one identity
  // for as long as what they close over does.
  it('keeps the table callbacks stable across renders', () => {
    const mapRef = createRef<MapViewHandle>()
    const removeResult = () => {}
    const { result, rerender } = renderHook(() => useResultsView(inputs({ mapRef, removeResult })))
    const first = result.current
    rerender()
    expect(result.current.onRemovePending).toBe(first.onRemovePending)
    expect(result.current.onFocusResult).toBe(first.onFocusResult)
    expect(result.current.onFocusPending).toBe(first.onFocusPending)
    expect(result.current.onHoverLine).toBe(first.onHoverLine)
  })

  // Whatever named it, a pending row leaves as a removal, the ranked row's ×
  // (#832), so the Removed list can bring it back.
  it('removes a pending destination of any source and flies the map to a row', () => {
    const removeResult = vi.fn()
    const focusResult = vi.fn()
    const focusPoint = vi.fn()
    const mapRef = { current: { focusResult, focusPoint } as unknown as MapViewHandle }
    const { result } = renderHook(() => useResultsView(inputs({ mapRef, removeResult })))
    result.current.onRemovePending(pendingDestination({ source: 'csv', name: 'Pasted', latitude: 47.5, longitude: -121.5 }))
    expect(removeResult).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Pasted', type: 'custom', latitude: 47.5, longitude: -121.5 }),
    )
    result.current.onFocusResult(ROW)
    expect(focusResult).toHaveBeenCalledWith(ROW)
    result.current.onFocusPending({ latitude: 1, longitude: 2 })
    expect(focusPoint).toHaveBeenCalledWith({ latitude: 1, longitude: 2 })
  })

  // On a phone the sheet drops to its bar first, and the popup opens in the
  // render after, framed for the bar (record 0143).
  it('lowers a phone sheet before it opens a row\'s popup', async () => {
    const focusResult = vi.fn()
    const mapRef = { current: { focusResult } as unknown as MapViewHandle }
    const { result } = renderHook(() => useResultsView(inputs({ mapRef, isDesktop: false })))
    // The card opens once React is done lowering the sheet, so this waits.
    await act(async () => result.current.onFocusResult(ROW))
    expect(result.current.layout.resultsCollapsed).toBe(true)
    expect(focusResult).toHaveBeenCalledOnce()
    expect(focusResult).toHaveBeenCalledWith(ROW)
    // Already down, the next tap opens straight away.
    act(() => result.current.onFocusResult(ROW))
    expect(focusResult).toHaveBeenCalledTimes(2)
  })
})
