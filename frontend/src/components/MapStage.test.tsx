import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, within } from '@testing-library/react'
import { createRef, type ReactNode } from 'react'
import MapStage, { type MapStageProps } from './MapStage'
import type { MapViewHandle } from './MapView'
import { render } from '../testSupport/render'
import { panelMessages, place, resultRow } from '../testSupport/fixtures'
import { DEFAULT_FAMILY_KEY } from '../metrics'
import { MAX_POLYGON_POINTS } from '../utils/drawGeometry'
import { CORNER_MARGIN_PX, DRAGGED_MAP_PX, FOOT_MAP_PX, mapButtonsBottomPx } from '../utils/results/resultsSheet'
import { DRAW_BAR_NAME, LAYOUT_HOLD, MAP_EDGE, STATUS } from '../styles'
import { DESK_CARD_REACH_PX } from '../utils/results/resultsSheet'
import type { Place } from '../utils/geocode'

// MapView draws with WebGL, which jsdom has none of, and what this suite is
// about is what reaches it: the props of every render are kept here.
const seen = vi.hoisted(() => ({ mapView: [] as Record<string, unknown>[] }))
vi.mock('./MapView', () => ({
  default: (props: Record<string, unknown>) => {
    seen.mapView.push(props)
    return <div data-testid="map" />
  },
}))
vi.mock('./MapLegend', async (original) => ({
  ...(await original<typeof import('./MapLegend')>()),
  default: (props: { sections: readonly unknown[]; sheet: boolean; stepsAside: boolean; drawing: boolean }) => (
    <div
      data-testid="legend"
      data-sections={String(props.sections.length)}
      data-sheet={String(props.sheet)}
      data-aside={String(props.stepsAside)}
      data-drawing={String(props.drawing)}
    />
  ),
}))
vi.mock('./LayersPopover', () => ({
  default: (props: { sheet: boolean }) => <div data-testid="layers" data-sheet={String(props.sheet)} />,
}))
vi.mock('./TimelineTransport', () => ({
  default: (props: { liftPx: number; forecastLabel: string }) => (
    <div data-testid="transport" data-lift={String(props.liftPx)} data-label={props.forecastLabel} />
  ),
}))
vi.mock('./PhoneFoot', () => ({
  default: (props: {
    mapButtonsPx: number
    mapButtonsShown: boolean
    onLocateSlot: (slot: HTMLDivElement | null) => void
    onCompassSlot: (slot: HTMLDivElement | null) => void
    onTerrainSlot: (slot: HTMLDivElement | null) => void
    covered: boolean
  }) => (
    <div
      data-testid="foot"
      data-buttons={props.mapButtonsShown ? String(props.mapButtonsPx) : 'away'}
      data-covered={String(props.covered)}
    >
      <div data-testid="compass" ref={props.onCompassSlot} />
      <div data-testid="terrain" ref={props.onTerrainSlot} />
      <div data-testid="locate" ref={props.onLocateSlot} />
    </div>
  ),
}))
vi.mock('./AnalyzeSplit', () => ({
  default: (props: { sheet: boolean; analyzeEnabled: boolean; word: string; onAnalyze: () => void; messages: { count: number } }) => (
    <div data-testid="split" data-sheet={String(props.sheet)} data-word={props.word} data-count={String(props.messages.count)}>
      <button onClick={props.onAnalyze} disabled={!props.analyzeEnabled}>
        Analyze
      </button>
    </div>
  ),
}))
vi.mock('./MapRows', () => ({
  default: (props: {
    desk: boolean
    onOpenControls: () => void
    onSearchSelect: (place: Place) => void
    onSearching: (searching: boolean) => void
    controlsSummary: { window: string; model: string }
    layers: ReactNode
    legend: ReactNode
    analyze: ReactNode
    covered: boolean
    card?: (search: ReactNode) => ReactNode
    drawBar?: ReactNode
  }) => (
    <div
      data-testid="rows"
      data-desk={String(props.desk)}
      data-card={String(props.card !== undefined)}
      data-summary={`${props.controlsSummary.window} ${props.controlsSummary.model}`}
      data-covered={String(props.covered)}
    >
      <button onClick={props.onOpenControls}>Controls</button>
      <button onClick={() => props.onSearchSelect(PLACE)}>Pick</button>
      <button onClick={() => props.onSearching(true)}>Search</button>
      {props.layers}
      {props.analyze}
      {props.legend}
      <div data-testid="draw-bar-slot">{props.drawBar}</div>
    </div>
  ),
}))

const NOOP = () => {}
// Read only on a press, long after the mocks above are built.
const PLACE: Place = place()
const ROW = resultRow()
// Hoisted, so a second render hands MapStage the very objects App would: the
// same hook results, rebuilt by nothing between the two.
const INPUTS: MapStageProps['destinationInputs'] = {
  areas: [],
  areaNames: [],
  setDraft: NOOP,
  restoredPoints: [],
  places: [],
  removePlace: NOOP,
  presetLists: { ids: [], add: NOOP, remove: NOOP, rows: [], arriving: false },
  draftAreaKm2: null,
}
const TIMELINE = {
  forecastTimes: [1, 2],
  timelineAxes: [],
  timelineAxis: null,
  setChosenAxis: NOOP,
  playerOffered: false,
  radarIndex: 0,
  frameIndex: 0,
  frameCount: 0,
  setFrameIndex: NOOP,
  playing: false,
  setPlaying: NOOP,
  playbackIndex: null,
  timelineReadout: null,
  readoutDated: false,
} as unknown as MapStageProps['timeline']
const GRID = {
  grid: { spec: null, cells: null },
  gridCells: [],
  gridStyle: 'blocks',
} as unknown as MapStageProps['grid']
// The overlays' own setter, which the map's 3D button asks through (#799).
const SET_TERRAIN = () => {}
const OVERLAYS = {
  showWildfires: true,
  showAreaClosures: false,
  showTrailClosures: true,
  showRadar: false,
  showSmoke: false,
  showAvalanche: false,
  showSnow: true,
  showContours: true,
  showRelief: false,
  showSlope: false,
  showSatellite: true,
  showTerrain: true,
  showFireActivity: true,
  setShowTerrain: SET_TERRAIN,
} as unknown as MapStageProps['overlays']
const CLOUD: MapStageProps['cloud'] = { cloudDeck: null, cloudOffered: false }
const REPORT: MapStageProps['report'] = { results: [ROW], pending: [] }
const TABLE_VIEW = { tableColumns: [], analysisModelLabel: 'GFS' } as unknown as MapStageProps['tableView']
const LAYOUT: MapStageProps['layout'] = {
  mapCornerLift: 12,
  sheetLiftPx: 0,
  overMapRows: false,
  stageRef: createRef<HTMLDivElement>(),
  cameraPadBottomPx: 40,
  sheetPadBottomPx: 300,
  mapPx: 800,
}
const ANALYSIS: MapStageProps['analysis'] = {
  loading: false,
  statusMessage: null,
  progress: null,
  paceRemainingS: null,
  paceReason: 'quota' as const,
  cancel: NOOP,
  analyzedAtMs: Date.parse('2026-11-03T21:36:00Z'),
}
const DRAW: MapStageProps['drawMode'] = {
  drawing: false,
  handleDrawUpdate: NOOP,
  drawPointCount: 0,
  editing: null,
  doneDrawing: NOOP,
  handleCancelDrawing: NOOP,
  draftName: '',
  setDraftName: NOOP,
  editAreaFromMap: NOOP,
}
const REMOVALS: MapStageProps['removals'] = { registerPlace: NOOP, removeResult: NOOP }
const MESSAGES = panelMessages()
const MAP_REF = createRef<MapViewHandle>()
const URL_SYNC: MapStageProps['urlSync'] = { reportView: NOOP }
const ON_BASEMAP_FAILED = (_failed: boolean) => {}
const ON_LAYER_FAILING = (_layer: string, _failing: boolean) => {}
const LOWER_SHEET_FIRST = (then: () => void) => then()
const RAISE_SHEET_THEN = (then: () => void) => then()

function props(over: Partial<MapStageProps> = {}): MapStageProps {
  return {
    layersForcedOpen: false,
    onCloseControls: NOOP,
    mapRef: MAP_REF,
    coverage: {},
    drawMode: DRAW,
    isDesktop: true,
    destinationInputs: INPUTS,
    removals: REMOVALS,
    overlays: OVERLAYS,
    grid: GRID,
    cloud: CLOUD,
    timeline: TIMELINE,
    report: REPORT,
    tableView: TABLE_VIEW,
    layout: LAYOUT,
    analysis: ANALYSIS,
    sortBy: DEFAULT_FAMILY_KEY.temp,
    byScore: false,
    pointSample: false,
    modelId: 'gfs_seamless',
    showResults: true,
    sidebarOpen: true,
    legendInitiallyOpen: true,
    urlSync: URL_SYNC,
    restoredView: null,
    onBasemapFailed: ON_BASEMAP_FAILED,
    onLayerFailing: ON_LAYER_FAILING,
    maxPolygonPoints: MAX_POLYGON_POINTS,
    maxAreaKm2: 100_000,
    lowerSheetFirst: LOWER_SHEET_FIRST,
    raiseSheetThen: RAISE_SHEET_THEN,
    searchBoxRef: createRef(),
    onOpenControls: NOOP,
    controlsSummary: { window: 'Current', model: 'NOAA GFS', more: '' },
    messages: MESSAGES,
    actionWord: 'Analyze',
    onAnalyze: NOOP,
    poisPointed: false,
    ...over,
  }
}

describe('MapStage', () => {
  // MapView is memoized, so a value built in MapStage's render would be a new
  // prop every time App renders. Two renders from the same hook results must
  // hand it the same thing, prop by prop.
  it('hands MapView the same value for every prop across renders', () => {
    seen.mapView.length = 0
    const { rerender } = render(<MapStage {...props()} />)
    // The rows hand back their slots once they mount, which is a render of
    // its own; the pair compared is the settled one and the next.
    const settled = seen.mapView.length
    rerender(<MapStage {...props()} />)
    expect(seen.mapView).toHaveLength(settled + 1)
    const [first, second] = seen.mapView.slice(-2)
    expect(Object.keys(second).sort()).toEqual(Object.keys(first).sort())
    for (const key of Object.keys(first)) {
      expect(Object.is(second[key], first[key]), key).toBe(true)
    }
  })

  it('hands MapView the members its inputs name', () => {
    seen.mapView.length = 0
    render(<MapStage {...props()} />)
    const got = seen.mapView[0]
    expect(got.results).toBe(REPORT.results)
    expect(got.pending).toBe(REPORT.pending)
    expect(got.times).toBe(TIMELINE.forecastTimes)
    expect(got.onPolygonChange).toBe(INPUTS.setDraft)
    expect(got.areas).toBe(INPUTS.areas)
    expect(got.onDrawUpdate).toBe(DRAW.handleDrawUpdate)
    expect(got.searchedPlaces).toBe(INPUTS.places)
    expect(got.popupColumns).toBe(TABLE_VIEW.tableColumns)
    expect(got.analyzedAtMs).toBe(ANALYSIS.analyzedAtMs)
    expect(got.gridSpec).toBe(GRID.grid.spec)
    expect(got.gridCells).toBe(GRID.gridCells)
    expect(got.showWildfires).toBe(true)
    expect(got.showSnow).toBe(true)
    expect(got.showAreaClosures).toBe(false)
    expect(got.showTrailClosures).toBe(true)
    expect([got.showContours, got.showRelief, got.showSatellite, got.showTerrain]).toEqual([true, false, true, true])
    expect(got.showFireActivity).toBe(true)
    expect(got.onTerrainChange).toBe(SET_TERRAIN)
    expect(got.showSlope).toBe(false)
    expect(got.cameraPadBottomPx).toBe(40)
    expect(got.modelId).toBe('gfs_seamless')
    expect(got.onBasemapFailed).toBe(ON_BASEMAP_FAILED)
    expect(got.onLayerFailing).toBe(ON_LAYER_FAILING)
    // A tap on the map that opens a card lowers a phone's sheet through the
    // results view's own callback (TJ, 2026-11-04).
    expect(got.lowerSheetFirst).toBe(LOWER_SHEET_FIRST)
  })

  // The chip row holds Legend and Layers at both widths (#714, record 0174),
  // each handed to the rows rather than drawn beside them; their order is
  // the rows' own (MapRows.test.tsx).
  // While a desk's results panes move the map's column clips the map it
  // holds to one size (record 0202).
  it('clips the map\'s column while the results panes move', () => {
    const { container, rerender } = render(<MapStage {...props()} />)
    const column = () => container.firstElementChild as HTMLElement
    expect(column().className).toContain('flex-1')
    expect(column().className).not.toContain(LAYOUT_HOLD.clip)
    rerender(<MapStage {...props({ layoutMotion: 'panes' })} />)
    expect(column().className).toContain(LAYOUT_HOLD.clip)
  })

  // A desk's controls card stands in the rows (record 0363). While it is
  // open a framing move leaves its reach clear on the map's left and the
  // legend's chip stands beside it; shut, or on a phone, neither.
  it('hands a desk\'s rows the controls card, and the map where it stands', () => {
    const controlsCard = () => null
    const cases = [
      { isDesktop: true, sidebarOpen: true, card: 'true', pad: DESK_CARD_REACH_PX },
      { isDesktop: true, sidebarOpen: false, card: 'true', pad: 0 },
      { isDesktop: false, sidebarOpen: true, card: 'false', pad: 0 },
    ]
    for (const { isDesktop, sidebarOpen, card, pad } of cases) {
      seen.mapView.length = 0
      const { unmount } = render(<MapStage {...props({ isDesktop, sidebarOpen, controlsCard })} />)
      expect(screen.getByTestId('rows').dataset.card).toBe(card)
      expect(seen.mapView[0].cameraPadLeftPx).toBe(pad)
      unmount()
    }
    // With no card handed to it, an open panel pads nothing.
    seen.mapView.length = 0
    render(<MapStage {...props({ isDesktop: true, sidebarOpen: true })} />)
    expect(seen.mapView[0].cameraPadLeftPx).toBe(0)
  })

  it('hands the rows the Legend and Layers chips at both widths', () => {
    const { rerender } = render(<MapStage {...props()} />)
    for (const desk of [true, false]) {
      rerender(<MapStage {...props({ isDesktop: desk, sidebarOpen: desk })} />)
      const rows = screen.getByTestId('rows')
      expect(rows.dataset.desk).toBe(String(desk))
      const layers = screen.getByTestId('layers')
      const legend = screen.getByTestId('legend')
      expect(rows.contains(layers) && rows.contains(legend)).toBe(true)
    }
  })

  it('draws the player only while something spans time', () => {
    const { rerender } = render(<MapStage {...props()} />)
    expect(screen.queryByTestId('transport')).toBeNull()
    rerender(<MapStage {...props({ timeline: { ...TIMELINE, timelineAxis: 'forecast' } })} />)
    expect(screen.getByTestId('transport')).toBeTruthy()
  })

  // The bar names what the markers wear: the score while it ranks, whatever
  // metric `sortBy` still holds under it (TJ, 2026-12-11).
  it('names the score on the player while it ranks, and the metric otherwise', () => {
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    const { rerender } = render(<MapStage {...props({ timeline, sortBy: DEFAULT_FAMILY_KEY.aqi, byScore: true })} />)
    expect(screen.getByTestId('transport').dataset.label).toBe('Bluebird score')
    rerender(<MapStage {...props({ timeline, sortBy: DEFAULT_FAMILY_KEY.aqi, byScore: false })} />)
    expect(screen.getByTestId('transport').dataset.label).toBe('AQI')
  })

  // Done and Cancel come to the map while a ring is drawn, at both widths
  // (#687; record 0455): the panel's own two presses, in the bar the rows
  // hang under the chip row, and the player steps out while it is up.
  it('puts Done and Cancel on the map while a ring is drawn, and the player away', async () => {
    const doneDrawing = vi.fn()
    const handleCancelDrawing = vi.fn()
    const drawing = { ...DRAW, drawing: true, drawPointCount: 2, doneDrawing, handleCancelDrawing }
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    const { user, rerender } = render(<MapStage {...props({ drawMode: drawing, isDesktop: false, sidebarOpen: false, timeline })} />)
    expect(screen.queryByTestId('transport')).toBeNull()
    const slot = screen.getByTestId('draw-bar-slot')
    expect(within(slot).getByText('2 of 3 points placed')).toBeTruthy()
    const done = within(slot).getByRole('button', { name: 'Done' }) as HTMLButtonElement
    expect(done.disabled).toBe(true)
    await user.click(within(slot).getByRole('button', { name: 'Cancel' }))
    expect(handleCancelDrawing).toHaveBeenCalledOnce()

    rerender(<MapStage {...props({ drawMode: { ...drawing, drawPointCount: 3 }, isDesktop: false, sidebarOpen: false, timeline })} />)
    // Free to wrap in the bar, where Done and Cancel share the line.
    expect(screen.getByText('3 points placed. Press Done or Analyze.').className).not.toContain('whitespace-nowrap')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(doneDrawing).toHaveBeenCalledOnce()
    // The area's name has a line of its own over them (record 0384), its
    // placeholder the number the new area takes.
    const name = screen.getByRole('textbox', { name: 'Area name' }) as HTMLInputElement
    expect(name.placeholder).toBe('Area 1')
    expect(name.className).toBe(DRAW_BAR_NAME)

    // Out of the mode the player comes back and the bar goes.
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, timeline })} />)
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull()
    expect(screen.getByTestId('transport')).toBeTruthy()
  })

  // A desk draws in the same bar (record 0455), and its legend card steps
  // aside for it, since the bar hangs where the card does.
  it('puts a desk\'s drawing in the bar too, the legend card aside', () => {
    const drawing = { ...DRAW, drawing: true, drawPointCount: 2 }
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    const { rerender } = render(<MapStage {...props({ drawMode: drawing, timeline })} />)
    expect(within(screen.getByTestId('draw-bar-slot')).getByRole('button', { name: 'Done' })).toBeTruthy()
    expect(screen.queryByTestId('transport')).toBeNull()
    expect(screen.getByTestId('legend').dataset.drawing).toBe('true')
    rerender(<MapStage {...props({ timeline })} />)
    expect(screen.getByTestId('legend').dataset.drawing).toBe('false')
    expect(screen.getByTestId('transport')).toBeTruthy()
  })

  // Its size once the ring closes, in the error ink with the cap past it.
  it('names the ring\'s size in the bar, and the cap past it', () => {
    const drawing = { ...DRAW, drawing: true, drawPointCount: 4 }
    const inputs = { ...INPUTS, draftAreaKm2: 120_000 }
    const { rerender } = render(<MapStage {...props({ drawMode: drawing, destinationInputs: { ...INPUTS, draftAreaKm2: 472.4 } })} />)
    expect(screen.getByText('~472 km²')).toBeTruthy()
    rerender(<MapStage {...props({ drawMode: drawing, destinationInputs: inputs, messages: { ...MESSAGES, areaTooLarge: true } })} />)
    expect(screen.getByText(/~120,000 km² \(max 100,000 km²\)/).className).toBe(STATUS.error)
    expect(screen.queryByText(/points placed/)).toBeNull()
  })

  it('reopens the controls', () => {
    const onOpenControls = vi.fn()
    render(<MapStage {...props({ onOpenControls })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Controls' }))
    expect(onOpenControls).toHaveBeenCalledOnce()
  })

  // A searched place is framed with its card open on it and is not added
  // (PR 1048, the maintainer, 2026-12-11): the card's Add does that.
  it('shows a searched place with its card, and adds nothing', () => {
    const flyToPlace = vi.fn()
    const registerPlace = vi.fn()
    const mapRef = { current: { flyToPlace } as unknown as MapViewHandle }
    render(<MapStage {...props({ mapRef, removals: { registerPlace, removeResult: NOOP } })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pick' }))
    expect(flyToPlace).toHaveBeenCalledWith(PLACE, undefined, { card: true })
    expect(registerPlace).not.toHaveBeenCalled()
  })

  // A card's Add registers its place, then raises a phone's folded sheet so
  // the row it adds is seen, and fits the card, which stays open, above it
  // (TJ, 2026-12-11; record 0392).
  it('adds a card\'s place, raises the sheet and fits the card again', () => {
    const refitCards = vi.fn()
    const registerPlace = vi.fn()
    const raised: (() => void)[] = []
    const mapRef = { current: { refitCards } as unknown as MapViewHandle }
    seen.mapView.length = 0
    render(
      <MapStage
        {...props({
          mapRef,
          removals: { registerPlace, removeResult: NOOP },
          raiseSheetThen: (then) => raised.push(then),
        })}
      />,
    )
    const onAddPoi = seen.mapView[seen.mapView.length - 1].onAddPoi as (place: typeof PLACE) => void
    act(() => onAddPoi(PLACE))
    expect(registerPlace).toHaveBeenCalledWith(PLACE)
    expect(raised).toHaveLength(1)
    expect(refitCards).not.toHaveBeenCalled()
    raised[0]()
    expect(refitCards).toHaveBeenCalledOnce()
  })

  // The rows carry the summary, and Layers opens as a sheet on a phone and
  // as a joined menu at a desk.
  it('hands the rows the summary, and Layers as a sheet on a phone only', () => {
    const { rerender } = render(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(screen.getByTestId('rows').dataset.summary).toBe('Current NOAA GFS')
    expect(screen.getByTestId('layers').dataset.sheet).toBe('true')
    rerender(<MapStage {...props()} />)
    expect(screen.getByTestId('rows').dataset.summary).toBe('Current NOAA GFS')
    expect(screen.getByTestId('layers').dataset.sheet).toBe('false')
  })

  // One answer for both widths: the Legend chip gets the sections, and opens
  // them as a card at a desk and as a sheet on a phone.
  it('hands the Legend chip the sections, as a card at a desk and a sheet on a phone', () => {
    const { rerender } = render(<MapStage {...props()} />)
    // The metric key over coloured markers, and the four layers that are on.
    const legend = () => screen.getByTestId('legend').dataset
    expect(legend().sections).toBe('5')
    expect(legend().sheet).toBe('false')
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(legend().sections).toBe('5')
    expect(legend().sheet).toBe('true')
  })

  // Whatever slot a phone's foot hands up reaches the map, which stands its
  // own button in it (records 0147 and 0433); a desk has no foot and none.
  it('hands the map the slots a phone\'s foot hands up, and none at a desk', () => {
    seen.mapView.length = 0
    const { rerender } = render(<MapStage {...props()} />)
    const last = () => seen.mapView[seen.mapView.length - 1]
    expect([last().locateSlot, last().compassSlot, last().terrainSlot]).toEqual([null, null, null])
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(last().locateSlot).toBe(screen.getByTestId('locate'))
    expect(last().compassSlot).toBe(screen.getByTestId('compass'))
    expect(last().terrainSlot).toBe(screen.getByTestId('terrain'))
  })

  // A desk's buttons stand in the map's bottom-right corner (record 0174),
  // whose slots reach the map together; a phone's map has no corner.
  it('hands the map a desk\'s corner, and none on a phone', () => {
    seen.mapView.length = 0
    const { container, rerender } = render(<MapStage {...props()} />)
    const corner = seen.mapView[seen.mapView.length - 1].cornerSlots as Record<string, HTMLElement>
    expect(Object.keys(corner)).toEqual(['compass', 'terrain', 'locate', 'zoom'])
    for (const slot of Object.values(corner)) expect(container.contains(slot)).toBe(true)
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(seen.mapView[seen.mapView.length - 1].cornerSlots).toBeNull()
    expect(container.querySelector('.map-corner')).toBeNull()
  })

  // On a phone the vendor's stack, the compass alone there, starts under the
  // rows, and under the draw bar while a ring is drawn.
  it('publishes the vendor stack\'s top on a phone only', () => {
    const { container, rerender } = render(<MapStage {...props()} />)
    const stage = () => container.firstElementChild as HTMLElement
    expect(stage().className).not.toContain('--map-vendor-top')
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(stage().className).toContain(MAP_EDGE.belowRows)
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, drawMode: { ...DRAW, drawing: true } })} />)
    expect(stage().className).toContain(MAP_EDGE.belowDrawBar)
    expect(stage().className).not.toContain(MAP_EDGE.belowRows)
  })

  // Analyze and its count on the panel's own gate, command and messages
  // (record 0377), the end of the chip row at both widths (record 0448).
  it("stands Analyze in the rows at both widths, on the panel's gate, command and messages", () => {
    const onAnalyze = vi.fn()
    const { rerender } = render(<MapStage {...props({ onAnalyze, actionWord: 'Try again' })} />)
    expect(screen.queryByTestId('foot')).toBeNull()
    expect(screen.getByTestId('rows').contains(screen.getByTestId('split'))).toBe(true)
    expect(screen.getByTestId('split').dataset.sheet).toBe('false')
    expect(screen.getByTestId('split').dataset.word).toBe('Try again')
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
    expect(onAnalyze).toHaveBeenCalledOnce()
    onAnalyze.mockClear()
    const shut = panelMessages({
      analyzeEnabled: false,
      blocked: true,
      messages: [{ key: 'blocker:dates', text: 'Pick a date.', severity: 'info' }],
    })
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, onAnalyze, messages: shut })} />)
    expect(screen.getByTestId('rows').contains(screen.getByTestId('split'))).toBe(true)
    expect(screen.getByTestId('split').dataset.sheet).toBe('true')
    expect((screen.getByRole('button', { name: 'Analyze' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByTestId('split').dataset.count).toBe('1')
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, onAnalyze })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
    expect(onAnalyze).toHaveBeenCalledOnce()
    // The word is App's (#736), the same one the panel's button reads.
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, actionWord: 'Try again' })} />)
    expect(screen.getByTestId('split').dataset.word).toBe('Try again')
  })

  // A phone's Analyze is in reach over the open Controls sheet, and its run
  // and what lands stand on the map under it. A desk's card shuts when the
  // report lands (record 0356), not on the press.
  it("shuts a phone's controls as it runs, and leaves a desk's card", () => {
    const onCloseControls = vi.fn()
    const onAnalyze = vi.fn()
    const { rerender } = render(<MapStage {...props({ isDesktop: false, sidebarOpen: true, onCloseControls, onAnalyze })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
    expect([onCloseControls.mock.calls.length, onAnalyze.mock.calls.length]).toEqual([1, 1])
    rerender(<MapStage {...props({ isDesktop: true, sidebarOpen: true, onCloseControls, onAnalyze })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Analyze' }))
    expect([onCloseControls.mock.calls.length, onAnalyze.mock.calls.length]).toEqual([1, 2])
  })

  // One thing moves a phone's foot (record 0135): the sheet it rides.
  it('rides the sheet and carries the player', () => {
    const layout = { ...LAYOUT, sheetLiftPx: 104 }
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    render(<MapStage {...props({ isDesktop: false, sidebarOpen: false, layout, timeline })} />)
    expect(screen.getByTestId('transport').dataset.lift).toBe('104')
    // And the map's own buttons stand on the player (record 0433).
    expect(screen.getByTestId('foot').dataset.buttons).toBe(String(mapButtonsBottomPx(104, true)))
  })

  // A full-screen sheet (#837) covers the rows and the map's buttons, which the
  // stage hands that cover so they go out of reach under it. The column is
  // the one a drag moves the foot of.
  it('hands the rows and the map\'s buttons a full-screen sheet\'s cover, and the drag its column', () => {
    const phone = { isDesktop: false, sidebarOpen: false }
    const stageRef = createRef<HTMLDivElement>()
    const { container, rerender } = render(<MapStage {...props({ ...phone, layout: { ...LAYOUT, stageRef } })} />)
    expect(stageRef.current).toBe(container.firstElementChild)
    expect(screen.getByTestId('rows').dataset.covered).toBe('false')
    expect(screen.getByTestId('foot').dataset.covered).toBe('false')
    rerender(<MapStage {...props({ ...phone, layout: { ...LAYOUT, stageRef, overMapRows: true } })} />)
    expect(screen.getByTestId('rows').dataset.covered).toBe('true')
    expect(screen.getByTestId('foot').dataset.covered).toBe('true')
  })

  // A phone's opened credits stand where the (i) did, and over the player while
  // it is up (record 0432). A desk's player stands beside them.
  it('publishes how far a phone\'s credits stand over the foot', () => {
    const { container, rerender } = render(<MapStage {...props()} />)
    const rise = () => (container.firstElementChild as HTMLElement).style.getPropertyValue('--map-credit-rise')
    expect(rise()).toBe('')
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(rise()).toBe('0px')
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, timeline })} />)
    expect(rise()).toBe(`${mapButtonsBottomPx(0, true) - CORNER_MARGIN_PX}px`)
  })

  // The search and the controls each take a phone's screen, so its legend
  // sheet, which nothing dims or blocks, gives way to either (record 0431).
  it('tells the legend to step aside for the search and the controls', () => {
    const { rerender } = render(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    const aside = () => screen.getByTestId('legend').dataset.aside
    expect(aside()).toBe('false')
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: true })} />)
    expect(aside()).toBe('true')
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false })} />)
    expect(aside()).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    expect(aside()).toBe('true')
  })

  // A sheet at its highest leaves no room for the player or the map's
  // buttons, which step off rather than standing over the chips, and the
  // corner stops under the rows, where the sheet covers it (record 0467).
  it('takes the player off a phone\'s map while a sheet leaves it no room', () => {
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    const layout = { ...LAYOUT, sheetLiftPx: 800 - DRAGGED_MAP_PX }
    const { container } = render(<MapStage {...props({ isDesktop: false, sidebarOpen: false, layout, timeline })} />)
    expect(screen.queryByTestId('transport')).toBeNull()
    expect(screen.getByTestId('foot').dataset.buttons).toBe('away')
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--map-corner-lift')).toBe(
      `${LAYOUT.mapPx - FOOT_MAP_PX}px`,
    )
  })

  // The Controls sheet opens over the foot (record 0207): its buttons, the
  // player and the corner stay where they stood, on the results sheet's edge.
  it('moves nothing on the foot while the Controls sheet is up', () => {
    const layout = { ...LAYOUT, sheetLiftPx: 104 }
    const timeline = { ...TIMELINE, timelineAxis: 'forecast' } as MapStageProps['timeline']
    const phone = (sidebarOpen: boolean) => props({ isDesktop: false, sidebarOpen, layout, timeline })
    const { container, rerender } = render(<MapStage {...phone(false)} />)
    const foot = () => screen.getByTestId('foot').dataset
    const shut = {
      buttons: foot().buttons,
      player: screen.getByTestId('transport').dataset.lift,
      corner: (container.firstElementChild as HTMLElement).style.getPropertyValue('--map-corner-lift'),
    }
    rerender(<MapStage {...phone(true)} />)
    expect(foot().buttons).toBe(shut.buttons)
    expect(screen.getByTestId('transport').dataset.lift).toBe(shut.player)
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue('--map-corner-lift')).toBe(shut.corner)
  })

  // The scale and the (i) stand on the results' edge at both widths (record 0448).
  it("stands the map's corners on the results' edge", () => {
    const layout = { ...LAYOUT, sheetLiftPx: 104 }
    const { container, rerender } = render(<MapStage {...props({ layout })} />)
    const stage = () => container.firstElementChild as HTMLElement
    expect(stage().style.getPropertyValue('--map-corner-lift')).toBe(`${LAYOUT.mapCornerLift}px`)
    rerender(<MapStage {...props({ isDesktop: false, sidebarOpen: false, layout })} />)
    expect(stage().style.getPropertyValue('--map-corner-lift')).toBe('104px')
  })
})
