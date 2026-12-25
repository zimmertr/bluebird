import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { AnalyzedView } from './analyzeTypes'
import type { ForecastModelOption } from './useCapabilities'
import type { AvalancheRatings } from './useAvalancheRatings'
import type { ClosureProximity } from './useClosureProximity'
import type { FireProximity } from './useFireProximity'
import type { ComparedModel } from './useModelCompare'
import { familyOf, windowAggregate } from '../metrics'
import { chartKey } from '../utils/chart/chartData'
import { NAME_DEFAULT_PX } from '../utils/columnResize'
import type { PendingDestination } from '../utils/customList'
import {
  type ModelEnd,
  type ModelRow,
  PARTIAL_COVERAGE_NOTE,
  legendEntries,
  modelRowsFor,
  partialModels,
} from '../utils/model/modelCompare'
import type { WeatherResult } from '../utils/openMeteo'
import { geoKey } from '../utils/points'
import { sourceText } from '../utils/results/rowSources'
import { compareValues, isRankingOrder } from '../utils/sortResults'
import {
  AVALANCHE_KEY,
  BEST_WINDOW_KEY,
  type ColDef,
  CLOSURE_KEY,
  FLAG_COLS,
  MODEL_KEY,
  RANK_KEY,
  SOURCE_KEY,
  type SortDir,
  type SortKey,
  WILDFIRE_KEY,
  applyColumnOrder,
  choiceFromPoint,
  displayedColumns,
  moveColumn,
  moveGroup,
  orderWithSource,
  typeAndSourceLast,
  visibleColumns,
  withModelColumn,
  withAvalancheColumn,
  withScoreColumn,
  SCORE_KEY,
  shownElevationFt,
  shownKeys,
} from '../utils/tableColumns'
import { type ViewPrefs, writeViewPrefs } from '../utils/viewPrefs'
import { HAZARDS_KEY, hazardRank, rowHazards } from '../lab/hazards'
import { useLab } from '../lab/state'

// No compared model ends early: one identity, so the memo below hands the same
// empty list on every render where nothing is short.
const NO_PARTIAL_MODELS: readonly ModelEnd[] = []

// The file's writer, in a chunk of its own: the first screen has no row to
// download and no room in its budget (`.github/lighthouserc.js`, #1117).
const loadExport = () => import('../utils/exportCsv')

export interface TableViewInputs {
  /** The stored preferences, read once by App for the mount; only the first render reads them. */
  storedView: ViewPrefs
  /** A desk's width, where the Name column opens at its measured 25 characters; a phone's opens at its widest name, capped. */
  isDesktop: boolean
  /** The displayed rows, in ranking order (`usePresentedReport`). */
  results: DestinationResult[]
  /** The table's own header sort, which reorders rows without re-ranking them. */
  detailSort: { key: SortKey; dir: SortDir }
  /** The ranking, whose metric group leads the columns. */
  sortBy: SortBy
  /** The Bluebird score ranks, so no metric group leads, whatever `sortBy` holds (`rankedGroup`). */
  byScore: boolean
  /** The direction of the ranking in force, the order the rows arrive in. */
  sortDesc: boolean
  /** Whether the window is a single hour, which relabels every metric column. */
  pointSample: boolean
  /** The committed report's snapshot: its model and its window. */
  analyzed: AnalyzedView | null
  /** The deployment's models (`/api/capabilities`), for the analysis model's label. */
  models: readonly ForecastModelOption[]
  /**
   * The panel's model, which names the Model column only before any report
   * has committed. Never the rows' model: the panel's ranking can move ahead
   * of the report (a chip promotion), and the rows stay the report's until
   * the next Analyze.
   */
  forecastModel: string
  /** Whether several models' rows are on display (`useChartCompare`). */
  comparingRows: boolean
  /** The compared models on display, in the picker's order (`compare.shown`). */
  shownModels: readonly ComparedModel[]
  /** Every compared model's answer, keyed by model and destination. */
  compareResults: Readonly<Record<string, WeatherResult>>
  /** Where each compared model's reach ends, by model. */
  compareReachEnds: Readonly<Record<string, number>>
  /** Named destinations no analysis has covered, which the file carries as blank rows. */
  pending: PendingDestination[]
  /** The same destinations as the chart's pseudo-rows (`useChartCompare`), for the legend. */
  pendingRows: DestinationResult[]
  /** The names two places on screen share (`useChartCompare`), which the legend names the type beside. */
  shared: ReadonlySet<string>
  /** The wildfire check (`useFireProximity`), which sorts and fills the wildfire column. */
  fire: FireProximity
  /** The closure check (`useClosureProximity`), which sorts and fills the Closure column. */
  closure: ClosureProximity
  /** The zones' danger ratings (`useAvalancheRatings`), which stand, sort and fill the Avalanche danger column. */
  avalanche: AvalancheRatings
  /** Every row's sources by `geoKey` (`useRowSources`), which sort and fill the Source column and the file's. */
  sources: ReadonlyMap<string, readonly string[]>
}

/**
 * The results table's shape: which columns it draws and in what order, how
 * wide, which rows under a comparison and in what order, and the CSV file
 * that leaves with the same shape.
 *
 * The column rules are pure, in `utils/tableColumns.ts`; the file is
 * `utils/exportCsv.ts`. This hook holds the reader's answers (visibility, the
 * Model column, the order, the widths) and the three effects that keep them.
 */
export function useTableView({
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
  shownModels,
  compareResults,
  compareReachEnds,
  pending,
  pendingRows,
  shared,
  fire,
  closure,
  avalanche,
  sources,
}: TableViewInputs) {
  // Whether the report's rows carry a score (record 0359), which stands the
  // Score column after the name. The tutorial's demonstration carries none.
  const scored = useMemo(() => results.some((r) => r.score != null), [results])
  // Which columns the table displays (null = use default narrowed set, Set = user choice).
  // The CSV export always gets the full displayedColumns set regardless.
  const [columnVisibility, setColumnVisibility] = useState<Set<string> | null>(
    () => storedView.columns,
  )
  // The Model column's own switch, which is three-valued rather than two.
  //
  // It is in the Columns picker like every other column (TJ, 2026-09-14), but
  // unlike every other column its DEFAULT depends on the report: with one model
  // every row would carry the same name, and with several the column is what
  // tells a destination's rows apart. So `null` means "follow the model count"
  // and a boolean is the reader's own answer, which then stands whatever the
  // count does. Folding it into `columnVisibility` instead would freeze the
  // default the first time the reader touched ANY column, and a later
  // comparison would then come up without the column that explains it.
  const [modelColumn, setModelColumn] = useState<boolean | null>(() => storedView.modelColumn)

  // The order the reader dragged the columns into, or null for the automatic
  // one (#360). A list of keys rather than positions, so a column the list
  // predates keeps its place instead of vanishing; `applyColumnOrder` owns that
  // rule.
  //
  // It is discarded whenever the ranking changes (TJ, 2026-09-14): `Rank by`
  // pulls the ranked metric group to the front, and the maintainer chose to let
  // it win rather than have a stored order suppress the one thing the ranking
  // does to the columns.
  //
  // An order stored before the Source column existed takes it beside Type,
  // wherever the reader stood Type (#1129, `orderWithSource`), once, as it is
  // read: every order made after it names Source itself.
  const [columnOrder, setColumnOrder] = useState<readonly string[] | null>(
    () => orderWithSource(storedView.columnOrder),
  )

  // Persist the table's shape whenever it changes. One write for all three:
  // they are read back together, and `writeViewPrefs` drops a null rather than
  // storing one, so "the reader has not answered" survives a reload as the
  // absence it is and the report still decides.
  useEffect(() => {
    writeViewPrefs({ columns: columnVisibility, modelColumn, columnOrder })
  }, [columnVisibility, modelColumn, columnOrder])

  // Column widths the user has set (px by key). Held here rather than in the
  // table so a mode switch or the collapse chevron, both of which unmount
  // the table, cannot reset them. Session-only by design: a width is a
  // reading posture, not a preference. At a desk Name opens at the measured
  // 25-character width and everything else natural. On a phone Name opens
  // natural too (#696; record 0142): its widest name, which `TABLE.nameCap`
  // stops at 45% of the sheet, because the column stands still over the ones
  // that scroll and 184px of a 360px phone was half its numbers. A width the
  // reader sets, by a drag or a fit, is held at either.
  const [setWidths, setTableColWidths] = useState<Record<string, number>>({})
  const tableColWidths = useMemo(
    () => (isDesktop && setWidths.name === undefined ? { name: NAME_DEFAULT_PX, ...setWidths } : setWidths),
    [isDesktop, setWidths],
  )
  // A point-sample flip relabels the metric columns under the SAME keys
  // (the collapsed bare-noun header and the windowed aggregate header both
  // live at one key), so a width fitted under one regime clips the other
  // regime's longer header. The metric columns re-open at their natural width
  // when the regime changes; the identity columns keep theirs, since their
  // labels never change.
  useEffect(() => {
    setTableColWidths((w) =>
      Object.fromEntries(
        Object.entries(w).filter(([k]) => k === 'name' || k === 'type' || k === 'elevation_ft' || k === SOURCE_KEY),
      ),
    )
  }, [pointSample])

  // The metric whose columns lead and stay shown, or null while the score ranks.
  const rankedBy = byScore ? null : sortBy
  const csvColumns = useMemo(() => displayedColumns(pointSample, rankedBy), [pointSample, rankedBy])
  // Every column of a window, whatever this report covers: what the reader's
  // choice and order are kept in, and what the file carries. A point sample's
  // file keeps every aggregate too, the same hour's number repeated, so a
  // file's header never depends on the window.
  const fileColumns = useMemo(() => displayedColumns(false, rankedBy), [rankedBy])
  // Every column is on by default: the table scrolls sideways rather than
  // opening narrowed (TJ's call in the #242 review). A stored choice from the
  // Columns picker still wins; null means "all of them". The choice is always
  // a window's columns, and `shownKeys` reads it for a single hour.
  const chosenKeys = useMemo(
    () =>
      columnVisibility ?? new Set([...fileColumns.map((c) => c.key as string), SOURCE_KEY, WILDFIRE_KEY, CLOSURE_KEY]),
    [columnVisibility, fileColumns],
  )
  const effectiveVisibleKeys = useMemo(() => shownKeys(chosenKeys, pointSample), [chosenKeys, pointSample])

  // Whether the Model column is drawn: the reader's answer if they gave one,
  // and otherwise the model count. See `modelColumn` above for why the switch
  // has three values rather than two.
  const modelColumnOn = modelColumn ?? comparingRows
  // What the Columns picker shows ticked. The Model column rides beside the
  // visibility set rather than inside it, so it is added here, at the one place
  // that draws the picker.
  const pickerVisibleKeys = useMemo(() => {
    const keys = new Set(effectiveVisibleKeys)
    if (modelColumnOn) keys.add(MODEL_KEY)
    else keys.delete(MODEL_KEY)
    return keys
  }, [effectiveVisibleKeys, modelColumnOn])

  // The picker's Reset all (record 0209): the two answers forgotten, so every
  // column is on and the Model column follows the model count again. Greyed
  // while the picker already shows that, which is read off the boxes rather
  // than off the two answers: a reader who ticked every box back by hand is
  // at the default too, and a Reset all that still offered would do nothing.
  const columnsAtDefault = useMemo(
    () =>
      [...csvColumns.map((c) => c.key as string), SOURCE_KEY, WILDFIRE_KEY, CLOSURE_KEY].every((key) =>
        pickerVisibleKeys.has(key),
      ) &&
      pickerVisibleKeys.has(MODEL_KEY) === comparingRows,
    [csvColumns, comparingRows, pickerVisibleKeys],
  )
  const resetColumns = useCallback(() => {
    setColumnVisibility(null)
    setModelColumn(null)
  }, [])

  // The ranking pulls its own metric group to the front, and the maintainer
  // chose to let it win over an order the reader set (TJ, 2026-09-14). Keyed on
  // the ranking alone: a live sort, a limit or a bound re-presents the same
  // columns and must not throw the order away.
  //
  // Skipping the first run is what makes the order survive a reload: an effect
  // keyed on a value fires on mount as well as on change, so without the ref
  // the stored order was discarded by the very render that read it.
  const rankedOnce = useRef(false)
  useEffect(() => {
    if (!rankedOnce.current) {
      rankedOnce.current = true
      return
    }
    setColumnOrder(null)
  }, [rankedBy])

  // The model every row came from when only one did, so the column says
  // something rather than a dash on a report with no comparison. The ANALYZED
  // model, not the panel's: the numbers are the analysis's, and the picker can
  // move after it. None over an archive report (#803, W3): the archive
  // answers from a reanalysis with no `models=`, so naming the picker's model
  // there credited it with numbers it never produced, and the column's dash
  // says no model, which is the truth `Archive data uses no forecast model.`
  // already tells the panel.
  const analysisModelLabel =
    analyzed?.windowSource === 'archive'
      ? null
      : (models.find((m) => m.id === (analyzed?.forecastModel ?? forecastModel))?.label ?? null)

  // Every displayed row under every model that answered, grouped by
  // destination. `modelRowsFor` owns the rules; this only decides whether to
  // ask, and names the ANALYZED model as the one whose rows are the report's
  // own. Naming the panel's instead lost the report after a chip promotion:
  // its model was then treated as a compared one, which the compare fetch
  // never holds, so every one of its rows was skipped until the next Analyze.
  const rankingId = analyzed?.forecastModel ?? forecastModel
  const comparedTableRows = useMemo(() => {
    if (!comparingRows) return null
    return modelRowsFor(
      results,
      shownModels.map((m) => ({ id: m.id, label: m.label })),
      rankingId,
      compareResults,
      chartKey,
      compareReachEnds,
    )
  }, [comparingRows, results, shownModels, compareResults, compareReachEnds, rankingId])

  // The compared models whose rows on display cover fewer hours than the
  // window, in the picker's order. One derivation for the table's footnote and
  // the file's metadata rows, so the two cannot name different models.
  const partial = useMemo(
    () => (comparedTableRows ? partialModels(shownModels, comparedTableRows) : NO_PARTIAL_MODELS),
    [comparedTableRows, shownModels],
  )
  // A string rather than the list, so the memoized table compares it by value.
  const partialNote = partial.length > 0 ? PARTIAL_COVERAGE_NOTE : null

  // The chart-only legend's chips: the rows the table would show, so a chip is
  // a line whenever models are compared. `legendEntries` owns the rules.
  const legend = useMemo(
    () => legendEntries(comparedTableRows ?? results, pendingRows, comparingRows, shared),
    [comparedTableRows, results, pendingRows, comparingRows, shared],
  )

  // Nulls sort last in both directions; string columns use numeric collation so
  // a pasted list numbered 1..100 reads in order. See compareValues. The
  // wildfire column's key is virtual: its value is the warning's mileage, so a
  // clear row and an uncovered row are both null and land last either way.
  // The Closure column's is virtual too, and sorts by the order's NAME: rows
  // inside a closure group by the order that closed them, and a cleared or
  // uncovered row is null and lands last in either direction, as a clear
  // wildfire row does. The Source column's is virtual as well and sorts by
  // the cell's own line, so a list's rows stand together and a row with one
  // source more follows its list's. The # header sorts by the stamped rank below; the sort
  // is stable, so a comparison's rows, which share their destination's rank,
  // stay grouped as `modelRowsFor` handed them over, the report's row first,
  // whichever way it runs (#698).
  const fireWarnings = fire.warnings
  const closureWarnings = closure.warnings
  // The Avalanche danger column sorts by the level's number, so Considerable
  // stands over Moderate rather than under it, and a row with no rating is null
  // and last.
  const avalancheRatings = avalanche.ratings
  // Each row stamped with its place in the RANKING before a header sort moves
  // it, so the # column and the file's Rank name the same destination the
  // marker and its popup do (the maintainer, 2026-10-01, #579; record 0070).
  // A comparison's rows carry the same stamp already (`modelRowsFor`). Its own
  // memo, keyed on the ranking alone, so a header sort reorders the same row
  // objects rather than minting new ones for the memoized table.
  const rankedRows = useMemo(() => results.map((r, i) => ({ ...r, rank: i + 1 })), [results])
  // Until a header click, the rows stay in the order they arrived in, which is
  // the ranking's. Re-sorting them by the ranking's own key restated the
  // ranking at best for one row per place, and under a comparison it pulled
  // each place's models apart (ranks reading 1, 1, 1, 2, 1, 2, 3), where
  // `modelRowsFor` hands them over grouped with the report's row first.
  // Under the score the ranking is the score, whatever `sortBy`
  // still holds, or every scored report was re-sorted and a comparison's
  // models pulled apart (TJ, 2026-12-11).
  const rankingOrder = isRankingOrder(detailSort, byScore ? SCORE_KEY : sortBy, sortDesc)
  const lab = useLab()
  const tableRows = useMemo(() => {
    const now = Date.now()
    const value = (r: DestinationResult) => {
      if (detailSort.key === (HAZARDS_KEY as string)) {
        const at = geoKey(r.latitude, r.longitude)
        return hazardRank(rowHazards(r, fireWarnings.get(at), closureWarnings.get(at), avalancheRatings.get(at), lab.air, now))
      }
      return detailSort.key === RANK_KEY
        ? ((r as ModelRow).rank ?? null)
        : detailSort.key === WILDFIRE_KEY
          ? (fireWarnings.get(geoKey(r.latitude, r.longitude))?.miles ?? null)
          : detailSort.key === CLOSURE_KEY
            ? (closureWarnings.get(geoKey(r.latitude, r.longitude))?.name ?? null)
            : detailSort.key === AVALANCHE_KEY
              ? (avalancheRatings.get(geoKey(r.latitude, r.longitude))?.level ?? null)
              : detailSort.key === MODEL_KEY
                ? ((r as ModelRow).modelLabel ?? null)
                : detailSort.key === SOURCE_KEY
                  ? sourceText(sources.get(geoKey(r.latitude, r.longitude)))
                : detailSort.key === 'elevation_ft'
                  // The column sorts by the number it shows: the terrain height
                  // stands in for a place with none recorded (decision 0116).
                  ? shownElevationFt(r)
                  : r[detailSort.key]
    }
    const base: DestinationResult[] = comparedTableRows ?? rankedRows
    if (rankingOrder) return base
    return [...base].sort((a, b) => compareValues(value(a), value(b), detailSort.dir))
  }, [rankedRows, comparedTableRows, detailSort, rankingOrder, fireWarnings, closureWarnings, avalancheRatings, sources, lab.air])

  // Columns displayed in the table (filtered by visibility). The wildfire
  // column and then the Closure column come last, each shown by default and
  // toggleable in the Columns picker like everything else (TJ, 2026-08-21,
  // reversing the #256-era always-on rule; the Closure column followed it,
  // TJ 2026-09-30). While shown, their cells, not the columns, say where each
  // check stands (ticking while it runs, answered when it has; ResultsTable
  // owns that). The CSV carries both whether shown or not, writing N/A until
  // each check answers.
  //
  // A phone's screen stands the ranked group directly after Name and Model
  // after it (#586), where the CSV and a desk keep the standard order: the
  // phone's first view has room for one value, and a file should read the same
  // from either device. Record: 0239.
  //
  // Type stands after the last metric with Source beside it, ahead of the two
  // flags, at a desk and on a phone (#1129, `typeAndSourceLast`); the file
  // keeps Type after Name (`fileWithSource`).
  const rankedFirst = !isDesktop
  const avalancheOn = avalanche.on
  const tableColumns = useMemo(() => {
    const cols = typeAndSourceLast(
      visibleColumns(pointSample, rankedBy, effectiveVisibleKeys, rankedFirst),
      effectiveVisibleKeys.has(SOURCE_KEY),
    )
    const one = lab.layout !== 'columns'
    const flags = one ? [] : FLAG_COLS.filter((c) => effectiveVisibleKeys.has(c.key as string))
    const ordered = applyColumnOrder(
      withModelColumn([...cols, ...flags], modelColumnOn, rankedFirst ? rankedBy : null),
      columnOrder,
    )
    const scoredCols = withScoreColumn(ordered, scored)
    if (!one) return withAvalancheColumn(scoredCols, avalancheOn)
    // Lab (#1155): one column for every hazard, where Wildfire stood or after Best window.
    const hazards = { key: HAZARDS_KEY, label: lab.heading } as unknown as ColDef
    if (lab.place === 'end') return [...scoredCols, hazards]
    const after = scoredCols.findIndex((c) => c.key === BEST_WINDOW_KEY)
    const at = after === -1 ? scoredCols.findIndex((c) => c.key === 'name') + 1 : after + 1
    return [...scoredCols.slice(0, at), hazards, ...scoredCols.slice(at)]
  }, [pointSample, rankedBy, effectiveVisibleKeys, modelColumnOn, columnOrder, rankedFirst, scored, avalancheOn, lab.layout, lab.heading, lab.place])

  // Every column there is, in the reader's order: what the Columns picker
  // lists, and the list a move is made within.
  //
  // The baseline is this rather than the columns on screen, so a hidden column
  // keeps its place. Ordering only the visible ones would send every hidden
  // column to the end the moment it came back.
  //
  // It follows the screen's order on a phone too, or a first move there would
  // store the desk's order and snap the phone's columns back to it.
  const allColumns = useMemo(
    () =>
      applyColumnOrder(
        [
          ...withModelColumn(
            typeAndSourceLast(rankedFirst ? displayedColumns(pointSample, rankedBy, true) : csvColumns, true),
            true,
            rankedFirst ? rankedBy : null,
          ),
          ...FLAG_COLS,
        ],
        columnOrder,
      ),
    [csvColumns, columnOrder, rankedFirst, pointSample, rankedBy],
  )

  // The list a first move is made within: `allColumns` before any move, but a
  // window's columns even over a single hour. Moved within the hour's one
  // column a metric, the stored order named the averages alone, and the next
  // window report stood them apart from their own Min and Max.
  const orderBase = useMemo(
    () =>
      [
        ...withModelColumn(
          typeAndSourceLast(displayedColumns(false, rankedBy, rankedFirst), true),
          true,
          rankedFirst ? rankedBy : null,
        ),
        ...FLAG_COLS,
      ].map((c) => c.key as string),
    [rankedBy, rankedFirst],
  )

  // Both surfaces move a column by naming the column and the one it lands on,
  // and a metric's columns move as one (`moveGroup`, PR 1048 task 8).
  // The key list is what is stored, so the move is made on that rather than on
  // a pair of indices each surface would have to derive the same way.
  const handleColumnMove = useCallback(
    (fromKey: string, toKey: string) => {
      setColumnOrder((prev) => moveGroup(prev ?? orderBase, fromKey, toKey))
    },
    [orderBase],
  )

  // A result card's aggregate head carried onto another (TJ 2026-10-30): the
  // card is the table's row turned on its side, so every family's column of
  // that aggregate moves onto the same family's column of the other, and the
  // card, which lays its columns out in the table's order, follows.
  const handleAggregateMove = useCallback(
    (from: string, to: string) => {
      // A key's family and aggregate, or null for a column that has none
      // (the name, the type, the elevation, a flag).
      const parts = (key: string): [string, string] | null => {
        try {
          return [familyOf(key), windowAggregate(key as SortBy)]
        } catch {
          return null
        }
      }
      setColumnOrder((prev) => {
        let order = prev ?? orderBase
        const families = new Set(order.map((k) => parts(k)?.[0]).filter((f) => f !== undefined))
        for (const f of families) {
          const a = order.find((k) => parts(k)?.join() === `${f},${from}`)
          const b = order.find((k) => parts(k)?.join() === `${f},${to}`)
          if (a && b) order = moveColumn(order, a, b)
        }
        return order
      })
    },
    [orderBase],
  )

  // The picker hands back one set for every column. The Model column's answer
  // is pulled out of it and kept separately; the rest is the ordinary set.
  const handleVisibilityChange = useCallback(
    (keys: Set<string>) => {
      const wanted = keys.has(MODEL_KEY)
      if (wanted !== modelColumnOn) setModelColumn(wanted)
      const rest = new Set(keys)
      rest.delete(MODEL_KEY)
      setColumnVisibility(pointSample ? choiceFromPoint(chosenKeys, rest) : rest)
    },
    [modelColumnOn, pointSample, chosenKeys],
  )

  // Download the displayed report (#125): the table's rows and shown columns,
  // in the standard column order whatever the reader dragged.
  const fireStatus = fire.status
  const fireUncovered = fire.uncovered
  const closureStatus = closure.status
  const closureUncovered = closure.uncovered
  // Fetched with the first row there is to download, so a press waits on
  // nothing and a tab left open past a release still has it.
  const hasRows = tableRows.length > 0 || pending.length > 0
  useEffect(() => {
    if (hasRows) void loadExport().catch(() => {})
  }, [hasRows])
  const handleDownloadCsv = useCallback(async () => {
    const pressed = new Date()
    const { downloadCsv, reportCsv } = await loadExport()
    const csv = reportCsv({
      rows: tableRows,
      columns: fileColumns,
      fireStatus,
      fireWarnings,
      fireUncovered,
      closureStatus,
      closureWarnings,
      closureUncovered,
      window: analyzed?.window ?? null,
      pending,
      modelLabel: analysisModelLabel,
      modelEnds: partial,
      sources,
    })
    downloadCsv(csv, pressed)
  }, [
    tableRows,
    fileColumns,
    fireStatus,
    fireWarnings,
    fireUncovered,
    closureStatus,
    closureWarnings,
    closureUncovered,
    analyzed,
    pending,
    analysisModelLabel,
    partial,
    sources,
  ])

  return {
    tableRows,
    rowSources: sources,
    tableColumns,
    allColumns,
    pickerVisibleKeys,
    columnsAtDefault,
    resetColumns,
    tableColWidths,
    setTableColWidths,
    analysisModelLabel,
    partialNote,
    legend,
    handleColumnMove,
    handleAggregateMove,
    handleVisibilityChange,
    handleDownloadCsv,
  }
}

/** What `useTableView` hands its callers; the results sheet reads it whole. */
export type TableView = ReturnType<typeof useTableView>
