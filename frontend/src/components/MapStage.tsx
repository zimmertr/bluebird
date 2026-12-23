import { noteAdded, noteSearched } from '../lab/sources'
import { useCallback, useId, useMemo, useRef, useState, type ComponentProps, type ReactNode, type RefObject } from 'react'
import MapView, { type MapViewHandle } from './MapView'
import type { SearchBoxHandle } from './SearchBox'
import { useHoverLink } from '../hooks/useHoverLink'
import type { CloudDeck } from '../hooks/useCloudDeck'
import type { FailingLayer } from '../utils/layerFailures'
import TimelineTransport from './TimelineTransport'
import AnalysisOverlay from './AnalysisOverlay'
import LayersPopover from './LayersPopover'
import MapLegend, { legendSections, type LegendInputs } from './MapLegend'
import MapDrawBar from './MapDrawBar'
import MapRows from './MapRows'
import MapCorner from './MapCorner'
import ScoreInfo, { ScoreInfoButton } from './ScoreInfo'
import PhoneFoot from './PhoneFoot'
import AnalyzeSplit from './AnalyzeSplit'
import type { Analysis } from '../hooks/useAnalyze'
import type { DestinationInputs } from '../hooks/useDestinationInputs'
import type { DrawMode } from '../hooks/useDrawMode'
import type { GridLayer } from '../hooks/useGridLayer'
import type { MapOverlays } from '../hooks/useMapOverlays'
import type { PresentedReport } from '../hooks/usePresentedReport'
import type { Removals } from '../hooks/useRemovals'
import type { ResultsLayout } from '../hooks/useResultsLayout'
import type { TableView } from '../hooks/useTableView'
import type { Timeline } from '../hooks/useTimeline'
import type { SortBy } from '../types'
import { LAYOUT_HOLD, MAP_EDGE } from '../styles'
import type { LayoutMotion } from '../hooks/useLayoutMotion'
import { NOUN, SCORE_NOUN, familyOf } from '../metrics'
import { SCORE_SCALE, hourlyScale, rankedScale } from '../utils/colors'
import {
  TRANSPORT_GAP_PX,
  mapButtonsBottomPx,
  mapButtonsFit,
  phoneFootPx,
  transportFits,
  CORNER_MARGIN_PX,
  DESK_CARD_REACH_PX,
} from '../utils/results/resultsSheet'
import type { PanelMessages } from '../hooks/usePanelMessages'
import type { ControlsSummary } from '../utils/controlsSummary'
import type { Place } from '../utils/geocode'
import { fieldHasValue } from '../utils/present'
import type { CameraView } from '../utils/mapView'
import type { UrlSync } from '../hooks/useUrlSync'
import type { LayerCoverage } from '../utils/layerCoverage'
import type { CornerSlots } from '../map/controls'
import type { ActionWord } from '../utils/analysis/analyzeGate'

export interface MapStageProps {
  /** The map's handle; draw mode, the drawer and the table's focus callbacks drive it too. */
  mapRef: RefObject<MapViewHandle | null>
  /**
   * Whether a ring is being drawn, the callback the map reports each vertex
   * to, and the count, Done and Cancel the phone's draw bar carries.
   */
  drawMode: Pick<
    DrawMode,
    | 'drawing'
    | 'editing'
    | 'handleDrawUpdate'
    | 'drawPointCount'
    | 'doneDrawing'
    | 'handleCancelDrawing'
    | 'draftName'
    | 'setDraftName'
    | 'editAreaFromMap'
  >
  /** A desk keeps Done and Cancel in the docked panel; a phone gets them on the map. */
  isDesktop: boolean
  /** The areas, the link's restored points and the searched places, with the setters the map calls. */
  destinationInputs: Pick<
    DestinationInputs,
    'areas' | 'areaNames' | 'setDraft' | 'restoredPoints' | 'places' | 'removePlace' | 'presetLists' | 'draftAreaKm2'
  >
  /** Registers a place picked in the search field or clicked on the map, and removes a ranked row from its card. */
  removals: Pick<Removals, 'registerPlace' | 'removeResult'>
  /** Which overlays are on, and their setters for the Layers popover. */
  overlays: Omit<MapOverlays, 'showPlayer'>
  /** The server's outlines for the snapshot layers, which the Layers popover greys its rows on. */
  coverage: LayerCoverage
  /** The forecast grid's cells and style, its legend state and its Layers row. */
  grid: Pick<GridLayer, 'grid' | 'gridCells' | 'gridStyle'> &
    LegendInputs['grid'] &
    ComponentProps<typeof LayersPopover>['grid']
  /** The cloud deck at the hour drawn, and whether the report has one (record 0435, `useCloudDeck`). */
  cloud: CloudDeck
  /** The playhead, the axes it can run on, and the radar frame. */
  timeline: Pick<
    Timeline,
    | 'forecastTimes'
    | 'timelineAxes'
    | 'timelineAxis'
    | 'setChosenAxis'
    | 'playerOffered'
    | 'radarIndex'
    | 'frameIndex'
    | 'frameCount'
    | 'setFrameIndex'
    | 'playing'
    | 'setPlaying'
    | 'speed'
    | 'cycleSpeed'
    | 'playbackIndex'
    | 'timelineReadout'
    | 'readoutDated'
  >
  /** The displayed rows and the named destinations not yet forecast. */
  report: Pick<PresentedReport, 'results' | 'pending'>
  /** The columns a marker's popup lists, and the model label it falls back to. */
  tableView: Pick<TableView, 'tableColumns' | 'analysisModelLabel' | 'handleAggregateMove'>
  /**
   * How far the phone sheet lifts the map's bottom chrome, the camera's bottom
   * padding, and the padding for the sheet a search is about to open.
   */
  layout: Pick<
    ResultsLayout,
    'mapCornerLift' | 'sheetLiftPx' | 'overMapRows' | 'stageRef' | 'cameraPadBottomPx' | 'sheetPadBottomPx' | 'mapPx'
  >
  /** The run in flight, which the loading card reports and can cancel, and when the report was analyzed, which a result card says. */
  analysis: Pick<Analysis, 'loading' | 'statusMessage' | 'progress' | 'paceRemainingS' | 'paceReason' | 'cancel' | 'analyzedAtMs'>
  /** The metric the markers are coloured on. */
  sortBy: SortBy
  /** The score ranks the field in place of `sortBy` (record 0359). */
  byScore: boolean
  /** Whether the window is one hour, which a popup's colours read as the table's do. */
  pointSample: boolean
  /** The model the markers' popups name. */
  modelId: string | null
  /** Whether the results are shown, which is when the markers wear the ranking's colours. */
  showResults: boolean
  /** Whether the controls are open: a desk's card, a phone's sheet. */
  sidebarOpen: boolean
  /** A desk's controls card around the search field, which the map's rows stand at their head (record 0363). */
  controlsCard?: (returnRef: RefObject<HTMLButtonElement | null>) => ReactNode
  /** Which edge of a desk's layout is moving, which the map's box holds still for (record 0202). */
  layoutMotion?: LayoutMotion
  /** Whether a desk's legend card opens unfolded (`viewPrefs.legendOpen`). */
  legendInitiallyOpen: boolean
  /** Reopens the controls panel. */
  onOpenControls: () => void
  /** Lowers a phone's Controls sheet from the chip that raised it. */
  onCloseControls: () => void
  /** The summary chip's words: the window and the model (`controlsSummary`). */
  controlsSummary: ControlsSummary
  /** The panel's messages and Analyze gate (`usePanelMessages`), which Analyze and its count read at either width (record 0377). */
  messages: PanelMessages
  /** What Analyze reads (#736, `actionWord`). */
  actionWord: ActionWord
  /** The panel's Analyze command, which Analyze on the map calls. */
  onAnalyze: () => void
  /** The tutorial holds the Layers menu open for its step (#536). */
  layersForcedOpen: boolean
  /** The panel's Destinations section is hovered, so every clickable feature on the map glows. */
  poisPointed: boolean
  /** The share link's camera callback, which writes without rendering. */
  urlSync: Pick<UrlSync, 'reportView'>
  /** The camera a link opened on, which wins over the opening fit. */
  restoredView: CameraView | null
  /** Reports whether the basemap style is failing to load; a state setter. */
  onBasemapFailed: (failed: boolean) => void
  /** Reports each pod layer starting and stopping failing (record 0344); a `useCallback`. */
  onLayerFailing: (layer: FailingLayer, failing: boolean) => void
  /** The most positions a drawn ring may carry, from /api/capabilities. */
  maxPolygonPoints: number
  /** The largest area a ring may enclose, from /api/capabilities, which the draw bar names past it. */
  maxAreaKm2: number
  /**
   * Lowers a phone's results sheet, then does what it is handed (`useRowFocus`):
   * how a tap on the map that opens a card gives it room, as a row's press does.
   */
  lowerSheetFirst: (then: () => void) => void
  /** The search bar, which App holds so the panel's empty Destinations box can hand it the keyboard. */
  searchBoxRef: RefObject<SearchBoxHandle | null>
  /**
   * Raises a phone's folded results sheet, then does what it is handed
   * (`useRowFocus`): how Add to analysis shows the row it adds (record 0392).
   */
  raiseSheetThen: (then: () => void) => void
}

/**
 * The map column above the results: the map, the loading card, the two rows
 * across its top with Layers and the legend in them, and the forecast player. MapView is memoized, so every
 * prop it gets here is a member of an input, never a value built in this
 * render (`map-stage-memo-props`).
 */
export default function MapStage({
  mapRef,
  drawMode,
  isDesktop,
  destinationInputs,
  removals,
  overlays,
  coverage,
  grid,
  cloud: { cloudDeck, cloudOffered },
  timeline,
  report,
  tableView,
  layout,
  analysis,
  sortBy,
  byScore,
  pointSample,
  modelId,
  showResults,
  sidebarOpen,
  controlsCard,
  layoutMotion = null,
  legendInitiallyOpen,
  onOpenControls,
  onCloseControls,
  controlsSummary,
  messages,
  actionWord,
  onAnalyze,
  layersForcedOpen,
  poisPointed,
  urlSync,
  restoredView,
  onBasemapFailed,
  onLayerFailing,
  maxPolygonPoints,
  maxAreaKm2,
  lowerSheetFirst,
  raiseSheetThen,
  searchBoxRef,
}: MapStageProps) {
  // The slots on a phone's foot, which the map stands its own buttons in
  // (#696; record 0433). State rather than a ref, so the map hears a slot
  // arrive and go; at a desk there are none, and the buttons stand in the
  // map's corner (`cornerSlots`).
  const [locateSlot, setLocateSlot] = useState<HTMLDivElement | null>(null)
  const [compassSlot, setCompassSlot] = useState<HTMLDivElement | null>(null)
  const [terrainSlot, setTerrainSlot] = useState<HTMLDivElement | null>(null)
  // A desk's corner (`MapCorner`, record 0174), which stands the compass, the
  // 3D button, the locate button and the zoom pair.
  const [cornerSlots, setCornerSlots] = useState<CornerSlots | null>(null)
  // The search has the keyboard or its list out, which folds a phone's legend.
  const [searching, setSearching] = useState(false)
  const smokeId = useId()
  const { registerPlace, removeResult } = removals
  const { removePlace } = destinationInputs
  const { results } = report
  const { playbackIndex, timelineAxis } = timeline
  const onMarkerHover = useHoverLink(mapRef)

  // A searched place is framed with its card open on it, Add and all, and is
  // not added (PR 1048, the maintainer, 2026-12-11): a search for a town or a
  // trailhead is a look around, and a place it added on its own was one to
  // undo. A list picked in the same bar is still added whole, since a list
  // means only its destinations. Nothing is added, so no results sheet opens,
  // and the camera pads for the map as it stands.
  function handleSearchSelect(place: Place) {
    noteSearched(place.lat, place.lon) // LAB (#1129)
    mapRef.current?.flyToPlace(place, undefined, { card: true })
  }

  // The view a place search prefers, read when Enter is pressed rather than
  // held on state, so a pan renders nothing here (PR 1048).
  const searchView = useCallback(() => mapRef.current?.getSearchView() ?? null, [mapRef])
  const { ids: addedLists, add: addList } = destinationInputs.presetLists
  const searchLists = useMemo(() => ({ added: addedLists, onAdd: addList }), [addedLists, addList])

  // A clicked basemap feature registers without a camera move: you are already
  // looking straight at it, and flying to it would answer a question nobody
  // asked.
  const handleAddPoi = useCallback(
    (place: Place) => {
      noteAdded(place.lat, place.lon) // LAB (#1129)
      registerPlace(place)
      // The card stays open, fitted again above the sheet once it is up.
      raiseSheetThen(() => mapRef.current?.refitCards())
    },
    [registerPlace, raiseSheetThen, mapRef],
  )
  const handleRemovePoi = useCallback(
    (latitude: number, longitude: number) => removePlace(latitude, longitude),
    [removePlace],
  )

  // The bands the markers are actually colored on, which playback moves.
  // Precipitation is the reason it has to: the ranking bins a window total and
  // one hour of it is a rate, so a legend still reading in inches beside
  // markers scored in inches per hour would be quietly wrong. The metric's NAME
  // does not change, so the legend's title does not either.
  // Every metric has bands now, so this is null only if a ranking key ever
  // arrives without a scale. The key below has its own reason to stay away
  // (`fieldHasValue`): a box of bands over a field of N/A explains
  // nothing.
  // Under the score (record 0359) the scale is the score's own, at an hour
  // or over the window alike, since both are a score.
  const markerScale = byScore ? SCORE_SCALE : playbackIndex !== null ? hourlyScale(sortBy) : rankedScale(sortBy)

  const hasColoredMarkers = showResults && results.length > 0
  // Whether the ranked metric has anything to colour AT ALL on the rows shown.
  // False for a freezing-level ranking under one of the five models that
  // publish no freezing level: every marker is then the neutral no-value fill,
  // every cell reads N/A, and a key of six height bands beside them would be
  // the only thing on screen claiming the field was measured.
  const rankedFieldHasValue = byScore ? results.some((r) => r.score != null) : fieldHasValue(results, sortBy)
  // What the legend keys: a desk's card on the map, a phone's Legend sheet.
  const legendInputs: LegendInputs = {
    sortBy,
    byScore,
    scoreInfo: <ScoreInfoButton sheet={!isDesktop} />,
    markerScale,
    hasColoredMarkers,
    rankedFieldHasValue,
    overlays,
    cloudDrawn: cloudDeck !== null,
    grid,
  }
  const legend = legendSections(legendInputs, smokeId)

  // What the info button on a card's score heading opens (record 0366). The
  // button is the card's own markup, so the popup stands under the one the
  // reader pressed and hands the keyboard back to it.
  const [scoreInfoOpen, setScoreInfoOpen] = useState(false)
  const scoreInfoTrigger = useRef<HTMLElement | null>(null)
  const openScoreInfo = useCallback((button: HTMLElement) => {
    scoreInfoTrigger.current = button
    setScoreInfoOpen(true)
  }, [])

  // The draw bar hangs under the chip row while a ring is drawn, at both
  // widths (#687; record 0455), and the player steps out meanwhile, as a
  // desk's legend card does: neither is any use while points are being placed.
  const drawBarShown = drawMode.drawing
  // What stands at the foot of a phone's map rides the results sheet, up to
  // one band under the rows: the scale and the (i), the player over them,
  // which steps off while a sheet dragged high leaves it no room, and the
  // map's buttons (record 0448). The Controls sheet moves none of them: it
  // opens over them, modal (record 0207). A full-screen sheet stands over all
  // of them (#837).
  const footPx = isDesktop ? layout.mapCornerLift : phoneFootPx(layout.sheetLiftPx, layout.mapPx)
  const timelineShown = timelineAxis !== null && !drawBarShown && (isDesktop || transportFits(footPx, layout.mapPx))
  // A phone's map buttons stand on the player, or on the line of the scale
  // and the (i) where there is none (records 0433 and 0448).
  const mapButtonsPx = mapButtonsBottomPx(footPx, timelineShown)

  // Legend and Layers are chips in the row under the search pill at both
  // widths, each with its menu a card joined to the chip at a desk (#714) and
  // a bottom sheet on a phone (#696).
  const layers = (
    <LayersPopover
      overlays={overlays}
      grid={grid}
      playerOffered={timeline.playerOffered}
      cloudOffered={cloudOffered}
      mapRef={mapRef}
      coverage={coverage}
      forcedOpen={layersForcedOpen}
      sheet={!isDesktop}
    />
  )
  // A desk's controls card is open: a framing move leaves its width clear on
  // the left (record 0363).
  const cardOpen = isDesktop && sidebarOpen && controlsCard !== undefined
  const cameraPadLeftPx = cardOpen ? DESK_CARD_REACH_PX : 0
  const legendChip = (
    <MapLegend
      sections={legend}
      sheet={!isDesktop}
      sheetLiftPx={layout.sheetLiftPx}
      timelineShown={timelineShown}
      initiallyOpen={legendInitiallyOpen}
      stepsAside={searching || sidebarOpen}
      drawing={drawBarShown}
    />
  )


  // A phone's Analyze is in reach over the open Controls sheet (record 0448),
  // and a run shuts the sheet, as its report would: the loading card and what
  // lands stand on the map under it.
  const analyze = () => {
    if (!isDesktop && sidebarOpen) onCloseControls()
    onAnalyze()
  }

  // While a pane moves the box is the window's height, centred on the
  // column, so the map is resized where the move starts or ends rather than
  // in every frame.
  const mapBox = layoutMotion === 'panes' ? LAYOUT_HOLD.mapPanes : LAYOUT_HOLD.rest

  return (
    // `--map-corner-lift` and `--map-corner-band` are read by map.css:
    // how far MapLibre's own bottom controls rise off the container's
    // bottom edge, and the height of the band they are centred in. Both
    // controls have a reason to rise: the attribution is a licence term,
    // in view wherever there is map to credit, and the scale bar reads
    // against the map rather than against the forecast player centred over
    // the same edge. One number for the corner rather than an offset per
    // control, derived beside every other anchor in `resultsSheet.ts`. The
    // map area keeps the whole column, so the canvas runs on behind the
    // sheet and its ResizeObserver sees no change on a drag.
    <div
      // The column a drag on a phone's sheet moves the foot of (#837).
      ref={layout.stageRef}
      // On a phone the library's stack, the compass alone there, starts under
      // the app's two rows, and under the draw bar while a ring is drawn.
      className={`flex-1 relative ${MAP_EDGE.publish} ${
        isDesktop ? '' : drawBarShown ? MAP_EDGE.belowDrawBar : MAP_EDGE.belowRows
      } ${layoutMotion ? LAYOUT_HOLD.clip : ''}`}
      style={
        {
          // The scale and the (i) stand on the results' edge.
          '--map-corner-lift': `${footPx}px`,
          '--map-corner-band': `${TRANSPORT_GAP_PX}px`,
          // A phone's opened credits clear the player while it is up (record
          // 0432), as its buttons do. A desk's player stands beside the card.
          ...(isDesktop ? {} : { '--map-credit-rise': `${mapButtonsPx - footPx - CORNER_MARGIN_PX}px` }),
        } as React.CSSProperties
      }
    >
      <AnalysisOverlay
        loading={analysis.loading}
        statusMessage={analysis.statusMessage}
        progress={analysis.progress}
        paceRemainingS={analysis.paceRemainingS}
        paceReason={analysis.paceReason}
        onCancel={analysis.cancel}
      />
      {/* The map's box, which holds one size while the layout moves
          (`layoutMotion`, record 0202) and fills the column otherwise. */}
      <div className={mapBox}>
        <MapView
          ref={mapRef}
          drawing={drawMode.drawing}
          pointedPois={poisPointed}
          areas={destinationInputs.areas}
          editingArea={drawMode.editing}
          areaNames={destinationInputs.areaNames}
          onEditArea={drawMode.editAreaFromMap}
          restoredPoints={destinationInputs.restoredPoints}
          onPolygonChange={destinationInputs.setDraft}
          onDrawUpdate={drawMode.handleDrawUpdate}
          results={results}
          sortBy={sortBy}
          byScore={byScore}
          modelId={modelId}
          times={timeline.forecastTimes}
          popupColumns={tableView.tableColumns}
          pointSample={pointSample}
          modelFallbackLabel={tableView.analysisModelLabel}
          analyzedAtMs={analysis.analyzedAtMs}
          showWildfires={overlays.showWildfires}
          showAreaClosures={overlays.showAreaClosures}
          showTrailClosures={overlays.showTrailClosures}
          showRadar={overlays.showRadar}
          showSmoke={overlays.showSmoke}
          showAvalanche={overlays.showAvalanche}
          showSnow={overlays.showSnow}
          cloudDeck={cloudDeck}
          showContours={overlays.showContours}
          showRelief={overlays.showRelief}
          showSlope={overlays.showSlope}
          showSatellite={overlays.showSatellite}
          layerOpacity={overlays.layerOpacity}
          showTerrain={overlays.showTerrain}
          onTerrainChange={overlays.setShowTerrain}
          showFireActivity={overlays.showFireActivity}
          radarIndex={timeline.radarIndex}
          gridSpec={grid.grid.spec}
          gridCells={grid.gridCells}
          gridStyle={grid.gridStyle}
          playbackIndex={playbackIndex}
          pending={report.pending}
          searchedPlaces={destinationInputs.places}
          onAddPoi={handleAddPoi}
          onMarkerHover={onMarkerHover}
          onRemovePoi={handleRemovePoi}
          onRemoveResult={removeResult}
          onMoveAggregate={tableView.handleAggregateMove}
          onScoreInfo={openScoreInfo}
          cameraPadBottomPx={layout.cameraPadBottomPx}
          cameraPadLeftPx={cameraPadLeftPx}
          restoredView={restoredView}
          onCameraMove={urlSync.reportView}
          onBasemapFailed={onBasemapFailed}
          onLayerFailing={onLayerFailing}
          maxPolygonPoints={maxPolygonPoints}
          lowerSheetFirst={lowerSheetFirst}
          locateSlot={locateSlot}
          compassSlot={compassSlot}
          terrainSlot={terrainSlot}
          cornerSlots={cornerSlots}
        />
      </div>
      <MapRows
        searchBoxRef={searchBoxRef}
        onSearchSelect={handleSearchSelect}
        searchLists={searchLists}
        searchView={searchView}
        onSearching={setSearching}
        desk={isDesktop}
        sidebarOpen={sidebarOpen}
        card={isDesktop ? controlsCard : undefined}
        onOpenControls={onOpenControls}
        onCloseControls={onCloseControls}
        controlsSummary={controlsSummary}
        layers={layers}
        legend={legendChip}
        analyze={
          <AnalyzeSplit
            sheet={!isDesktop}
            analyzeEnabled={messages.analyzeEnabled}
            word={actionWord}
            onAnalyze={analyze}
            messages={messages}
          />
        }
        covered={layout.overMapRows}
        drawBar={
          drawBarShown && (
            <MapDrawBar
              drawPointCount={drawMode.drawPointCount}
              draftName={drawMode.draftName}
              onDraftNameChange={drawMode.setDraftName}
              areaNumber={(drawMode.editing ?? destinationInputs.areas.length) + 1}
              draftAreaKm2={destinationInputs.draftAreaKm2}
              areaTooLarge={messages.areaTooLarge}
              maxAreaKm2={maxAreaKm2}
              onDone={drawMode.doneDrawing}
              onCancel={drawMode.handleCancelDrawing}
            />
          )
        }
      />
      {/* A desk's map buttons, in the map's bottom-right corner (record 0174). */}
      {isDesktop && <MapCorner onSlots={setCornerSlots} />}
      {/* A phone's, on its results sheet (record 0433). */}
      {!isDesktop && (
        <PhoneFoot
          mapButtonsPx={mapButtonsPx}
          mapButtonsShown={mapButtonsFit(mapButtonsPx, layout.mapPx)}
          onCompassSlot={setCompassSlot}
          onTerrainSlot={setTerrainSlot}
          onLocateSlot={setLocateSlot}
          covered={layout.overMapRows}
        />
      )}
      {/* The timeline, present exactly while something spans time: radar
          contributes a past axis, a multi-hour report a forecast one, and
          a smoke analysis contributes neither (two passes a day is not an
          animation). */}
      {timelineShown && timelineAxis !== null && (
        <TimelineTransport
          axis={timelineAxis}
          axes={timeline.timelineAxes}
          onAxisChange={timeline.setChosenAxis}
          index={timeline.frameIndex}
          frameCount={timeline.frameCount}
          onIndexChange={timeline.setFrameIndex}
          playing={timeline.playing}
          onPlayingChange={timeline.setPlaying}
          speed={timeline.speed}
          onSpeedChange={timeline.cycleSpeed}
          readout={timeline.timelineReadout}
          readoutDated={timeline.readoutDated}
          // The score ranks with the last metric picked still in `sortBy`,
          // AQI by default, so the bar named AQI under it (TJ, 2026-12-11).
          forecastLabel={byScore ? SCORE_NOUN : NOUN[familyOf(sortBy)]}
          liftPx={isDesktop ? layout.sheetLiftPx : footPx}
          desk={isDesktop}
        />
      )}
      <ScoreInfo open={scoreInfoOpen} onOpenChange={setScoreInfoOpen} triggerRef={scoreInfoTrigger} sheet={!isDesktop} />
    </div>
  )
}
