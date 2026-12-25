import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapCamera, MapViewHandle } from '../components/MapView'
import { anchorSelector, stepLayout, stepSection, TOUR_STEPS, TUTORIAL_PATH, type TourStep } from '../utils/tourSteps'
import type { DemoReport } from './demoReport'
import type { ChartMetrics } from '../utils/chart/chartData'
import { loadResultsSheet } from '../components/resultsSheetChunk'
import { loadTimeSeriesChart } from '../components/timeSeriesChartChunk'
import { loadResultsSummary } from '../components/resultsSummaryChunk'
import { cardMode, sheetKeepOut, SPOTLIGHT_PAD } from './place'

interface Args {
  isDesktop: boolean
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  mapRef: RefObject<MapViewHandle | null>
  /**
   * The layer a phone's Layers step switches on so the map changes under the
   * reader (#696): Wildfires, drawn from the pod's own national snapshot, so
   * it asks no third party for anything.
   */
  tourLayer: { shown: boolean; show: (on: boolean) => void }
}

/**
 * What the tour hands the chart while the demonstration stands in (#850):
 * the metrics it draws in place of the reader's, whether a desk's Panel
 * layout menu is held open, and the hour indexes it stands pinned cards on.
 * `metrics` and `pins` are null outside the demonstration, when the chart's
 * slots and pins are the reader's own, and set through it, so the reader's
 * own stand aside until they are null again rather than being dropped.
 */
export interface ChartTour {
  metrics: ChartMetrics | null
  layoutOpen: boolean
  pins: readonly number[] | null
}

const NO_CHART_TOUR: ChartTour = { metrics: null, layoutOpen: false, pins: null }
/**
 * The demonstration's own panels, one list each so the memoized chart is
 * handed one identity across the cards that draw it (#850; the maintainer,
 * 2026-11-04: "Can we use temperature instead of AQI for this tutorial? And
 * then when multiple other charts are shown, they could shown freezing level,
 * snow depth, and precipitation."; snow depth is snowfall since #678). The
 * Results, Chart and Markers cards draw the score the demonstration is ranked
 * by (PR 1048), as a reader's chart opens on it, and the Panels card and the
 * two after it add those three, whatever the reader's chart holds.
 */
export const TOUR_ONE_PANEL: ChartMetrics = ['score']
export const TOUR_FOUR_PANELS: ChartMetrics = ['score', 'freeze', 'snowfall', 'precip']
const NO_PINS: readonly number[] = []

// The demonstration's builder, once fetched: a chunk of its own, so the
// fixtures it is made from stay out of the main bundle (`App.tsx`). Held here
// so the Results card builds its report in the render that opens it rather
// than a commit later (#800).
type DemoModule = typeof import('./demoReport')
let demoModule: DemoModule | null = null
const loadDemo = (): Promise<DemoModule> => import('./demoReport').then((m) => (demoModule = m))

/** The nearest ancestor that scrolls: the panel's column, for the sections inside it. */
export function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollHeight > node.clientHeight) return node
  }
  return null
}

/**
 * The tutorial's state (#536): which step is open, over which steps. The list
 * is fixed when the tour starts, from the steps whose control is on the
 * screen plus the ones that bring their own (`reveal`), so the count a card
 * shows holds for the whole run. Ending changes nothing in the app: no
 * storage, no analysis, and the URL's path, `/tutorial` while the tour runs
 * so the address bar can be copied as a link that opens it, goes back to `/`
 * with the query it had. Starting from inside the app pushes that path as a
 * history entry, so the browser's Back leaves the tour the way it leaves a
 * page; a page opened at the path has no entry to go back to and its path is
 * replaced instead. What a step may move is the phone's drawer, the
 * Layers menu, the results sheet over a demonstration report, the map's
 * camera and one marker's popup; the popup and the menu are undone when
 * their step is left, and the camera, the drawer and the panel's scroll
 * position are put back where the tour found them when it ends, by any route.
 */
export function useTour({ isDesktop, sidebarOpen, setSidebarOpen, mapRef, tourLayer }: Args) {
  const [steps, setSteps] = useState<readonly TourStep[]>(TOUR_STEPS)
  const [index, setIndex] = useState<number | null>(null)
  // What the reader had before the tour touched anything: the camera, the
  // drawer, and how far the panel was scrolled (each step scrolls its section
  // into view).
  const before = useRef<{
    camera: MapCamera | null
    sidebarOpen: boolean
    scroller: HTMLElement | null
    scrollTop: number
  } | null>(null)
  // Whether this run pushed `/tutorial` onto the history, and so owes a
  // `back()` rather than a rewrite when it ends.
  const pushed = useRef(false)
  // Where the keyboard was when the tour began: the Tutorial link, usually.
  // The card takes the focus for the length of the tour, and when it unmounts
  // the focus would fall to the body, so the reader is put back here (#576).
  const returnFocus = useRef<HTMLElement | null>(null)

  const start = useCallback(() => {
    // A desk's step is left out on a phone, where its target is never drawn
    // (#850): the tour brings a `reveal` step's target on screen, and one
    // that cannot appear would show a card lighting nothing.
    const present = TOUR_STEPS.filter(
      (s) =>
        (isDesktop || !s.deskOnly) &&
        (s.reveal !== undefined || document.querySelector(anchorSelector(s.anchor)) !== null),
    )
    if (present.length === 0) return
    const scroller = scrollParent(document.querySelector<HTMLElement>(anchorSelector(TOUR_STEPS[0].anchor)))
    before.current = {
      camera: mapRef.current?.getCamera() ?? null,
      sidebarOpen,
      scroller,
      scrollTop: scroller?.scrollTop ?? 0,
    }
    const active = document.activeElement
    returnFocus.current = active instanceof HTMLElement && active !== document.body ? active : null
    setSteps(present)
    setIndex(0)
    // The four chunks later cards wait on, fetched while the reader reads the
    // first (#786): the demonstration report the Results card stands on, the
    // results it is drawn in (#1117), the Summary, and the chart, whose lazy
    // chunk holds the Chart card's anchor, so that card's light had nothing to
    // stand on until it arrived (a download on a phone's network) and then
    // rendered (`loadTimeSeriesChart` says why it renders at once once
    // loaded). Each is drawn in the render that opens its card once it is in
    // hand, so a card swaps one surface for the next in one frame (#800). A
    // failure here is the step's own to meet when it asks again.
    void loadDemo().catch(() => undefined)
    void loadResultsSheet().catch(() => undefined)
    void loadResultsSummary().catch(() => undefined)
    void loadTimeSeriesChart().catch(() => undefined)
    if (window.location.pathname !== TUTORIAL_PATH) {
      window.history.pushState(null, '', TUTORIAL_PATH + window.location.search)
      pushed.current = true
    }
  }, [mapRef, sidebarOpen, isDesktop])
  const end = useCallback(() => {
    setIndex(null)
    const saved = before.current
    before.current = null
    if (pushed.current) {
      pushed.current = false
      window.history.back()
    } else if (window.location.pathname === TUTORIAL_PATH) {
      window.history.replaceState(null, '', '/' + window.location.search)
    }
    if (!saved) return
    setSidebarOpen(saved.sidebarOpen)
    if (saved.camera) mapRef.current?.setCamera(saved.camera)
    if (saved.scroller) saved.scroller.scrollTop = saved.scrollTop
  }, [mapRef, setSidebarOpen])
  // Back during the tour lands on the entry under the pushed one, whose path
  // is not the tour's, and ends it; the `back()` `end` itself makes finds
  // nothing left to end.
  useEffect(() => {
    const onPop = () => {
      if (before.current === null || window.location.pathname === TUTORIAL_PATH) return
      pushed.current = false
      end()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [end])
  const next = useCallback(() => {
    if (index === null) return
    if (index + 1 < steps.length) setIndex(index + 1)
    else end()
  }, [index, steps.length, end])
  // After the commit that ended the tour rather than inside `end`, because the
  // same commit puts the drawer back, and an element in a closed drawer is
  // inert and cannot take the focus until it opens. An element that left the
  // page meanwhile (the welcome card's button) is not put back.
  //
  // Without scrolling (#696): a phone's Tutorial link stands in the Controls
  // sheet, which this commit starts sliding up from below the screen, so a
  // bare focus scrolled the app's column 588px to bring the link into view
  // and the slide then wound it back, carrying the map and the results up and
  // down with it. The panel's own scroll is put back by `end`, so the link is
  // in view once the sheet stands.
  useEffect(() => {
    if (index !== null) return
    const el = returnFocus.current
    returnFocus.current = null
    if (el?.isConnected) el.focus({ preventScroll: true })
  }, [index])

  const prev = useCallback(() => {
    setIndex((i) => (i === null || i === 0 ? i : i - 1))
  }, [])

  const step = index === null ? null : steps[index]

  useEffect(() => {
    if (step === null) return
    const { drawerOpen } = stepLayout(step, isDesktop)
    if (drawerOpen !== null) setSidebarOpen(drawerOpen)
  }, [step, isDesktop, setSidebarOpen])

  // One report per run, built when the results step opens and kept through
  // the marker step that follows it, since that step points at one of its
  // markers; dropped when either is left. The builder is a chunk of its own,
  // fetched here rather than imported, so the fixtures it is made from stay
  // out of the main bundle with the overlay (`App.tsx`).
  // The three chart cards after the Chart card (#850), which keep its
  // demonstration and its view.
  const showingPanels = step?.reveal === 'panels' || step?.reveal === 'layout' || step?.reveal === 'pins'
  const showingResults =
    step?.reveal === 'results' ||
    step?.reveal === 'summary' ||
    step?.reveal === 'chart' ||
    showingPanels ||
    step?.reveal === 'marker'
  // Built in the render that opens the Results card when the builder is in
  // hand, as `start` leaves it; fetched here first only when it is not.
  const [demoLoaded, setDemoLoaded] = useState(demoModule !== null)
  useEffect(() => {
    if (!showingResults || demoLoaded) return
    let current = true
    void loadDemo().then(() => {
      if (current) setDemoLoaded(true)
    })
    return () => {
      current = false
    }
  }, [showingResults, demoLoaded])
  const builder = demoLoaded || demoModule !== null ? demoModule : null
  // `builder` is the module, which never changes once loaded: the report is
  // built once each time the cards that show it open.
  const demo = useMemo<DemoReport | null>(
    () => (showingResults && builder !== null ? builder.demoReport() : null),
    [showingResults, builder],
  )

  // A phone's Layers step switches one layer on under its sheet, so the
  // reader sees the map change, and off again when the step is left, however
  // it is left (#696). A layer the reader had on is theirs and stays on.
  const showingLayers = step?.reveal === 'layers' && !isDesktop
  const layerRef = useRef(tourLayer)
  layerRef.current = tourLayer
  useEffect(() => {
    if (!showingLayers || layerRef.current.shown) return
    layerRef.current.show(true)
    return () => layerRef.current.show(false)
  }, [showingLayers])

  // The hour the chart's readout stands on while the report is a
  // demonstration: the window's middle, as a finger resting there shows it,
  // with every destination's value at that hour (#696). The chart keeps it
  // as its own reading once the tour hands it over, so a tour ended on the
  // Chart card leaves the readout where the card showed it.
  const showingChart = step?.reveal === 'chart'
  const hours = demo?.response.times?.length ?? 0
  const middleHour = Math.floor((hours - 1) / 2)
  // The Panel layout and Pinned hours cards stand nothing on the middle hour:
  // the hover card there stood under the open menu and between the two
  // pinned cards, a third card about the same hours (#850).
  const readsMiddle = showingResults && step?.reveal !== 'layout' && step?.reveal !== 'pins'

  // Two hours a quarter of the window in from either end, so the two cards
  // stand beside lines far apart; the chart stands one at the plot's head
  // and one at its foot, so neither covers the other (`TimeSeriesChart`).
  const demoPins = useMemo<readonly number[]>(
    () => (hours > 1 ? [Math.round((hours - 1) / 4), Math.round((3 * (hours - 1)) / 4)] : NO_PINS),
    [hours],
  )
  const layoutOpen = step?.reveal === 'layout'
  const pinsUp = step?.reveal === 'pins'
  const chartTour = useMemo<ChartTour>(
    () =>
      demo === null
        ? NO_CHART_TOUR
        : {
            metrics: showingPanels ? TOUR_FOUR_PANELS : TOUR_ONE_PANEL,
            layoutOpen,
            pins: pinsUp ? demoPins : NO_PINS,
          },
    [demo, showingPanels, layoutOpen, pinsUp, demoPins],
  )

  // The marker step cuts to the first demonstration row and opens its popup,
  // the same framing a click on its rank in the table makes but with no
  // flight: a tour that flies reads as the app doing something, and the
  // reader waits on it. The framing is
  // handed the one thing over the map it cannot know about: this card,
  // where it is a sheet along the screen's edge, as the room the card needs
  // to keep that edge (`sheetKeepOut`); the button column it finds for
  // itself. The popup is taken down when the step is left, whichever
  // way it is left.
  const showingMarker = step?.reveal === 'marker'
  useEffect(() => {
    if (!showingMarker || demo === null) return
    const map = mapRef.current
    const open = () => {
      const card = cardMode(window.innerWidth) === 'sheet' ? document.querySelector('[data-tour-card]') : null
      const box = card?.getBoundingClientRect()
      const avoid = box ? [sheetKeepOut(box, box.height, window.innerHeight, SPOTLIGHT_PAD)] : []
      map?.focusResult(demo.universe[0], { instant: true, avoid })
    }
    // A phone's map keeps its size as the sheet lowers over it, and the
    // camera's pad for the bar is the map's own by this effect, which runs
    // after the map's: so the card opens before the paint that lowers the
    // sheet, and the two change in one frame (#800). In a microtask, because
    // a card is drawn by a flush React refuses inside its own effects
    // (`map/cardRoot.ts`). A desk's map grows as its results collapse, and
    // waits two frames for that.
    let frame = 0
    let live = true
    if (!isDesktop) queueMicrotask(() => live && open())
    else frame = requestAnimationFrame(() => (frame = requestAnimationFrame(open)))
    return () => {
      live = false
      cancelAnimationFrame(frame)
      map?.closePopups()
    }
  }, [showingMarker, demo, mapRef, isDesktop])

  return {
    steps,
    index,
    start,
    end,
    next,
    prev,
    /** The section of a desk's controls card held open for its step, or null (record 0363). */
    panelSection: step ? stepSection(step) : null,
    /** The Layers menu is held open for its step. */
    layersOpen: step?.reveal === 'layers',
    /** The message list is held open over its demonstration for its step (`demoMessages.ts`). */
    messagesHeld: step?.reveal === 'messages',
    /** The results sheet shows this instead of the real report for its steps. */
    demo,
    /**
     * The marker step collapses the results to their bar at every width: on a
     * phone the open sheet stands where the popup needs to be, and on a
     * desktop the docked results leave the map about 400px on a 720px screen,
     * shorter than the popup since snowfall joined it (#678). The table is a
     * swipe or a chevron away.
     */
    sheetCollapsed: showingMarker ? true : null,
    /**
     * The view the Results, Summary and Chart steps open the sheet to, at rest, before
     * their spotlight is drawn (#696): the reader may have left it at its bar,
     * a row tap's collapse on a phone, and each step points at what it shows.
     */
    sheetView:
      step?.reveal === 'results'
        ? ('table' as const)
        : step?.reveal === 'summary'
          ? ('summary' as const)
          : showingChart || showingPanels
            ? ('chart' as const)
            : null,
    /**
     * The Chart step holds a phone's sheet at its full stop and gives it back
     * after (#696): at rest the plot is about 68px tall at 390x844 and the
     * five-line readout 129px, so the readout stood over every line it read.
     * The Panels card after it holds the stop too, for its four stacked
     * panels (#850), and the Summary card for a whole card under its
     * paragraph (#956).
     */
    sheetFull: step?.reveal === 'summary' || showingChart || step?.reveal === 'panels',
    /**
     * The Results card through Pinned hours hold a desk's results at one
     * taller room (#850): a reader who never analyzed would reach the Panels
     * card with a 149px chart, where four panels fall under their own floors
     * and are not drawn, and one room from the Results card on keeps the
     * results' top edge still (the maintainer, 2026-11-04: "I want tutorial
     * steps 7 and 8 to have the same results area vertical size as 9, 10,
     * and 11.").
     */
    resultsTall: step?.reveal === 'results' || step?.reveal === 'summary' || showingChart || showingPanels,
    /** The chart's readout stands on this hour while the demonstration is up, or follows the reader. */
    chartTooltipIndex: readsMiddle && hours > 0 ? middleHour : null,
    /** What the chart draws in place of the reader's own while the demonstration is up (#850). */
    chartTour,
  }
}
