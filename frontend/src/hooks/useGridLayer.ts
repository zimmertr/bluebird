import { useCallback, useMemo, useRef, useState } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { AnalyzedView } from './analyzeTypes'
import type { ForecastModelOption } from './useCapabilities'
import { useForecastGrid } from './useForecastGrid'
import type { WindowLimits } from '../utils/forecastWindow'
import { fieldHasValue } from '../utils/present'
import {
  GRID_REACH_DEFAULT_FRAC,
  gridAllowed,
  gridLegendLine,
  modelPitchKm,
  scoreCells,
  type GridCell,
  type GridStyle,
} from '../utils/forecastGrid/forecastGrid'
import { type ScoreCache, scoreCache } from '../utils/score/windowScore'
import type { ShareableState } from '../utils/url/urlState'

export interface GridLayerInputs {
  /** The state a shared link restored, or null: the style and the coverage. */
  restored: Partial<ShareableState> | null
  /** The Layers checkbox: the reader's preference, not whether it is in effect. */
  showGrid: boolean
  /** The committed report's snapshot, which every fetch input comes from. */
  analyzed: AnalyzedView | null
  /** The held field the lattice covers, or null before any report. */
  universe: DestinationResult[] | null
  /** The ranked metric, which is what the grid paints. */
  sortBy: SortBy
  /** The score ranks the field, so the grid paints each cell's score (record 0370). */
  byScore: boolean
  /** The trip length the score's best stretch is as long as. */
  tripHours: number
  /** The panel's model: only what the slider quotes before any report. */
  forecastModel: string
  /** The deployment's models, for each one's finest grid. */
  forecastModels: readonly ForecastModelOption[]
  /** The report's hourly grid (`useTimeline`), which samples are re-indexed onto. */
  forecastTimes: readonly number[]
  /** Moves once per committed report: a new report is a new lattice. */
  analysisSeq: number
  /** A run is under way, from the press of Analyze, so nothing is fetched until it ends and a fetch in flight stops (record 0347). */
  arriving: boolean
  windowLimits: WindowLimits
  aqiForecastDays: number
}

/**
 * The forecast grid layer (#246): the ranked metric as model-resolution cells
 * under the markers, and the Layers popover's sub-choices for it.
 *
 * Every fetch input comes from the `analyzed` snapshot rather than from the
 * panel. The calendar, the model picker and the ranking can all move while a
 * report sits on screen, and a grid built from panel state would paint a
 * window the markers above it never saw. The pitch is the ANALYZED model's
 * finest grid for the same reason. The fetch itself is `useForecastGrid`'s;
 * this hook decides whether the layer is in play and what it is fed.
 */
export function useGridLayer({
  restored,
  showGrid,
  analyzed,
  universe,
  sortBy,
  byScore,
  tripHours,
  forecastModel,
  forecastModels,
  forecastTimes,
  analysisSeq,
  arriving,
  windowLimits,
  aqiForecastDays,
}: GridLayerInputs) {
  // Which drawing the samples get. Purely presentation over held samples, so
  // switching costs one re-render and nothing upstream.
  const [gridStyle, setGridStyle] = useState<GridStyle>(() => restored?.gridStyle ?? 'smooth')
  // The coverage slider's committed BAR POSITION in [0, 1]. The kilometres
  // derive from the model's pitch, so the position means the same thing on
  // every model. Changing it re-grids on its own, so it is an overlay
  // property, never a knob: commitNeeded does not know it exists.
  const [gridReachFrac, setGridReachFrac] = useState<number>(
    () => restored?.gridReachFrac ?? GRID_REACH_DEFAULT_FRAC,
  )
  // The slider's live position while a drag is in flight, or null at rest.
  // Displaying the draft and committing on release is what keeps a drag from
  // refetching the lattice per pixel.
  const [gridReachDraft, setGridReachDraft] = useState<number | null>(null)
  const commitGridReach = useCallback(() => {
    if (gridReachDraft !== null) {
      setGridReachFrac(gridReachDraft)
      setGridReachDraft(null)
    }
  }, [gridReachDraft])
  // A double-click on the slider puts it back where it starts, as the
  // opacity sliders do (the maintainer, 2026-10-30).
  const resetGridReach = useCallback(() => {
    setGridReachDraft(null)
    setGridReachFrac(GRID_REACH_DEFAULT_FRAC)
  }, [])

  // A report carrying archive hours is the one the grid cannot draw over:
  // those hours name no model, so there is no pitch the lattice could honestly
  // be sampled at (`gridAllowed`, #123). Nor can it before any report, with no
  // field to cover (#803). The layer is switched out of play rather than off,
  // so the reader's preference survives.
  const gridAvailable = gridAllowed(analyzed)
  // The layer as it actually stands, which every surface reads: the checkbox
  // holds a preference, and this is whether that preference is in effect. One
  // flag, so the fetch, the sub-choices and the legend cannot disagree.
  const gridOn = showGrid && gridAvailable
  // The ranked metric has a number somewhere in the held field (#803, M5). A
  // field with none (a freezing level under a model that publishes none, air
  // quality past its horizon) paints a grid of empty cells, so the row greys
  // and the legend says nothing of a pitch. The fetch does not follow it:
  // it is keyed on the report and never on the ranking (record 0016), so the
  // samples a fetch holds wait for a ranking that has numbers rather than
  // being bought again each time the ranking passes through one that has none.
  // Under the score every row with hours has one to paint (record 0370).
  const gridHasValue =
    universe !== null && (byScore ? universe.some((r) => r.series != null) : fieldHasValue(universe, sortBy))
  // Whether the row may be ticked: before any report, when the tick stands for
  // the report to come and fetches nothing until then (record 0441), and over
  // one the grid can draw on, ranked on a metric it has numbers for. A run's
  // field is empty until its first rows land, so it greys nothing yet.
  // `gridArchived` is the one of those reasons the row names (its `note`), the
  // other being a grey row and nothing more.
  const gridOffered = analyzed === null || (gridAvailable && (gridHasValue || !universe?.length))
  const gridArchived = analyzed !== null && !gridAvailable

  const grid = useForecastGrid({
    enabled: gridOn,
    field: universe,
    window: analyzed?.window ?? null,
    model: analyzed?.forecastModel ?? forecastModel,
    times: forecastTimes,
    pitchKm: modelPitchKm(forecastModels, analyzed?.forecastModel),
    reachFrac: gridReachFrac,
    // The live thumb position while dragging: the held field re-cuts to it in
    // real time, and only a committed value can fetch.
    displayReachFrac: gridReachDraft ?? gridReachFrac,
    analysisSeq,
    arriving,
    windowLimits,
    aqiForecastDays,
  })
  // The pitch the slider's kilometres read from: the analyzed model once a
  // report is held (what the grid actually draws), the panel's pick before one
  // exists, so the control never quotes the fallback at a reader who has a
  // model selected.
  const gridReachPitchKm = modelPitchKm(forecastModels, analyzed?.forecastModel ?? forecastModel)
  // What the map paints: under the score, each cell scored by the rule a
  // destination is, at the ground's height (record 0370). Held cells are
  // scored once across chunks and switches, so switching the ranking to or
  // from the score recolours them and fetches nothing: the fetch above is
  // keyed on the report and never on the ranking.
  const scored = useRef<ScoreCache | null>(null)
  const gridCells = useMemo<GridCell[]>(() => {
    if (!byScore) return grid.cells
    scored.current = scoreCache(scored.current, forecastTimes, tripHours)
    return scoreCells(grid.cells, forecastTimes, tripHours, scored.current)
  }, [byScore, grid.cells, forecastTimes, tripHours])
  // Something is painted, which is what a legend can be keyed to. A field
  // still filling in has some, so the legend arrives with the first chunk.
  const gridPainted = gridOn && gridHasValue && grid.cells.length > 0
  // The legend also opens while the grid is still fetching, so its one line
  // can say the field is coming: after a big analysis the grid inherits its
  // quota debt, and it is minutes before the first samples land.
  const gridCued = gridOn && gridHasValue && grid.status === 'loading'
  // On and could not draw. Said out loud, because a switched-on layer with
  // nothing under it and nothing said reads as a broken app.
  const gridFailed = gridOn && gridHasValue && grid.status === 'failed'
  const gridLegend = gridLegendLine(gridPainted, grid.pitchKm, grid.paceRemainingS, gridFailed, grid.complete, gridStyle)

  return {
    gridStyle,
    setGridStyle,
    gridReachFrac,
    gridReachDraft,
    setGridReachDraft,
    commitGridReach,
    resetGridReach,
    gridAvailable,
    gridOn,
    gridOffered,
    gridArchived,
    grid,
    gridCells,
    gridReachPitchKm,
    gridPainted,
    gridCued,
    gridFailed,
    gridLegend,
  }
}

/** What `useGridLayer` hands its callers: the Layers popover and the legend read it whole. */
export type GridLayer = ReturnType<typeof useGridLayer>
