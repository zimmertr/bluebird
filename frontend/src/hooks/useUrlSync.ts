import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { CameraView } from '../utils/mapView'
import { type ShareableState, encodeState } from '../utils/url/urlState'
import { type UrlWriter, debounceUrlWrite, urlNeedsSync } from '../utils/url/urlSync'

export interface UrlSyncInputs {
  /** Every area drawn, in order; empty before one is drawn. */
  areas: ShareableState['areas']
  /** Each area's name, by index (record 0384). */
  areaNames: string[]
  /** The kinds of place the areas look for. */
  destinationTypes: ShareableState['destinationTypes']
  /** Whether peaks with an elevation and no name are found too. */
  includeUnnamedPeaks: boolean
  /** The forecast window the panel selects. */
  selection: ShareableState['selection']
  /** The panel's ranking model. */
  forecastModel: string
  /** The models the chart draws beside it. */
  comparedModels: ShareableState['compareModels']
  /** The ranking and its direction. */
  sortBy: ShareableState['sortBy']
  sortDesc: boolean
  /** Whether the score ranks the field in place of the metric (record 0359). */
  byScore: boolean
  /** The score's own direction (record 0440). */
  scoreDesc: boolean
  tripHours: ShareableState['tripHours']
  /** The aggregate each metric row's dropdown holds. */
  rowKeys: ShareableState['rowKeys']
  /** The forecast bounds. */
  constraints: ShareableState['constraints']
  /** The results cap. */
  limit: number
  /** The coordinates box, as typed. */
  customCsv: string
  /** The ready-made lists added, by id (`list=`, #864). */
  presetLists: ShareableState['presetLists']
  /** The map's layer switches. */
  showWildfires: boolean
  showAreaClosures: boolean
  showTrailClosures: boolean
  showRadar: boolean
  showSmoke: boolean
  /** The Avalanche danger layer as asked for, agreed to or not (`useMapOverlays`). */
  showAvalanche: boolean
  showSnow: boolean
  showCloud: boolean
  showGrid: boolean
  showContours: boolean
  showRelief: boolean
  showSlope: boolean
  showSatellite: boolean
  showFireActivity: boolean
  /** The map's 3D switch. */
  showTerrain: boolean
  /** The forecast grid's style and coverage. */
  gridStyle: ShareableState['gridStyle']
  gridReachFrac: number
  /** Searched and clicked places. */
  places: ShareableState['pins']
  /** The deployment's default model, which a link leaves out (`/api/capabilities`). */
  defaultForecastModel: string
  /** The ×-removed rows, by `geoKey`. */
  removedKeys: ReadonlySet<string>
  /** The table's header sort, or null while it follows the ranking. */
  tableSort: ShareableState['tableSort']
  /** The chart's metric slots (#499). */
  chart: ShareableState['chart']
  /** The camera the link opened on, held until the map reports its own. */
  restoredView: CameraView | null
  /**
   * True while the tutorial runs (#536). The camera then is the tour's, which
   * frames a demonstration marker, and a link copied from the address bar
   * meanwhile must still open where the reader was. The tour puts the camera
   * back when it ends, so nothing is owed afterwards.
   */
  cameraHeld: boolean
}

export interface UrlSync {
  /** The debounced writer; a link's run on open flushes it. */
  writeUrl: UrlWriter
  /**
   * The map's settled camera, and whether the reader moved it. Stable, and
   * outside React state: a pan must not render the page, so the camera goes
   * straight to the writer instead of through the sync effect.
   */
  reportView: (view: CameraView, readerMove: boolean) => void
}

/**
 * The address bar as a copy of the panel (#409 cut it out of `App.tsx`): one
 * debounced writer for the component's lifetime, the effect that queues a
 * write when the shared state changes, and a flush on unmount. Returns the
 * writer, whose `flush` a link's run on open uses to strip its flag now
 * rather than a debounce later, and `reportView`, the map camera's way in.
 */
export function useUrlSync({
  areas,
  areaNames,
  destinationTypes,
  includeUnnamedPeaks,
  selection,
  forecastModel,
  comparedModels,
  sortBy,
  sortDesc,
  byScore,
  scoreDesc,
  tripHours,
  rowKeys,
  constraints,
  limit,
  customCsv,
  presetLists,
  showWildfires,
  showAreaClosures,
  showTrailClosures,
  showRadar,
  showSmoke,
  showAvalanche,
  showSnow,
  showCloud,
  showGrid,
  showContours,
  showRelief,
  showSlope,
  showSatellite,
  showFireActivity,
  showTerrain,
  gridStyle,
  gridReachFrac,
  places,
  defaultForecastModel,
  removedKeys,
  tableSort,
  chart,
  restoredView,
  cameraHeld,
}: UrlSyncInputs): UrlSync {
  // One debouncer for the whole component lifetime. It has to outlive the URL
  // sync effect below: a timer owned by that effect would be torn down on every
  // dependency change, which is every keystroke, so the burst it exists to
  // collapse would write anyway.
  const urlWriterRef = useRef<UrlWriter | null>(null)
  if (urlWriterRef.current === null) {
    urlWriterRef.current = debounceUrlWrite((url) => window.history.replaceState(null, '', url))
  }
  const writeUrl = urlWriterRef.current

  // The camera lives here rather than in state, so a pan renders nothing. The
  // sync effect below reads it on every write, and `reportView` writes with
  // the state the sync effect last encoded, held in `latestRef`: a camera
  // write from a closure would carry the state of the render that made it.
  const viewRef = useRef<CameraView | null>(restoredView)
  // A link's camera is the sender's own move, so it keeps making the link on
  // its own: a `?view=` link must not be stripped to the bare path, nor lose
  // its camera when the other reason for the link goes.
  const cameraMovedRef = useRef(restoredView !== null)
  const latestRef = useRef<{ state: Omit<ShareableState, 'view'>; defaultModel: string } | null>(null)
  const sync = useCallback(() => {
    const latest = latestRef.current
    if (!latest) return
    const qs = encodeState({ ...latest.state, view: viewRef.current }, latest.defaultModel, {
      cameraMoved: cameraMovedRef.current,
    })
    // Nothing to write, and just as importantly, drop anything already queued.
    // An edit that lands back on the state the address bar already shows must
    // not be followed a moment later by a write of a state it merely passed
    // through on the way.
    if (!urlNeedsSync(qs, window.location.pathname, window.location.search)) {
      writeUrl.cancel()
      return
    }
    writeUrl(qs ? `?${qs}` : window.location.pathname)
  }, [writeUrl])

  // A ref rather than a dependency, so `reportView` keeps one identity for the
  // memoized map it is handed to.
  const cameraHeldRef = useRef(cameraHeld)
  cameraHeldRef.current = cameraHeld
  const reportView = useCallback(
    (view: CameraView, readerMove: boolean) => {
      if (cameraHeldRef.current) return
      viewRef.current = view
      if (readerMove) cameraMovedRef.current = true
      sync()
    },
    [sync],
  )

  // Live-sync all analysis inputs into the address bar so the URL is always
  // copy-pasteable. replaceState (not pushState) keeps the back button clean;
  // the map commits polygon edits only at discrete events (point add, drag
  // end, insert, delete — never mid-drag), so this can't thrash replaceState
  // past Safari's rate limit.
  //
  // A trailing debounce (~400ms) collapses bursts of edits (e.g. per-keystroke
  // customCsv changes) into a single write. The no-op guard skips replaceState
  // entirely when the URL is already current. On cleanup (unmount or re-run),
  // any pending write is flushed so the last state reaches the URL before the
  // component exits.
  useEffect(() => {
    // Peaks alone with no finished area is what starting the first one ticks
    // by itself (record 0425). It says nothing a link should carry: a draw in
    // progress or a cancelled one is not a session to share, and the next
    // area started ticks it again.
    const startedKindAlone =
      areas.length === 0 && !includeUnnamedPeaks && destinationTypes.length === 1 && destinationTypes[0] === 'peak'
    latestRef.current = {
      state: {
        areas,
        areaNames,
        destinationTypes: startedKindAlone ? [] : destinationTypes,
        includeUnnamedPeaks,
        selection,
        forecastModel,
        compareModels: comparedModels,
        sortBy,
        sortDesc,
        byScore,
        scoreDesc,
        tripHours,
        rowKeys,
        constraints,
        limit,
        customCsv,
        presetLists,
        showWildfires,
        showAreaClosures,
        showTrailClosures,
        showRadar,
        showSmoke,
        showAvalanche,
        showSnow,
        showCloud,
        showGrid,
        showContours,
        showRelief,
        showSlope,
        showSatellite,
        showFireActivity,
        showTerrain,
        gridStyle,
        gridReachFrac,
        pins: places,
        removed: [...removedKeys],
        tableSort,
        chart,
      },
      defaultModel: defaultForecastModel,
    }
    sync()
    // No cleanup here on purpose: flushing once per effect run would write on
    // every keystroke and collapse nothing, which is the trap debounceUrlWrite
    // documents. Unmount is handled by its own effect below.
  }, [
    areas,
    areaNames,
    destinationTypes,
    includeUnnamedPeaks,
    selection,
    forecastModel,
    comparedModels,
    sortBy,
    sortDesc,
    byScore,
    scoreDesc,
    tripHours,
    rowKeys,
    constraints,
    limit,
    customCsv,
    presetLists,
    showWildfires,
    showAreaClosures,
    showTrailClosures,
    showRadar,
    showSmoke,
    showAvalanche,
    showSnow,
    showCloud,
    showGrid,
    showContours,
    showRelief,
    showSlope,
    showSatellite,
    showFireActivity,
    showTerrain,
    gridStyle,
    gridReachFrac,
    places,
    defaultForecastModel,
    removedKeys,
    tableSort,
    chart,
    sync,
  ])

  // Unmount is the one moment a queued write cannot wait out its delay, so it
  // is the one moment worth flushing. Empty deps keep it to unmount only: the
  // sync effect above must not flush, or the debounce collapses nothing.
  useEffect(() => () => writeUrl.flush(), [writeUrl])

  return useMemo(() => ({ writeUrl, reportView }), [writeUrl, reportView])
}
