import { useCallback, type RefObject } from 'react'
import type { MapViewHandle } from '../components/MapView'
import type { AnalyzeResponse, DestinationResult } from '../types'
import { useChartCompare, type ChartCompareInputs } from './useChartCompare'
import { useResultsLayout } from './useResultsLayout'
import { useRowFocus } from './useRowFocus'
import { useTableView, type TableViewInputs } from './useTableView'
import { type PendingDestination, pendingAsResult } from '../utils/customList'
import type { SinglePanel } from '../utils/layout'
import { placeOfLine } from '../utils/model/modelCompare'

export interface ResultsViewInputs {
  /** The reader has the forecast player on (`useResultsLayout`'s `playerOn`). */
  playerOn?: boolean
  /** A phone's home indicator band (`useResultsLayout`'s `safeBottomPx`). */
  safeBottomPx?: number
  /** Collapse the sheet to its bar for the tutorial's marker step on a phone (#536). */
  collapsedOverride?: boolean | null
  /** Open the sheet at rest in this view for the tutorial's Results, Summary and Chart steps (`useResultsLayout`'s `restView`). */
  restView?: SinglePanel | 'summary' | null
  /** Hold a phone's sheet at its full stop (`useResultsLayout`'s `fullOverride`). */
  fullOverride?: boolean
  /** Hold a desk's results at one taller room (`useResultsLayout`'s `tallResults`). */
  tallResults?: boolean
  /** Whether a report is on screen. */
  showResults: boolean
  /** The committed response, null before the first analysis. */
  response: AnalyzeResponse | null
  /** The reader's own, where `response` is the tutorial's demonstration (`useResultsLayout`'s `ownResponse`). */
  ownResponse?: AnalyzeResponse | null
  /** The displayed rows. */
  results: DestinationResult[]
  /** The named destinations no analysis has covered yet. */
  pending: TableViewInputs['pending']
  /** The table header's sort. */
  detailSort: TableViewInputs['detailSort']
  /** Every stored view preference, read once at mount. */
  storedView: TableViewInputs['storedView']
  /** Docked under the map at a desktop width, a sheet over it on a phone. */
  isDesktop: boolean
  /** Height of the preview banner above the map, which a resize leaves alone. */
  bannerPx: number
  /** Moves once per committed report. */
  analysisSeq: number
  /** A run is under way, from the press of Analyze to its end (#337, record 0347). */
  arriving: boolean
  /** The displayed ranking. */
  sortBy: TableViewInputs['sortBy']
  /** The Bluebird score ranks the displayed report. */
  byScore: TableViewInputs['byScore']
  /** The displayed ranking's direction. */
  sortDesc: TableViewInputs['sortDesc']
  /** Whether the analyzed report is one hour. */
  pointSample: boolean
  /** The snapshot the held field was fetched under, null before the first analysis. */
  analyzed: TableViewInputs['analyzed']
  /** The published forecast models. */
  models: TableViewInputs['models']
  /** The chart's metric slots (`useChartMetrics`, #499). */
  chartMetrics: ChartCompareInputs['chartMetrics']
  /** The panel's model. */
  forecastModel: string
  /** The models ticked for the chart's comparison. */
  comparedModels: ChartCompareInputs['comparedModels']
  /** The forecast's hourly stamps. */
  times: ChartCompareInputs['times']
  /** The deployment's window bounds. */
  windowLimits: ChartCompareInputs['windowLimits']
  /** Which destinations stand near an active wildfire. */
  fire: TableViewInputs['fire']
  /** Which destinations stand inside an active Forest Service area closure. */
  closure: TableViewInputs['closure']
  /** The danger ratings of the zones destinations stand in, while the layer is on. */
  avalanche: TableViewInputs['avalanche']
  /** Every row's sources by `geoKey` (`useRowSources`), for the Source column. */
  sources: TableViewInputs['sources']
  /** The map, which the table's focus callbacks fly to a row. */
  mapRef: RefObject<MapViewHandle | null>
  /** A ranked row's ×, which a pending row's makes too (#832). */
  removeResult: (row: DestinationResult) => void
}

// Whether a report holds one hour, read off the hours the chart would plot.
const isOneHour = (report: AnalyzeResponse | null) => report?.times?.length === 1

/**
 * The results sheet's view: whether it shows, its layout, the comparison
 * chart, the table's shape and its file, and the table's callbacks that reach
 * the map. One call so the sheet takes one object, and so the three hooks keep
 * the order they had in `App.tsx`: the chart reads the layout's
 * `chartShowing`, and the table reads the chart's comparison.
 */
export function useResultsView({
  collapsedOverride = null,
  restView = null,
  fullOverride = false,
  tallResults = false,
  showResults,
  response,
  ownResponse = response,
  results,
  pending,
  detailSort,
  storedView,
  isDesktop,
  bannerPx,
  playerOn,
  safeBottomPx,
  analysisSeq,
  arriving,
  sortBy,
  byScore,
  sortDesc,
  pointSample,
  analyzed,
  models,
  chartMetrics,
  forecastModel,
  comparedModels,
  times,
  windowLimits,
  fire,
  closure,
  avalanche,
  sources,
  mapRef,
  removeResult,
}: ResultsViewInputs) {
  // A report stays on screen even when the knobs admit none of it. Collapsing
  // the panels would answer "why is nothing listed?" by removing the place the
  // answer goes, and the table's own empty row says which of the three reasons
  // it is.
  const showTable = showResults && (response !== null || pending.length > 0)

  const layout = useResultsLayout({
    modeChosen: storedView.modeChosen,
    isDesktop,
    bannerPx,
    playerOn,
    safeBottomPx,
    showTable,
    response,
    ownResponse,
    oneHour: isOneHour(response),
    ownOneHour: isOneHour(ownResponse),
    analysisSeq,
    running: arriving,
    collapsedOverride,
    restView,
    fullOverride,
    tallResults,
  })

  // ── The comparison chart (#232) ───────────────────────────────────────────
  const charts = useChartCompare({
    results,
    pending,
    chartMetrics,
    analyzed,
    analysisSeq,
    arriving,
    models,
    forecastModel,
    comparedModels,
    times,
    windowLimits,
    chartShowing: layout.chartShowing,
  })
  const { compare, pendingRows, comparingRows, shared } = charts

  // ── The table's shape and its file ──────────────────────────────────────────
  const tableView = useTableView({
    storedView,
    isDesktop,
    results,
    detailSort,
    sortBy,
    byScore,
    sortDesc,
    pointSample,
    analyzed,
    models,
    forecastModel,
    comparingRows,
    shownModels: compare.shown,
    compareResults: compare.results,
    compareReachEnds: compare.reachEnds,
    pending,
    pendingRows,
    shared,
    fire,
    closure,
    avalanche,
    sources,
  })

  // Stable identities for the table's callbacks, for the reason `NO_TIMES`
  // exists: an inline arrow is a new prop on every render.
  // A pending row of any source leaves as a ranked row does, as a removal the
  // Removed list can restore (TJ, 2026-11-03): a searched place is
  // unregistered with it, and a pasted or found one is filtered out while its
  // line or its ring stands.
  const onRemovePending = useCallback(
    (d: PendingDestination) => removeResult(pendingAsResult(d)),
    [removeResult],
  )
  // A row's name, or a press on its ground, opens its marker's or its dot's
  // card, and on a phone lowers the sheet first (`useRowFocus`, record
  // 0143); a tap on the map that opens a card lowers it the same way
  // (`lowerSheetFirst`, record 0266).
  const { onFocusResult, onFocusPending, lowerSheetFirst, raiseSheetThen } = useRowFocus({
    isDesktop,
    resultsCollapsed: layout.resultsCollapsed,
    collapse: layout.collapse,
    expand: layout.expand,
    mapRef,
  })

  // The chart's half of the hover link (record 0434): its lines are drawn on
  // one surface, so no element under the pointer carries a place's key.
  const onHoverLine = useCallback(
    (key: string | null) => mapRef.current?.hotRow(key === null ? null : placeOfLine(key), 'line'),
    [mapRef],
  )

  return {
    showTable,
    layout,
    charts,
    tableView,
    onRemovePending,
    onFocusResult,
    onFocusPending,
    onHoverLine,
    lowerSheetFirst,
    raiseSheetThen,
  }
}
