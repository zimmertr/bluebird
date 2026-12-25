import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { MapViewHandle } from './components/MapView'
import AppDrawer from './components/AppDrawer'
import SkipLink from './components/SkipLink'
import MapStage from './components/MapStage'
import type { SearchBoxHandle } from './components/SearchBox'
import ReportAnnouncement from './components/ReportAnnouncement'
import { ResultsSheet, useResultsSheetChunk } from './components/resultsSheetChunk'
import WelcomeModal from './components/WelcomeModal'
import { rankedOver } from './metrics'

// The tutorial's overlay is a chunk of its own, fetched on the first press
// (#536): most readers never open it, and with it in the main bundle the cold
// load carried 5.4 KB of gzip for a card nobody had asked for. The state hook
// stays in the main bundle, because the footer link and the welcome dialog
// need `start` before any chunk is asked for; its demonstration report is
// loaded the same way, when its step opens.
const Tour = lazy(() => import('./tour/Tour'))
// The same for the notice in front of the Avalanche danger layer (#1062). The
// layer draws nothing until it is agreed to, so nothing waits on the fetch.
const AvalancheNotice = lazy(() => import('./components/AvalancheNotice'))
import type { DestinationResult } from './types'

// Hoisted, so the fire and closure checks read one empty list while the
// tutorial's demonstration report is on screen rather than a fresh one per
// render.
const NO_ROWS: DestinationResult[] = []
// The same for the rows waiting on an elevation: one empty set, so the
// memoized table sees no change between renders where nothing waits.
const NO_WAITING: ReadonlySet<string> = new Set()
import { useTour } from './tour/useTour'
import { customCsvTooLong } from './utils/url/urlParams'
import type { Place } from './utils/geocode'
import { TUTORIAL_PATH } from './utils/tourSteps'
import PreviewBanner from './components/PreviewBanner'
import { useAnalyze } from './hooks/useAnalyze'
import { useElevationLookup } from './hooks/useElevationLookup'
import { useDestinationCount } from './hooks/useDestinationCount'
import { useCapabilities } from './hooks/useCapabilities'
import { useForecastSelection } from './hooks/useForecastSelection'
import { useRankingKnobs } from './hooks/useRankingKnobs'
import { useDestinationInputs } from './hooks/useDestinationInputs'
import { useAnalyzeCommand } from './hooks/useAnalyzeCommand'
import { useDrawMode } from './hooks/useDrawMode'
import { useMapOverlays } from './hooks/useMapOverlays'
import { useTimeline } from './hooks/useTimeline'
import { usePresentedReport } from './hooks/usePresentedReport'
import { useRemovals } from './hooks/useRemovals'
import { useResultsView } from './hooks/useResultsView'
import { useLayoutMotion } from './hooks/useLayoutMotion'
import { useClosePopupsOnCommit } from './hooks/useClosePopupsOnCommit'
import { useRunOnOpen } from './hooks/useRunOnOpen'
import { useLinkDrops } from './hooks/useLinkDrops'
import { useUrlSync } from './hooks/useUrlSync'
import { useChartMetrics } from './hooks/useChartMetrics'
import { rankedChartMetric } from './utils/chart/chartData'
import { useFireProximity } from './hooks/useFireProximity'
import { useAvalancheRatings } from './hooks/useAvalancheRatings'
import { useClosureProximity } from './hooks/useClosureProximity'
import { useGridLayer } from './hooks/useGridLayer'
import { useCloudDeck } from './hooks/useCloudDeck'
import { usePreview } from './hooks/usePreview'
import { useIsDesktop } from './hooks/useIsDesktop'
import { useTheme } from './hooks/useTheme'
import { useDrawer } from './hooks/useDrawer'
import { useCardSections } from './hooks/useCardSections'
import { useControlsTab } from './hooks/useControlsTab'
import { useSafeAreaBottom } from './hooks/useSafeAreaBottom'
import { controlsSheetPx } from './utils/results/resultsSheet'
import { useHeldSheetPx } from './hooks/useHeldSheetPx'
import {
  LAYER,
  SURFACE_PAGE,
} from './styles'
import {
  decodeLink,
} from './utils/url/urlState'
import { removalScopeFor } from './utils/analysis/analyzeRequest'
import { comparedExtra } from './utils/model/modelSelection'
import { controlsSummary } from './utils/controlsSummary'
import { buildCustomList, customListSize, pendingDestinations } from './utils/customList'
import { analysisPoints } from './utils/model/modelDomain'
import { actionWord, retryStands } from './utils/analysis/analyzeGate'
import { usePanelMessages } from './hooks/usePanelMessages'
import { useRowSources } from './hooks/useRowSources'
import { glacierRowCount } from './utils/snowCeiling'
import { useDemoMessages } from './tour/demoMessages'
import { checkNoticeDue } from './utils/fireProximity'
import { type FailingLayer, NO_FAILING_LAYERS, withLayerFailure } from './utils/layerFailures'
import {
  panelCommitCues,
  reportView,
} from './utils/present'
import {
  hasWelcomed,
  readViewPrefs,
  setWelcomed,
} from './utils/viewPrefs'

// The main landmark's id, which the skip link moves the keyboard to.
const MAIN_ID = 'main'

export default function App() {
  const mapRef = useRef<MapViewHandle>(null)

  // Live limits from /api/capabilities: the analysis cap gates the client-side
  // paths and the results knob's ceiling, so a server recalibration reaches
  // the UI without a frontend release. Read before the state block below
  // because the restored limit is clamped against it on the way in.
  const caps = useCapabilities()

  // Restore any prior session encoded in the URL once, at mount. Feeding each
  // useState a lazy initializer avoids a redraw flash — the restored values are
  // the initial render, not a post-mount setState. The caps a pasted list and
  // a ring are read against are the hook's values at mount, which are its
  // fallbacks until /api/capabilities answers: both have to be bounded before
  // they enter state, and each fallback is the backend's own cap, held in
  // lockstep by `mirrored_constants.json`.
  // `dropped` is what the link carried and could not restore (#803, M6),
  // which the panel says beside the rest of its messages.
  const restoredRef = useRef(
    decodeLink(window.location.search, {
      maxDestinations: caps.maxDestinations,
      maxPolygonPoints: caps.maxPolygonPoints,
    }),
  )
  const restored = restoredRef.current.state
  const linkDropped = restoredRef.current.dropped
  // The camera a link names: stable for the session, like `restored`.
  const restoredView = restored?.view ?? null

  // The preset list last asked for did not arrive (#838), which the panel's
  // messages say.
  const [presetListFailed, setPresetListFailed] = useState(false)
  const destinationInputs = useDestinationInputs(restored, {
    // A list's rows arrived: the map frames them the way it frames a picked
    // place, unless the link names its own camera, which wins over every fit
    // the app makes on open (`initialCamera`).
    onArrived: (points) => {
      if (!restoredView) mapRef.current?.fitToPoints(points)
    },
    onFailed: setPresetListFailed,
  })
  const {
    areas,
    destinationTypes,
    includeUnnamedPeaks,
    customCsv,
    csvRows,
    destinationScope,
    places,
    addPlace,
    removePlace,
    destinationNamed,
  } = destinationInputs
  // The removal scope of the link's own ring and list, so the removals it
  // carried survive its first Analyze (`useRemovals`). Measured once: the
  // scope is the link's, not whatever the panel holds later.
  const [restoredRemovalScope] = useState(() => removalScopeFor(areas, destinationScope))
  const forecastSelection = useForecastSelection(restored, caps, linkDropped.includes('model'))
  const {
    selection,
    forecastModel,
    comparedModels,
    panelWindowMs,
    forgetPreClamp,
  } = forecastSelection
  const rankingKnobs = useRankingKnobs(restored, caps.maxLimit)
  const {
    sortBy,
    sortDesc,
    scoreDesc,
    rankDesc,
    byScore,
    tripHours,
    rowKeys,
    constraints,
    limit,
    liveKnobs,
  } = rankingKnobs

  const [showResults, setShowResults] = useState(false)
  // Every stored view preference comes out of one read, held for the mount:
  // several initializers each parsing the same stored string is what
  // `viewPrefs.ts` exists to stop. The results layout takes the mode, the
  // map's overlays the player and the opacity levels, the chart its panel
  // layout, and the table the rest.
  const storedView = useMemo(readViewPrefs, [])
  // A page opened at /tutorial starts the tour once the panel is up, in
  // place of the welcome dialog (#536): the path is a link that opens the
  // tour, and the tour's own start and end keep it and clear it.
  const openedAtTutorial = useRef(window.location.pathname === TUTORIAL_PATH)
  const [showWelcome, setShowWelcome] = useState(() => !hasWelcomed() && !openedAtTutorial.current)
  const isDesktop = useIsDesktop()
  const { theme, toggle: toggleTheme } = useTheme()
  // The controls are a card over a desk's map (record 0363) and the Controls
  // sheet on phones (record 0141). They start open on a desktop and closed on
  // a phone (`useDrawer`, #696); the card's close button leaves the search
  // field and the chip that opens it again.
  const { sidebarOpen, setSidebarOpen, closeDrawer, openDrawer } = useDrawer(isDesktop)
  // A phone's Controls sheet under a drag on its grip (record 0146): the height
  // the drag left it at, or null for its own share of the map.
  const [controlsHeld, setControlsHeld] = useHeldSheetPx(sidebarOpen)
  // A phone's home indicator band, which the chrome on the map's foot stands
  // above (record 0145); 0 on a desk.
  const safeBottomPx = useSafeAreaBottom()
  // The Destinations section is hovered, which glows every clickable
  // feature on the map: a press on one adds it, and no control says so.
  const [poisPointed, setPoisPointed] = useState(false)
  // The map's search bar, held here so the panel's empty Destinations box can
  // hand it the keyboard (record 0451). On a phone the bar takes the press
  // over the Controls sheet's dim and shuts the sheet as it takes the
  // keyboard, so the focus alone is the whole of it.
  const searchBoxRef = useRef<SearchBoxHandle>(null)
  const focusSearch = useCallback(() => searchBoxRef.current?.focus(), [])
  // The basemap style is failing to load: the map reports it and the panel's
  // messages say so (#580).
  const [basemapFailed, setBasemapFailed] = useState(false)
  // The pod's map layers that are on and failing, which the panel's messages
  // name (record 0344). Stable, because the layers are mounted once.
  const [failingLayers, setFailingLayers] = useState<ReadonlySet<FailingLayer>>(NO_FAILING_LAYERS)
  const onLayerFailing = useCallback(
    (layer: FailingLayer, failing: boolean) => setFailingLayers((prev) => withLayerFailure(prev, layer, failing)),
    [],
  )
  const listTooLong = customCsvTooLong({ customCsv })
  const overlays = useMapOverlays(restored, storedView)
  const {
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
    playerShown,
  } = overlays
  const drawMode = useDrawMode({
    mapRef,
    areas,
    setAreas: destinationInputs.setAreas,
    onNewArea: destinationInputs.onNewArea,
    areaNames: destinationInputs.areaNames,
    setAreaNames: destinationInputs.setAreaNames,
    isDesktop,
    closeDrawer,
    openDrawer,
  })
  const {
    drawing,
    drawPointCount,
    finishDrawing,
  } = drawMode
  // How many areas a run would search: the finished ones, and a new one
  // mid-draw with three points, which Analyze keeps (record 0355).
  const areaCount = areas.length + (drawing && drawMode.editing === null && drawPointCount >= 3 ? 1 : 0)

  function dismissWelcome() {
    setWelcomed()
    setShowWelcome(false)
  }

  // The guided tutorial (#536). Starting it from the welcome dialog counts as
  // welcomed, so a reader who ends it early is not shown the dialog again.
  const tour = useTour({
    isDesktop,
    sidebarOpen,
    setSidebarOpen,
    mapRef,
    tourLayer: { shown: overlays.showWildfires, show: overlays.setShowWildfires },
  })
  function startTourFromWelcome() {
    dismissWelcome()
    tour.start()
  }

  const analysis = useAnalyze(
    caps.maxDestinations,
    caps.forecastModels,
    caps.windowLimits,
    caps.aqiForecastDays,
    caps.openMeteoHourlyCalls,
  )
  const {
    analyze,
    dismissEvent,
    reset,
    analyzed,
    failedView,
    analysisSeq,
    discardSeq,
    fireField,
    fireSeq,
    pendingHeights,
    pendingField,
    placeHeld,
    loading,
    arriving,
    error,
    refusal,
    failureSeq,
    response,
    universe,
  } = analysis
  // The elevation lookup for the coordinates box, run as soon as the box
  // holds rows (#673): usually done before Analyze is pressed, and an answer
  // that lands after a report is placed on it.
  const elevations = useElevationLookup({ csvRows, places, cap: caps.maxDestinations, onPlaced: placeHeld })
  // The ring's count ahead of Analyze (#803, D1, M7). Where the pod answers
  // from its places table, the ring is counted once it and its kinds are
  // still, so a ring over the cap greys Analyze before any press and the run
  // forecasts the counted field without asking again. A cleared ring or no
  // kind left releases a failed run's found field.
  const destinationCount = useDestinationCount({
    areas,
    drawing,
    largestAreaKm2: destinationInputs.largestAreaKm2,
    maxAreaKm2: caps.maxPolygonAreaKm2,
    destinationTypes,
    includeUnnamedPeaks,
    discoverySource: caps.discoverySource,
    onRingGone: analysis.dropFound,
  })
  // The committed rows whose height-read cells tick: waiting on an elevation
  // the lookup still means to answer. A row the lookup has given up on stops
  // ticking and reads blank, and a row placed is no longer waiting.
  const waitingHeights = useMemo(() => {
    if (!pendingHeights.size || !elevations.inquiring.size) return NO_WAITING
    const both = new Set<string>()
    pendingHeights.forEach((k) => {
      if (elevations.inquiring.has(k)) both.add(k)
    })
    return both.size ? both : NO_WAITING
  }, [pendingHeights, elevations.inquiring])

  // ── The map timeline (#121) ───────────────────────────────────────────────
  // While the tutorial's last step is open, the results sheet, the chart and
  // the markers read a demonstration report instead of the real one (#536).
  // Everything else — the grid, removals, the URL, the commit cues and the
  // pending set they count — keeps reading the real analysis, so ending the
  // tour leaves nothing behind.
  const demo = tour.demo
  const shownResponse = demo?.response ?? response
  const shownAnalyzed = demo?.analyzed ?? analyzed
  const shownUniverse = demo?.universe ?? universe
  // The demonstration is ranked by its score (PR 1048), so the markers, the
  // results' heading and the table read the score over it whatever the
  // reader's own ranking.
  const shownByScore = demo ? demo.analyzed.byScore === true : byScore
  // No forecast player over the demonstration: its bar stands along the
  // map's bottom edge, where the marker step's popup ends on a short window.
  const timeline = useTimeline({
    times: shownResponse?.times,
    analysisSeq,
    playerShown: playerShown && demo === null,
    showRadar,
    storedSpeed: storedView.playbackSpeed,
  })
  const {
    forecastTimes,
    timelineAxes,
    playbackIndex,
    movePlayheadTo,
  } = timeline

  // The cloud deck on the ground (record 0435), from the report's own hours.
  const cloud = useCloudDeck(showCloud, shownUniverse, playbackIndex)

  // ── The forecast grid (#246) ──────────────────────────────────────────────
  const gridLayer = useGridLayer({
    restored,
    showGrid,
    analyzed,
    universe,
    sortBy,
    byScore: demo === null && byScore,
    tripHours,
    forecastModel,
    forecastModels: caps.forecastModels,
    forecastTimes,
    analysisSeq,
    // From the press, not from the first rows (record 0347): the lattice
    // books on the weather pacer, so one still fetching held the run's first
    // batches behind it.
    arriving: arriving || loading,
    windowLimits: caps.windowLimits,
    aqiForecastDays: caps.aqiForecastDays,
  })
  const {
    gridStyle,
    gridReachFrac,
  } = gridLayer

  const removals = useRemovals({
    places,
    addPlace,
    removePlace,
    destinationScope,
    csvRows,
    universe,
    response,
    restoredRemoved: restored?.removed,
    restoredScope: restoredRemovalScope,
  })
  const {
    removedKeys,
    activeRemovedKeys,
    clearForScope: clearRemovalsForScope,
  } = removals

  // Naming a destination — by search or by pasting CSV — opens the results
  // panel immediately: it appears as an un-forecasted row, so there's feedback
  // before any analysis runs. Keyed on the fact, never on the lists behind it,
  // for the reason `destinationNamed` states in useDestinationInputs.
  useEffect(() => {
    if (destinationNamed) setShowResults(true)
  }, [destinationNamed])

  // What the displayed report is rendered under, and whether it is one hour.
  // Over the demonstration its own ranking (#850): its rows are ranked by
  // temperature, so the results bar, the table's ranked column, the markers'
  // legend and the chart read that rather than the panel's. The panel, the
  // chart's own slots and the address bar keep the reader's.
  const { view, pointSample } = reportView(
    shownAnalyzed,
    demo?.analyzed.sortBy ?? sortBy,
    demo?.analyzed.sortDesc ?? rankDesc,
    selection.kind,
    panelWindowMs,
  )
  const readerRanking = useMemo(() => ({ sortBy, sortDesc: rankDesc }), [sortBy, rankDesc])
  const preview = usePreview()
  // The chart's metric slots (#499), here rather than in the results view
  // because the address bar's sync below carries them. The reader's ranking,
  // never the demonstration's, so the tour moves none of the reader's slots;
  // its chart leads and is held (record 0461).
  const chartMetrics = useChartMetrics(restored?.chart, storedView.chartLayout, rankedChartMetric(sortBy, byScore))

  const report = usePresentedReport({
    universe: shownUniverse,
    response: shownResponse,
    analyzed: shownAnalyzed,
    coverage: analyzed,
    analysisSeq,
    arriving,
    liveKnobs,
    // The panel's ranking for the header sort, and the demonstration's own
    // knobs for its rows while it stands in (#850).
    view: readerRanking,
    demoKnobs: demo?.analyzed ?? null,
    pointSample,
    removedKeys,
    activeRemovedKeys,
    places,
    csvRows,
    identity: elevations.identity,
    found: pendingField,
    restoredTableSort: restored?.tableSort ?? null,
  })
  const {
    results,
    detailSort,
    tableSort,
    pending,
    customPendingCount,
  } = report

  // The address bar mirrors the panel and the map's layers (useUrlSync).
  const urlSync = useUrlSync({
    areas,
    areaNames: destinationInputs.areaNames,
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
    presetLists: destinationInputs.presetLists.ids,
    showWildfires,
    showAreaClosures,
    showTrailClosures,
    showRadar,
    showSmoke,
    // As asked for rather than as drawn, so a reload with the notice still up
    // brings it back.
    showAvalanche: overlays.avalancheWanted,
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
    defaultForecastModel: caps.defaultForecastModel,
    removedKeys,
    tableSort,
    chart: chartMetrics.metrics,
    restoredView,
    cameraHeld: tour.index !== null,
  })
  const { writeUrl } = urlSync

  // Flags destinations within 10 mi of an active US wildfire; independent of the
  // map overlay toggle, which it reads only to ask a failed check again when
  // the layer comes on. Empty (no warning) when best-effort NIFC data is unavailable.
  // Fed the candidate field useAnalyze publishes at discovery, so the NIFC
  // lookup overlaps the weather fetch instead of following it; the committed
  // universe answers when no candidate field exists (a failed run, the server
  // path), and the displayed rows when there is no universe either. Live
  // knobs re-present rows without re-querying NIFC. (Called here, above the
  // table view, because the wildfire column sorts and renders out of its
  // maps.)
  const checkField = fireField ?? universe ?? (demo ? NO_ROWS : results)
  const fire = useFireProximity(checkField, fireSeq, showWildfires)
  // Flags destinations inside an active Forest Service area closure (#550):
  // the Closure column's check, on the fire check's field and sequence,
  // because both are one lookup per analysis over the same candidates.
  const closure = useClosureProximity(checkField, fireSeq, showAreaClosures)
  // The danger rating of the forecast zone each destination stands in (#1062),
  // asked for only while the Avalanche danger layer is on.
  const avalanche = useAvalancheRatings(checkField, fireSeq, showAvalanche, analyzed?.window ?? null)
  // How each row got onto the report (#1129): the Source column's one map,
  // joined by coordinate from the inputs the panel holds.
  const sources = useRowSources({
    csvRows,
    places,
    areas,
    areaNames: destinationInputs.areaNames,
    destinationTypes,
    includeUnnamedPeaks,
    analyzedTypesKey: analyzed?.typesKey ?? null,
  })

  // Every knob that has stopped being live, and why. Empty while everything
  // applies instantly, which is the normal case: the cues exist so the
  // controls never feel dead.
  const commitReasons = panelCommitCues(analyzed, {
    settled: !loading && response !== null,
    selectionKind: selection.kind,
    windowMs: panelWindowMs,
    forecastModel,
    comparedModels,
    areas,
    destinationTypes,
    includeUnnamedPeaks,
    // The reader's own rows only: a ring's found rows are pending too, but
    // they are what the last run found rather than an input it never saw.
    pendingCount: customPendingCount,
    sortBy,
    constraints,
  })

  // What the Analyze button reads (#736), on the panel and on a phone's map
  // alike: `Try again` while the last run's failure stands and the panel still
  // describes the request that failed, read against that run's snapshot the
  // way the cues above read against the report's. Destinations are counted
  // against the failed run's own list, since the committed report's `pending`
  // describes a different question. The list's size rides along for the
  // refusal, which a shorter list lifts (`refusalStands`, #803).
  const customCount = useMemo(() => customListSize(csvRows, places), [csvRows, places])
  // Every point the analysis would forecast, which a regional model's
  // published grid is held against before Analyze (#803, W8).
  const domainPoints = useMemo(
    () => analysisPoints(areas, destinationTypes.length > 0, buildCustomList(csvRows, places)),
    [areas, destinationTypes, csvRows, places],
  )
  const panelForRetry = {
    selectionKind: selection.kind,
    windowMs: panelWindowMs,
    forecastModel,
    comparedModels,
    areas,
    destinationTypes,
    includeUnnamedPeaks,
    pendingCount: failedView
      ? pendingDestinations(csvRows, places, failedView.customKeys, activeRemovedKeys, elevations.identity).length
      : 0,
    sortBy,
    constraints,
    customCount,
  }
  const word = actionWord(loading, retryStands(error, failedView, panelForRetry))

  const { handleAnalyze } = useAnalyzeCommand({
    selection,
    destinationTypes,
    includeUnnamedPeaks,
    csvRows,
    places,
    identity: elevations,
    destinationScope,
    forecastModel,
    comparedModels,
    limit,
    sortBy,
    sortDesc,
    constraints,
    universe,
    results,
    removedKeys,
    hasResults: response !== null && response.results.length > 0,
    analyze,
    reset,
    finishDrawing,
    forgetPreClamp,
    clearRemovalsForScope,
    setShowResults,
    counted: destinationCount.counted,
  })

  // What the link lost, until the reader supplies it (#803, M6).
  const linkLost = useLinkDrops({
    dropped: linkDropped,
    ring: areas.length > 0,
    list: csvRows.length > 0,
    modelLost: forecastSelection.modelLost,
  })
  // The panel's messages and the Analyze gate, derived once for both widths
  // (record 0377): Analyze on the map reads one gate from one set of inputs,
  // and its count counts the same list at either width.
  const messages = usePanelMessages({
    selection,
    windowWarning: forecastSelection.windowWarning,
    modelClamped: forecastSelection.modelClamped,
    forecastModel,
    comparedModels,
    forecastModels: caps.forecastModels,
    largestAreaKm2: destinationInputs.largestAreaKm2,
    maxAreaKm2: caps.maxPolygonAreaKm2,
    areaCount,
    drawPointCount,
    drawing,
    destinationTypes,
    hasCustom: csvRows.length > 0,
    hasPins: places.length > 0,
    sortBy,
    byScore,
    loading,
    error,
    refusal,
    failedView,
    failedPanel: panelForRetry,
    customCount,
    maxDestinations: caps.maxDestinations,
    // The ring's count, what the spend is priced on, and whether the
    // report's air quality failed for part of its field (#803, D1, D2, D5).
    ringCount: destinationCount.ringCount,
    limit,
    hourlyCalls: caps.openMeteoHourlyCalls,
    aqiPartial: analysis.aqiPartial,
    glacierRows: glacierRowCount(sortBy, results),
    failureSeq,
    commitReasons,
    hasReport: response !== null,
    aqiAllNull: response !== null && results.length > 0 && results.every((r) => r.aqi_avg == null),
    wildfireCheckFailed: checkNoticeDue(fire.status, showWildfires, results.length),
    closureCheckFailed: checkNoticeDue(closure.status, showAreaClosures, results.length),
    basemapFailed,
    // A deployment whose places table cannot answer (`discovery_source`
    // reads overpass) refuses the trailhead and crag markers by design, so
    // their refusal there is how it works rather than a failure to report.
    failingLayers:
      caps.discoverySource === 'places' ? failingLayers : withLayerFailure(failingLayers, 'landmarks', false),
    presetListFailed,
    listTooLong,
    archiveDays: caps.archiveDays,
    aqiForecastDays: caps.aqiForecastDays,
    windowLimits: caps.windowLimits,
    linkLost,
    dismissEvent,
    // What the gate holds the bounds and the models' grids to (#803, W6 to W8).
    constraints,
    points: domainPoints,
  })

  // What the panel and the phone's map show: the reader's messages, or the
  // tutorial's demonstration while its Messages card holds the list (#786).
  const shownMessages = useDemoMessages(tour.messagesHeld, messages, {
    aqiForecastDays: caps.aqiForecastDays,
    archiveDays: caps.archiveDays,
    maxAreaKm2: caps.maxPolygonAreaKm2,
    windowLimits: caps.windowLimits,
  })

  // A link that asks to run its analysis on open (`analyze=1`, #511).
  // It waits for a list the link named as well as for the limits: the gate
  // is shut over a box the list has not reached yet (#864).
  const { autoAnalyze, capsApplied, runAutoAnalyze } = useRunOnOpen({
    settled: caps.settled && !destinationInputs.presetLists.arriving,
    flushUrl: writeUrl.flush,
    analyze: handleAnalyze,
  })

  // The controls close when an analysis SUCCEEDS rather than when the button
  // is pressed, at a desk and on a phone alike (record 0356): the report is
  // what the reader asked for, so it takes the room, the results the full
  // width at a desk and the map the screen on a phone, and the controls summary
  // is the one press back. Closing on press meant a failure was invisible:
  // the panel slid away, the overlay finished, and the reader was left
  // looking at an empty map while the error sat in a panel they had to think
  // to reopen. Keyed on `analysisSeq`, which only moves when a report
  // commits, so a refusal or an upstream error leaves the panel where it is
  // and opens the message list under Analyze (`useOpenOnFailure`), and a live
  // knob, which commits nothing, never shuts the panel it stands in.
  useEffect(() => {
    if (analysisSeq > 0) setSidebarOpen(false)
    // Kept: the commit is the one thing that closes it, and the setter is a
    // state setter, stable for good.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisSeq])

  // A committed report whose rows all stand outside the view moves the map to
  // them; a view that shows one of them is the reader's and stays (the
  // maintainer, 2026-10-01, #579). An app move, so it makes no link by itself.
  // Keyed on the commit alone: a live knob re-presents the same field and must
  // not pull the camera, and the tutorial's demonstration commits nothing.
  useEffect(() => {
    if (analysisSeq > 0) mapRef.current?.frameRowsIfNoneInView(results)
    // Kept: listing `results` would move the map on every live knob.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysisSeq])

  // A committed report closes every popup the last one left open (#577), and
  // so does a run put back after its partial rows showed (#560).
  useClosePopupsOnCommit(analysisSeq, mapRef, discardSeq)

  // Space below the map that a resize must leave alone: the preview banner (when
  // present) sits above the map, so the map + chart + table share the rest.
  const bannerPx = preview.enabled ? 32 : 0
  // The results sheet's view: its layout, the comparison chart, the table's
  // shape and file, and the table's callbacks (useResultsView).
  // The results are a chunk of their own (#1117, record 0487), asked for once
  // there is something to list and shown once it is in hand.
  const resultsWanted = showResults || demo !== null
  const resultsLoaded = useResultsSheetChunk(resultsWanted)
  const resultsView = useResultsView({
    showResults: resultsWanted && resultsLoaded,
    collapsedOverride: tour.sheetCollapsed,
    restView: tour.sheetView,
    fullOverride: tour.sheetFull,
    tallResults: tour.resultsTall,
    response: shownResponse,
    // The Split widening reads the reader's own report, never the tour's (#850).
    ownResponse: response,
    results,
    pending,
    detailSort,
    storedView,
    isDesktop,
    bannerPx,
    playerOn: playerShown,
    safeBottomPx,
    analysisSeq,
    // From the press: the comparison stops spending when a run starts (record 0347).
    arriving: arriving || loading,
    sortBy: view.sortBy,
    byScore: shownByScore,
    sortDesc: view.sortDesc,
    pointSample,
    analyzed: shownAnalyzed,
    models: caps.forecastModels,
    chartMetrics,
    forecastModel,
    comparedModels,
    times: forecastTimes,
    windowLimits: caps.windowLimits,
    fire,
    closure,
    avalanche,
    sources,
    mapRef,
    removeResult: removals.removeResult,
  })
  const { layout, tableView } = resultsView
  // Whether a desk's results are changing height, so the map holds one size
  // while they do (record 0202). A first report's chart opens inside results
  // that keep their height (record 0491), so the map is not held for it.
  const { motion: layoutMotion, onTransitionEnd: onLayoutMoved } = useLayoutMotion({
    isDesktop,
    mode: layout.resultsMode,
    collapsed: layout.resultsCollapsed,
    still: layout.panesStill || layout.opensInside,
    sliding: layout.roomHoldPx !== null && !layout.opensInside,
  })

  // A place's chip pressed: the camera goes to it, framed for the sheet the
  // report opens on a phone (#696). A search on the map frames and adds its
  // place in `MapStage`.
  function framePlace(place: Place) {
    mapRef.current?.flyToPlace(place, layout.sheetPadBottomPx)
  }

  // The tour waits while a polygon is being drawn or a run is in flight: its
  // first card frames the Destinations section, which mid-draw shows Cancel
  // and Clear in place of its controls, and a run that lands under the tour
  // would redraw the report the demonstration stands in for. Both ways in
  // are inert meanwhile; a page opened at /tutorial with `analyze=1` starts
  // once its run has settled.
  const tourWaits = drawing || loading
  const startTour = tour.start
  useEffect(() => {
    if (!openedAtTutorial.current || tourWaits) return
    openedAtTutorial.current = false
    setWelcomed()
    startTour()
  }, [startTour, tourWaits])

  // The chip that opens shut controls says what they ask about: the window,
  // then the model in quieter ink, with the models compared beside it
  // (PR 1048).
  const chipSummary = useMemo(
    () =>
      controlsSummary(
        selection,
        caps.forecastModels,
        forecastModel,
        comparedExtra(forecastModel, comparedModels, messages.modelDisabled ? 'archive' : null),
      ),
    [selection, caps.forecastModels, forecastModel, comparedModels, messages.modelDisabled],
  )

  // Which sections of a desk's card are open, each on its own, and the
  // tutorial's own for its step (`useCardSections`).
  // While an area is drawn or edited the Destinations section stands open
  // whatever the reader had, since it holds Done, Cancel and the area's name;
  // an area opened from the map at a desk opens the card onto it (record 0384).
  const cardSections = useCardSections({
    held: tour.panelSection ?? (drawing ? 'destinations' : null),
    stored: storedView.sectionsOpen,
  })
  // And which one a phone's sheet shows, as a tab (record 0427).
  const controlsTab = useControlsTab({ held: tour.panelSection, drawing, stored: storedView.controlsTab })

  // The controls: on a phone the Controls sheet, drawn here over the whole
  // column; at a desk a card in the map's own rows (#825; record 0363), which
  // `MapStage` hands the search field it stands around. A function built in
  // this render, which is sound here and nowhere else on `MapStage`: the
  // rows call it and it never reaches the memoized `MapView`.
  const drawer = (returnRef?: RefObject<HTMLButtonElement | null>) => (
    <AppDrawer
      open={sidebarOpen}
      returnRef={returnRef}
      isDesktop={isDesktop}
      sheetHeld={controlsHeld}
      sheetRestPx={controlsSheetPx(layout.mapPx, safeBottomPx)}
      onSheetHeld={setControlsHeld}
      onClose={closeDrawer}
      tourRuns={tour.index !== null}
      theme={theme}
      onToggleTheme={toggleTheme}
      drawMode={drawMode}
      destinationInputs={destinationInputs}
      forecastSelection={forecastSelection}
      rankingKnobs={rankingKnobs}
      caps={caps}
      mapRef={mapRef}
      onPointAtMapPois={setPoisPointed}
      onFocusSearch={focusSearch}
      onFramePlace={framePlace}
      messages={shownMessages}
      autoAnalyze={autoAnalyze}
      capabilitiesSettled={capsApplied}
      onAutoAnalyze={runAutoAnalyze}
      onTutorial={tour.start}
      tutorialWaits={tourWaits}
      isSectionOpen={cardSections.isOpen}
      onSection={cardSections.toggle}
      tab={controlsTab.tab}
      onTab={controlsTab.pick}
    />
  )

  return (
    <div className={`flex flex-col h-dvh w-screen overflow-hidden ${SURFACE_PAGE}`}>
      <SkipLink targetId={MAIN_ID} />
      {preview.enabled && <PreviewBanner pr={preview.pr} commit={preview.commit} />}
      <div className="flex flex-1 overflow-hidden min-h-0 relative" onTransitionEnd={onLayoutMoved}>
      {showWelcome && (
        <WelcomeModal onDismiss={dismissWelcome} onTutorial={startTourFromWelcome} tutorialWaits={tourWaits} />
      )}
      {/* After the welcome dialog and the tutorial, never over either: a first
          visit through a link that asks for the layer meets one at a time. */}
      {overlays.avalancheAsking && !showWelcome && tour.index === null && (
        <Suspense fallback={null}>
          <AvalancheNotice onAgree={overlays.agreeToAvalanche} onDecline={overlays.declineAvalanche} />
        </Suspense>
      )}
      {tour.index !== null && (
        <Suspense fallback={null}>
          <Tour
            steps={tour.steps}
            index={tour.index}
            onNext={tour.next}
            onPrev={tour.prev}
            onEnd={tour.end}
            phone={!isDesktop}
          />
        </Suspense>
      )}
      {layout.isDragging && (
        <div className={`fixed inset-0 ${LAYER.modal} cursor-ns-resize touch-none`} />
      )}

      {!isDesktop && drawer()}

      {/* Map + results column. On a phone the results leave the flow and stand
          on the map as a sheet, so the column is what positions them; on
          desktop nothing is positioned and the class list is the one it was. */}
      {/* The page's main landmark (#576): the map and the report are what the
          page is for, and a screen reader's landmark list had nothing to jump
          to past the panel. */}
      <main
        id={MAIN_ID}
        // Focusable by script alone, for the skip link, and drawing no ring:
        // the landmark is where the keyboard lands, not a control.
        tabIndex={-1}
        className={`flex-1 flex flex-col overflow-hidden min-w-0 focus:outline-none${isDesktop ? '' : ' relative'}`}
      >
        <MapStage
          mapRef={mapRef}
          drawMode={drawMode}
          isDesktop={isDesktop}
          destinationInputs={destinationInputs}
          removals={removals}
          overlays={overlays}
          coverage={caps.coverage}
          grid={gridLayer}
          cloud={cloud}
          timeline={timeline}
          report={report}
          tableView={tableView}
          layout={layout}
          analysis={analysis}
          sortBy={view.sortBy}
          byScore={shownByScore}
          pointSample={pointSample}
          modelId={analyzed?.forecastModel ?? forecastModel}
          showResults={showResults}
          sidebarOpen={sidebarOpen}
          controlsCard={drawer}
          layoutMotion={layoutMotion}
          legendInitiallyOpen={storedView.legendOpen ?? true}
          onOpenControls={openDrawer}
          onCloseControls={closeDrawer}
          controlsSummary={chipSummary}
          messages={shownMessages}
          actionWord={word}
          onAnalyze={handleAnalyze}
          layersForcedOpen={tour.layersOpen}
          poisPointed={poisPointed}
          urlSync={urlSync}
          restoredView={restoredView}
          onBasemapFailed={setBasemapFailed}
          onLayerFailing={onLayerFailing}
          maxPolygonPoints={caps.maxPolygonPoints}
          maxAreaKm2={caps.maxPolygonAreaKm2}
          lowerSheetFirst={resultsView.lowerSheetFirst}
          raiseSheetThen={resultsView.raiseSheetThen}
          searchBoxRef={searchBoxRef}
        />

        <ReportAnnouncement
          analysisSeq={analysisSeq}
          sortBy={view.sortBy}
          sortDesc={view.sortDesc}
          byScore={shownByScore}
          over={rankedOver(view.kind, pointSample)}
          rowCount={report.rowCount}
          pendingCount={report.pending.length}
        />
        {resultsLoaded && (
          <Suspense fallback={null}>
            <ResultsSheet
              resultsView={resultsView}
              showResults={showResults || demo !== null}
              chartTooltipIndex={tour.chartTooltipIndex}
              chartTour={tour.chartTour}
              isDesktop={isDesktop}
              report={report}
              removals={removals}
              sortBy={view.sortBy}
              sortDesc={view.sortDesc}
              byScore={shownByScore}
              over={rankedOver(view.kind, pointSample)}
              pointSample={pointSample}
              forecastTimes={forecastTimes}
              playbackIndex={playbackIndex}
              timelineAxes={timelineAxes}
              movePlayheadTo={movePlayheadTo}
              fire={fire}
              closure={closure}
              avalanche={avalanche}
              pendingHeights={waitingHeights}
              modelId={analyzed?.forecastModel ?? forecastModel}
            />
          </Suspense>
        )}
      </main>
      </div>
    </div>
  )
}
