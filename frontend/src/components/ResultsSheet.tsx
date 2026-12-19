import { useLayoutEffect, useRef, useState } from 'react'
import type { ChartCompare } from '../hooks/useChartCompare'
import type { PresentedReport } from '../hooks/usePresentedReport'
import type { Removals } from '../hooks/useRemovals'
import type { ResultsLayout } from '../hooks/useResultsLayout'
import type { TableView } from '../hooks/useTableView'
import ColumnsPicker from './ColumnsPicker'
import ModelsPicker from './ModelsPicker'
import RemovedPicker from './RemovedPicker'
import ResultsBar from './ResultsBar'
import ResultsPanels, { type ResultsPanelsProps } from './ResultsPanels'
import { type RankedOver, resultsHeading } from '../metrics'
import { takeOrphanedFocus } from '../hooks/useFocusHandoff'
import { LAYER, MOTION, SAFE_AREA, SR_ONLY, SURFACE_SHEET, TYPE_DESK } from '../styles'

interface ResultsSheetProps
  extends Omit<
    ResultsPanelsProps,
    | 'layout'
    | 'charts'
    | 'tableView'
    | 'report'
    | 'pending'
    | 'removeResult'
    | 'onRemovePending'
    | 'onFocusResult'
    | 'onHoverLine'
    | 'onFocusPending'
    // Read off `isDesktop` here (#696, record 0202).
    | 'chartPhone'
    | 'panesMove'
    // Read off the layout's collapse here (record 0202).
    | 'collapsed'
  > {
  /** The sheet's view (`useResultsView`): whether it shows, its layout, the chart, the table and the table's callbacks. */
  resultsView: ResultsSheetView
  /** Whether a report is on screen. */
  showResults: boolean
  /** Docked under the map at a desktop width, a sheet over it on a phone. */
  isDesktop: boolean
  /** The ranking's direction, which the bar's title names. */
  sortDesc: boolean
  /** What the report's numbers were read over, which the title says. */
  over: RankedOver
  /** The score ranks the field in place of `sortBy` (record 0359). */
  byScore: boolean
  /** The displayed rows, the title's parts and the header sort (`usePresentedReport`). */
  report: Pick<
    PresentedReport,
    'results' | 'field' | 'windowTitle' | 'detailSort' | 'sortDetail' | 'pending' | 'rowCount' | 'emptyReason'
  >
  /** The removed rows and the ways back (`useRemovals`). */
  removals: Pick<Removals, 'removed' | 'removeResult' | 'restoreRemoved' | 'restoreAllRemoved'>
  /** Bumped once per committed report, which is when the bar's title is announced. */
  analysisSeq: number
}

/** What the sheet reads of `useResultsView`. */
interface ResultsSheetView {
  /** Whether the results area shows at all. */
  showTable: boolean
  /** The sheet's element, its fold, its mode and its panel sizes (`useResultsLayout`). */
  layout: Pick<
    ResultsLayout,
    | 'sheetRef'
    | 'sheetRaised'
    | 'barRef'
    | 'legendRef'
    | 'roomHoldPx'
    | 'onSlid'
    | 'panesStill'
    | 'resultsCollapsed'
    | 'toggleCollapsed'
    | 'resultsMode'
    | 'chooseResultsMode'
    | 'bothHasRoom'
    | 'chartGrip'
    | 'chartPanelPx'
    | 'chartPaneRef'
    | 'tableGrip'
    | 'tableBodyPx'
    | 'raiseChart'
  >
  /** The chart and the comparison, and the Models popover's list (`useChartCompare`). */
  charts: Pick<
    ChartCompare,
    | 'chart'
    | 'chartMetrics'
    | 'compare'
    | 'rowChartColor'
    | 'shared'
    | 'selectedModelRows'
    | 'hiddenModels'
    | 'toggleHiddenModel'
    | 'showAllModels'
    | 'compareWait'
    | 'compareNotes'
  >
  /** The table's shape and its file (`useTableView`). */
  tableView: TableView
  /** Removes a named destination no analysis has covered yet. */
  onRemovePending: ResultsPanelsProps['onRemovePending']
  /** Flies the map to a ranked row. */
  onFocusResult: ResultsPanelsProps['onFocusResult']
  /** Flies the map to a destination not yet forecast. */
  onFocusPending: ResultsPanelsProps['onFocusPending']
  /** Rings the marker of the chart line under the pointer (record 0434). */
  onHoverLine: ResultsPanelsProps['onHoverLine']
}

/**
 * The results: the bar, the chart and table panels, and the three popovers
 * the bar opens (#409 cut them out of `App.tsx`).
 *
 * Docked below the map on desktop; on a phone the same results stand
 * on the map's bottom edge as a sheet, so the map keeps its full
 * height and its legends keep their room (#249). One surface either
 * way — only where it sits changes.
 *
 * The popovers render whether the sheet does or not, as they did beside it:
 * each is closed until its trigger, which only the sheet draws, opens it.
 */
export default function ResultsSheet({
  chartTooltipIndex = null,
  chartTour,
  resultsView,
  showResults,
  isDesktop,
  sortDesc,
  byScore,
  report,
  removals,
  analysisSeq,
  sortBy,
  over,
  pointSample,
  forecastTimes,
  playbackIndex,
  timelineAxes,
  movePlayheadTo,
  fire,
  closure,
  avalanche,
  pendingHeights,
  modelId,
}: ResultsSheetProps) {
  const { showTable, layout, charts, tableView, onRemovePending, onFocusResult, onFocusPending, onHoverLine } = resultsView
  const { sheetRef, barRef, resultsCollapsed, toggleCollapsed, resultsMode, chooseResultsMode, bothHasRoom } = layout
  const { results, windowTitle, pending, rowCount } = report
  const { selectedModelRows, hiddenModels, toggleHiddenModel, showAllModels, compareWait, compareNotes } = charts
  const {
    allColumns,
    pickerVisibleKeys,
    columnsAtDefault,
    resetColumns,
    handleVisibilityChange,
    handleColumnMove,
    handleDownloadCsv,
  } = tableView
  const { removed, removeResult, restoreRemoved, restoreAllRemoved } = removals

  // Each popover's open flag and its trigger. Nothing outside the sheet opens
  // one, so nothing outside it holds them.
  // Each menu stands 4px under the button that opened it at a desk (record
  // 0201); on a phone each is a bottom sheet instead (#696; record 0136).
  const sheet = !isDesktop
  const columnsButtonRef = useRef<HTMLButtonElement>(null)
  const modelsButtonRef = useRef<HTMLButtonElement>(null)
  const removedButtonRef = useRef<HTMLButtonElement>(null)
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [modelsOpen, setModelsOpen] = useState(false)
  const [removedOpen, setRemovedOpen] = useState(false)
  // Removed greys at zero (record 0224), so the menu closes once nothing is
  // removed, whatever emptied it. Set while rendering, so the commit that
  // empties the list is the one that shuts the menu.
  if (removedOpen && removed.size === 0) setRemovedOpen(false)
  // Restoring the last removed row takes its Restore button, the menu and the
  // Removed button out from under the keyboard. The row brought back takes it,
  // by its name's button in the table, or Columns when the table is not
  // showing it: under the limit's cut, outside a bound, or in Chart (#576).
  const restoredKeys = useRef<readonly string[]>([])
  const restoreOne = (key: string) => {
    restoredKeys.current = [key]
    restoreRemoved(key)
  }
  const restoreAll = () => {
    restoredKeys.current = [...removed.keys()]
    restoreAllRemoved()
  }
  useLayoutEffect(() => {
    if (removed.size > 0 || restoredKeys.current.length === 0) return
    const keys = new Set(restoredKeys.current)
    restoredKeys.current = []
    const rows = sheetRef.current?.querySelectorAll<HTMLElement>('[data-results-table] tr[data-key]') ?? []
    const row = [...rows].find((tr) => keys.has(tr.dataset.key ?? ''))
    takeOrphanedFocus(row?.querySelector<HTMLElement>('[data-row-name]') ?? null)
    takeOrphanedFocus(columnsButtonRef.current)
  }, [removed.size, sheetRef])

  // What a committed report says to a screen reader: the bar's own title, as
  // it reads in the commit that brought the report (#576). Held per report
  // rather than following the title, because a live sort or bound retitles the
  // bar on every keystroke and announcing each one would drown the reader.
  // Set while rendering, the way React derives state from a prop that moved,
  // so the words land in the same commit as the rows.
  const heading = resultsHeading(sortBy, sortDesc, over, rowCount, pending.length, byScore)
  const [announced, setAnnounced] = useState({ seq: analysisSeq, text: '' })
  if (announced.seq !== analysisSeq) setAnnounced({ seq: analysisSeq, text: heading })

  return (
    <>
      {/* Mounted for good, empty until the first report: a region that
          arrives holding its text is not announced. */}
      <div role="status" className={SR_ONLY}>
        {announced.text}
      </div>
      {showTable && (
        <div
          ref={sheetRef}
          data-tour="results"
          onTransitionEnd={layout.onSlid}
          style={isDesktop && layout.roomHoldPx !== null ? { height: `${layout.roomHoldPx}px` } : undefined}
          className={
            isDesktop
              ? 'flex flex-shrink-0 flex-col bg-panel' +
                // A press's view is whole from the first frame, and the
                // results slide to its height (record 0465). Worn for the
                // slide alone: a grip's drag must not chase the pointer.
                (layout.roomHoldPx !== null ? ` overflow-hidden ${MOTION.room}` : '')
              : // The sheet's surface runs under a phone's home indicator and
                // its grip and header stand above it (record 0145). Never
                // taller than the map: at full screen (#837) its panels are
                // sized from the header's estimate, and a header taller than
                // that clips the table's foot rather than lifting the bar off
                // the top of the screen.
                `absolute inset-x-0 bottom-0 max-h-full flex flex-col ${TYPE_DESK} ${SURFACE_SHEET} ${SAFE_AREA.pad} ${
                  layout.sheetRaised ? LAYER.sheetRaised : LAYER.sheet
                }`
          }
        >
          <ResultsBar
            barRef={barRef}
            sortBy={sortBy}
            sortDesc={sortDesc}
            byScore={byScore}
            over={over}
            rowCount={rowCount}
            pendingCount={pending.length}
            windowTitle={windowTitle}
            resultsCollapsed={resultsCollapsed}
            toggleCollapsed={toggleCollapsed}
            showResults={showResults}
            resultsMode={resultsMode}
            chooseResultsMode={chooseResultsMode}
            bothHasRoom={bothHasRoom}
            showTable={showTable}
            sheet={sheet}
            columnsButtonRef={columnsButtonRef}
            onToggleColumns={() => setColumnsOpen(!columnsOpen)}
            columnsOpen={columnsOpen}
            modelsButtonRef={modelsButtonRef}
            onToggleModels={() => setModelsOpen(!modelsOpen)}
            modelsOpen={modelsOpen}
            removedButtonRef={removedButtonRef}
            onToggleRemoved={() => setRemovedOpen(!removedOpen)}
            removedOpen={removedOpen}
            removedCount={removed.size}
            canDownload={results.length > 0 || pending.length > 0}
            onDownloadCsv={handleDownloadCsv}
            compareWait={compareWait}
            compareNotes={compareNotes}
          />
          {/* A desk keeps the panels while collapsed, so the chevron shuts
              and opens their frames at the panel's speed (record 0202); a
              phone's sheet drops them. */}
          {(isDesktop || !resultsCollapsed) && (
            <ResultsPanels
              layout={layout}
              charts={charts}
              chartTooltipIndex={chartTooltipIndex}
              chartTour={chartTour}
              tableView={tableView}
              report={report}
              pending={pending}
              removeResult={removeResult}
              sortBy={sortBy}
              byScore={byScore}
              sortDesc={sortDesc}
              chartPhone={!isDesktop}
              panesMove={isDesktop}
              collapsed={resultsCollapsed}
              pointSample={pointSample}
              over={over}
              forecastTimes={forecastTimes}
              playbackIndex={playbackIndex}
              timelineAxes={timelineAxes}
              movePlayheadTo={movePlayheadTo}
              fire={fire}
              closure={closure}
              avalanche={avalanche}
              pendingHeights={pendingHeights}
              modelId={modelId}
              onRemovePending={onRemovePending}
              onFocusResult={onFocusResult}
              onFocusPending={onFocusPending}
              onHoverLine={onHoverLine}
            />
          )}
        </div>
      )}

      {/* Columns picker popover */}
      <ColumnsPicker
        open={columnsOpen}
        onOpenChange={setColumnsOpen}
        // Model is always offered, whatever the report holds: a column a
        // reader can never see is a column they cannot ask for.
        columns={allColumns}
        rankedBy={byScore ? null : sortBy}
        visibleKeys={pickerVisibleKeys}
        onVisibilityChange={handleVisibilityChange}
        onColumnMove={handleColumnMove}
        onReset={resetColumns}
        atDefault={columnsAtDefault}
        triggerRef={columnsButtonRef}
        sheet={sheet}
      />

      {/* Model visibility popover */}
      <ModelsPicker
        open={modelsOpen}
        onOpenChange={setModelsOpen}
        models={selectedModelRows}
        hidden={hiddenModels}
        onToggle={toggleHiddenModel}
        onReset={showAllModels}
        triggerRef={modelsButtonRef}
        sheet={sheet}
      />

      {/* Removed rows popover */}
      <RemovedPicker
        open={removedOpen}
        onOpenChange={setRemovedOpen}
        entries={[...removed.entries()]}
        onRestore={restoreOne}
        onRestoreAll={restoreAll}
        triggerRef={removedButtonRef}
        sheet={sheet}
      />
    </>
  )
}
