import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { TransitionEvent } from 'react'
import { ALONE_HEIGHT_PX, type ResultsLayoutInputs, ROOM_HOLD_MS, useResultsLayout } from './useResultsLayout'
import { readViewPrefs } from '../utils/viewPrefs'
import {
  RESULTS_BAR_PX,
  dockedMapFloorPx,
  draggedMapFloorPx,
  fullScreenMapFloorPx,
} from '../utils/results/resultsSheet'
import { SHEET_SNAP_PX } from '../utils/sheetDrag'

// jsdom has no media queries, so the one the Split widening asks is answered
// here: a desktop width unless a test says otherwise.
function setDesktopQuery(matches: boolean) {
  // The width alone: a reader who asked for less motion is a case of its own.
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches && query.includes('min-width'), media: query }))
}

function setViewport(height: number) {
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height })
}

const DESKTOP: ResultsLayoutInputs = {
  modeChosen: null,
  isDesktop: true,
  bannerPx: 0,
  showTable: true,
  response: null,
  analysisSeq: 0,
}

beforeEach(() => {
  setDesktopQuery(true)
  setViewport(1000)
})
afterEach(() => vi.unstubAllGlobals())

describe('useResultsLayout', () => {
  it('opens on Table, or on the mode a reader once pressed', () => {
    expect(renderHook(() => useResultsLayout(DESKTOP)).result.current.resultsMode).toBe('table')
    const stored = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'chart', response: {} }))
    expect(stored.result.current.resultsMode).toBe('chart')
  })

  it('widens a desktop to Split when a report lands, and only then', () => {
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: DESKTOP,
    })
    expect(result.current.resultsMode).toBe('table')
    rerender({ ...DESKTOP, response: {}, analysisSeq: 1 })
    expect(result.current.resultsMode).toBe('both')
  })

  // #687: a short desk column opens the first report on Table, because Split
  // would pin the table at its floor under a short map. The reader can still
  // press Split, and a press wins over the opening.
  it('keeps a short desk column on Table when a report lands', () => {
    setViewport(768)
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: DESKTOP,
    })
    rerender({ ...DESKTOP, response: {}, analysisSeq: 1 })
    expect(result.current.resultsMode).toBe('table')
    act(() => result.current.chooseResultsMode('both'))
    expect(result.current.resultsMode).toBe('both')
  })

  it('counts the preview banner out of the column it measures', () => {
    setViewport(800)
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, bannerPx: 30 },
    })
    rerender({ ...DESKTOP, bannerPx: 30, response: {}, analysisSeq: 1 })
    expect(result.current.resultsMode).toBe('table')
  })

  // #850: the tutorial's demonstration is no report landing. Arriving at the
  // Results card it put Split back over the card's table (the maintainer,
  // 2026-11-04: "Card 7 is still showing both the chart and table? Not just
  // the table."), and leaving it would undo the chart the tour leaves open.
  it("never widens to Split for the tutorial's demonstration, arriving or leaving", () => {
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, ownResponse: null as unknown },
    })
    const demo = {}
    rerender({ ...DESKTOP, response: demo, ownResponse: null, restView: 'table' })
    expect(result.current.resultsMode).toBe('table')
    rerender({ ...DESKTOP, response: demo, ownResponse: null, restView: 'chart' })
    expect(result.current.resultsMode).toBe('chart')
    // With the demonstration gone there is no report to chart (record 0464).
    rerender({ ...DESKTOP, response: null, ownResponse: null, restView: null })
    expect(result.current.resultsMode).toBe('table')
    // The chart the tour left open is kept for the first report, on a desk too
    // short for that report to widen to Split.
    setViewport(720)
    const first = {}
    rerender({ ...DESKTOP, response: first, ownResponse: first, analysisSeq: 1, restView: null })
    expect(result.current.resultsMode).toBe('chart')
    setViewport(1000)
    // A reader's own report over the demonstration: the same.
    const own = {}
    const reader = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, response: own, ownResponse: own, analysisSeq: 1 },
    })
    expect(reader.result.current.resultsMode).toBe('both')
    reader.rerender({ ...DESKTOP, response: demo, ownResponse: own, analysisSeq: 1, restView: 'table' })
    expect(reader.result.current.resultsMode).toBe('table')
    reader.rerender({ ...DESKTOP, response: demo, ownResponse: own, analysisSeq: 1, restView: 'chart' })
    reader.rerender({ ...DESKTOP, response: own, ownResponse: own, analysisSeq: 1, restView: null })
    expect(reader.result.current.resultsMode).toBe('chart')
  })

  // #560: the first rows widen it before anything commits, and a first run
  // that never commits leaves the pre-analysis screen, which opens on Table.
  it('narrows back to Table when the rows of a first run go without a commit', () => {
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: DESKTOP,
    })
    rerender({ ...DESKTOP, response: {} })
    expect(result.current.resultsMode).toBe('both')
    rerender(DESKTOP)
    expect(result.current.resultsMode).toBe('table')
  })

  // A phone opens on Summary once a report commits (record 0483), and a
  // press still wins there.
  it('never overrides a mode the reader pressed, and opens a phone on Summary', () => {
    const pressed = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, modeChosen: 'table' as const },
    })
    pressed.rerender({ ...DESKTOP, modeChosen: 'table', response: {}, analysisSeq: 1 })
    expect(pressed.result.current.resultsMode).toBe('table')

    setDesktopQuery(false)
    const phone = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, isDesktop: false },
    })
    phone.rerender({ ...DESKTOP, isDesktop: false, response: {}, analysisSeq: 0 })
    expect(phone.result.current.resultsMode).toBe('table')
    phone.rerender({ ...DESKTOP, isDesktop: false, response: {}, analysisSeq: 1 })
    expect(phone.result.current.resultsMode).toBe('summary')
    expect(readViewPrefs().modeChosen).toBeNull()

    const chosen = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, isDesktop: false, modeChosen: 'table' as const },
    })
    chosen.rerender({ ...DESKTOP, isDesktop: false, modeChosen: 'table', response: {}, analysisSeq: 1 })
    expect(chosen.result.current.resultsMode).toBe('table')
  })

  // Only a press persists: the automatic widening must not write itself back
  // as though the reader had chosen it.
  it('stores a press, and nothing else', () => {
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: DESKTOP,
    })
    rerender({ ...DESKTOP, response: {}, analysisSeq: 1 })
    expect(readViewPrefs().modeChosen).toBeNull()
    act(() => result.current.chooseResultsMode('chart'))
    expect(result.current.resultsMode).toBe('chart')
    expect(readViewPrefs().modeChosen).toBe('chart')
  })

  it('draws one panel on a phone too short for two, and gives Split back when it grows', () => {
    setViewport(470)
    // A report on screen, so the pending-only hold below is not what decides.
    const { result } = renderHook(() =>
      useResultsLayout({ ...DESKTOP, isDesktop: false, modeChosen: 'both', response: {} }),
    )
    expect(result.current.bothHasRoom).toBe(false)
    expect(result.current.resultsMode).toBe('table')
    act(() => {
      setViewport(1000)
      window.dispatchEvent(new Event('resize'))
    })
    expect(result.current.bothHasRoom).toBe(true)
    expect(result.current.resultsMode).toBe('both')
  })

  // The tutorial's Results and Chart steps (#696): the reverse of a row tap's
  // collapse, set as state so the sheet stays where the step left it, and on
  // a phone at its resting height in the step's view, without storing it.
  it("opens the sheet to rest in the tutorial step's view", () => {
    setDesktopQuery(false)
    setViewport(1000)
    const PHONE = { ...DESKTOP, isDesktop: false, response: {} }
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: PHONE,
    })
    const resting = result.current.tablePanelPx
    act(() => result.current.chooseResultsMode('chart'))
    act(() => result.current.chartGrip.onDragStart())
    act(() => result.current.chartGrip.onDrag(120))
    act(() => result.current.chartGrip.onDragEnd())
    act(() => result.current.collapse())
    expect(result.current.resultsCollapsed).toBe(true)
    rerender({ ...PHONE, restView: 'table' })
    expect(result.current.resultsCollapsed).toBe(false)
    expect(result.current.resultsMode).toBe('table')
    expect(result.current.tablePanelPx).toBe(resting)
    // The press stays the stored answer: the tour chose the view, the reader did not.
    expect(readViewPrefs().modeChosen).toBe('chart')
    // The Chart step turns it to the chart, which rests at the sheet's full
    // stop as the table over a report does (records 0155 and 0490).
    rerender({ ...PHONE, restView: 'chart' })
    expect(result.current.resultsMode).toBe('chart')
    expect(result.current.chartPanelPx).toBe(resting)
    // The step ends and the sheet stays where it put it.
    rerender({ ...PHONE, restView: null })
    expect(result.current.resultsCollapsed).toBe(false)
    expect(result.current.resultsMode).toBe('chart')
  })

  // Over a report a phone's four views rest at the sheet's full stop (#696,
  // #1125; records 0155, 0467 and 0490), so a press on another view moves the
  // sheet nowhere. A drag on the sheet is the reader's and wins, each view
  // keeps its own, and the tutorial's Chart step holds the full stop whatever
  // the reader did. Only a table nobody has forecast rests lower.
  describe("a phone's views at the full stop", () => {
    function phone() {
      setDesktopQuery(false)
      setViewport(1000)
      const PHONE = { ...DESKTOP, isDesktop: false, response: {} }
      const hook = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), { initialProps: PHONE })
      return { ...hook, PHONE }
    }
    const drag = (result: { current: ReturnType<typeof useResultsLayout> }, grip: 'chartGrip' | 'tableGrip', up: number) => {
      act(() => result.current[grip].onDragStart())
      act(() => result.current[grip].onDrag(up))
      act(() => result.current[grip].onDragEnd())
    }

    // The map keeps the floor a drag leaves it, which counts each view's
    // grips, so the sheet's top edge is in one place under every view.
    it('rests every view at the one stop over a report, so a press moves the sheet nowhere', () => {
      const { result } = phone()
      const panelsPx = () => {
        const { resultsMode, chartPanelPx, tablePanelPx } = result.current
        if (resultsMode === 'chart') return chartPanelPx
        return resultsMode === 'both' ? chartPanelPx + tablePanelPx : tablePanelPx
      }
      expect(panelsPx()).toBe(1000 - draggedMapFloorPx(1))
      for (const view of ['chart', 'both', 'summary', 'table', 'summary', 'both', 'table', 'chart'] as const) {
        act(() => result.current.chooseResultsMode(view))
        expect(result.current.resultsMode).toBe(view)
        expect(panelsPx()).toBe(1000 - draggedMapFloorPx(view === 'both' ? 2 : 1))
      }
    })

    // TJ, 2026-12-22: the map stays in reach while destinations are added,
    // and the sheet rises once, when the first report lands. A run's first
    // rows and its commit, which opens Summary, are one height.
    it('rests a table nobody has forecast low, and rises once with the report', () => {
      setDesktopQuery(false)
      setViewport(1000)
      const PENDING = { ...DESKTOP, isDesktop: false }
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: PENDING,
      })
      const stop = 1000 - draggedMapFloorPx(1)
      expect(result.current.tablePanelPx).toBeLessThan(stop)
      rerender({ ...PENDING, response: {} })
      expect(result.current.resultsMode).toBe('table')
      expect(result.current.tablePanelPx).toBe(stop)
      rerender({ ...PENDING, response: {}, analysisSeq: 1 })
      expect(result.current.resultsMode).toBe('summary')
      expect(result.current.tablePanelPx).toBe(stop)
      // The default is never saved: only a press is.
      expect(readViewPrefs().modeChosen).toBeNull()
    })

    it('keeps a height dragged before the report, until a double press', () => {
      setDesktopQuery(false)
      setViewport(1000)
      const PENDING = { ...DESKTOP, isDesktop: false, modeChosen: 'table' as const }
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: PENDING,
      })
      drag(result, 'tableGrip', 40)
      const chosen = result.current.tablePanelPx
      rerender({ ...PENDING, response: {}, analysisSeq: 1 })
      expect(result.current.tablePanelPx).toBe(chosen)
      act(() => result.current.tableGrip.onReset())
      expect(result.current.tablePanelPx).toBe(1000 - draggedMapFloorPx(1))
    })

    it('lets a drag on the Table win, until it is let go at the stop or pressed twice', () => {
      const { result } = phone()
      const stop = result.current.tablePanelPx
      drag(result, 'tableGrip', -200)
      expect(result.current.tablePanelPx).toBe(stop - 200)
      act(() => result.current.chooseResultsMode('summary'))
      expect(result.current.tablePanelPx).toBe(stop)
      act(() => result.current.chooseResultsMode('table'))
      expect(result.current.tablePanelPx).toBe(stop - 200)
      drag(result, 'tableGrip', 210)
      expect(result.current.tablePanelPx).toBe(stop)
      drag(result, 'tableGrip', -200)
      act(() => result.current.tableGrip.onReset())
      expect(result.current.tablePanelPx).toBe(stop)
    })

    it('gives Table back the height it had before Chart was picked', () => {
      const { result } = phone()
      drag(result, 'tableGrip', -60)
      const chosen = result.current.tablePanelPx
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.chartPanelPx).toBeGreaterThan(chosen)
      act(() => result.current.chooseResultsMode('table'))
      expect(result.current.tablePanelPx).toBe(chosen)
    })

    it('lets a drag on the Chart win, until a double press', () => {
      const { result } = phone()
      act(() => result.current.chooseResultsMode('chart'))
      const full = result.current.chartPanelPx
      drag(result, 'chartGrip', -200)
      expect(result.current.chartPanelPx).toBe(full - 200)
      // A double press puts the Chart back at its rest, the full stop.
      act(() => result.current.chartGrip.onReset())
      expect(result.current.chartPanelPx).toBe(full)
      drag(result, 'chartGrip', -200)
      act(() => result.current.chooseResultsMode('table'))
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.chartPanelPx).toBe(full - 200)
    })

    // A drag reports its whole distance so far, so each move is measured from
    // where the drag began, not from the last move's height.
    it('measures every move of a drag from where it began', () => {
      const { result } = phone()
      act(() => result.current.chooseResultsMode('chart'))
      const full = result.current.chartPanelPx
      act(() => result.current.chartGrip.onDragStart())
      for (const down of [20, 40, 60, 80]) act(() => result.current.chartGrip.onDrag(-down))
      act(() => result.current.chartGrip.onDragEnd())
      expect(result.current.chartPanelPx).toBe(full - 80)
      act(() => result.current.chooseResultsMode('table'))
      const table = result.current.tablePanelPx
      act(() => result.current.tableGrip.onDragStart())
      for (const down of [10, 20, 30]) act(() => result.current.tableGrip.onDrag(-down))
      act(() => result.current.tableGrip.onDragEnd())
      expect(result.current.tablePanelPx).toBe(table - 30)
    })

    // Split splits what the stop leaves two grips evenly, with any number of
    // plots, pressed or saved from an earlier visit (record 0467).
    it.each([['pressed'], ['saved']])('opens Split at the full stop, half chart and half table, %s', (how) => {
      setDesktopQuery(false)
      setViewport(1000)
      const { result } = renderHook(() =>
        useResultsLayout({ ...DESKTOP, isDesktop: false, response: {}, modeChosen: how === 'saved' ? 'both' : null }),
      )
      if (how === 'pressed') act(() => result.current.chooseResultsMode('both'))
      const stop = 1000 - draggedMapFloorPx(2)
      expect(result.current.chartPanelPx).toBe(Math.floor(stop / 2))
      expect(result.current.chartPanelPx + result.current.tablePanelPx).toBe(stop)
      expect(result.current.overMapRows).toBe(false)
    })

    // The maintainer, 2026-12-18: "We should probably default to fullscreen
    // for summary like we do both, otherwise nothing is readable."
    it('rests Summary at the full stop, pressed or saved, and leaves Table its own height', () => {
      const { result } = phone()
      const table = result.current.tablePanelPx
      const stop = 1000 - draggedMapFloorPx(1)
      act(() => result.current.chooseResultsMode('summary'))
      expect(result.current.tablePanelPx).toBe(stop)
      expect(result.current.overMapRows).toBe(false)
      drag(result, 'tableGrip', -200)
      expect(result.current.tablePanelPx).toBe(stop - 200)
      act(() => result.current.chooseResultsMode('table'))
      expect(result.current.tablePanelPx).toBe(table)
      act(() => result.current.chooseResultsMode('summary'))
      expect(result.current.tablePanelPx).toBe(stop - 200)
      // Let go at the stop, or pressed twice, it rests there again.
      drag(result, 'tableGrip', 210)
      expect(result.current.tablePanelPx).toBe(stop)
      drag(result, 'tableGrip', -200)
      act(() => result.current.tableGrip.onReset())
      expect(result.current.tablePanelPx).toBe(stop)
      const saved = renderHook(() =>
        useResultsLayout({ ...DESKTOP, isDesktop: false, response: {}, modeChosen: 'summary' }),
      )
      expect(saved.result.current.tablePanelPx).toBe(stop)
    })

    it('gives Table and Chart back their own heights after Split', () => {
      const { result } = phone()
      const table = result.current.tablePanelPx
      act(() => result.current.chooseResultsMode('chart'))
      const chart = result.current.chartPanelPx
      act(() => result.current.chooseResultsMode('both'))
      drag(result, 'chartGrip', -100)
      act(() => result.current.chooseResultsMode('table'))
      expect(result.current.tablePanelPx).toBe(table)
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.chartPanelPx).toBe(chart)
    })

    // As at a desk (TJ, 2026-12-18): what a drag left Chart and Split at is
    // theirs through a press on another view.
    it('keeps a drag on Chart and on Split through a press on another view', () => {
      const { result } = phone()
      const pair = () => [result.current.chartPanelPx, result.current.tablePanelPx]
      act(() => result.current.chooseResultsMode('chart'))
      drag(result, 'chartGrip', -200)
      const alone = result.current.chartPanelPx
      act(() => result.current.chooseResultsMode('both'))
      const opened = pair()
      drag(result, 'chartGrip', -150)
      drag(result, 'tableGrip', -50)
      const left = pair()
      expect(left).toEqual([opened[0] - 100, opened[1] - 50])
      for (const other of ['table', 'chart'] as const) {
        act(() => result.current.chooseResultsMode(other))
        if (other === 'chart') expect(result.current.chartPanelPx).toBe(alone)
        act(() => result.current.chooseResultsMode('both'))
        expect(pair()).toEqual(left)
      }
      // A double press sends it back up, with the halves it opened at.
      act(() => result.current.chartGrip.onReset())
      expect(pair()).toEqual(opened)
    })

    it('rests at the full stop again once let go there, on a taller screen too', () => {
      const { result } = phone()
      act(() => result.current.chooseResultsMode('both'))
      drag(result, 'tableGrip', -50)
      const pair = [result.current.chartPanelPx, result.current.tablePanelPx]
      drag(result, 'chartGrip', -150)
      drag(result, 'chartGrip', 160)
      expect([result.current.chartPanelPx, result.current.tablePanelPx]).toEqual(pair)
      act(() => {
        setViewport(1060)
        window.dispatchEvent(new Event('resize'))
      })
      expect(result.current.chartPanelPx + result.current.tablePanelPx).toBe(1060 - draggedMapFloorPx(2))
    })

    // The stop leaves 6px of map, so the camera frames for the rest of a
    // table nobody has forecast, which is where a searched place opens it.
    it('frames the map for the rest and not for the full stop', () => {
      const { result } = phone()
      const resting = result.current.cameraPadBottomPx
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.cameraPadBottomPx).toBe(resting)
    })

    it("holds the full stop for the tutorial's Chart step, and gives the reader's drag back", () => {
      const { result, rerender, PHONE } = phone()
      act(() => result.current.chooseResultsMode('chart'))
      const full = result.current.chartPanelPx
      drag(result, 'chartGrip', -200)
      rerender({ ...PHONE, fullOverride: true })
      expect(result.current.chartPanelPx).toBe(full)
      rerender({ ...PHONE, fullOverride: false })
      expect(result.current.chartPanelPx).toBe(full - 200)
    })
  })

  // A drag on a phone's grip runs past the cap to the top of the map (#837),
  // and a release near the top leaves the sheet over the whole map. It is
  // never where the sheet opens, and the next drag or a double press brings
  // it down.
  describe('a phone sheet at full screen', () => {
    const VIEWPORT = 1000
    function phone(over: Partial<ResultsLayoutInputs> = {}) {
      setDesktopQuery(false)
      setViewport(VIEWPORT)
      const PHONE = { ...DESKTOP, isDesktop: false, response: {}, ...over }
      const hook = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), { initialProps: PHONE })
      return { ...hook, PHONE }
    }
    type Hook = { current: ReturnType<typeof useResultsLayout> }
    const drag = (result: Hook, grip: 'chartGrip' | 'tableGrip', up: number) => {
      act(() => result.current[grip].onDragStart())
      act(() => result.current[grip].onDrag(up))
      act(() => result.current[grip].onDragEnd())
    }
    const capPx = VIEWPORT - draggedMapFloorPx(1)
    const fullPx = VIEWPORT - fullScreenMapFloorPx(1)

    it('opens at the full stop, and goes full when let go near the top', () => {
      const { result } = phone()
      const resting = result.current.tablePanelPx
      expect(resting).toBe(capPx)
      expect(result.current.overMapRows).toBe(false)
      drag(result, 'tableGrip', fullPx - SHEET_SNAP_PX - resting)
      expect(result.current.tablePanelPx).toBe(fullPx)
      expect(result.current.overMapRows).toBe(true)
    })

    // A drag renders twice, when it begins and when it ends (record 0259):
    // a table is drawn at its most and the sheet raised over the map's
    // controls, the foot keeps the lift it began on, and the moves between
    // render nothing.
    it('draws a table at its most for a drag, and falls back to the cap short of the top', () => {
      const { result } = phone()
      const resting = result.current.tablePanelPx
      const lift = result.current.sheetLiftPx
      act(() => result.current.tableGrip.onDragStart())
      expect(result.current.tablePanelPx).toBe(fullPx)
      expect(result.current.sheetRaised).toBe(true)
      expect(result.current.sheetLiftPx).toBe(lift)
      const before = result.current
      act(() => result.current.tableGrip.onDrag(capPx + 40 - resting))
      // No render: the hook hands back the very object it did.
      expect(result.current).toBe(before)
      act(() => result.current.tableGrip.onDragEnd())
      expect(result.current.tablePanelPx).toBe(capPx)
      expect(result.current.sheetRaised).toBe(false)
      expect(result.current.overMapRows).toBe(false)
    })

    // A chart keeps its height at the press (the maintainer, 2026-11-03):
    // its box is sized per move on the element, so nothing on screen moves
    // until the finger does, and in Split the table stays where it was.
    it('leaves a chart at its height for a drag, and sizes its box per move', () => {
      const { result } = phone({ modeChosen: 'both' })
      // Down from the full stop first, so there is room to drag up into.
      drag(result, 'chartGrip', -200)
      const pane = document.createElement('div')
      result.current.chartPaneRef.current = pane
      const chart = result.current.chartPanelPx
      const table = result.current.tablePanelPx
      act(() => result.current.chartGrip.onDragStart())
      expect(result.current.chartPanelPx).toBe(chart)
      expect(result.current.tablePanelPx).toBe(table)
      expect(result.current.sheetRaised).toBe(true)
      const before = result.current
      act(() => result.current.chartGrip.onDrag(120))
      expect(result.current).toBe(before)
      expect(pane.style.height).toBe(`${chart + 120}px`)
      act(() => result.current.chartGrip.onDragEnd())
      expect(result.current.chartPanelPx).toBe(chart + 120)
      expect(result.current.tablePanelPx).toBe(table)
      // The box wears the committed height after a release that lands where
      // the drag began too, which no render rewrites.
      act(() => result.current.chartGrip.onDragStart())
      act(() => result.current.chartGrip.onDrag(40))
      act(() => result.current.chartGrip.onDrag(0))
      act(() => result.current.chartGrip.onDragEnd())
      expect(result.current.chartPanelPx).toBe(chart + 120)
      expect(pane.style.height).toBe(`${chart + 120}px`)
    })

    it('comes down under the next drag, from where it stands, or a double press', () => {
      const { result } = phone()
      const resting = result.current.tablePanelPx
      drag(result, 'tableGrip', 2000)
      expect(result.current.tablePanelPx).toBe(fullPx)
      drag(result, 'tableGrip', -400)
      expect(result.current.tablePanelPx).toBe(fullPx - 400)
      expect(result.current.overMapRows).toBe(false)
      drag(result, 'tableGrip', 2000)
      act(() => result.current.tableGrip.onReset())
      expect(result.current.tablePanelPx).toBe(resting)
      expect(result.current.overMapRows).toBe(false)
    })

    it('keeps it through a switch to Chart, which alone lifts only to the cap', () => {
      const { result } = phone()
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.chartPanelPx).toBe(capPx)
      expect(result.current.overMapRows).toBe(false)
      act(() => result.current.chooseResultsMode('table'))
      drag(result, 'tableGrip', 2000)
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.chartPanelPx).toBe(fullPx)
      expect(result.current.overMapRows).toBe(true)
    })

    // In Split the map grip takes it there, the chart keeps the reader's
    // share, and the divider trades the pair without bringing it down.
    it('fills Split with the table under the chart, and keeps it through the divider', () => {
      const { result } = phone({ modeChosen: 'both' })
      const fullBoth = VIEWPORT - fullScreenMapFloorPx(2)
      drag(result, 'chartGrip', 2000)
      expect(result.current.overMapRows).toBe(true)
      expect(result.current.chartPanelPx + result.current.tablePanelPx).toBe(fullBoth)
      const chart = result.current.chartPanelPx
      drag(result, 'tableGrip', 50)
      expect(result.current.chartPanelPx).toBe(chart - 50)
      expect(result.current.chartPanelPx + result.current.tablePanelPx).toBe(fullBoth)
      expect(result.current.overMapRows).toBe(true)
    })

    // The divider's double press in Split puts the table back and the chart
    // takes the difference, so the sheet's top stays put (record 0466).
    it('resets the table from the divider in Split, and holds the sheet\'s top', () => {
      const { result } = phone({ modeChosen: 'both' })
      const rest = { chart: result.current.chartPanelPx, table: result.current.tablePanelPx }
      drag(result, 'chartGrip', -100)
      drag(result, 'tableGrip', -60)
      const pair = result.current.chartPanelPx + result.current.tablePanelPx
      expect(result.current.tablePanelPx).not.toBe(rest.table)
      act(() => result.current.tableGrip.onReset())
      expect(result.current.tablePanelPx).toBe(rest.table)
      expect(result.current.chartPanelPx).toBe(pair - rest.table)
      // The map grip's double press puts the sheet back at the full stop with
      // the halves it opened at (record 0467).
      drag(result, 'tableGrip', 40)
      act(() => result.current.chartGrip.onReset())
      expect(result.current.chartPanelPx).toBe(rest.chart)
      expect(result.current.tablePanelPx).toBe(rest.table)
      // At full screen the top cannot move, so the chart takes the
      // difference and the sheet stays full.
      drag(result, 'chartGrip', 2000)
      expect(result.current.overMapRows).toBe(true)
      const sum = result.current.chartPanelPx + result.current.tablePanelPx
      drag(result, 'tableGrip', -100)
      expect(result.current.tablePanelPx).toBe(rest.table - 100)
      act(() => result.current.tableGrip.onReset())
      expect(result.current.overMapRows).toBe(true)
      expect(result.current.tablePanelPx).toBe(rest.table)
      expect(result.current.chartPanelPx).toBe(sum - rest.table)
    })

    it("gives way to the tutorial's rest", () => {
      const { result, rerender, PHONE } = phone()
      const resting = result.current.tablePanelPx
      drag(result, 'tableGrip', 2000)
      rerender({ ...PHONE, restView: 'table' })
      expect(result.current.tablePanelPx).toBe(resting)
      expect(result.current.overMapRows).toBe(false)
    })

    it('never happens at a desk', () => {
      setViewport(VIEWPORT)
      const { result } = renderHook(() => useResultsLayout(DESKTOP))
      drag(result, 'tableGrip', 2000)
      expect(result.current.overMapRows).toBe(false)
    })
  })

  // The tutorial's Results card through Pinned hours hold a desk's results at
  // one room, at least `ALONE_HEIGHT_PX` (#850), up to the floor a reader's
  // own drag keeps the map at, and give the reader's heights back after.
  describe("a desk's results under the tutorial's results cards", () => {
    // The map a reader's drag leaves, `resolvePanelHeights`' default.
    const DRAG_MAP_PX = 280
    it.each([
      ['a short desk', 700, 700 - DRAG_MAP_PX],
      ['a tall desk', 1200, ALONE_HEIGHT_PX],
    ])('stands taller on %s, and goes back after', (_, height, tall) => {
      setViewport(height)
      const desk = { ...DESKTOP, modeChosen: 'chart' as const, response: {} }
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: desk,
      })
      const rest = result.current.chartPanelPx
      rerender({ ...desk, tallResults: true })
      expect(result.current.chartPanelPx).toBe(tall)
      // A tall desk's views open at that room already.
      expect(result.current.chartPanelPx).toBeGreaterThanOrEqual(rest)
      rerender({ ...desk, tallResults: false })
      expect(result.current.chartPanelPx).toBe(rest)
    })

    // A chart dragged taller than the hold keeps its height.
    it('leaves a chart already taller at its height', () => {
      setViewport(1200)
      const desk = { ...DESKTOP, modeChosen: 'both' as const, response: {} }
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: desk,
      })
      act(() => result.current.chooseResultsMode('chart'))
      act(() => result.current.chartGrip.onDragStart())
      act(() => result.current.chartGrip.onDrag(400))
      act(() => result.current.chartGrip.onDragEnd())
      const room = result.current.chartPanelPx
      expect(room).toBeGreaterThan(ALONE_HEIGHT_PX)
      rerender({ ...desk, tallResults: true })
      expect(result.current.chartPanelPx).toBe(room)
    })

    it('leaves a phone alone, whose Panels card holds the full stop instead', () => {
      setDesktopQuery(false)
      const PHONE = { ...DESKTOP, isDesktop: false, modeChosen: 'chart' as const, response: {} }
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: PHONE,
      })
      const before = result.current.chartPanelPx
      rerender({ ...PHONE, tallResults: true })
      expect(result.current.chartPanelPx).toBe(before)
    })

    // The maintainer, 2026-11-04: "I want tutorial steps 7 and 8 to have the
    // same results area vertical size as 9, 10, and 11." The room is worked
    // out once, from the reader's Split at 1280x720 (168, the divider and
    // 120, so 296), and stands at the window's most, 440: the table alone on Results, the chart
    // and its legend after, and the reader's own room back at the end.
    it('stands the table, then the chart and its legend, in one room, and gives the reader theirs back', () => {
      setViewport(720)
      const desk = { ...DESKTOP, modeChosen: 'both' as const, response: {} }
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: desk,
      })
      expect([result.current.chartPanelPx, result.current.tablePanelPx]).toEqual([168, 120])
      const strip = document.createElement('div')
      strip.getBoundingClientRect = () => ({ height: 40 }) as DOMRect
      act(() => {
        result.current.legendRef.current = strip
      })
      rerender({ ...desk, restView: 'table', tallResults: true })
      expect(result.current.resultsMode).toBe('table')
      expect(result.current.tablePanelPx).toBe(440)
      rerender({ ...desk, restView: 'chart', tallResults: true })
      expect(result.current.resultsMode).toBe('chart')
      expect(result.current.chartPanelPx + 40).toBe(440)
      rerender({ ...desk, restView: null, tallResults: true })
      expect(result.current.chartPanelPx + 40).toBe(440)
      // Chart's own height, its legend counted (record 0465): on this window
      // the room Split's pair and divider have over the map's resting floor.
      rerender({ ...desk, restView: null, tallResults: false })
      expect(result.current.chartPanelPx + 40).toBe(168 + 8 + 120)
      expect(readViewPrefs().modeChosen).toBeNull()
    })
  })

  // Nothing has been resized at first load, so a double press on either bar
  // changes nothing (the maintainer, 2026-11-03): a press that does not move
  // leaves the floor and both heights where they stood, and the reset puts a
  // panel back to the height the rest gave it, not to a number the rest
  // clamps differently.
  describe('a double press at first load', () => {
    const doublePress = (result: { current: ReturnType<typeof useResultsLayout> }, grip: 'chartGrip' | 'tableGrip') => {
      act(() => result.current[grip].onDragStart())
      act(() => result.current[grip].onDragEnd())
      act(() => result.current[grip].onReset())
    }
    it.each([
      ['a short phone', { isDesktop: false, height: 740 }],
      ['a tall phone', { isDesktop: false, height: 1000 }],
      ['a short desk', { isDesktop: true, height: 768 }],
      ['a tall desk', { isDesktop: true, height: 1000 }],
    ])('changes nothing in Split on %s', (_, { isDesktop, height }) => {
      setDesktopQuery(isDesktop)
      setViewport(height)
      const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, isDesktop, modeChosen: 'both', response: {} }))
      const heights = () => [result.current.chartPanelPx, result.current.tablePanelPx]
      const at = heights()
      for (const grip of ['tableGrip', 'chartGrip'] as const) {
        act(() => result.current[grip].onDragStart())
        expect(heights()).toEqual(at)
        act(() => result.current[grip].onDragEnd())
        expect(heights()).toEqual(at)
        act(() => result.current[grip].onReset())
        expect(heights()).toEqual(at)
      }
      doublePress(result, 'tableGrip')
      doublePress(result, 'chartGrip')
      expect(heights()).toEqual(at)
    })
  })

  // #850: a desk's Results and Chart steps switch the view as a phone's do,
  // Split included, the way a press does, and store nothing, so the view
  // stays after the step and a press is still what a later visit opens.
  it("switches a desk's docked results to the step's view from Split, storing nothing", () => {
    const desk = { ...DESKTOP, response: {}, analysisSeq: 1 }
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: desk,
    })
    act(() => result.current.chooseResultsMode('both'))
    rerender({ ...desk, restView: 'table' })
    expect(result.current.resultsMode).toBe('table')
    // The table at its own height, and then the chart.
    expect(result.current.tablePanelPx).toBe(ALONE_HEIGHT_PX)
    expect(readViewPrefs().modeChosen).toBe('both')
    rerender({ ...desk, restView: 'chart' })
    expect(result.current.resultsMode).toBe('chart')
    expect(result.current.chartPanelPx).toBe(ALONE_HEIGHT_PX)
    expect(readViewPrefs().modeChosen).toBe('both')
    rerender({ ...desk, restView: null })
    expect(result.current.resultsMode).toBe('chart')
    expect(readViewPrefs().modeChosen).toBe('both')
    const later = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: readViewPrefs().modeChosen, response: {} }))
    expect(later.result.current.resultsMode).toBe('both')
  })

  it('puts a dragged panel back on a double press', () => {
    const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'chart', response: {} }))
    const opened = result.current.chartPanelPx
    act(() => result.current.chartGrip.onDragStart())
    expect(result.current.isDragging).toBe(true)
    act(() => result.current.chartGrip.onDrag(120))
    act(() => result.current.chartGrip.onDragEnd())
    expect(result.current.isDragging).toBe(false)
    expect(result.current.chartPanelPx).toBeGreaterThan(opened)
    act(() => result.current.chartGrip.onReset())
    expect(result.current.chartPanelPx).toBe(opened)
  })

  // A chart whose panels fall short of their floors asks for the room (#925).
  it("raises a desk's chart by what its panels ask, and never lowers it", () => {
    const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'chart', response: {} }))
    const opened = result.current.chartPanelPx
    act(() => result.current.raiseChart(60))
    expect(result.current.chartPanelPx).toBe(opened + 60)
    act(() => result.current.raiseChart(0))
    act(() => result.current.raiseChart(-40))
    expect(result.current.chartPanelPx).toBe(opened + 60)
    // Held to the map│chart grip's ceiling, as a drag is.
    act(() => result.current.raiseChart(5000))
    const ceiling = result.current.chartPanelPx
    expect(ceiling).toBeLessThan(1000)
    act(() => result.current.chartGrip.onDragStart())
    act(() => result.current.chartGrip.onDrag(5000))
    act(() => result.current.chartGrip.onDragEnd())
    expect(result.current.chartPanelPx).toBe(ceiling)
  })

  it('raises nothing in Table, on a phone, or while the tutorial holds the room', () => {
    const table = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'table' }))
    const tablePx = table.result.current.tablePanelPx
    act(() => table.result.current.raiseChart(60))
    expect(table.result.current.tablePanelPx).toBe(tablePx)
    expect(table.result.current.chartShowing).toBe(false)

    setDesktopQuery(false)
    const phone = renderHook(() => useResultsLayout({ ...DESKTOP, isDesktop: false, modeChosen: 'both', response: {} }))
    const phonePx = phone.result.current.chartPanelPx
    act(() => phone.result.current.raiseChart(60))
    expect(phone.result.current.chartPanelPx).toBe(phonePx)

    setDesktopQuery(true)
    const tour = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: { ...DESKTOP, modeChosen: 'chart', response: {}, tallResults: true },
    })
    const heldPx = tour.result.current.chartPanelPx
    act(() => tour.result.current.raiseChart(60))
    expect(tour.result.current.chartPanelPx).toBe(heldPx)
    // And the reader's own height is the one that comes back after.
    tour.rerender({ ...DESKTOP, modeChosen: 'chart', response: {} })
    const fresh = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'chart', response: {} }))
    expect(tour.result.current.chartPanelPx).toBe(fresh.result.current.chartPanelPx)
  })

  // In Split the divider trades one panel for the other and keeps the sum.
  it('keeps the pair its sum when the divider moves', () => {
    const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'both', response: {} }))
    const sum = result.current.chartPanelPx + result.current.tablePanelPx
    act(() => result.current.tableGrip.onDragStart())
    act(() => result.current.tableGrip.onDrag(40))
    expect(result.current.tablePanelPx).toBeGreaterThan(result.current.chartPanelPx)
    expect(result.current.chartPanelPx + result.current.tablePanelPx).toBe(sum)
  })

  it('collapses both panels and leaves no chart showing', () => {
    const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'both', response: {} }))
    expect(result.current.chartShowing).toBe(true)
    act(() => result.current.toggleCollapsed())
    expect(result.current.resultsCollapsed).toBe(true)
    expect(result.current.chartShowing).toBe(false)
  })

  // A run the reader starts opens results they folded (record 0385), at
  // either width, and nothing else does: the run going on, or ending, leaves a
  // fold made during it alone.
  it('opens folded results when a run starts', () => {
    for (const isDesktop of [true, false]) {
      const { result, rerender } = renderHook((props: ResultsLayoutInputs) => useResultsLayout(props), {
        initialProps: { ...DESKTOP, isDesktop, running: false },
      })
      act(() => result.current.toggleCollapsed())
      expect(result.current.resultsCollapsed).toBe(true)
      rerender({ ...DESKTOP, isDesktop, running: true })
      expect(result.current.resultsCollapsed).toBe(false)
      act(() => result.current.toggleCollapsed())
      rerender({ ...DESKTOP, isDesktop, running: true })
      expect(result.current.resultsCollapsed).toBe(true)
      rerender({ ...DESKTOP, isDesktop, running: false })
      expect(result.current.resultsCollapsed).toBe(true)
    }
  })

  // Docked below the map, the results cover none of it, so nothing on the map
  // rides up and the camera keeps no room for a sheet.
  it('lifts nothing on a desktop', () => {
    const { result } = renderHook(() => useResultsLayout(DESKTOP))
    expect(result.current.sheetLiftPx).toBe(0)
    expect(result.current.cameraPadBottomPx).toBe(0)
  })

  // Results holding only rows nobody has forecast yet draw the table alone: an
  // empty chart took most of the sheet a phone's search had opened (#696), and
  // a desk's height from the controls card (record 0464).
  // The saved mode is left alone and comes back with the first report.
  it.each([
    ['a phone sheet', false, 'both' as const],
    ["a desk's results", true, 'both' as const],
    ["a desk's results", true, 'chart' as const],
  ])('holds %s with only pending rows to the table, and gives the saved mode back', (_, isDesktop, modeChosen) => {
    setDesktopQuery(isDesktop)
    const inputs: ResultsLayoutInputs = { ...DESKTOP, isDesktop, modeChosen }
    const { result, rerender } = renderHook((props: ResultsLayoutInputs) => useResultsLayout(props), {
      initialProps: inputs,
    })
    expect(result.current.resultsMode).toBe('table')
    expect(result.current.chartShowing).toBe(false)
    expect(readViewPrefs().modeChosen).toBeNull()
    rerender({ ...inputs, response: {}, analysisSeq: 1 })
    expect(result.current.resultsMode).toBe(modeChosen)
    expect(result.current.chartShowing).toBe(true)
  })

  // Summary is drawn in the table's pane at a height of its own (#956, record
  // 0474). One hour has a summary; rows with no forecast have none.
  it('gives Summary a height of its own at a desk', () => {
    setDesktopQuery(true)
    const inputs: ResultsLayoutInputs = { ...DESKTOP, modeChosen: 'table', response: {}, oneHour: true, analysisSeq: 1 }
    const { result, rerender } = renderHook((props: ResultsLayoutInputs) => useResultsLayout(props), { initialProps: inputs })
    const drag = (up: number) => {
      act(() => result.current.tableGrip.onDragStart())
      act(() => result.current.tableGrip.onDrag(up))
      act(() => result.current.tableGrip.onDragEnd())
    }
    drag(40)
    const table = result.current.tablePanelPx
    act(() => result.current.chooseResultsMode('summary'))
    expect(result.current.resultsMode).toBe('summary')
    expect(result.current.chartShowing).toBe(false)
    const summary = result.current.tablePanelPx
    expect(summary).toBe(ALONE_HEIGHT_PX)
    drag(-30)
    act(() => result.current.chooseResultsMode('table'))
    expect(result.current.tablePanelPx).toBe(table)
    act(() => result.current.chooseResultsMode('summary'))
    expect(result.current.tablePanelPx).toBe(summary - 30)
    act(() => result.current.tableGrip.onReset())
    expect(result.current.tablePanelPx).toBe(summary)
    expect(readViewPrefs().modeChosen).toBe('summary')
    rerender({ ...inputs, response: null, oneHour: false })
    expect(result.current.resultsMode).toBe('table')
  })

  // What the hold is for at a desk (record 0464): the results stand no taller
  // than the table, so the map column keeps the chart's height for the card.
  it('leaves a desk the chart height while the hold stands', () => {
    const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'both' }))
    expect([result.current.chartPanelPx, result.current.tablePanelPx]).toEqual([0, ALONE_HEIGHT_PX])
  })

  // A press is the reader answering the hold, and a segment that ignores one
  // reads as broken. Pressing the saved mode the hold keeps back counts too.
  it.each([
    ['a phone', false, null],
    ['a phone with Split saved', false, 'both' as const],
    ['a desk', true, null],
    ['a desk with Split saved', true, 'both' as const],
  ])('lets a press on the segment lift the hold on %s', (_, isDesktop, modeChosen) => {
    setDesktopQuery(isDesktop)
    const { result } = renderHook(() => useResultsLayout({ ...DESKTOP, isDesktop, modeChosen }))
    expect(result.current.resultsMode).toBe('table')
    act(() => result.current.chooseResultsMode('both'))
    expect(result.current.resultsMode).toBe('both')
  })

  // A press over a report answers no hold, so clearing the report holds again.
  it('holds again once the report is cleared', () => {
    const report: ResultsLayoutInputs = { ...DESKTOP, response: {}, analysisSeq: 1 }
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: report,
    })
    act(() => result.current.chooseResultsMode('chart'))
    expect(result.current.resultsMode).toBe('chart')
    rerender({ ...report, response: null })
    expect(result.current.resultsMode).toBe('table')
    rerender(report)
    expect(result.current.resultsMode).toBe('chart')
  })

  describe('a report of one hour', () => {
    const own = {}
    const HOUR: ResultsLayoutInputs = { ...DESKTOP, response: own, oneHour: true, analysisSeq: 1 }
    const WINDOW: ResultsLayoutInputs = { ...DESKTOP, response: {}, analysisSeq: 2 }
    const layoutOf = (initialProps: ResultsLayoutInputs) =>
      renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), { initialProps })

    it.each([
      ['a phone', false, 'both' as const],
      ['a desk', true, 'both' as const],
      ['a desk', true, 'chart' as const],
    ])('opens on the table on %s, and gives the saved mode back with a window', (_, isDesktop, modeChosen) => {
      setDesktopQuery(isDesktop)
      const { result, rerender } = layoutOf({ ...HOUR, isDesktop, modeChosen })
      expect(result.current.resultsMode).toBe('table')
      rerender({ ...WINDOW, isDesktop, modeChosen })
      expect(result.current.resultsMode).toBe(modeChosen)
    })

    it('widens no desk to Split, and the first window does', () => {
      const { result, rerender } = layoutOf(DESKTOP)
      rerender(HOUR)
      expect(result.current.resultsMode).toBe('table')
      rerender(WINDOW)
      expect(result.current.resultsMode).toBe('both')
    })

    it('gives Split back at the heights it was left at', () => {
      const { result, rerender } = layoutOf(WINDOW)
      act(() => result.current.tableGrip.onDragStart())
      act(() => result.current.tableGrip.onDrag(40))
      act(() => result.current.tableGrip.onDragEnd())
      const split = [result.current.chartPanelPx, result.current.tablePanelPx]
      expect(split).toEqual([180, 260])
      rerender({ ...HOUR, analysisSeq: 3 })
      expect(result.current.resultsMode).toBe('table')
      rerender({ ...WINDOW, response: {}, analysisSeq: 4 })
      expect(result.current.resultsMode).toBe('both')
      expect([result.current.chartPanelPx, result.current.tablePanelPx]).toEqual(split)
    })

    it('draws the chart for a press, through the next hour and until a window', () => {
      const { result, rerender } = layoutOf(HOUR)
      act(() => result.current.chooseResultsMode('both'))
      expect(result.current.resultsMode).toBe('both')
      rerender({ ...HOUR, response: {}, analysisSeq: 2 })
      expect(result.current.resultsMode).toBe('both')
      rerender({ ...WINDOW, analysisSeq: 3 })
      expect(result.current.resultsMode).toBe('both')
      rerender({ ...HOUR, analysisSeq: 4 })
      expect(result.current.resultsMode).toBe('table')
    })

    // The demonstration spans days, and is not the reader's report: it
    // neither widens their results nor forgets their press.
    it("is the reader's own under the tutorial's demonstration", () => {
      const demo = {}
      const tour = { ...HOUR, response: demo, ownResponse: own, oneHour: false, ownOneHour: true }
      const untouched = layoutOf(HOUR)
      untouched.rerender({ ...tour, restView: 'table' })
      expect(untouched.result.current.resultsMode).toBe('table')
      untouched.rerender({ ...tour, restView: 'chart' })
      expect(untouched.result.current.resultsMode).toBe('chart')
      untouched.rerender(HOUR)
      expect(untouched.result.current.resultsMode).toBe('table')

      const pressed = layoutOf(HOUR)
      act(() => pressed.result.current.chooseResultsMode('both'))
      pressed.rerender({ ...tour, restView: 'chart' })
      pressed.rerender(HOUR)
      expect(pressed.result.current.resultsMode).toBe('chart')
    })
  })

  // A searched place is framed for the sheet it is about to open (#696): the
  // padding before the sheet opens is the one the camera takes once it has.
  it('knows the resting lift of a sheet that is not open yet', () => {
    setDesktopQuery(false)
    const closed: ResultsLayoutInputs = { ...DESKTOP, isDesktop: false, showTable: false }
    const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
      initialProps: closed,
    })
    expect(result.current.cameraPadBottomPx).toBe(0)
    const coming = result.current.sheetPadBottomPx
    expect(coming).toBeGreaterThan(0)
    rerender({ ...closed, showTable: true })
    expect(result.current.cameraPadBottomPx).toBe(coming)
    // The table alone, which is what a pending-only sheet holds to: a
    // stored Split would otherwise have padded for two panels.
    const both = renderHook(() => useResultsLayout({ ...closed, modeChosen: 'both' }))
    expect(both.result.current.sheetPadBottomPx).toBe(coming)
  })

  it('pads for no sheet on a desktop', () => {
    expect(renderHook(() => useResultsLayout({ ...DESKTOP, showTable: false })).result.current.sheetPadBottomPx).toBe(0)
  })

  // MapView is memoized, and the camera padding is one of its props.
  it('keeps the camera padding and its callbacks stable across a render that changes nothing', () => {
    const { result, rerender } = renderHook(() =>
      useResultsLayout({ ...DESKTOP, isDesktop: false }),
    )
    const before = result.current
    rerender()
    expect(result.current.cameraPadBottomPx).toBe(before.cameraPadBottomPx)
    expect(result.current.cameraPadBottomPx).toBeGreaterThan(0)
    expect(result.current.chooseResultsMode).toBe(before.chooseResultsMode)
    expect(result.current.toggleCollapsed).toBe(before.toggleCollapsed)
  })

  // The sheet's MEASURED height is what the map's bottom chrome rides on a
  // phone. The measurement runs after every render on purpose (no deps), so a
  // height that changes without any input changing is still caught.
  it('lifts the map chrome by the measured sheet on a phone, after every render', () => {
    setDesktopQuery(false)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    let height = 321
    const sheet = document.createElement('div')
    sheet.getBoundingClientRect = () => ({ height }) as DOMRect
    const phone = { ...DESKTOP, isDesktop: false }
    const { result, rerender } = renderHook(() => useResultsLayout(phone))
    act(() => {
      result.current.sheetRef.current = sheet
    })
    rerender()
    expect(result.current.sheetLiftPx).toBe(321)
    expect(result.current.mapCornerLift).toBe(321)
    height = 400
    rerender()
    expect(result.current.sheetLiftPx).toBe(400)
  })

  // The docked bar's MEASURED height is what the map's floor counts on a desk:
  // a bar of two lines or three, as it was beside the docked panel at 1024,
  // rather than the one the estimate counts, has the panels give up the
  // difference rather than the map (#714).
  it('keeps a desk map its floor under a bar taller than one line', () => {
    setViewport(768)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    const BAR = 85
    const bar = document.createElement('div')
    bar.getBoundingClientRect = () => ({ height: BAR }) as DOMRect
    const { result, rerender } = renderHook(() => useResultsLayout({ ...DESKTOP, modeChosen: 'both', response: {} }))
    const panels = () => result.current.chartPanelPx + result.current.tablePanelPx
    const estimated = panels()
    act(() => {
      result.current.barRef.current = bar
    })
    rerender()
    expect(panels()).toBe(estimated - (BAR - RESULTS_BAR_PX))
    // What is left is the map's whole reserve: rows, legend stack and band.
    expect(768 - BAR - 2 * 8 - panels()).toBe(dockedMapFloorPx(0) - RESULTS_BAR_PX)
  })

  // Each view at a desk has a height of its own (record 0465), and they all
  // open at one (record 0480): a press goes to the height its view was left
  // at, and slides the results there where that is another.
  describe("a desk's press on the segment", () => {
    const desk = { ...DESKTOP, modeChosen: 'both' as const, response: {} }
    type Hook = { current: ReturnType<typeof useResultsLayout> }
    const heights = (result: Hook) => [result.current.chartPanelPx, result.current.tablePanelPx]
    const press = (result: Hook, mode: 'table' | 'chart' | 'both') => act(() => result.current.chooseResultsMode(mode))
    const drag = (result: Hook, grip: 'chartGrip' | 'tableGrip', up: number) => {
      act(() => result.current[grip].onDragStart())
      act(() => result.current[grip].onDrag(up))
      act(() => result.current[grip].onDragEnd())
    }

    it('opens every view at the height Split has', () => {
      const { result } = renderHook(() => useResultsLayout(desk))
      expect(heights(result)).toEqual([220, 220])
      expect(ALONE_HEIGHT_PX).toBe(220 + 8 + 220)
      press(result, 'table')
      expect(heights(result)).toEqual([0, ALONE_HEIGHT_PX])
      press(result, 'chart')
      expect(heights(result)).toEqual([ALONE_HEIGHT_PX, 0])
      press(result, 'both')
      expect(heights(result)).toEqual([220, 220])
    })

    it('gives each view back the height it was left at, and no other view takes it', () => {
      const { result } = renderHook(() => useResultsLayout(desk))
      // The divider, then each view's own grip.
      drag(result, 'tableGrip', 40)
      expect(heights(result)).toEqual([180, 260])
      press(result, 'table')
      expect(heights(result)).toEqual([0, ALONE_HEIGHT_PX])
      drag(result, 'tableGrip', 100)
      press(result, 'chart')
      expect(heights(result)).toEqual([ALONE_HEIGHT_PX, 0])
      drag(result, 'chartGrip', 60)
      press(result, 'both')
      expect(heights(result)).toEqual([180, 260])
      press(result, 'table')
      expect(heights(result)).toEqual([0, ALONE_HEIGHT_PX + 100])
      press(result, 'chart')
      expect(heights(result)).toEqual([ALONE_HEIGHT_PX + 60, 0])
      // A double press puts back the view it is on.
      act(() => result.current.chartGrip.onReset())
      expect(heights(result)).toEqual([ALONE_HEIGHT_PX, 0])
      press(result, 'both')
      expect(heights(result)).toEqual([180, 260])
    })

    // One height for the two, so a press between them moves nothing, and the
    // chart is never drawn shorter than Split draws it, whatever its legend.
    it.each([[0], [39], [71]])('opens Table and Chart at one height with a legend of %ipx', (legendPx) => {
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: desk,
      })
      press(result, 'table')
      const tablePx = result.current.tablePanelPx
      press(result, 'chart')
      const strip = document.createElement('div')
      strip.getBoundingClientRect = () => ({ height: legendPx }) as DOMRect
      act(() => {
        result.current.legendRef.current = strip
      })
      rerender(desk)
      expect(result.current.chartPanelPx + legendPx).toBe(tablePx)
      expect(result.current.chartPanelPx).toBeGreaterThanOrEqual(220)
      // A drag moves the chart by the drag, the legend still counted.
      const before = result.current.chartPanelPx
      drag(result, 'chartGrip', 50)
      expect(result.current.chartPanelPx).toBe(before + 50)
      act(() => result.current.raiseChart(10))
      expect(result.current.chartPanelPx).toBe(before + 60)
      act(() => result.current.chartGrip.onReset())
      expect(result.current.chartPanelPx).toBe(before)
    })

    // The divider's double press undoes its drag (TJ, 2026-12-18; record
    // 0466), and after the map's grip has moved the results it still leaves
    // their top where it stands.
    it.each([[-100], [100]])("undoes a divider dragged %ipx with a double press, holding the results' height", (up) => {
      const { result } = renderHook(() => useResultsLayout(desk))
      drag(result, 'tableGrip', up)
      expect(heights(result)).toEqual([220 - up, 220 + up])
      act(() => result.current.tableGrip.onReset())
      expect(heights(result)).toEqual([220, 220])
      drag(result, 'chartGrip', 60)
      drag(result, 'tableGrip', up)
      act(() => result.current.tableGrip.onReset())
      expect(heights(result)).toEqual([280, 220])
    })

    // Results too short for the table's own height give it what the chart's
    // floor leaves.
    it('stops a double press on the divider at the chart floor', () => {
      const { result } = renderHook(() => useResultsLayout(desk))
      drag(result, 'tableGrip', -100)
      drag(result, 'chartGrip', -200)
      expect(heights(result)).toEqual([120, 120])
      act(() => result.current.tableGrip.onReset())
      expect(heights(result)).toEqual([120, 120])
    })

    it("raises the chart of the view on screen alone", () => {
      const { result } = renderHook(() => useResultsLayout(desk))
      press(result, 'chart')
      act(() => result.current.raiseChart(60))
      expect(heights(result)).toEqual([ALONE_HEIGHT_PX + 60, 0])
      press(result, 'both')
      expect(heights(result)).toEqual([220, 220])
    })

    // A Current report opens on the table at its opening height (record
    // 0464), which a press on Split grows and a press on Table gives back.
    it('opens the table of a report of one hour as tall as Split, and Split at its own pair', () => {
      const { result } = renderHook(() =>
        useResultsLayout({ ...DESKTOP, response: {}, oneHour: true, analysisSeq: 1 }),
      )
      expect(heights(result)).toEqual([0, ALONE_HEIGHT_PX])
      press(result, 'both')
      expect(heights(result)).toEqual([220, 220])
      press(result, 'table')
      expect(heights(result)).toEqual([0, ALONE_HEIGHT_PX])
    })

    it('moves the results to the height a press leaves them at, and only for a press', () => {
      vi.useFakeTimers()
      try {
        const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
          initialProps: { ...DESKTOP, response: null as unknown },
        })
        // The first report widens to Split by itself, at the opening heights,
        // and holds nothing.
        rerender({ ...DESKTOP, response: {}, analysisSeq: 1 })
        expect(result.current.resultsMode).toBe('both')
        expect([result.current.chartPanelPx, result.current.tablePanelPx]).toEqual([220, 220])
        expect(result.current.roomHoldPx).toBeNull()
        // The height the results stand at when the press comes.
        const sheet = document.createElement('div')
        sheet.getBoundingClientRect = () => ({ height: 492 }) as DOMRect
        act(() => {
          result.current.sheetRef.current = sheet
        })
        // A Split sized 60px taller is left for Chart's own height, which the
        // results slide to from where they stood.
        drag(result, 'chartGrip', 60)
        act(() => result.current.chooseResultsMode('chart'))
        expect(sheet.style.height).toBe('492px')
        expect(result.current.roomHoldPx).toBe(492 - 60)
        // Its legend, measured after, comes out of the chart and moves nothing.
        const strip = document.createElement('div')
        strip.getBoundingClientRect = () => ({ height: 40 }) as DOMRect
        act(() => {
          result.current.legendRef.current = strip
        })
        rerender({ ...DESKTOP, response: {}, analysisSeq: 1 })
        expect(result.current.roomHoldPx).toBe(492 - 60)
        act(() => vi.advanceTimersByTime(ROOM_HOLD_MS))
        expect(result.current.roomHoldPx).toBeNull()
        act(() => result.current.chooseResultsMode('both'))
        expect(result.current.roomHoldPx).not.toBeNull()
        // The chevron lets go at once.
        act(() => result.current.toggleCollapsed())
        expect(result.current.roomHoldPx).toBeNull()
      } finally {
        vi.useRealTimers()
      }
    })

    // The results stand taller than a shorter view until they have come down to
    // it, which a table at its own height would leave empty (#956).
    it('draws the table over the whole room a press is leaving until the results have come down', () => {
      vi.useFakeTimers()
      try {
        const { result } = renderHook(() => useResultsLayout({ ...desk, modeChosen: 'table' }))
        drag(result, 'tableGrip', -150)
        const sheet = document.createElement('div')
        sheet.getBoundingClientRect = () => ({ height: 492 }) as DOMRect
        act(() => {
          result.current.sheetRef.current = sheet
        })
        const settle = () => act(() => vi.advanceTimersByTime(ROOM_HOLD_MS))
        for (const taller of ['summary', 'both'] as const) {
          act(() => result.current.chooseResultsMode(taller))
          expect(result.current.tableBodyPx, taller).toBe(result.current.tablePanelPx)
          settle()
          act(() => result.current.chooseResultsMode('table'))
          expect(result.current.tablePanelPx, taller).toBe(ALONE_HEIGHT_PX - 150)
          expect(result.current.tableBodyPx, taller).toBe(ALONE_HEIGHT_PX)
          settle()
          expect(result.current.tableBodyPx, taller).toBe(ALONE_HEIGHT_PX - 150)
        }
      } finally {
        vi.useRealTimers()
      }
    })

    // Every view opens at one height (record 0480), so a press has nowhere to
    // slide and no end to wait for until a reader has sized one.
    it('slides nowhere between views left at one height, and to one that was sized', () => {
      const { result } = renderHook(() => useResultsLayout({ ...desk, modeChosen: 'table' }))
      const sheet = document.createElement('div')
      sheet.getBoundingClientRect = () => ({ height: 335 }) as DOMRect
      act(() => {
        result.current.sheetRef.current = sheet
      })
      for (const mode of ['chart', 'summary', 'both', 'table'] as const) {
        act(() => result.current.chooseResultsMode(mode))
        expect(result.current.roomHoldPx, mode).toBeNull()
        expect(sheet.style.height, mode).toBe('')
      }
      drag(result, 'tableGrip', -100)
      act(() => result.current.chooseResultsMode('summary'))
      expect(result.current.roomHoldPx).toBe(335 + 100)
    })

    it('slides nowhere for a reader who asked for less motion', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }))
      const { result } = renderHook(() => useResultsLayout({ ...desk, modeChosen: 'table' }))
      drag(result, 'tableGrip', -100)
      const sheet = document.createElement('div')
      sheet.getBoundingClientRect = () => ({ height: 335 }) as DOMRect
      act(() => {
        result.current.sheetRef.current = sheet
      })
      act(() => result.current.chooseResultsMode('both'))
      expect([result.current.resultsMode, result.current.roomHoldPx]).toEqual(['both', null])
    })

    it("lets go of the height at the slide's own end", () => {
      const { result } = renderHook(() => useResultsLayout({ ...desk, modeChosen: 'table' }))
      drag(result, 'tableGrip', -100)
      const sheet = document.createElement('div')
      sheet.getBoundingClientRect = () => ({ height: 335 }) as DOMRect
      act(() => {
        result.current.sheetRef.current = sheet
      })
      act(() => result.current.chooseResultsMode('both'))
      const end = (target: Element, propertyName: string) =>
        act(() => result.current.onSlid({ target, currentTarget: sheet, propertyName } as unknown as TransitionEvent<HTMLElement>))
      end(sheet, 'opacity')
      end(document.createElement('div'), 'height')
      expect(result.current.roomHoldPx).not.toBeNull()
      end(sheet, 'height')
      expect(result.current.roomHoldPx).toBeNull()
    })

    // The panes slide for the chevron and for a report's own chart, and stand
    // at once for a press (record 0479).
    it('changes the panes at once for a press, and not for anything else', () => {
      const { result, rerender } = renderHook((inputs: ResultsLayoutInputs) => useResultsLayout(inputs), {
        initialProps: { ...DESKTOP, response: null as unknown },
      })
      rerender({ ...DESKTOP, response: {}, analysisSeq: 1 })
      expect([result.current.resultsMode, result.current.panesStill]).toEqual(['both', false])
      act(() => result.current.chooseResultsMode('chart'))
      expect(result.current.panesStill).toBe(true)
      act(() => result.current.toggleCollapsed())
      expect(result.current.panesStill).toBe(false)
      act(() => result.current.toggleCollapsed())
      expect(result.current.panesStill).toBe(false)
      act(() => result.current.chooseResultsMode('table'))
      expect(result.current.panesStill).toBe(true)
    })

    it('keeps the heights through a press while the results are folded', () => {
      const { result } = renderHook(() => useResultsLayout(desk))
      act(() => result.current.toggleCollapsed())
      act(() => result.current.chooseResultsMode('table'))
      act(() => result.current.toggleCollapsed())
      expect(result.current.tablePanelPx).toBe(ALONE_HEIGHT_PX)
    })

    it('leaves a phone to size its own panes', () => {
      setDesktopQuery(false)
      const phone = { ...desk, isDesktop: false }
      const { result } = renderHook(() => useResultsLayout(phone))
      act(() => result.current.chooseResultsMode('table'))
      const fresh = renderHook(() => useResultsLayout({ ...phone, modeChosen: 'table' }))
      expect(result.current.tablePanelPx).toBe(fresh.result.current.tablePanelPx)
      expect(result.current.roomHoldPx).toBeNull()
    })
  })

  // A phone's home indicator band (record 0145): the foot stands on it with
  // no sheet, the sheet's padding is the band's, and the panels give the band
  // up rather than the map. A desk takes none of it.
  it('stands a phone on the home indicator band and gives the panels the rest', () => {
    setDesktopQuery(false)
    setViewport(844)
    const closed: ResultsLayoutInputs = { ...DESKTOP, isDesktop: false, showTable: false }
    const bare = renderHook(() => useResultsLayout(closed)).result.current
    const banded = renderHook(() => useResultsLayout({ ...closed, safeBottomPx: 34 })).result.current
    expect(bare.sheetLiftPx).toBe(0)
    expect(banded.sheetLiftPx).toBe(34)
    // The sheet it is about to open rests the band higher, with the same panels
    // less the band. 844px leaves the resting lift short of its clamp, so the
    // whole band shows.
    expect(banded.sheetPadBottomPx).toBe(bare.sheetPadBottomPx + 34)
    const desk = renderHook(() => useResultsLayout({ ...DESKTOP, showTable: false, safeBottomPx: 34 })).result.current
    expect(desk.sheetLiftPx).toBe(0)
  })

  // A phone's row tap lowers the sheet to its bar (record 0143).
  it('collapses on request and keeps the callback still', () => {
    const { result, rerender } = renderHook(() => useResultsLayout({ ...DESKTOP, isDesktop: false }))
    const collapse = result.current.collapse
    act(() => collapse())
    rerender()
    expect(result.current.resultsCollapsed).toBe(true)
    expect(result.current.collapse).toBe(collapse)
  })

  // The desk's first report (record 0491): with no view ever pressed, the
  // pending rows stand in the table alone, as tall as Split, and the report
  // widens it to Split. The chart opens inside results that keep their
  // height, over a table whose body keeps its own until the pane has opened,
  // so the results' top edge and the map hold still.
  describe("a first report's chart at a desk", () => {
    function pending(over: Partial<ResultsLayoutInputs> = {}) {
      const inputs = { ...DESKTOP, ...over }
      const hook = renderHook((props: ResultsLayoutInputs) => useResultsLayout(props), { initialProps: inputs })
      const sheet = document.createElement('div')
      sheet.getBoundingClientRect = () => ({ height: 492 }) as DOMRect
      act(() => {
        hook.result.current.sheetRef.current = sheet
      })
      return { ...hook, inputs, sheet }
    }
    const end = (result: { current: ReturnType<typeof useResultsLayout> }, propertyName: string) =>
      act(() =>
        result.current.onSlid({
          target: document.createElement('div'),
          currentTarget: document.createElement('div'),
          propertyName,
        } as unknown as TransitionEvent<HTMLElement>),
      )

    it('opens inside results that keep their height, and lets go when the pane has opened', () => {
      const { result, rerender, inputs } = pending()
      expect(result.current.tablePanelPx).toBe(ALONE_HEIGHT_PX)
      rerender({ ...inputs, response: {}, analysisSeq: 1 })
      expect(result.current.resultsMode).toBe('both')
      expect(result.current.opensInside).toBe(true)
      // The results wear the height they stood at, and the table's body its own.
      expect(result.current.roomHoldPx).toBe(492)
      expect(result.current.tableBodyPx).toBe(ALONE_HEIGHT_PX)
      expect([result.current.chartPanelPx, result.current.tablePanelPx]).toEqual([220, 220])
      // Not a press: the pane moves, and nothing is saved.
      expect(result.current.panesStill).toBe(false)
      expect(readViewPrefs().modeChosen).toBeNull()
      // Another property's end is not the pane's.
      end(result, 'height')
      expect(result.current.opensInside).toBe(true)
      end(result, 'grid-template-rows')
      expect(result.current.opensInside).toBe(false)
      expect(result.current.roomHoldPx).toBeNull()
      expect(result.current.tableBodyPx).toBe(220)
    })

    it('lets go by itself when the end never comes', () => {
      vi.useFakeTimers()
      try {
        const { result, rerender, inputs } = pending()
        rerender({ ...inputs, response: {}, analysisSeq: 1 })
        expect(result.current.opensInside).toBe(true)
        act(() => vi.advanceTimersByTime(3 * 300))
        expect(result.current.opensInside).toBe(false)
        expect(result.current.tableBodyPx).toBe(220)
      } finally {
        vi.useRealTimers()
      }
    })

    it('gives way to a press on a view', () => {
      const { result, rerender, inputs } = pending()
      rerender({ ...inputs, response: {}, analysisSeq: 1 })
      expect(result.current.opensInside).toBe(true)
      act(() => result.current.chooseResultsMode('table'))
      expect(result.current.opensInside).toBe(false)
      act(() => result.current.chooseResultsMode('both'))
      expect(result.current.opensInside).toBe(false)
    })

    // Where Split is not as tall as the table stood, the results change
    // height, and the pane opens as it always has, with the map held.
    it('leaves a table the reader sized to open as before', () => {
      const { result, rerender, inputs } = pending()
      act(() => result.current.tableGrip.onDragStart())
      act(() => result.current.tableGrip.onDrag(-60))
      act(() => result.current.tableGrip.onDragEnd())
      expect(result.current.tablePanelPx).toBe(ALONE_HEIGHT_PX - 60)
      rerender({ ...inputs, response: {}, analysisSeq: 1 })
      expect(result.current.resultsMode).toBe('both')
      expect(result.current.opensInside).toBe(false)
      expect(result.current.roomHoldPx).toBeNull()
    })

    it.each([
      ['a reader who asked for less motion', () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }))],
      ['results folded to their bar', () => undefined],
    ])('holds nothing for %s', (name, arrange) => {
      arrange()
      const { result, rerender, inputs } = pending()
      if (name.startsWith('results')) act(() => result.current.toggleCollapsed())
      rerender({ ...inputs, response: {}, analysisSeq: 1 })
      expect(result.current.resultsMode).toBe('both')
      expect(result.current.opensInside).toBe(false)
      expect(result.current.roomHoldPx).toBeNull()
    })

    // A report of one hour widens nothing, and the window after it does.
    it('opens inside for the first report with a line to chart', () => {
      const { result, rerender, inputs } = pending()
      rerender({ ...inputs, response: {}, oneHour: true, analysisSeq: 1 })
      expect(result.current.resultsMode).toBe('table')
      expect(result.current.opensInside).toBe(false)
      rerender({ ...inputs, response: {}, analysisSeq: 2 })
      expect(result.current.resultsMode).toBe('both')
      expect(result.current.opensInside).toBe(true)
    })
  })
})
