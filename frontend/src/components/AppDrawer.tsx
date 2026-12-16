import { useRef, type RefObject } from 'react'
import BottomSheet from './BottomSheet'
import type { SheetHeight } from '../utils/sheetDrag'
import ControlPanel from './ControlPanel'
import ControlsTabs from './ControlsTabs'
import type { MapViewHandle } from './MapView'
import ThemeButton from './ThemeButton'
import { useExit } from '../hooks/useExit'
import type { LiveCapabilities } from '../hooks/useCapabilities'
import type { DestinationInputs } from '../hooks/useDestinationInputs'
import type { DrawMode } from '../hooks/useDrawMode'
import type { ForecastSelectionState } from '../hooks/useForecastSelection'
import type { PanelMessages } from '../hooks/usePanelMessages'
import type { RankingKnobs } from '../hooks/useRankingKnobs'
import type { ChartMetricsState } from '../hooks/useChartMetrics'
import { DESK_CARD } from '../styles'
import type { PanelSectionId } from '../utils/controlsSummary'
import type { Theme } from '../utils/viewPrefs'
import type { Place } from '../utils/geocode'

interface AppDrawerProps {
  /** Whether the panel is open: the card over a desk's map, the Controls sheet on a phone. */
  open: boolean
  /** A desk, where the panel is a card over the map's top left; a phone raises it as a sheet. */
  isDesktop: boolean
  /** Whether a section of a desk's card is open (`useCardSections`). */
  isSectionOpen?: (id: PanelSectionId) => boolean
  /** Opens a section of a desk's card, or collapses it, leaving the others. */
  onSection?: (id: PanelSectionId) => void
  /** The section a phone's sheet shows, and the press on another's tab (`useControlsTab`, record 0427). */
  tab: PanelSectionId
  onTab: (id: PanelSectionId) => void
  /** Where a drag left the Controls sheet on a phone, or null for its own share (`sheetRestPx`). */
  sheetHeld: SheetHeight | null
  /** Its own share, which a release near it or a double press on the grip gives back (record 0146). */
  sheetRestPx: number
  /** Holds it at a dragged height, or null for its own share. */
  onSheetHeld: (held: SheetHeight | null) => void
  /** Closes a phone's sheet: Done, Escape or a press on the dim. A desk's card is shut from the button that opened it. */
  onClose: () => void
  /**
   * A desk's controls button, the search pill's left end, which the keyboard
   * goes back to when the card shuts with it inside (`useExit`).
   */
  returnRef?: RefObject<HTMLElement | null>
  /**
   * The tutorial runs, and its card has the keyboard: a phone's Controls
   * sheet, which a panel step holds open, then takes neither it nor Tab.
   */
  tourRuns?: boolean
  /** Draw mode and its buttons (`useDrawMode`). */
  drawMode: Pick<
    DrawMode,
    | 'drawing'
    | 'drawPointCount'
    | 'editing'
    | 'draftName'
    | 'setDraftName'
    | 'startArea'
    | 'editArea'
    | 'removeArea'
    | 'doneDrawing'
    | 'handleCancelDrawing'
  >
  /** The discovery inputs: the areas, the lists, the places, the kinds and the coordinates box (`useDestinationInputs`). */
  destinationInputs: Pick<
    DestinationInputs,
    | 'areas'
    | 'areaNames'
    | 'areaKm2s'
    | 'draftAreaKm2'
    | 'presetLists'
    | 'places'
    | 'removePlace'
    | 'destinationTypes'
    | 'setDestinationTypes'
    | 'customCsv'
    | 'setCustomCsv'
    | 'includeUnnamedPeaks'
    | 'setIncludeUnnamedPeaks'
    | 'places'
  >
  /** The window, the model and its comparisons (`useForecastSelection`). */
  forecastSelection: Pick<
    ForecastSelectionState,
    | 'selection'
    | 'changeSelection'
    | 'forecastModel'
    | 'changeForecastModel'
    | 'comparedModels'
    | 'setComparedModels'
    | 'panelPointSample'
  >
  /** The ranking, the cap and the bounds (`useRankingKnobs`). */
  rankingKnobs: Pick<
    RankingKnobs,
    | 'sortBy'
    | 'setSortBy'
    | 'rankDesc'
    | 'setRankDesc'
    | 'byScore'
    | 'rankByScore'
    | 'tripHours'
    | 'setTripHours'
    | 'rowKeys'
    | 'constraints'
    | 'setConstraints'
    | 'limit'
    | 'setLimit'
    | 'clearFilters'
  >
  /** The results chart's panels, which the Metrics rows' chart toggles move (`useChartMetrics`, record 0290). */
  chartMetrics: Pick<ChartMetricsState, 'metrics' | 'chart'>
  /** The deployment's published limits and models (`useCapabilities`). */
  caps: LiveCapabilities
  /** The map, which a pasted list of coordinates fits to. */
  mapRef: RefObject<MapViewHandle | null>
  /** The Destinations hint line is hovered: the map's clickable features wear a cue. */
  onPointAtMapPois: (on: boolean) => void
  /** A press on the empty box of what is added: the keyboard goes to the map's search bar. */
  onFocusSearch: () => void
  /** A place picked in the panel's search, which stands there at a desk alone (record 0355). */
  /** A place's chip: the camera goes to it. */
  onFramePlace: (place: Place) => void
  /** Every message the panel has to say, with the Analyze gate and the blockers by field (`usePanelMessages`). */
  messages: PanelMessages
  /** The one run a link may ask for on open. */
  autoAnalyze: boolean
  capabilitiesSettled: boolean
  onAutoAnalyze: (step: 'run' | 'drop') => void
  /** Open the guided tutorial from the panel footer (#536). */
  onTutorial: () => void
  /** The tour cannot start now (a draw or a run is under way), so the footer's link is inert. */
  tutorialWaits?: boolean
  /** The theme on screen, and the theme button's press (`useTheme`, record 0422). */
  theme: Theme
  onToggleTheme: () => void
}

/**
 * The controls panel around `ControlPanel` (#409 cut it out of `App.tsx`):
 * a card over the map's top left at a desk (#825; record 0363), which
 * `MapRows` stands in the map's own stack, and on a phone the Controls sheet (#696;
 * record 0141), which the summary chip raises from the map's foot as a modal
 * sheet over the dimmed map, the way Layers and Legend rise (record 0207).
 * Closing on a committed report is App's, because the report is App's, and
 * so are the panel's messages (`usePanelMessages`), which Analyze on the map
 * reads too (record 0377): this only draws the panel it is told is open.
 */
export default function AppDrawer({
  open,
  isDesktop,
  isSectionOpen,
  onSection,
  tab,
  onTab,
  sheetHeld,
  sheetRestPx,
  onSheetHeld,
  onClose,
  returnRef,
  tourRuns = false,
  drawMode,
  destinationInputs,
  forecastSelection,
  rankingKnobs,
  chartMetrics,
  caps,
  mapRef,
  onPointAtMapPois,
  onFocusSearch,
  onFramePlace,
  messages,
  autoAnalyze,
  capabilitiesSettled,
  onAutoAnalyze,
  onTutorial,
  tutorialWaits,
  theme,
  onToggleTheme,
}: AppDrawerProps) {
  const {
    selection,
    changeSelection,
    forecastModel,
    changeForecastModel,
    comparedModels,
    setComparedModels,
    panelPointSample,
  } = forecastSelection
  const {
    sortBy,
    setSortBy,
    rankDesc,
    setRankDesc,
    byScore,
    rankByScore,
    tripHours,
    setTripHours,
    rowKeys,
    constraints,
    setConstraints,
    limit,
    setLimit,
    clearFilters,
  } = rankingKnobs
  // A desk's card is opened and shut from the search pill's left end, which
  // stays and keeps the keyboard, as a disclosure does, so the card carries
  // no close button of its own, as the legend's carries none (PR 1048; the
  // maintainer, 2026-12-11). It folds the way it opened, over the menus'
  // 150ms (`MENU_MOTION`, `useExit`). A phone's sheet takes the keyboard
  // itself, as a menu sheet does.
  const cardRef = useRef<HTMLElement>(null)
  const closing = useExit(open && isDesktop, cardRef, returnRef ?? cardRef)
  // At the end of the panel's footer (record 0423).
  const themeButton = <ThemeButton theme={theme} onToggle={onToggleTheme} />
  const panel = (
    <ControlPanel
      phone={!isDesktop}
      tab={isDesktop ? undefined : tab}
      sheetUp={!isDesktop && open}
      destinations={{
        areas: destinationInputs.areas,
        areaNames: destinationInputs.areaNames,
        editingArea: drawMode.editing,
        draftName: drawMode.draftName,
        onDraftNameChange: drawMode.setDraftName,
        areaKm2s: destinationInputs.areaKm2s,
        drawing: drawMode.drawing,
        drawPointCount: drawMode.drawPointCount,
        onStartArea: drawMode.startArea,
        onEditArea: drawMode.editArea,
        onRemoveArea: drawMode.removeArea,
        onFinishDrawing: drawMode.doneDrawing,
        onCancelDrawing: drawMode.handleCancelDrawing,
        draftAreaKm2: destinationInputs.draftAreaKm2,
        onPointAtMapPois,
        onFocusSearch,
        destinationTypes: destinationInputs.destinationTypes,
        setDestinationTypes: destinationInputs.setDestinationTypes,
        includeUnnamedPeaks: destinationInputs.includeUnnamedPeaks,
        setIncludeUnnamedPeaks: destinationInputs.setIncludeUnnamedPeaks,
        presetLists: destinationInputs.presetLists,
        customCsv: destinationInputs.customCsv,
        setCustomCsv: destinationInputs.setCustomCsv,
        onCsvPasted: (points) => mapRef.current?.fitToPoints(points),
        places: destinationInputs.places,
        onRemovePlace: destinationInputs.removePlace,
        onFramePlace,
      }}
      selection={selection}
      setSelection={changeSelection}
      limit={limit}
      setLimit={setLimit}
      messages={messages}
      sortBy={sortBy}
      setSortBy={setSortBy}
      sortDesc={rankDesc}
      setSortDesc={setRankDesc}
      byScore={byScore}
      onRankByScore={rankByScore}
      tripHours={tripHours}
      setTripHours={setTripHours}
      rowKeys={rowKeys}
      pointSample={panelPointSample}
      constraints={constraints}
      setConstraints={setConstraints}
      onClearFilters={clearFilters}
      forecastModel={forecastModel}
      comparedModels={comparedModels}
      setComparedModels={setComparedModels}
      setForecastModel={changeForecastModel}
      forecastModels={caps.forecastModels}
      defaultForecastModel={caps.defaultForecastModel}
      maxLimit={caps.maxLimit}
      maxAreaKm2={caps.maxPolygonAreaKm2}
      archiveDays={caps.archiveDays}
      aqiForecastDays={caps.aqiForecastDays}
      autoAnalyze={autoAnalyze}
      capabilitiesSettled={capabilitiesSettled}
      onAutoAnalyze={onAutoAnalyze}
      onTutorial={onTutorial}
      tutorialWaits={tutorialWaits}
      theme={themeButton}
      charted={chartMetrics.metrics}
      onChart={chartMetrics.chart}
      card={isDesktop && onSection && isSectionOpen ? { open: open || closing, isOpen: isSectionOpen, onSection } : undefined}
    />
  )

  if (!isDesktop) {
    return (
      // The bottom sheet every phone menu is, kept mounted (record 0207):
      // modal over the dim while open, with Done, Escape and a press on the
      // dim closing it, and inert while shut for the reason the desk's panel
      // is (#576). Its grip and the row its tabs stand in drag it (record
      // 0146) between the heights App holds.
      <BottomSheet
        heading="Controls"
        onClose={onClose}
        kept={{
          open,
          tourRuns,
          held: sheetHeld,
          restPx: sheetRestPx,
          onHeld: onSheetHeld,
          head: <ControlsTabs tab={tab} onPick={onTab} />,
        }}
      >
        {panel}
      </BottomSheet>
    )
  }
  return (
    // The desk's card (record 0363), in the map's stack. Shut, it is hidden
    // and stays mounted, so the panel's state, and a link's run on open,
    // outlive a close. A hidden card takes no Tab stop (#576) and is read by
    // no screen reader, and while it fades out it is inert, so the keyboard
    // and a screen reader leave it on the close's first frame. A popup keeps
    // clear of it as it does of the map's rows, which it is one of
    // (`data-map-overlay`).
    <aside
      ref={cardRef}
      data-map-overlay=""
      data-state={closing ? 'closing' : undefined}
      inert={!open}
      className={open || closing ? DESK_CARD.card : 'hidden'}
    >
      {panel}
    </aside>
  )
}
