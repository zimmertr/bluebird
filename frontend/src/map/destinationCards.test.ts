import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// MapLibre's Popup needs a DOM. This one records what it says, keeps the one
// button a card arms and the chevrons it arms, counts each arming of its
// grid's heads, and fires `close` when removed, as MapLibre's does. Hoisted,
// because `vi.mock` runs before the imports.
type FoldButton = { key: string; press: () => void; focused: boolean }
// The resize handle a write draws, which records the listeners a card arms
// on it and the pointer it captures, so a test can drag it.
type Handle = {
  listeners: Record<string, ((e: unknown) => void)[]>
  captured: number[]
  fire: (type: string, e: Record<string, unknown>) => void
}
const { popups, outlines, look } = vi.hoisted(() => ({
  popups: [] as {
    html: string
    removed: boolean
    attrs: Record<string, string>
    press: () => void
    // The score's info button, when the markup last set has one (record 0366).
    info?: { press: () => void }
    // Each section's chevron in the markup last set, rebuilt by every
    // setHTML as MapLibre's are.
    folds: FoldButton[]
    // Each setHTML, with whether MapLibre would have moved focus for it.
    sets: { html: string; focus: unknown }[]
    gridArms: number
    body: { scrollTop: number; offsetHeight: number; style: Record<string, string>; classList: { add: () => void; remove: () => void } }
    content: { style: Record<string, string>; classList: { add: () => void } }
    maxWidth?: string
    handle: Handle | null
  }[],
  outlines: {
    held: null as import('../utils/usStates').UsStates | null,
    load: null as null | ((states: import('../utils/usStates').UsStates) => void),
    calls: 0,
  },
  // How tall and how wide a card stands for its markup, for a test whose
  // sections change its size; 200 by 280 whatever it holds otherwise.
  look: { height: null as null | ((html: string) => number), width: null as null | ((html: string) => number) },
}))
vi.mock('../utils/usStatesLoad', () => ({
  usStatesNow: () => outlines.held,
  loadUsStates: () => {
    outlines.calls++
    return new Promise((resolve) => {
      outlines.load = (states) => {
        outlines.held = states
        resolve(states)
      }
    })
  },
}))
vi.mock('maplibre-gl', () => ({
  Popup: class {
    state: (typeof popups)[number]
    closers: (() => void)[] = []
    options: Record<string, unknown>
    lngLat: unknown = undefined
    constructor(options: Record<string, unknown>) {
      this.options = { ...options }
      this.state = {
        html: '',
        removed: false,
        attrs: {},
        press: () => {},
        folds: [],
        sets: [],
        gridArms: 0,
        body: { scrollTop: 0, offsetHeight: 150, style: {}, classList: { add: () => {}, remove: () => {} } },
        content: { style: {}, classList: { add: () => {} } },
        handle: null,
      }
      popups.push(this.state)
    }
    setLngLat(at: unknown) {
      this.lngLat = at
      return this
    }
    getLngLat() {
      return this.lngLat
    }
    setHTML(html: string) {
      this.state.html = html
      this.state.sets.push({ html, focus: this.options.focusAfterOpen ?? true })
      this.state.body.scrollTop = 0
      this.state.folds = [...html.matchAll(/data-card-fold="([^"]+)"/g)].map((m) => ({
        key: m[1],
        press: () => {},
        focused: false,
      }))
      const handle: Handle = {
        listeners: {},
        captured: [],
        fire: (type, e) => {
          const event = { button: 0, preventDefault: () => {}, stopPropagation: () => {}, ...e }
          for (const fn of [...(handle.listeners[type] ?? [])]) fn(event)
        },
      }
      this.state.handle = html.includes('data-card-resize') ? handle : null
      return this
    }
    setMaxWidth(maxWidth: string) {
      this.state.maxWidth = maxWidth
      return this
    }
    addTo() {
      return this
    }
    isOpen() {
      return !this.state.removed
    }
    on(_type: string, fn: () => void) {
      this.closers.push(fn)
      return this
    }
    remove() {
      this.state.removed = true
      for (const fn of this.closers) fn()
    }
    getElement() {
      return {
        offsetWidth: look.width?.(this.state.html) ?? 280,
        offsetHeight: look.height?.(this.state.html) ?? 200,
        setAttribute: (k: string, v: string) => (this.state.attrs[k] = v),
        querySelector: (selector: string) => {
          if (selector === '.maplibregl-popup-content') return this.state.content
          if (selector.includes('data-popup-body')) return this.state.body
          if (selector.includes('data-card-resize')) {
            const handle = this.state.handle
            return handle
              ? {
                  addEventListener: (type: string, fn: (e: unknown) => void) =>
                    (handle.listeners[type] = [...(handle.listeners[type] ?? []), fn]),
                  removeEventListener: (type: string, fn: (e: unknown) => void) =>
                    (handle.listeners[type] = (handle.listeners[type] ?? []).filter((f) => f !== fn)),
                  setPointerCapture: (id: number) => handle.captured.push(id),
                }
              : null
          }
          if (selector.includes('data-score-info')) {
            if (!this.state.html.includes('data-score-info')) return null
            const info = { press: () => {}, addEventListener: (_type: string, fn: () => void) => (info.press = fn) }
            this.state.info = info
            return info
          }
          // One chevron, by the key in its selector, for the focus a fold keeps.
          if (selector.includes('data-card-fold')) {
            const button = this.state.folds.find((b) => selector.includes(`"${b.key}"`))
            return button ? { focus: () => (button.focused = true) } : null
          }
          return { addEventListener: (_type: string, fn: () => void) => (this.state.press = fn) }
        },
        // The chevrons' selector, or the grid's heads' (`th[...]`), which
        // `gridHeads.ts` arms.
        querySelectorAll: (selector: string) => {
          if (selector.includes('data-card-fold')) {
            return this.state.folds.map((b) => ({
              getAttribute: () => b.key,
              addEventListener: (_type: string, fn: () => void) => (b.press = fn),
            }))
          }
          this.state.gridArms++
          return []
        },
      }
    }
  },
}))

import { mountDestinationCards } from './destinationCards'
import { createGridHeads } from './gridHeads'
import type { GroundReadings } from './groundReadings'
import { createMapController } from './controller'
import { mountTestPopups } from '../testSupport/mapPopups'
import { markupText } from '../testSupport/markupText'
import { shownMarkup } from '../testSupport/shownMarkup'
import { mapInputs, resultRow } from '../testSupport/fixtures'
import { stubMap } from '../testSupport/stubMap'
import { AGGREGATE } from '../metrics'
import { CARD_ACTION } from '../styles'
import { displayedColumns } from '../utils/tableColumns'
import { type CardView, destinationPopupHtml, spotPlace } from '../utils/destinationCard'
import type { SpotMarkers } from './spotMarkers'
import { type BasemapPoi, poiToPlace } from '../utils/basemapPoi'
import { type PendingDestination, pendingAsResult } from '../utils/customList'
import type { Place } from '../utils/geocode'
import type { GroundState } from '../utils/popup/groundFact'
import type { MapPoint, PointReading, PointSection } from '../utils/pointReadout'
import stateOutlines from '../utils/usStateOutlines.json'
import { decodeUsStates, type UsStateOutlines } from '../utils/usStates'

const MAP_ZOOM = 13
const ADAMS = resultRow({ name: 'Mount Adams', latitude: 46.2, longitude: -121.5 })
const RAINIER = resultRow({ name: 'Mount Rainier', latitude: 46.85, longitude: -121.76 })
const PEAK: BasemapPoi = { name: 'Mount Rainier', kind: 'volcano', lat: 46.8529, lon: -121.7604, elevationFt: 14410 }
const MUIR: PendingDestination = { name: 'Camp Muir', latitude: 46.83545, longitude: -121.73231, source: 'csv' }
const SPOT = { kind: 'spot', lat: 48.790123, lon: -121.832114 } as const

beforeEach(() => {
  popups.length = 0
  outlines.held = null
  outlines.load = null
  outlines.calls = 0
  look.height = null
  look.width = null
})
afterEach(() => {
  vi.restoreAllMocks()
})

function fakeGround() {
  let state: GroundState = { kind: 'pending' }
  const redraws: (() => void)[] = []
  const ground: GroundReadings = { at: () => state, onRead: (redraw) => redraws.push(redraw) }
  const land = (next: GroundState) => {
    state = next
    for (const redraw of redraws) redraw()
  }
  return { ground, land, at: () => state }
}

function setup({
  searchedPlaces = [] as Place[],
  ground = undefined as GroundReadings | undefined,
  moving = undefined as (() => boolean) | undefined,
  spots = undefined as SpotMarkers | undefined,
} = {}) {
  const stub = stubMap({ canvasWidth: 1280, canvasHeight: 900, zoom: MAP_ZOOM, moving })
  const inputs = mapInputs({
    results: [ADAMS, RAINIER],
    searchedPlaces,
    onAddPoi: vi.fn(),
    onRemovePoi: vi.fn(),
    onRemoveResult: vi.fn(),
  })
  const controller = createMapController(inputs)
  const { popups: board } = mountTestPopups(stub, controller)
  const gridHeads = createGridHeads(controller)
  const cards = mountDestinationCards(stub.map, { controller, popups: board, gridHeads, ground, spots })
  // What the map would draw for a subject now, for a test to compare against.
  const rankedHtml = (row: typeof ADAMS, rank: number | string, over: CardView = {}) =>
    destinationPopupHtml(
      { kind: 'ranked', row, rank },
      {
        mapZoom: MAP_ZOOM,
        usStates: null,
        ground: ground?.at(row.latitude, row.longitude),
        added: false,
        sections: [],
        folds: new Map(),
        columns: controller.inputs.popupColumns,
        modelId: controller.inputs.modelId,
        times: controller.inputs.times,
        modelFallbackLabel: null,
        rankedBy: controller.inputs.sortBy,
        pointSample: false,
        compact: false,
        widths: {},
        removable: true,
        analyzedAtMs: controller.inputs.analyzedAtMs,
        ...over,
      },
    )
  return { stub, inputs, controller, board, cards, rankedHtml }
}

describe('mountDestinationCards', () => {
  it("opens a ranked row's card, marked for the tutorial, and answers its remove with the row's", () => {
    const { cards, inputs, rankedHtml } = setup()
    const opened = cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [RAINIER.longitude, RAINIER.latitude])
    expect(popups).toHaveLength(1)
    expect(popups[0].html).toBe(rankedHtml(RAINIER, 2))
    expect(popups[0].attrs).toEqual({ 'data-tour': 'marker' })
    expect(popups[0].gridArms).toBe(1)
    expect(opened).toMatchObject({ dx: 0, dy: 0 })
    popups[0].press()
    expect(inputs.onRemoveResult).toHaveBeenCalledWith(RAINIER)
    expect(popups[0].removed).toBe(true)
  })

  // The score heading's (i) asks the app for its popup, handing it the button
  // it stands under (record 0366), and leaves the remove alone.
  it("answers a scored card's info button with the button", () => {
    const { cards, inputs, controller } = setup()
    const onScoreInfo = vi.fn()
    controller.update({ ...controller.inputs, onScoreInfo })
    const scored = { ...RAINIER, score: 46, score_lost: { visibility: 28, wind: 21, temperature: 5, precipitation: 0, air: null } }
    cards.open({ kind: 'ranked', row: scored, rank: 1 }, [RAINIER.longitude, RAINIER.latitude])
    popups[0].info!.press()
    expect(onScoreInfo).toHaveBeenCalledWith(popups[0].info)
    expect(inputs.onRemoveResult).not.toHaveBeenCalled()
    popups[0].press()
    expect(inputs.onRemoveResult).toHaveBeenCalledWith(scored)
  })

  // The pending row's ×, whatever named the destination (TJ, 2026-11-03).
  it("opens a pending destination's card, whose remove is the row's removal", () => {
    const { cards, inputs } = setup()
    cards.open({ kind: 'pending', pending: MUIR }, [MUIR.longitude, MUIR.latitude])
    expect(popups[0].html).toBe(
      destinationPopupHtml({ kind: 'pending', pending: MUIR }, { mapZoom: MAP_ZOOM, usStates: null, added: false }),
    )
    expect(popups[0].attrs).toEqual({})
    expect(popups[0].gridArms).toBe(0)
    popups[0].press()
    expect(inputs.onRemoveResult).toHaveBeenCalledWith(pendingAsResult(MUIR))
    expect(inputs.onRemovePoi).not.toHaveBeenCalled()
    expect(popups[0].removed).toBe(true)
  })

  it('offers to add a clicked label, and then to take it back out, flipping on the press', () => {
    const { cards, inputs } = setup()
    const labelHtml = (added: boolean) =>
      destinationPopupHtml({ kind: 'label', poi: PEAK }, { mapZoom: MAP_ZOOM, usStates: null, added })
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat])
    expect(popups[0].html).toBe(labelHtml(false))
    popups[0].press()
    expect(inputs.onAddPoi).toHaveBeenCalledWith(poiToPlace(PEAK))
    expect(popups[0].html).toBe(labelHtml(true))
    // A press, so focus goes where MapLibre puts it.
    expect(popups[0].sets[1].focus).toBe(true)
    popups[0].press()
    expect(inputs.onRemovePoi).toHaveBeenCalledWith(PEAK.lat, PEAK.lon)
    expect(popups[0].html).toBe(labelHtml(false))
    expect(popups[0].removed).toBe(false)
  })

  it('knows a label the session already holds', () => {
    const { cards } = setup({ searchedPlaces: [poiToPlace(PEAK)] })
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat])
    expect(popups[0].html).toContain('Remove from analysis')
  })

  // A click on bare map (#832): the spot registers as a pasted coordinate
  // does, at the five decimals its title shows, and is known again by them.
  it('opens a spot, registers it as a coordinate, and knows it again', () => {
    const { cards, inputs } = setup()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    expect(popups[0].html).toContain('48.79012, -121.83211')
    expect(popups[0].html).toContain('Add to analysis')
    popups[0].press()
    expect(inputs.onAddPoi).toHaveBeenCalledWith(spotPlace(SPOT.lat, SPOT.lon))
    expect(popups[0].html).toContain('Remove from analysis')

    const again = setup({ searchedPlaces: [spotPlace(SPOT.lat, SPOT.lon)] })
    again.cards.open(SPOT, [SPOT.lon, SPOT.lat])
    expect(popups[1].html).toContain('Remove from analysis')
    popups[1].press()
    expect(again.inputs.onRemovePoi).toHaveBeenCalledWith(48.79012, -121.83211)
  })

  // The card's arrow pointed at bare map (record 0358): an open spot stands
  // on a marker until the reader adds it, when its pending dot takes over, and
  // the marker leaves with the card.
  it("stands a spot's card on a marker until it is added or closed", () => {
    const spots = { set: vi.fn() }
    const { cards } = setup({ spots })
    const at = { lat: 48.79012, lon: -121.83211 }
    const opened = cards.open(SPOT, [SPOT.lon, SPOT.lat])
    expect(spots.set).toHaveBeenLastCalledWith([at])
    popups[0].press()
    expect(spots.set).toHaveBeenLastCalledWith([])
    popups[0].press()
    expect(spots.set).toHaveBeenLastCalledWith([at])
    opened.popup.remove()
    expect(spots.set).toHaveBeenLastCalledWith([])
  })

  it('stands no marker under a card that is not a spot', () => {
    const spots = { set: vi.fn() }
    const { cards } = setup({ spots })
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat])
    expect(spots.set).toHaveBeenLastCalledWith([])
  })

  // A spot's card carries no owner: what it holds is the layers' sections,
  // which leave it when their layer goes off rather than taking it down.
  it("leaves a spot's card open when a layer is switched off", () => {
    const { cards, board } = setup()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    board.closeAll('radar')
    expect(popups[0].removed).toBe(false)
    board.closeAll()
    expect(popups[0].removed).toBe(true)
  })

  it('puts each card on the board under its kind', () => {
    const { cards, board } = setup()
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    cards.open({ kind: 'pending', pending: MUIR }, [0, 0], { pan: false })
    cards.open({ kind: 'label', poi: PEAK }, [0, 0])
    board.closeAll('pending')
    expect(popups.map((p) => p.removed)).toEqual([false, true, false])
    board.closeAll('poi')
    expect(popups.map((p) => p.removed)).toEqual([false, true, true])
    board.closeAll('result')
    expect(popups.map((p) => p.removed)).toEqual([true, true, true])
  })

  it('says whether a ranked card stands open on a destination', () => {
    const { cards, board } = setup()
    const at = (row: typeof ADAMS) => ({ latitude: row.latitude, longitude: row.longitude })
    cards.open({ kind: 'pending', pending: { ...MUIR, latitude: RAINIER.latitude, longitude: RAINIER.longitude } }, [0, 0])
    expect(cards.hasOpenRanked(at(RAINIER))).toBe(false)
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    expect(cards.hasOpenRanked(at(RAINIER))).toBe(true)
    expect(cards.hasOpenRanked(at(ADAMS))).toBe(false)
    board.closeAll()
    expect(cards.hasOpenRanked(at(RAINIER))).toBe(false)
  })
})

// A redraw answers something the reader did elsewhere, so it keeps the cap,
// the scroll and the reader's focus, and arms the new nodes again.
describe('redrawing', () => {
  it('draws the ground on every card when its read lands, arming the grid again', () => {
    const { ground, land } = fakeGround()
    const { cards, rankedHtml } = setup({ ground })
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    cards.open({ kind: 'label', poi: PEAK }, [0, 0], { pan: false })
    cards.open(SPOT, [0, 0], { pan: false })
    const armed = popups[0].gridArms
    popups[0].body.scrollTop = 40
    land({ kind: 'read', reading: { elevationM: 4391, degrees: 12.3, aspect: 90 } })
    expect(popups[0].html).toBe(rankedHtml(RAINIER, 2))
    for (const p of popups) {
      expect(p.html).toContain('12°')
      expect(p.sets.map((s) => s.focus)).toEqual([true, false])
    }
    expect(popups[0].gridArms).toBe(armed + 1)
    expect(popups[0].body.scrollTop).toBe(40)
  })

  it('moves a ranked card onto its row again when the ranking changes', () => {
    const { cards, controller, rankedHtml } = setup()
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    controller.update({ ...controller.inputs, sortBy: 'wind_max_mph', results: [RAINIER, ADAMS] })
    cards.refresh()
    expect(popups[0].html).toBe(rankedHtml(RAINIER, 1))
    expect(popups[0].html).toContain('#1 Mount Rainier')
    // A row the presentation no longer shows keeps its numbers, unranked.
    controller.update({ ...controller.inputs, results: [ADAMS] })
    cards.refresh()
    expect(popups[0].removed).toBe(false)
    expect(popups[0].html).toBe(rankedHtml(RAINIER, ''))
  })

  // A comparison stands one row per model on a destination, so the card keeps
  // the model it was opened on rather than the first row at its coordinates.
  it('keeps the model a comparison card was opened on', () => {
    const a = { ...RAINIER, modelId: 'gfs_seamless', modelLabel: 'GFS' }
    const b = { ...RAINIER, modelId: 'ecmwf_ifs025', modelLabel: 'ECMWF', temp_max_f: 12.5 }
    const { cards, controller } = setup()
    controller.update({ ...controller.inputs, results: [a, b], popupColumns: displayedColumns(false, 'aqi_avg') })
    cards.open({ kind: 'ranked', row: b, rank: 2 }, [0, 0])
    controller.update({ ...controller.inputs, results: [{ ...b }, { ...a }], sortBy: 'temp_max_f' })
    cards.refresh()
    expect(popups[0].html).toContain('12.5')
    expect(popups[0].html).toContain('#1 ')
  })

  it('writes nothing when a card shows what it would show, and nothing once it is closed', () => {
    const { cards, controller, board } = setup()
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    cards.refresh()
    expect(popups[0].sets).toHaveLength(1)
    board.closeAll()
    controller.update({ ...controller.inputs, results: [RAINIER, ADAMS] })
    cards.refresh()
    expect(popups[0].sets).toHaveLength(1)
  })

  // A column a reader sizes on one card, every card then wears.
  it('redraws every card when a grid column is resized', () => {
    const stub = stubMap({ canvasWidth: 1280, canvasHeight: 900, zoom: MAP_ZOOM })
    const controller = createMapController(
      mapInputs({ results: [ADAMS, RAINIER], popupColumns: displayedColumns(false, 'aqi_avg'), onRemoveResult: vi.fn() }),
    )
    const { popups: board } = mountTestPopups(stub, controller)
    let widths: Record<string, number> = {}
    let resized = () => {}
    const cards = mountDestinationCards(stub.map, {
      controller,
      popups: board,
      gridHeads: { widths: () => widths, arm: () => {}, onResize: (fn) => (resized = fn) },
    })
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    widths = { [AGGREGATE.average]: 80 }
    resized()
    expect(popups[0].sets).toHaveLength(2)
    expect(popups[0].html).not.toBe(popups[0].sets[0].html)
  })

  // A crag's search names its state once the outlines are held (#734); a
  // card opened before they land is drawn again then, and a peak asks nothing.
  it("redraws an open crag's card with its state once the outlines land", async () => {
    const { cards } = setup()
    cards.open({ kind: 'label', poi: PEAK }, [0, 0])
    expect(outlines.calls).toBe(0)
    const crag: BasemapPoi = { name: 'Family Wall', kind: 'crag', lat: 47.48886, lon: -121.75024, osmId: 'way/1307110189' }
    cards.open({ kind: 'label', poi: crag }, [0, 0], { pan: false })
    expect(popups[1].html).toContain('search?q=Family%20Wall"')
    expect(outlines.calls).toBe(1)
    outlines.load!(decodeUsStates(stateOutlines as UsStateOutlines))
    await vi.waitFor(() => expect(popups[1].html).toContain('search?q=Family%20Wall%20Washington"'))
  })
})

// Every card asks every layer that is on for its section at the card's point
// (#832), and hears when one changes under it.
describe('sections', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))
  const section = (kind: PointSection['kind'], layer: string, title: string, rows: string[] = []): PointSection => ({
    kind,
    layer,
    title,
    source: `${layer} source`,
    rows,
  })
  const RAIN = section('radar', 'Rain radar', 'Light precipitation', ['Rate: 0.1 in/hr'])
  const SNOW = section('snow', 'Snow depth', 'Deep snow')
  // Whether a section's chevron says it is open, read off the card's markup.
  const expanded = (html: string, key: string) => new RegExp(`data-card-fold="${key}"[^>]*aria-expanded="(true|false)"`).exec(html)?.[1]

  // A layer the test answers for, registered with the map's real popups.
  function layer(
    board: ReturnType<typeof setup>['board'],
    kind: PointSection['kind'],
    read: (signal: AbortSignal) => PointReading | null | Promise<PointReading | null>,
    { shown = () => true, refresh }: { shown?: () => boolean; refresh?: () => Promise<PointReading> } = {},
  ) {
    const spy = vi.fn((_at: MapPoint, signal: AbortSignal) => read(signal))
    const again = refresh && vi.fn(refresh)
    board.registerPoint({ target: kind, shown, paints: () => false, read: spy, ...(again && { refresh: again }) })
    return { read: spy, refresh: again }
  }

  it('asks every layer that is on at the point, and stands their sections in rank order whatever order they answer in', async () => {
    const { cards, board } = setup()
    const answers: Partial<Record<string, (r: PointReading | null) => void>> = {}
    const asked = (kind: PointSection['kind']) => () => new Promise<PointReading | null>((resolve) => (answers[kind] = resolve))
    const snow = layer(board, 'snow', asked('snow'))
    layer(board, 'radar', asked('radar'))
    const off = layer(board, 'smoke', async () => null, { shown: () => false })
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    expect(snow.read).toHaveBeenCalledTimes(1)
    expect(off.read).not.toHaveBeenCalled()
    // Asked where the card stands, at the five decimals its title shows.
    const [at] = snow.read.mock.calls[0]
    expect(at.lat).toBe(48.79012)
    expect(at.lng).toBeCloseTo(-121.83211, 9)
    expect(at.zoom).toBe(MAP_ZOOM)
    answers.snow!({ section: SNOW })
    await settle()
    expect(markupText(popups[0].html)).toContain('Snow depth: Deep snow')
    // A section landing is a redraw, which leaves the reader's focus alone.
    expect(popups[0].sets[popups[0].sets.length - 1].focus).toBe(false)
    answers.radar!({ section: RAIN })
    await settle()
    const html = markupText(popups[0].html)
    expect(html.indexOf('Rain radar: Light precipitation')).toBeGreaterThan(-1)
    expect(html.indexOf('Rain radar: Light precipitation')).toBeLessThan(html.indexOf('Snow depth: Deep snow'))
    expect(popups).toHaveLength(1)
  })

  it('puts no section on the card where a layer has nothing there', async () => {
    const { cards, board } = setup()
    layer(board, 'radar', async () => null)
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    expect(popups[0].html).not.toContain('Rain radar')
    expect(popups[0].sets).toHaveLength(1)
  })

  // The snow's numbers come from NOAA after its band (TJ, 2026-10-16).
  it('fills a section with what lands after it', async () => {
    const { cards, board } = setup()
    let land: (s: PointSection) => void = () => {}
    layer(board, 'snow', async () => ({
      section: section('snow', 'Snow depth', 'Deep snow', ['waiting']),
      later: new Promise<PointSection>((resolve) => (land = resolve)),
    }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    expect(popups[0].html).toContain('waiting')
    land(section('snow', 'Snow depth', 'Deep snow', ['151 in']))
    await settle()
    expect(popups[0].html).toContain('151 in')
    expect(popups[0].html).not.toContain('waiting')
  })

  it('leaves a failed reading off the card and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cards, board } = setup()
    layer(board, 'radar', async () => ({ section: RAIN }))
    layer(board, 'snow', async () => {
      throw new Error('down')
    })
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    expect(popups[0].html).toContain('Rain radar')
    expect(popups[0].html).not.toContain('Snow depth')
    expect(popups[0].removed).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toBe('The snow reading failed')
  })

  // The radar's frame moved under the card (#748), or a fire layer's fetch
  // landed or it went off (#832).
  it('reads a layer again when it changes, and takes its section off once it is off', async () => {
    const { cards, board } = setup()
    let on = true
    const radar = layer(board, 'radar', async () => ({ section: RAIN }), {
      shown: () => on,
      refresh: async () => ({ section: section('radar', 'Rain radar', 'No echo') }),
    })
    const snow = layer(board, 'snow', async () => ({ section: SNOW }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    board.refreshPoint('radar')
    await settle()
    expect(radar.read).toHaveBeenCalledTimes(1)
    expect(radar.refresh).toHaveBeenCalledTimes(1)
    expect(markupText(popups[0].html)).toContain('Rain radar: No echo')
    expect(popups[0].html).toContain('Snow depth')
    // A layer with no refresh of its own is read again.
    board.refreshPoint('snow')
    await settle()
    expect(snow.read).toHaveBeenCalledTimes(2)
    on = false
    board.refreshPoint('radar')
    await settle()
    expect(popups[0].html).not.toContain('Rain radar')
    expect(popups[0].html).toContain('Snow depth')
    expect(popups[0].removed).toBe(false)
  })

  // A layer that switches on after the card opened joins it on its change.
  it('puts a layer that comes on after the card opened on it', async () => {
    const { cards, board } = setup()
    let on = false
    layer(board, 'fire', async () => ({ section: section('fire', 'Wildfires', 'Bolt Creek') }), { shown: () => on })
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    expect(popups[0].html).not.toContain('Bolt Creek')
    on = true
    board.refreshPoint('fire')
    await settle()
    expect(markupText(popups[0].html)).toContain('Wildfires: Bolt Creek')
  })

  // A scrub moves faster than a tile decodes: the newest frame wins.
  it('never lets a slower answer paint over a newer one', async () => {
    const { cards, board } = setup()
    const answers: ((r: PointReading) => void)[] = []
    layer(board, 'radar', async () => ({ section: RAIN }), {
      refresh: () => new Promise<PointReading>((resolve) => answers.push(resolve)),
    })
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    board.refreshPoint('radar')
    board.refreshPoint('radar')
    answers[1]({ section: section('radar', 'Rain radar', 'Newer') })
    answers[0]({ section: section('radar', 'Rain radar', 'Older') })
    await settle()
    expect(popups[0].html).toContain('Newer')
    expect(popups[0].html).not.toContain('Older')
  })

  // A closed card's question is dropped rather than answered into nothing.
  it('aborts what a card was waiting for when it closes, and writes nothing after', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { cards, board } = setup()
    let signal: AbortSignal | null = null
    let answer: (r: PointReading) => void = () => {}
    layer(board, 'snow', (s) => {
      signal = s
      return new Promise<PointReading>((resolve, reject) => {
        answer = resolve
        s.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
      })
    })
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    expect(signal!.aborted).toBe(false)
    board.closeAll()
    expect(signal!.aborted).toBe(true)
    answer({ section: SNOW })
    await settle()
    expect(popups[0].sets).toHaveLength(1)
    expect(warn).not.toHaveBeenCalled()
  })

  // A fold fits every card it changed again (record 0409), so an opened
  // section grows the card rather than scrolling inside the height it opened
  // at: the card pressed may pan the map, the others fit where they stand.
  it('fits each card a fold changed again, panning only for the one pressed', async () => {
    const { cards, board } = setup()
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat], { pan: false })
    await settle()
    const fit = vi.spyOn(board, 'refit')
    popups[0].folds.find((b) => b.key === 'radar')!.press()
    expect(fit).toHaveBeenCalledTimes(2)
    expect(fit.mock.calls.map(([, options]) => options?.pan)).toEqual([true, false])
    // A second press on the same fold opens it again and fits them again.
    fit.mockClear()
    popups[0].folds.find((b) => b.key === 'radar')!.press()
    expect(fit).toHaveBeenCalledTimes(2)
  })

  // A fold the reader makes holds for that section on every card until the
  // page reloads (TJ, 2026-11-03), and the chevron pressed keeps the focus.
  it('folds a section on every card from one chevron, and keeps the focus on it', async () => {
    const { cards, board } = setup()
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat], { pan: false })
    await settle()
    expect(popups.map((p) => expanded(p.html, 'radar'))).toEqual(['true', 'true'])
    popups[0].folds.find((b) => b.key === 'radar')!.press()
    expect(popups.map((p) => expanded(p.html, 'radar'))).toEqual(['false', 'false'])
    expect(markupText(shownMarkup(popups[0].html))).not.toContain('Rate: 0.1 in/hr')
    expect(popups.map((p) => p.folds.find((b) => b.key === 'radar')!.focused)).toEqual([true, false])
    // Every write was a redraw, so MapLibre moved focus for none of them.
    expect(popups[1].sets[popups[1].sets.length - 1].focus).toBe(false)
    // A card opened later wears the reader's fold.
    cards.open({ ...SPOT, lat: 47.5 }, [SPOT.lon, 47.5], { pan: false })
    await settle()
    expect(expanded(popups[2].html, 'radar')).toBe('false')
    popups[1].folds.find((b) => b.key === 'radar')!.press()
    expect(popups.map((p) => expanded(p.html, 'radar'))).toEqual(['true', 'true', 'true'])
    expect(popups[1].folds.find((b) => b.key === 'radar')!.focused).toBe(true)
  })

  // Before an analysis every section opens, on every card (TJ, 2026-11-04):
  // a card is what the reader asks the map about the point.
  it('opens every section on every card before an analysis', async () => {
    const { cards, board, controller } = setup()
    controller.update({ ...controller.inputs, popupColumns: displayedColumns(false, 'aqi_avg'), analyzedAtMs: null })
    layer(board, 'fire', async () => ({ section: { ...section('fire', 'Active wildfire', 'Bolt Creek'), warning: true } }))
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat], { pan: false })
    await settle()
    expect(['fire', 'radar', 'forecast'].map((key) => expanded(popups[0].html, key))).toEqual(['true', 'true', 'true'])
    expect(['fire', 'radar'].map((key) => expanded(popups[1].html, key))).toEqual(['true', 'true'])
    expect(popups[0].html.indexOf('Rain radar')).toBeLessThan(popups[0].html.indexOf('data-card-fold="forecast"'))
  })

  // Once an analysis exists, every card opens with its sections folded but
  // the score, a pending, label or spot card as a ranked one, a closure
  // folded with the rest (record 0393). The first press opens what the
  // default folded, and that fold holds on every card.
  it('folds every section but the score on every card once an analysis exists, and opens one at the first press', async () => {
    const { cards, board, controller } = setup()
    const analyzedAtMs = Date.UTC(2026, 10, 3, 21, 36)
    controller.update({ ...controller.inputs, popupColumns: displayedColumns(false, 'aqi_avg'), analyzedAtMs })
    layer(board, 'closure-area', async () => ({ section: { ...section('closure-area', 'Area closure', 'Probe Fire Closure'), warning: true } }))
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat], { pan: false })
    cards.open(SPOT, [SPOT.lon, SPOT.lat], { pan: false })
    await settle()
    expect(['closure-area', 'radar', 'forecast'].map((key) => expanded(popups[0].html, key))).toEqual(['false', 'false', 'false'])
    for (const card of [popups[1], popups[2]]) {
      expect(['closure-area', 'radar'].map((key) => expanded(card.html, key))).toEqual(['false', 'false'])
    }
    // Folded, a warning still stands on its amber band with its mark.
    expect(popups[1].html).toContain('var(--popup-warn-band)')
    popups[1].folds.find((b) => b.key === 'closure-area')!.press()
    expect(popups.map((p) => expanded(p.html, 'closure-area'))).toEqual(['true', 'true', 'true'])
  })

  // A danger to life (record 0473): open on an analyzed
  // report, so its first press folds it, on every card.
  it('folds a section that stands open after an analysis at the first press', async () => {
    const { cards, board, controller } = setup()
    const analyzedAtMs = Date.UTC(2026, 10, 3, 21, 36)
    controller.update({ ...controller.inputs, popupColumns: displayedColumns(false, 'aqi_avg'), analyzedAtMs })
    layer(board, 'avalanche', async () => ({ section: { ...section('avalanche', 'Avalanche danger', 'High'), warning: true, opens: true } }))
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    cards.open(SPOT, [SPOT.lon, SPOT.lat], { pan: false })
    await settle()
    expect(popups.map((p) => expanded(p.html, 'avalanche'))).toEqual(['true', 'true'])
    popups[0].folds.find((b) => b.key === 'avalanche')!.press()
    expect(popups.map((p) => expanded(p.html, 'avalanche'))).toEqual(['false', 'false'])
  })

  // The button stands in the title row now (TJ, 2026-11-04), and the press
  // still finds it by its attribute: `Add` turns to `Remove` on one card
  // that carries a section, the same button at the same width.
  it('arms the title row\'s button on a card with sections, its word flipping on the press', async () => {
    const { cards, board, inputs } = setup()
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open({ kind: 'label', poi: PEAK }, [PEAK.lon, PEAK.lat])
    await settle()
    const button = (html: string) => /<button type="button" data-card-action="(\w+)" aria-label="([^"]+)" class="([^"]+)">(\w+)<\/button>/.exec(html)!
    const add = button(popups[0].html)
    expect(add.slice(1, 3)).toEqual(['add', 'Add to analysis'])
    expect(add[4]).toBe('Add')
    expect(popups[0].html.indexOf('data-card-action')).toBeLessThan(popups[0].html.indexOf('data-popup-body'))
    popups[0].press()
    expect(inputs.onAddPoi).toHaveBeenCalledWith(poiToPlace(PEAK))
    const remove = button(popups[0].html)
    expect(remove.slice(1, 3)).toEqual(['remove', 'Remove from analysis'])
    expect(remove[4]).toBe('Remove')
    expect(add[3]).toBe(CARD_ACTION.add)
    expect(remove[3]).toBe(CARD_ACTION.remove)
  })

  // The forecast section's fine print says when the report was analyzed.
  it("draws the analysis's time on a ranked card", () => {
    const { cards, controller, rankedHtml } = setup()
    const analyzedAtMs = Date.UTC(2026, 10, 3, 21, 36)
    controller.update({ ...controller.inputs, popupColumns: displayedColumns(false, 'aqi_avg'), analyzedAtMs })
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [0, 0])
    expect(popups[0].html).toBe(rankedHtml(RAINIER, 2, { analyzedAtMs }))
    expect(popups[0].html).toContain('Analyzed')
    expect(popups[0].html).not.toBe(rankedHtml(RAINIER, 2, { analyzedAtMs: null }))
  })

  // A card that grew past the free map when a section landed is capped
  // where it stands, and keeps that cap through later redraws.
  it('caps a card that grew where it stands', async () => {
    const { cards, board } = setup()
    const cap = vi.spyOn(board, 'bodyCap').mockReturnValue(120)
    layer(board, 'radar', async () => ({ section: RAIN }))
    layer(board, 'snow', async () => ({ section: SNOW }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    expect(popups[0].body.style.maxHeight).toBe('120px')
    expect(cap).toHaveBeenCalledTimes(1)
    expect(popups[0].sets.length).toBeGreaterThan(2)
  })

  // A section that answers at once is in the markup the fit measured, so the
  // card is placed whole and nothing pops in under the reader (TJ,
  // 2026-11-03). Asked after the card opened, every section landed a frame
  // later on a card fitted without it.
  it("draws every section that answers at once in the card's first paint", () => {
    const { cards, board } = setup()
    layer(board, 'fire', () => ({ section: section('fire', 'Wildfires', 'Bolt Creek') }))
    layer(board, 'snow', () => ({ section: SNOW }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    const card = popups[popups.length - 1]
    expect(card.sets).toHaveLength(1)
    expect(markupText(card.sets[0].html)).toContain('Wildfires: Bolt Creek')
    expect(markupText(card.sets[0].html)).toContain('Snow depth: Deep snow')
  })

  // Two clicks on one table row open one card.
  it('opens the same card twice on the same point', () => {
    const { cards, board } = setup()
    layer(board, 'fire', () => ({ section: section('fire', 'Wildfires', 'Bolt Creek') }))
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [RAINIER.longitude, RAINIER.latitude], { pan: false })
    board.closeAll()
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [RAINIER.longitude, RAINIER.latitude], { pan: false })
    expect(popups[popups.length - 1].sets[0].html).toBe(popups[0].sets[0].html)
  })

  // A table row's card rides its flight, and its point is anywhere along the
  // way until the flight lands: a cap measured mid-flight left the body at its
  // floor, or nothing at all on a card that then grew past the map's top.
  it('caps a card that grew in the air where the move leaves it', async () => {
    let moving = true
    const { cards, board, stub } = setup({ moving: () => moving })
    const cap = vi.spyOn(board, 'bodyCap').mockReturnValue(140)
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat], { pan: false })
    await settle()
    expect(popups[0].html).toContain('Rain radar')
    expect(cap).not.toHaveBeenCalled()
    expect(popups[0].body.style.maxHeight).toBeUndefined()
    moving = false
    stub.fire('moveend')
    expect(cap).toHaveBeenCalledTimes(1)
    expect(popups[0].body.style.maxHeight).toBe('140px')
    // Its own listener goes with the move it waited for.
    stub.fire('moveend')
    expect(cap).toHaveBeenCalledTimes(1)
  })

  // A reader who zooms or pans with a card open has put it where it is. A
  // redraw after that, the ground at the new zoom or a section the move
  // brought in, used to cap the card against the edge it then hung past and
  // pan the map to bring its floor in, so the card shrank and jumped back
  // into view when the zoom stopped (TJ, 2026-11-04). It takes the ceiling
  // alone now, wherever it stands, and the map is left alone.
  it('fits nothing again once the map has moved under a card', async () => {
    const { cards, board, stub } = setup()
    const cap = vi.spyOn(board, 'bodyCap').mockReturnValue(null)
    const fit = vi.spyOn(board, 'refit')
    let wet = false
    layer(board, 'radar', async () => (wet ? { section: RAIN } : null))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    stub.fire('movestart', undefined, { originalEvent: {} })
    stub.fire('moveend')
    wet = true
    board.refreshPoint('radar')
    await settle()
    expect(popups[0].html).toContain('Rain radar')
    expect(cap).toHaveBeenCalledTimes(1)
    expect(cap).toHaveBeenCalledWith(expect.anything(), false)
    expect(fit).not.toHaveBeenCalled()
  })

  // A resize keeps the map's centre, so a card standing still is fitted again
  // for the map's new size: the resize's own move, which comes between,
  // does not loosen it. One the reader moved the map under, or closed, is
  // left alone.
  it('fits a standing card again after the map changes size, and no card the map moved under', () => {
    const { cards, board, stub } = setup()
    const fit = vi.spyOn(board, 'refit')
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    const fitAgain = cards.standing()
    stub.fire('movestart', undefined, {})
    stub.fire('moveend')
    fitAgain()
    expect(fit).toHaveBeenCalledOnce()
    expect(fit).toHaveBeenCalledWith(expect.anything(), { body: null, avoid: [], pan: true })
    stub.fire('movestart', undefined, { originalEvent: {} })
    stub.fire('moveend')
    cards.standing()()
    expect(fit).toHaveBeenCalledOnce()
    cards.open({ kind: 'ranked', row: RAINIER, rank: 1 }, [RAINIER.longitude, RAINIER.latitude])
    const closed = cards.standing()
    popups[1].press()
    expect(popups[1].removed).toBe(true)
    closed()
    expect(fit).toHaveBeenCalledOnce()
  })

  // The pan a card's own fit asks for is not a move under it.
  it('still caps a card where it stands after its own fit panned the map', async () => {
    const { cards, board, stub } = setup()
    const cap = vi.spyOn(board, 'bodyCap').mockReturnValue(120)
    let wet = false
    layer(board, 'radar', async () => (wet ? { section: RAIN } : null))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    stub.fire('movestart', undefined, { cardFit: true })
    stub.fire('moveend')
    wet = true
    board.refreshPoint('radar')
    await settle()
    expect(cap).toHaveBeenCalledTimes(1)
    expect(cap.mock.calls[0][1]).not.toBe(false)
    expect(popups[0].body.style.maxHeight).toBe('120px')
  })

  // The radar answers a frame with no echo under a card that had one with
  // the no-echo line (#748), and a dry point with nothing at all. A card that
  // carried no radar is asked as an opening one is, so a card open while the
  // radar came on says what one opened after it does.
  it("reads a layer through its refresh only on a card that carries the layer's section", async () => {
    const { cards, board } = setup()
    let wet = false
    const radar = layer(board, 'radar', async () => (wet ? { section: RAIN } : null), {
      refresh: async () => ({ section: section('radar', 'Rain radar', 'No echo') }),
    })
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    board.refreshPoint('radar')
    await settle()
    expect(radar.refresh).not.toHaveBeenCalled()
    expect(radar.read).toHaveBeenCalledTimes(2)
    expect(popups[0].html).not.toContain('Rain radar')
    wet = true
    board.refreshPoint('radar')
    await settle()
    expect(markupText(popups[0].html)).toContain('Rain radar: Light precipitation')
    board.refreshPoint('radar')
    await settle()
    expect(radar.refresh).toHaveBeenCalledTimes(1)
    expect(markupText(popups[0].html)).toContain('Rain radar: No echo')
  })

  it('caps nothing where the card still stands whole', async () => {
    const { cards, board } = setup()
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    await settle()
    expect(popups[0].html).toContain('Rain radar')
    expect(popups[0].body.style.maxHeight).toBeUndefined()
  })

  // The handle in a card's corner (TJ, 2026-11-03), on a 1280 by 900 map
  // with the card hanging below its point in the middle: widths from the
  // card's opening width, 280 here, to 1260, the room the point leaves it,
  // and a body from the 225 floor the app caps by, or the body's own height
  // where it holds less, as the stub's 150 does, to the room under its
  // point, 900 less 8 of breath, the point's 450 and the tip's 10, less the
  // card's 40 of header, 392, so no drag runs it past the map's foot (TJ,
  // 2026-11-04). The card stands centred on its point, so its width takes
  // twice the pointer's travel.
  const drag = (handle: NonNullable<(typeof popups)[number]['handle']>, dx: number, dy: number) => {
    handle.fire('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 })
    handle.fire('pointermove', { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy })
    handle.fire('pointerup', { pointerId: 1 })
  }

  it('sizes the open card from its handle, between the bounds the map gives', () => {
    const { cards } = setup()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    const card = popups[0]
    const handle = card.handle!
    handle.fire('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 })
    expect(handle.captured).toEqual([1])
    handle.fire('pointermove', { pointerId: 1, clientX: 140, clientY: 300 })
    // 280 + 2 × 40, and 150 + 200, the body standing at that height
    // whatever it holds, so a short card grows as a long one shrinks.
    expect([card.maxWidth, card.content.style.width, card.body.style.maxHeight]).toEqual(['360px', '360px', '350px'])
    expect(card.body.style.minHeight).toBe('350px')
    handle.fire('pointermove', { pointerId: 1, clientX: 5000, clientY: 5000 })
    expect([card.maxWidth, card.body.style.maxHeight, card.body.style.minHeight]).toEqual(['1260px', '392px', '392px'])
    handle.fire('pointermove', { pointerId: 1, clientX: -5000, clientY: -5000 })
    expect([card.maxWidth, card.body.style.maxHeight, card.body.style.minHeight]).toEqual(['280px', '150px', '150px'])
    // Another pointer's move is no part of this drag.
    handle.fire('pointermove', { pointerId: 2, clientX: 140, clientY: 300 })
    expect(card.maxWidth).toBe('280px')
    handle.fire('pointermove', { pointerId: 1, clientX: 140, clientY: 300 })
    handle.fire('pointerup', { pointerId: 1 })
    handle.fire('pointermove', { pointerId: 1, clientX: 400, clientY: 400 })
    expect([card.maxWidth, card.body.style.maxHeight]).toEqual(['360px', '350px'])
    // A press of another button starts nothing.
    handle.fire('pointerdown', { button: 2, pointerId: 3, clientX: 0, clientY: 0 })
    expect(handle.captured).toEqual([1])
  })

  // The maintainer dragged a card down to both of the old floors and got a
  // 180px card with its title, coordinates and heading cut and a 48px body
  // cut mid-row (TJ, 2026-11-04). A drag now stops at the width the card
  // opened at, and at the floor.
  it('stops a drag at the width the card opened at', () => {
    const { cards } = setup()
    look.width = () => 320
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [RAINIER.longitude, RAINIER.latitude])
    const card = popups[0]
    drag(card.handle!, -40, 0)
    expect([card.maxWidth, card.content.style.width]).toEqual(['320px', '320px'])
    drag(card.handle!, -5000, 0)
    expect(card.maxWidth).toBe('320px')
  })

  it('stops a drag at the floor, a quarter of the map', () => {
    const { cards } = setup()
    // 400px of body under 50 of header, past the 225 floor.
    look.height = () => 450
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [RAINIER.longitude, RAINIER.latitude])
    const card = popups[0]
    card.body.offsetHeight = 400
    drag(card.handle!, 0, -100)
    expect([card.body.style.maxHeight, card.body.style.minHeight]).toEqual(['300px', '300px'])
    drag(card.handle!, 0, -5000)
    expect([card.body.style.maxHeight, card.body.style.minHeight]).toEqual(['225px', '225px'])
  })

  it('never shrinks a short card under what it holds', () => {
    const { cards } = setup()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    const card = popups[0]
    // The stub's 150px body is under the 225 floor: it has nothing to scroll into.
    drag(card.handle!, 0, -5000)
    expect([card.body.style.maxHeight, card.body.style.minHeight]).toEqual(['150px', '150px'])
  })

  it('keeps the height a reader dragged through a redraw', async () => {
    const { cards, board } = setup()
    const cap = vi.spyOn(board, 'bodyCap')
    layer(board, 'radar', async () => ({ section: RAIN }))
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    drag(popups[0].handle!, 0, 200)
    await settle()
    expect(popups[0].html).toContain('Rain radar')
    expect([popups[0].body.style.maxHeight, popups[0].body.style.minHeight]).toEqual(['350px', '350px'])
    expect(cap).not.toHaveBeenCalled()
  })

  // A drag sizes the card it was made on and nothing else (TJ, 2026-11-04):
  // the next card opens at its own width, held there, and its body under the
  // app's cap, as a pinned chart card does.
  it('opens the next card at its own size, whatever the last was dragged to', () => {
    const { cards, board } = setup()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    drag(popups[0].handle!, 40, 200)
    expect([popups[0].maxWidth, popups[0].body.style.minHeight]).toEqual(['360px', '350px'])
    board.closeAll()
    cards.open({ kind: 'ranked', row: RAINIER, rank: 2 }, [RAINIER.longitude, RAINIER.latitude])
    const next = popups[popups.length - 1]
    expect([next.maxWidth, next.content.style.width]).toEqual([undefined, '280px'])
    expect([next.body.style.maxHeight, next.body.style.minHeight]).toEqual([undefined, undefined])
  })

  // A double press on the handle puts the card back at the size it opened at
  // (TJ, 2026-11-04, record 0270): its own width and its body under the
  // app's cap, fitted again once where it stands. A press long after the
  // last, or far from it, is a drag of its own.
  it('puts a card back at its opening size on a double press of its handle', () => {
    const { cards, board } = setup()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    const card = popups[0]
    const handle = card.handle!
    handle.fire('pointerdown', { pointerId: 1, clientX: 100, clientY: 100, timeStamp: 1000 })
    handle.fire('pointermove', { pointerId: 1, clientX: 140, clientY: 300 })
    handle.fire('pointerup', { pointerId: 1 })
    expect([card.maxWidth, card.body.style.minHeight]).toEqual(['360px', '350px'])
    const refit = vi.spyOn(board, 'refit')
    // Long after the first press, and then soon after but where the drag
    // left the handle, 200px from where it was first pressed.
    handle.fire('pointerdown', { pointerId: 2, clientX: 140, clientY: 300, timeStamp: 3000 })
    handle.fire('pointerup', { pointerId: 2 })
    handle.fire('pointerdown', { pointerId: 3, clientX: 140, clientY: 100, timeStamp: 3100 })
    handle.fire('pointerup', { pointerId: 3 })
    expect(handle.captured).toEqual([1, 2, 3])
    expect(refit).not.toHaveBeenCalled()
    // The double press, a few pixels off the press before it.
    handle.fire('pointerdown', { pointerId: 4, clientX: 142, clientY: 103, timeStamp: 3300, pointerType: 'mouse' })
    expect(handle.captured).toEqual([1, 2, 3])
    expect(refit).toHaveBeenCalledOnce()
    expect([card.maxWidth, card.content.style.width]).toEqual(['280px', '280px'])
    expect([card.body.style.maxHeight, card.body.style.minHeight]).toEqual(['', ''])
    // It started no drag: a move after it sizes nothing.
    handle.fire('pointermove', { pointerId: 4, clientX: 400, clientY: 400 })
    expect([card.maxWidth, card.body.style.minHeight]).toEqual(['280px', ''])
  })

  // A card keeps the width it opened at (TJ, 2026-11-04): MapLibre centres a
  // card on its point, so a card that widened when the snow's numbers landed
  // moved both its edges. The width the fit measured is set on it at once,
  // and a write that would draw it wider leaves it there. The next card
  // opens at its own width.
  it("holds a card at the width of its first paint through a later write, and not the next card's", async () => {
    const { cards, board } = setup()
    look.width = (html) => (html.includes('Rate: 0.1 in/hr') ? 320 : 240)
    const land = (() => {
      let answer: () => void = () => {}
      layer(board, 'radar', () => new Promise<PointReading>((resolve) => (answer = () => resolve({ section: RAIN }))))
      return () => answer()
    })()
    cards.open(SPOT, [SPOT.lon, SPOT.lat])
    const card = popups[0]
    // The content box alone: the popup keeps the ceiling it opened under.
    expect([card.maxWidth, card.content.style.width]).toEqual([undefined, '240px'])
    land()
    await settle()
    expect(markupText(card.html)).toContain('Rate: 0.1 in/hr')
    expect([card.maxWidth, card.content.style.width]).toEqual([undefined, '240px'])
    board.closeAll()
    look.width = () => 300
    cards.open({ ...SPOT, lat: 47.5 }, [SPOT.lon, 47.5])
    expect(popups[popups.length - 1].content.style.width).toBe('300px')
  })

  // A table row's card opens before its flight, and the layers that fetch
  // for the view it lands on answer only after it has (TJ, 2026-11-04): a
  // card that changes size in the air steers its flight to its new place,
  // and one that changes size after it lands fits again once. A redraw that
  // keeps its size moves nothing.
  describe('a card opened ahead of a flight', () => {
    // A layer whose answer the test hands over when it chooses.
    function later(board: ReturnType<typeof setup>['board'], kind: PointSection['kind'], answer: PointSection) {
      let land: () => void = () => {}
      layer(board, kind, () => new Promise<PointReading>((resolve) => (land = () => resolve({ section: answer }))))
      return () => land()
    }
    // Each section heading stands 32px of the card, as a band and its gap do.
    const bySections = (html: string) => 200 + 32 * (html.match(/data-card-fold=/g)?.length ?? 0)
    const ROW = { kind: 'ranked', row: RAINIER, rank: 2 } as const
    const AT: [number, number] = [RAINIER.longitude, RAINIER.latitude]
    const POINT = { latitude: RAINIER.latitude, longitude: RAINIER.longitude }
    const MARKER = { x: 640, y: 450 }
    const fitted = (capped: number | null, height: number, dy = 0) => ({ capped, dx: 0, dy, size: { width: 280, height } })

    it('re-fits once, after it lands, when sections join it there', async () => {
      look.height = bySections
      const { cards, board, stub } = setup()
      const fit = vi.spyOn(board, 'refit').mockReturnValue(fitted(300, 300))
      const cap = vi.spyOn(board, 'bodyCap')
      const fire = later(board, 'fire', section('fire', 'Active wildfire', 'Bolt Creek'))
      const snow = later(board, 'snow', SNOW)
      cards.open(ROW, AT, { markerAt: MARKER, pan: false })
      stub.fire('movestart')
      stub.fire('moveend')
      // Nothing joined in the air, so the landing alone moves nothing.
      expect(fit).not.toHaveBeenCalled()
      fire()
      await settle()
      expect(markupText(popups[0].html)).toContain('Active wildfire: Bolt Creek')
      expect(fit).toHaveBeenCalledTimes(1)
      expect(fit).toHaveBeenCalledWith(expect.anything(), { body: null, avoid: [], pan: true })
      expect(popups[0].body.style.maxHeight).toBe('300px')
      // One re-fit: the next section keeps the cap the re-fit set.
      snow()
      await settle()
      expect(markupText(popups[0].html)).toContain('Snow depth: Deep snow')
      expect(fit).toHaveBeenCalledTimes(1)
      expect(cap).not.toHaveBeenCalled()
      expect(popups[0].body.style.maxHeight).toBe('300px')
    })

    // With no flight to steer, a card that grew in the air fits as it lands.
    it('re-fits as it lands where sections joined in the air, and once', async () => {
      look.height = bySections
      let moving = true
      const { cards, board, stub } = setup({ moving: () => moving })
      const fit = vi.spyOn(board, 'refit').mockReturnValue(fitted(null, 264))
      const cap = vi.spyOn(board, 'bodyCap')
      const radar = later(board, 'radar', RAIN)
      cards.open(ROW, AT, { markerAt: MARKER, pan: false })
      stub.fire('movestart')
      radar()
      await settle()
      expect(popups[0].html).toContain('Rain radar')
      expect([fit.mock.calls.length, cap.mock.calls.length]).toEqual([0, 0])
      moving = false
      stub.fire('moveend')
      expect(fit).toHaveBeenCalledTimes(1)
      stub.fire('moveend')
      expect(fit).toHaveBeenCalledTimes(1)
    })

    // The ground's slope lands on every card a table row opens, in the air
    // or after: it rewrites a line and keeps the card's size. On the preview
    // at 984f70e1 it set off the re-fit on every row's press, whose float
    // noise could then turn a card that stood whole and pan the map 42px
    // after the flight had landed (measured 2026-11-04).
    it('moves nothing for a redraw that keeps its size, in the air or after it lands', () => {
      const { ground, land } = fakeGround()
      const { cards, board, stub } = setup({ ground })
      const fit = vi.spyOn(board, 'refit')
      const steer = vi.fn()
      cards.open(ROW, AT, { markerAt: MARKER, pan: false, steer })
      stub.fire('movestart')
      land({ kind: 'read', reading: { elevationM: 4391, degrees: 28.4, aspect: 270 } })
      expect(popups[0].html).toContain('28°')
      stub.fire('moveend')
      land({ kind: 'read', reading: { elevationM: 4391, degrees: 31.2, aspect: 270 } })
      expect(popups[0].html).toContain('31°')
      expect(steer).not.toHaveBeenCalled()
      expect(fit).not.toHaveBeenCalled()
    })

    // A section that joins in the air, from a tile decoded a few
    // milliseconds after the fit, grew the card upward past the map's top,
    // and the map then panned after the flight had landed (the maintainer,
    // 2026-11-04). The flight is steered to the card's new place instead,
    // and lands it whole.
    it('steers its flight to its new place when it changes size in the air, and lands without a re-fit', async () => {
      look.height = bySections
      const { cards, board, stub } = setup()
      const fit = vi.spyOn(board, 'refit').mockReturnValue(fitted(null, 264, 64))
      const moves: ({ dx: number; dy: number } | undefined)[] = []
      // The caller's flight sent again: the card placed for where it lands,
      // then the flight in the air stopped, which ends it with a `moveend`,
      // and the new one started.
      const steer = vi.fn(() => {
        moves.push(cards.place(POINT, { markerAt: MARKER }))
        stub.fire('moveend')
        stub.fire('movestart')
      })
      const radar = later(board, 'radar', RAIN)
      cards.open(ROW, AT, { markerAt: MARKER, pan: false, steer })
      stub.fire('movestart')
      radar()
      await settle()
      expect(steer).toHaveBeenCalledTimes(1)
      expect(moves).toEqual([{ dx: 0, dy: 64 }])
      expect(fit).toHaveBeenCalledWith(expect.anything(), { body: null, avoid: [], markerAt: MARKER, pan: false })
      // The stopped flight's `moveend` was not the card's landing, and the
      // steered flight's lands it as it was placed.
      stub.fire('moveend')
      expect(fit).toHaveBeenCalledTimes(1)
    })

    // A flight sent again finds only the card that still rides it.
    it('places nothing for a flight sent again once its card has closed', () => {
      const { cards, board, stub } = setup()
      vi.spyOn(board, 'refit').mockReturnValue(fitted(null, 200))
      cards.open(ROW, AT, { markerAt: MARKER, pan: false })
      stub.fire('movestart')
      expect(cards.place(POINT, { markerAt: MARKER })).toEqual({ dx: 0, dy: 0 })
      board.closeAll()
      expect(cards.place(POINT, { markerAt: MARKER })).toBeUndefined()
    })

    // The reader's own move ends the wait: the card's place is theirs.
    it('leaves a card that grew after the next move to the cap where it stands', async () => {
      look.height = bySections
      const { cards, board, stub } = setup()
      const fit = vi.spyOn(board, 'refit')
      const cap = vi.spyOn(board, 'bodyCap').mockReturnValue(null)
      const radar = later(board, 'radar', RAIN)
      cards.open(ROW, AT, { markerAt: MARKER, pan: false })
      stub.fire('movestart')
      stub.fire('moveend')
      stub.fire('movestart')
      radar()
      await settle()
      expect(popups[0].html).toContain('Rain radar')
      expect(fit).not.toHaveBeenCalled()
      expect(cap).toHaveBeenCalledTimes(1)
    })

    // A card clicked on the map has no flight to wait for.
    it('never re-fits a card opened where it stands', async () => {
      look.height = bySections
      const { cards, board } = setup()
      const fit = vi.spyOn(board, 'refit')
      const radar = later(board, 'radar', RAIN)
      cards.open(ROW, AT)
      radar()
      await settle()
      expect(popups[0].html).toContain('Rain radar')
      expect(fit).not.toHaveBeenCalled()
    })
  })
})
