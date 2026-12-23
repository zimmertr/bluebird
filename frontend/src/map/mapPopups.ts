/**
 * Every popup on the map, and the one click that opens one (TJ, 2026-10-08).
 *
 * A thing on the map that describes itself in a popup is a target: a ranked
 * marker, a clickable basemap label, a ring handle, a fire perimeter, a closure,
 * a smoke plume, a satellite fire detection. Each registers here with the layers it draws on and how it
 * opens, and this module does the rest the same way for all of them: a click
 * opens the popup of the highest-ranked target under it (the rank is
 * `utils/mapClick.ts`), a click without shift clears the board first, the
 * cursor over a target says it can be clicked, and every popup is made here
 * with the same options and put on the board. Every card is `openCard`, which
 * fits it to the free map, caps a body too tall to stand whole, picks the
 * side of its point it shows more of, and pans the map to it (#738); the one
 * popup that is not a card, the ring's remove-point button, is `openBare`. A
 * popup never opens on a hover: one opened under the cursor covers the
 * destinations inside a fire or a closure, and a touch screen has no hover
 * to open it.
 *
 * A click on bare map opens the card of the spot itself (#832, TJ
 * 2026-11-03): its coordinates, the ground under it, and a button that adds it
 * as a destination, on the same left click every marker and label answers, so
 * a reader finds it where they already click. While a card is open, a click
 * on bare map only closes it, so dismissing a card does not open another;
 * shift opens the spot's card beside the rest, as it does any card. The card
 * is `destinationCards.ts`'s, registered here with `registerSpot`, and a
 * hazard's shape opens the same card at the click (`openSpot`), since what
 * the shape says is a section of it.
 *
 * A layer with something to say at a point is a point target
 * (`registerPoint`): the rain radar and the snow depth (#737), which say
 * whether they painted there from the copy of their tile the app keeps
 * (`utils/heldTiles.ts`), and the five hazard layers (#832), which answer
 * from the features they hold (`utils/hazardSections.ts`). A picture's
 * answer is also the cursor's on every move, a pointer over painted pixels as
 * over a fire. Every card asks every point target that is on for its section
 * at the card's point (`readPoint`, `pointKinds`), and hears through
 * `onPointChange` when one's picture or features changed under it, so a
 * fire that lands after a pan joins the open cards and a layer switched off
 * leaves them; the card itself is `destinationCards.ts`'s.
 *
 * So a new layer with something to say registers a target and inherits all of
 * this. The linter's `map-popups-owned` check fails a `new Popup`, a DOM
 * marker, or a click, hover, touch or pointer listener anywhere else under the
 * map, and `map-drag-owned` keeps a drag's start to the ring's handles, which
 * is how this stays the one place, the way `styles.ts` is for the app's looks.
 */
import { Popup } from 'maplibre-gl'
import type * as maplibregl from 'maplibre-gl'
import type { ReactElement } from 'react'
import { createCardRoot, flushCards } from './cardRoot'
import { enterPopup, leaveOnRemove, removeInstantly } from './popupMotion'
import { mapCursor, pointTargetsToAsk, rankedTargets, type MapTarget } from '../utils/mapClick'
import {
  POPUP_BODY_ATTR,
  POPUP_CARD_CLASS,
  bodyContentHeight,
  capPopupBody,
  cardWidthRange,
  fixPopupBody,
  uncapPopupBody,
} from '../utils/popup/popupChrome'
import { POPUP_FACE } from '../styles'
import { clamp } from '../utils/numbers'
import type { MapPoint, PointAnswer } from '../utils/pointReadout'
import {
  FIT_MARGIN_PX,
  POPUP_PAN_MS,
  bodyBounds,
  clearSize,
  dragBodyRange,
  figureOf,
  grownBodyCap,
  openingBodyCap,
  placePopup,
  standingRoom,
  wheelIsTheMaps,
  type Point,
  type PopupSide,
  type Rect,
} from '../utils/popup/popupFit'
import type { MapController } from './controller'
import { isPinning, popupOptions, type PopupBoard } from './popups'

/**
 * What every pan a card's fit asks for carries on its move events, so a
 * card can tell the fit's own move from one the reader or the app made
 * under it (`destinationCards.ts`): after the second, the card's place is
 * the reader's and no redraw fits it again (TJ, 2026-11-04).
 */
export const CARD_FIT_MOVE = { cardFit: true } as const

/** What a target is handed when a click lands on it. */
export interface MapTargetHit {
  /** The feature clicked, from the first of the target's layers that drew one there. */
  feature: maplibregl.MapGeoJSONFeature
  lngLat: maplibregl.LngLat
  point: maplibregl.Point
}

export interface MapPopupTarget {
  target: MapTarget
  /**
   * The layers the target draws on. Where two of them answer one click, the
   * earlier one's feature is the one handed to `open`: smoke lists its
   * densities heaviest first, so the densest plume is the one described.
   */
  layers: readonly string[]
  /**
   * How far from a drawn feature a click still lands on it, in screen pixels.
   * None by default: a fill or a marker is its own target. A hairline needs a
   * margin, or only a click exactly on it could open it.
   */
  slopPx?: number
  /**
   * Whether a feature drawn on one of the target's layers is one it opens for.
   * For a layer that also draws things the target refuses: the style's
   * `label_other` labels suburbs and islands beside the hamlets a click takes
   * (#710). A refused feature is not under the cursor at all, so it shows no
   * pointer and the click passes to whatever lies beneath it. Every feature
   * by default.
   */
  accepts?: (feature: maplibregl.MapGeoJSONFeature) => boolean
  /**
   * Open the popup for this hit. False says the target has nothing to open
   * here after all (a label with no name, a feature with no properties), and
   * the click falls to the next target under it, or to the bare map.
   */
  open(hit: MapTargetHit): boolean | void
  /**
   * Whether the target is ground rather than a thing: a fire's perimeter, a
   * closure, a plume, each of which covers the map for miles and opens the
   * spot's card at the click as bare map does. A click on one while a card
   * is open only closes the card, as a click on bare map does (TJ,
   * 2026-11-04): under a plume there was no bare map left to dismiss a card
   * on, and every click opened the next one.
   */
  ground?: boolean
  /**
   * True while the target's own gesture owns the cursor, as a ring handle's
   * drag does, so a pointer move does not reset the cursor under the reader's
   * hand.
   */
  holdsCursor?: () => boolean
  /**
   * Told which of its features the pointer is over while the target is the
   * one a click there would go to, and null once it is not, so the target can
   * light what a click would open: an area's outline widens (record 0384).
   * Read on the same move, and by the same rank, as the cursor.
   */
  hover?: (feature: maplibregl.MapGeoJSONFeature | null) => void
}

export type { MapPoint } from '../utils/pointReadout'

/** A layer on the map that answers a card by what it has at the card's point (#737, #832). */
export interface MapPointTarget {
  target: MapTarget
  /** Whether the layer is on, so a layer switched off is never asked. */
  shown(): boolean
  /**
   * Whether the layer painted at this point, read from the tile the map drew:
   * at once where that tile is ready to read, and once it is otherwise. Asked
   * on every pointer move, so it asks nothing of anyone. A hazard layer
   * answers false: its shapes are its own targets, and a pointer ten miles
   * from a fire is not over anything.
   */
  paints(at: MapPoint): boolean | Promise<boolean>
  /**
   * The layer's reading at this point, or null where it has nothing there:
   * at once wherever the layer holds what it needs, which is what puts its
   * section in the card's first paint (#832). A throw or a rejection is a
   * failed reading. `signal` aborts when the card closes.
   */
  read(at: MapPoint, signal: AbortSignal): PointAnswer
  /**
   * The layer's section for a card that already carries one, read again
   * because what the layer shows under it changed: the radar's frame during
   * playback (#748), whose answer at a point it no longer paints is what it
   * shows there rather than null, or the snow's tiles arriving, whose answer
   * is the reading the card already has rather than NOAA asked again. A layer
   * whose answer is the same question twice leaves it out and is read again
   * instead, as is every layer for a card that carries none of its section.
   */
  refresh?(at: MapPoint, signal: AbortSignal): PointAnswer
}

/** What a card may set for itself; everything else is the same for every card. */
interface MapCardOptions {
  /**
   * The kind of thing it describes, so an overlay switched off can take it
   * down; every kind, for a card that describes more than one.
   */
  owner?: MapTarget | readonly MapTarget[]
  /**
   * The ranked card's cap as the card's ceiling (`resultPopupWidth`), which
   * every place's card takes: the popup shrinks to its widest line under it
   * (TJ, 2026-11-04), so only a ranked card's grid reaches it.
   */
  result?: boolean
  /**
   * Where the card's point WILL stand, in the map container's pixels, for a
   * caller about to fly it there; the point's present position otherwise.
   */
  markerAt?: Point
  /** What else stands over the map, as viewport rects, beyond the `data-map-overlay` surfaces found here. */
  avoid?: readonly Rect[]
  /**
   * Whether the map pans by the fit's move, which it does by default. False
   * hands the move back to a caller that folds it into a flight of its own,
   * as a table row's centring does.
   */
  pan?: boolean
}

/** A card on the map, and the move its fit asked of the map. */
interface PlacedCard {
  popup: Popup
  /** How far the card's point, and the card with it, moves across the screen. */
  dx: number
  dy: number
  /** The height its body was capped to, which a redraw must keep, or null. */
  capped: number | null
  /** The card's box as the fit measured it, which tells a later redraw whether the card changed size. */
  size: { width: number; height: number }
}

export interface MapPopups {
  register(target: MapPopupTarget): void
  /** Register a layer that is asked about a point rather than found under it. */
  registerPoint(target: MapPointTarget): void
  /** What a click on bare map opens (#832): the spot's card, at the click. */
  registerSpot(open: (at: maplibregl.LngLat) => void): void
  /**
   * Open the spot's card here, as a click on bare map does: for a shape
   * target whose thing is a section of that card, a fire's perimeter or a
   * hotspot's star (#832).
   */
  openSpot(at: maplibregl.LngLatLike): void
  /** The point targets that are on, in rank order: what every card asks about its point. */
  pointKinds(): MapTarget[]
  /**
   * One layer's reading at a point, or null where it is off or has nothing
   * there: at once where the layer can answer at once (`PointAnswer`).
   * `again` is for a card that already carries the layer's section, which a
   * picture that changes answers through its `refresh`. A failed reading
   * throws or rejects; `signal` is the card's, which aborts when it closes.
   */
  readPoint(kind: MapTarget, at: maplibregl.LngLatLike, signal: AbortSignal, again?: boolean): PointAnswer
  /** Hear of a point target whose picture or features changed (`refreshPoint`), to read every open card again. */
  onPointChange(listen: (kind: MapTarget) => void): void
  /**
   * A point target's picture changed without the reader doing anything, as
   * the radar's does when the player moves to another frame (#748), or its
   * features did, as a fire layer's do when a fetch lands or the layer goes
   * off (#832): every open card reads that layer again where the card stands,
   * and the cursor is decided again where the mouse rests, since no move will
   * come.
   */
  refreshPoint(target: MapTarget): void
  /**
   * The height to cap a card's body at where it stands, for a card that grew
   * after it opened, as one does when a layer's section lands on it (#832):
   * null where the card still stands whole in the free map. What fits, under
   * the ceiling and never under the floor (`grownBodyCap`, TJ 2026-11-03);
   * where the floor runs past the map's
   * edge the map pans by what it runs past, as the fit pans a card that does
   * not fit, and otherwise the card is not moved, since it was placed where
   * the reader saw it open.
   */
  bodyCap(popup: Popup, stand?: boolean): number | null
  /**
   * The bounds a reader's drag sizes this card between on the map as it is
   * now: its width from the width it opened at (`cardWidthRange`) to the
   * room its point leaves it, centred as it stands, and its body's height
   * from the floor, or the body's own height where it holds less, to the
   * room on its side of its point less the card's header (`dragBodyRange`,
   * `standingRoom`, TJ 2026-11-04), so no drag takes it past the map's edge.
   * The ceiling bounds only a cap the app chooses, never the reader's drag.
   */
  cardBounds(
    popup: Popup,
    avoid?: readonly Rect[],
  ): {
    width: { min: number; max: number }
    body: { min: number; max: number }
    /**
     * The width and body height a drag may take of the ones it asks for, so
     * the card stays clear of what stands over the map, the scale and the
     * credits among it, and of `avoid` (`clearSize`), whatever it did not
     * already stand over when the bounds were read.
     */
    clear(width: number, body: number): { width: number; body: number }
  }
  /**
   * Set a card's width, held to `cardBounds`' width, and say what it took. MapLibre
   * stands a card on its point by a share of its own width, so the tip stays
   * on the point as it changes; `setMaxWidth` runs the library's update.
   */
  sizeCard(popup: Popup, width: number): number
  /**
   * Hold a card at the width it stands at now, its content box's alone, so
   * nothing that lands in it later widens it and moves it on its point (TJ,
   * 2026-11-04). The popup's ceiling stays the one it opened under, since
   * the card is already no wider than that. The width held is the least a
   * reader's drag takes the card to (`cardBounds`).
   */
  holdCard(popup: Popup): void
  /**
   * Fit an open card again, as `openCard` fits a new one: its body measured
   * uncapped and capped between the floor and the ceiling, or stood at
   * `body`, the height a reader dragged it to, its side the one the fit picks, and the map panned by
   * the fit's move. For a table row's card that changed size around its
   * flight (TJ, 2026-11-04), so a card that grew stands whole rather than
   * hanging off an edge or keeping a cap measured on the shorter card. Where
   * its point stands now, once the flight has landed; or, given `markerAt`
   * and no `pan`, where the flight in the air will set it down, the move
   * handed back for the caller to steer the flight by. Says the body's cap,
   * the move, and the card's box as fitted.
   */
  refit(
    popup: Popup,
    options?: { body?: number | null; avoid?: readonly Rect[]; markerAt?: Point; pan?: boolean },
  ): { capped: number | null; dx: number; dy: number; size: { width: number; height: number } } | null
  /**
   * Open a card on the board, placed where it shows the most of itself
   * (#738): every card the map opens, a destination's, a fire's, a closure's
   * or a plume's, is fitted, capped and panned the same way here, rather than
   * one kind of card being placed and the rest opening wherever they were
   * clicked. Never closeOnClick: that is fixed when a popup is made, so an
   * open popup could not be told to survive the shift-click that pins a
   * second one. Dismissal is the board's. `content` is the card already drawn
   * (`map/cardRoot.ts`), since the fit measures it here.
   */
  openCard(at: maplibregl.LngLatLike, content: HTMLElement, options?: MapCardOptions): PlacedCard
  /**
   * Open a popup that is one bare button rather than a card, like the ring's
   * remove-point: no card frame, no close button, and no fit, since it is
   * smaller than the handle it stands on.
   */
  openBare(
    at: maplibregl.LngLatLike,
    content: ReactElement,
    options: { owner?: MapTarget; offset?: maplibregl.Offset },
  ): Popup
  /** Close every popup, or every one this kind of thing owns. */
  closeAll(owner?: MapTarget): void
}

export function mountMapPopups(
  map: maplibregl.Map,
  deps: {
    controller: MapController
    board: PopupBoard
    /** Extend the ring: a click on bare map in draw mode. */
    addPoint: (pt: [number, number]) => void
  },
): MapPopups {
  const { controller, board } = deps
  const targets: MapPopupTarget[] = []
  const points: MapPointTarget[] = []
  const pointListeners: ((kind: MapTarget) => void)[] = []
  // The latest pointer move, so a cursor answer that needed a tile decoded
  // is dropped once the pointer has moved on.
  let moveSeq = 0
  // Where the mouse rests over the map, so the cursor can be decided again
  // when a picture changes under it without a move (#748); null once it has
  // left the map.
  let resting: { point: maplibregl.Point; dragging: boolean } | null = null

  // A coordinate however a caller spells it.
  const lngLatOf = (at: maplibregl.LngLatLike): { lng: number; lat: number } =>
    Array.isArray(at) ? { lng: at[0], lat: at[1] } : 'lon' in at ? { lng: at.lon, lat: at.lat } : at
  // A map scrolled past the antimeridian reports a longitude outside
  // -180..180, which no tile and no source knows. One inside it is kept as
  // given: the wrap's arithmetic moves the last digits of a longitude it
  // does not need to move.
  const wrap = (lng: number) => (lng < -180 || lng > 180 ? (((lng + 180) % 360) + 360) % 360 - 180 : lng)
  const pointOf = (lngLat: { lng: number; lat: number }): MapPoint => ({
    lng: wrap(lngLat.lng),
    lat: lngLat.lat,
    zoom: map.getZoom(),
  })
  const pointsOn = () => {
    const live = points.filter((p) => p.shown()).map((p) => p.target)
    return pointTargetsToAsk(live).map((kind) => points.find((p) => p.target === kind)!)
  }

  // Every registered layer the map has drawn, asked together, because the
  // rank reads the whole set rather than a series of answers: one query for
  // the layers hit exactly and one per margin a target asks for. A hidden
  // layer is not queried, which is what keeps a ring handle out of a click
  // outside draw mode (#119).
  function targetsAt(point: maplibregl.Point) {
    const bySlop = new Map<number, string[]>()
    for (const t of targets) {
      const drawn = t.layers.filter((id) => map.getLayer(id))
      if (drawn.length > 0) bySlop.set(t.slopPx ?? 0, [...(bySlop.get(t.slopPx ?? 0) ?? []), ...drawn])
    }
    const features = [...bySlop].flatMap(([slop, layers]) =>
      map.queryRenderedFeatures(
        slop === 0
          ? point
          : [
              [point.x - slop, point.y - slop],
              [point.x + slop, point.y + slop],
            ],
        { layers },
      ),
    ).filter((f) => targets.find((t) => t.layers.includes(f.layer.id))?.accepts?.(f) ?? true)
    const hit = new Set(features.map((f) => f.layer.id))
    const under = targets.filter((t) => t.layers.some((id) => hit.has(id))).map((t) => t.target)
    return { under, features }
  }

  let spotOpener: ((at: maplibregl.LngLat) => void) | null = null

  map.on('click', (e) => {
    const { under, features } = targetsAt(e.point)
    const closed = isPinning(e) ? 0 : board.closeAll()
    const drawing = controller.inputs.drawing
    const grounds = closed > 0 ? targets.filter((t) => t.ground).map((t) => t.target) : []
    const ranked = rankedTargets(drawing, under).filter((kind) => !grounds.includes(kind))
    const open = () => {
      for (const kind of ranked) {
        const target = targets.find((t) => t.target === kind)!
        const feature = target.layers
          .map((id) => features.find((f) => f.layer.id === id))
          .find((f) => f !== undefined)
        if (feature && target.open({ feature, lngLat: e.lngLat, point: e.point }) !== false) return
      }
      if (drawing) deps.addPoint([e.lngLat.lng, e.lngLat.lat])
      // A click that closed a card has done what the reader meant by it.
      else if (closed === 0) api.openSpot(e.lngLat)
    }
    // A click that opens a card, on a marker, a dot, a label, a hazard or
    // bare map, lowers a phone's results sheet first, as a table row's press
    // does, and the card opens once it is down, fitted to the map it leaves
    // (TJ, 2026-11-04). A ring being drawn opens nothing but its handles'
    // buttons, and a click that only closed a card opens nothing at all.
    if (!drawing && (ranked.length > 0 || closed === 0)) controller.inputs.lowerSheetFirst(open)
    else open()
  })

  // The cursor follows the same rule as the click, read on every move over
  // the map rather than on each layer's enter and leave: two overlapping
  // layers each reset the cursor on leaving, so one could clear the pointer
  // the other still owed.
  //
  // A move with a button held is the map being dragged: the cursor is left to
  // MapLibre's grabbing hand, which a pointer over a plume or a fire would
  // otherwise cover, and nothing is asked of the map on every frame of a pan.
  //
  // Over no shape, the pictures are asked whether they painted here, which
  // reads the copy of their tile and asks nothing of anyone. A tile not yet
  // ready to read answers a moment later, and only if the pointer has not
  // moved on since. Never while the ring is drawn, where a click on scenery
  // places a corner.
  map.on('mousemove', (e) => {
    const dragging = Boolean((e.originalEvent as MouseEvent | undefined)?.buttons)
    resting = { point: e.point, dragging }
    decideCursor(e.point, e.lngLat, dragging)
  })
  map.on('mouseout', () => {
    resting = null
    hoverOn(null)
  })

  // Tell each target that lights what it would open whether it is the one a
  // click here goes to, and with which of its features.
  function hoverOn(top: { target: MapTarget; feature: maplibregl.MapGeoJSONFeature } | null) {
    for (const t of targets) if (t.hover) t.hover(top?.target === t.target ? top.feature : null)
  }

  function decideCursor(point: maplibregl.Point, lngLat: maplibregl.LngLat, dragging: boolean) {
    const seq = ++moveSeq
    if (targets.some((t) => t.holdsCursor?.())) return
    const canvas = map.getCanvas()
    if (dragging) {
      canvas.style.cursor = ''
      hoverOn(null)
      return
    }
    const drawing = controller.inputs.drawing
    const { under, features } = targetsAt(point)
    const cursor = mapCursor(drawing, under)
    canvas.style.cursor = cursor
    const [first] = rankedTargets(drawing, under)
    const owner = targets.find((t) => t.target === first)
    const feature = owner?.layers.map((id) => features.find((f) => f.layer.id === id)).find((f) => f !== undefined)
    hoverOn(owner && feature ? { target: owner.target, feature } : null)
    if (cursor !== '' || drawing) return
    const live = pointsOn()
    if (live.length === 0) return
    const at = pointOf(lngLat)
    const answers = live.map((p) => p.paints(at))
    if (answers.includes(true)) {
      canvas.style.cursor = 'pointer'
      return
    }
    const pending = answers.filter((a): a is Promise<boolean> => a instanceof Promise)
    if (pending.length === 0) return
    void Promise.all(pending.map((a) => a.catch(() => false))).then((painted) => {
      if (seq === moveSeq && painted.includes(true)) canvas.style.cursor = 'pointer'
    })
  }

  // The part of the map a card can be seen in: above the results sheet. Its
  // height is what a card's body floor and ceiling are shares of.
  const regionNow = (): Rect => {
    const canvas = map.getCanvas()
    return { left: 0, top: 0, right: canvas.clientWidth, bottom: canvas.clientHeight - controller.inputs.cameraPadBottomPx }
  }

  // The width each card opened at, its content box as MapLibre first drew
  // it, which is what the card's own lines ask for: a reader's drag stops at
  // it, and a width a drag on a narrower card left never narrows it (TJ,
  // 2026-11-04).
  const opened = new WeakMap<Popup, number>()
  const contentWidth = (popup: Popup): number => {
    const el = popup.getElement()
    // Optional: a test's stub popup has no DOM, or a content box it does not measure.
    const box = el?.querySelector?.<HTMLElement>('.maplibregl-popup-content')
    // Its exact width, taken up to the next whole pixel: `offsetWidth` takes the nearest,
    // and a card held a fraction narrower than its name wrapped "Grand Rapids"
    // that stood on one line a moment before (record 0483).
    const exact = box?.getBoundingClientRect?.().width
    return exact ? Math.ceil(exact) : (box?.offsetWidth ?? el?.offsetWidth ?? 0)
  }
  // The room a card has where it stands, its point where the map puts it now
  // and its side the one it opened on; none for a test's stub popup, which
  // has no place on the map.
  const roomOf = (popup: Popup) => {
    const at = popup.getLngLat?.()
    if (!at) return null
    const anchor: PopupSide = popup.options?.anchor === 'bottom' ? 'bottom' : 'top'
    return standingRoom(map.project(at), anchor, regionNow())
  }
  const widthRange = (popup: Popup) => {
    const range = cardWidthRange(map.getCanvas().clientWidth, opened.get(popup) ?? 0)
    const room = roomOf(popup)
    return room ? { min: range.min, max: Math.max(range.min, clamp(room.width, 0, range.max)) } : range
  }

  // The card's box, which MapLibre sizes to its content up to the popup's
  // max width: an explicit width on it and the same max width on the popup
  // make the card that wide whatever its content.
  const sizeTo = (popup: Popup, width: number): number => {
    const { min, max } = widthRange(popup)
    const px = Math.round(clamp(width, min, max))
    const content = popup.getElement()?.querySelector?.<HTMLElement>('.maplibregl-popup-content')
    // Optional: a test's stub content box has no style.
    if (content?.style) content.style.width = `${px}px`
    popup.setMaxWidth(`${px}px`)
    return px
  }

  // A wheel over a card that is the map's is handed to it (`wheelIsTheMaps`
  // in `utils/popup/popupFit.ts`): a card stands outside the box MapLibre
  // listens for the wheel on, so the same wheel is sent there, where the map
  // zooms about the cursor as it does for any other.
  let mapWheelAt = Number.NEGATIVE_INFINITY
  map.on('wheel', (e) => {
    mapWheelAt = e.originalEvent?.timeStamp ?? mapWheelAt
  })
  const wheelOver = (e: WheelEvent) => {
    const body = (e.target as Element | null)?.closest?.<HTMLElement>(`[${POPUP_BODY_ATTR}]`)
    const scrolls = body != null && body.scrollHeight > body.clientHeight
    if (!wheelIsTheMaps({ pinch: e.ctrlKey, sinceMapWheelMs: e.timeStamp - mapWheelAt, scrolls })) return
    e.preventDefault()
    e.stopPropagation()
    map.getCanvasContainer().dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaX: e.deltaX,
        deltaY: e.deltaY,
        deltaMode: e.deltaMode,
        clientX: e.clientX,
        clientY: e.clientY,
        ctrlKey: e.ctrlKey,
        shiftKey: e.shiftKey,
        metaKey: e.metaKey,
      }),
    )
  }

  // Every popup, card or bare, is made here and put on the board.
  const make = (
    at: maplibregl.LngLatLike,
    content: HTMLElement,
    owner: MapTarget | readonly MapTarget[] | undefined,
    options: maplibregl.PopupOptions,
  ) => {
    const popup = new Popup({ ...options, closeOnClick: false }).setLngLat(at).setDOMContent(content).addTo(map)
    // The app's card on the box the library built (record 0222).
    popup.getElement()?.querySelector('.maplibregl-popup-content')?.classList.add(...POPUP_FACE.split(' '))
    // Optional: a test's stub element takes no listeners.
    popup.getElement()?.addEventListener?.('wheel', wheelOver, { passive: false })
    // It comes and goes as a menu does (record 0415).
    enterPopup(popup.getElement())
    leaveOnRemove(popup)
    board.track(popup, owner)
    return popup
  }

  // What stands over the map inside the part of it a card can be seen in,
  // in the container's pixels: every surface that names itself
  // `data-map-overlay` (the button column at the top left, the legend box
  // under it) plus whatever the caller names. Found through the container's
  // document rather than handed in, because a card a click opens has no
  // caller to hand it anything.
  //
  // Measured at every fit rather than kept, because a phone's foot rides the
  // results sheet and its credit line opens and folds. A surface that draws
  // nothing, one hidden at this width, measures empty and is left out, since
  // its rect is the page's corner rather than anything over the map.
  const obstacles = (avoid: readonly Rect[]): Rect[] => {
    const container = map.getContainer()
    const box = container.getBoundingClientRect()
    const overlays = [...(container.ownerDocument?.querySelectorAll('[data-map-overlay]') ?? [])]
    return [...overlays.map((el) => el.getBoundingClientRect()), ...avoid]
      .filter((r) => r.right > r.left && r.bottom > r.top)
      .map((r) => ({
        left: r.left - box.left,
        top: r.top - box.top,
        right: r.right - box.left,
        bottom: r.bottom - box.top,
      }))
  }

  // The height a reader's drag left, held to the range this map gives the
  // card's body, set on it, and said. Held to the whole free map rather than
  // the room on the side the card stood on: a re-fit picks the side after
  // this, and the room on the old side of a point near the map's top would
  // shrink a card that turns to hang below it, where it has room to spare.
  const standBody = (popup: Popup, body: HTMLElement, px: number): number => {
    const el = popup.getElement()
    const chrome = (el?.offsetHeight ?? 0) - body.offsetHeight
    const { min, max } = dragBodyRange(regionNow(), chrome, bodyContentHeight(body))
    const height = Math.round(clamp(px, min, max))
    fixPopupBody(body, height)
    return height
  }

  const api: MapPopups = {
    register(target) {
      targets.push(target)
    },
    registerPoint(target) {
      points.push(target)
    },
    registerSpot(open) {
      spotOpener = open
    },
    openSpot(at) {
      // Wrapped, so the spot's title, its link and the destination it adds
      // carry a longitude a tile or a share link knows.
      const { lng, lat } = pointOf(lngLatOf(at))
      spotOpener?.({ lng, lat } as maplibregl.LngLat)
    },
    pointKinds() {
      return pointsOn().map((p) => p.target)
    },
    readPoint(kind, at, signal, again = false) {
      const target = points.find((p) => p.target === kind)
      if (!target?.shown()) return null
      const point = pointOf(lngLatOf(at))
      return again && target.refresh ? target.refresh(point, signal) : target.read(point, signal)
    },
    onPointChange(listen) {
      pointListeners.push(listen)
    },
    refreshPoint(kind) {
      if (resting && !resting.dragging) {
        const { x, y } = resting.point
        decideCursor(resting.point, map.unproject([x, y]), false)
      }
      for (const listen of pointListeners) listen(kind)
    },
    bodyCap(popup, stand = true) {
      const el = popup.getElement()
      const body = el?.querySelector?.<HTMLElement>(`[${POPUP_BODY_ATTR}]`)
      // Optional: a test's stub popup has no place on the map.
      const at = popup.getLngLat?.()
      if (!el || !body || !at) return null
      // The card as it stands: on the side it opened on, over the point it
      // opened at, against the free map as it is now. What hangs past the
      // edge, and the breath the fit keeps from it, comes off the body.
      const anchor: PopupSide = popup.options?.anchor === 'bottom' ? 'bottom' : 'top'
      const region = regionNow()
      // A card the reader has moved the map under stands where they left
      // it, so the edge it may hang past is no measure of it and the map is
      // not panned for it (TJ, 2026-11-04): only the ceiling holds.
      if (!stand) {
        const { ceiling } = bodyBounds(region)
        return body.offsetHeight > ceiling ? ceiling : null
      }
      const figure = figureOf(map.project(at), { width: el.offsetWidth, height: el.offsetHeight }, anchor)
      const over = anchor === 'top' ? figure.bottom - region.bottom : region.top - figure.top
      const { cap, pan } = grownBodyCap(body.offsetHeight, over + FIT_MARGIN_PX, region)
      // The floor ran past the edge: the map brings it in, the point moving
      // up for a card hanging below it and down for one standing above.
      if (pan > 0) map.panBy([0, anchor === 'top' ? pan : -pan], { duration: POPUP_PAN_MS }, CARD_FIT_MOVE)
      return cap
    },
    cardBounds(popup, avoid = []) {
      const el = popup.getElement()
      const body = el?.querySelector?.<HTMLElement>(`[${POPUP_BODY_ATTR}]`)
      const chrome = (el?.offsetHeight ?? 0) - (body?.offsetHeight ?? 0)
      const content = body ? bodyContentHeight(body) : 0
      const width = widthRange(popup)
      const region = regionNow()
      const drag = dragBodyRange(region, chrome, content, roomOf(popup)?.height)
      // Optional: a test's stub popup has no place on the map.
      const at = popup.getLngLat?.()
      if (!el || !at) return { width, body: drag, clear: (w, b) => ({ width: w, body: b }) }
      const marker = map.project(at)
      const anchor: PopupSide = popup.options?.anchor === 'bottom' ? 'bottom' : 'top'
      // A body that stands taller than the drag's most keeps as the most
      // whatever of it stands on the map. The app caps an opening body by the
      // map's edge alone, where the drag's range keeps the fit's breath from
      // that edge: eight pixels apart, so a card opened at the cap shrank on
      // the first move of a drag that asked it to grow (found when the
      // score's section made a ranked card that tall, record 0359).
      const past =
        anchor === 'top' ? marker.y + el.offsetHeight - region.bottom : region.top - (marker.y - el.offsetHeight)
      const stood = Math.max(0, (body?.offsetHeight ?? 0) - Math.max(0, past))
      const range = { min: drag.min, max: Math.max(drag.max, stood) }
      // What the card stands over already is not the drag's to clear.
      const stands = figureOf(marker, { width: el.offsetWidth, height: el.offsetHeight }, anchor)
      const ahead = obstacles(avoid).filter(
        (o) => !(o.left < stands.right && o.right > stands.left && o.top < stands.bottom && o.bottom > stands.top),
      )
      const least = { width: width.min, height: chrome + range.min }
      // The card as the drag starts, which stands over none of `ahead`.
      const opened = { width: el.offsetWidth, height: el.offsetHeight }
      return {
        width,
        body: range,
        clear(w, b) {
          const start = { width: el.offsetWidth, height: el.offsetHeight }
          const asked = { width: w, height: chrome + b }
          const size = clearSize(marker, anchor, start, asked, least, ahead)
          // Never under the size the card had as the drag started, where the
          // reader asked for that much: a surface inside the fit's breath,
          // which the card does not stand over, stopped the first move short
          // of where the card already was, and a card opened 1.5px beside the
          // map's rows shrank on a drag that asked it to grow (#825, once
          // Inter narrowed the card). The hold is the whole card, both sides
          // at once, never one of them: inside its opening size it stands
          // over nothing ahead, where restoring one side after the clear gave
          // up that side for the other ran the card into a corner.
          const held = { width: Math.min(asked.width, opened.width), height: Math.min(asked.height, opened.height) }
          const out = size.width < held.width || size.height < held.height ? held : size
          return { width: out.width, body: out.height - chrome }
        },
      }
    },
    sizeCard: sizeTo,
    holdCard(popup) {
      const content = popup.getElement()?.querySelector?.<HTMLElement>('.maplibregl-popup-content')
      const width = contentWidth(popup)
      // Optional: a test's stub content box has no style.
      if (content?.style && width > 0) content.style.width = `${width}px`
      // Measured again here, under the cap: a scrolling body's bar can widen
      // the card past what it measured uncapped.
      if (width > 0) opened.set(popup, width)
    },
    refit(popup, { body: chosen = null, avoid = [], markerAt, pan = true } = {}) {
      const el = popup.getElement()
      // Optional: a test's stub popup has no place on the map.
      const at = popup.getLngLat?.()
      if (!el || !at) return null
      const body = el.querySelector?.<HTMLElement>(`[${POPUP_BODY_ATTR}]`) ?? null
      if (body) uncapPopupBody(body)
      const region = regionNow()
      const point = markerAt ?? map.project(at)
      const standing = obstacles(avoid)
      const measure = () => ({ width: el.offsetWidth, height: el.offsetHeight })
      let capped: number | null = null
      if (body && chosen !== null) capped = standBody(popup, body, chosen)
      else if (body) {
        capped = openingBodyCap(point, measure(), body.offsetHeight, region, standing)
        if (capped !== null) capPopupBody(body, capped)
      }
      const size = measure()
      const placed = placePopup(point, size, region, standing)
      // MapLibre reads a popup's side on every update, so the card turns in
      // place and keeps its listeners and its place on the board, where a
      // new card would be a second one for the reader to lose.
      if (popup.options && popup.options.anchor !== placed.anchor) {
        popup.options.anchor = placed.anchor
        popup.setLngLat(at)
      }
      if (pan && (placed.dx !== 0 || placed.dy !== 0)) {
        map.panBy([-placed.dx || 0, -placed.dy || 0], { duration: POPUP_PAN_MS }, CARD_FIT_MOVE)
      }
      return { capped, dx: placed.dx, dy: placed.dy, size }
    },
    openCard(at, content, { owner, result = false, markerAt, avoid = [], pan = true } = {}) {
      // Built hanging below its point, measured, and rebuilt above it only
      // when the fit says so, all before a frame is drawn, because MapLibre
      // fixes a popup's side at construction and this is the one moment its
      // size is known. A card too tall to stand whole in the free map area
      // has its body capped first and scrolls (`capHeight`, TJ 2026-10-08),
      // so the fit then places the card the reader will actually see; the
      // cap keeps the body between a floor and a ceiling of the visible map
      // (`openingBodyCap`, TJ 2026-11-03). Every card opens at this size,
      // whatever a reader dragged another to, as a pinned chart card does
      // (TJ, 2026-11-04).
      const build = (anchor: PopupSide) => {
        const made = make(at, content, owner, { ...popupOptions(map, { result }), anchor, className: POPUP_CARD_CLASS })
        opened.set(made, contentWidth(made))
        return made
      }
      let popup = build('top')
      const measure = () => {
        const el = popup.getElement()
        return { width: el?.offsetWidth ?? 0, height: el?.offsetHeight ?? 0 }
      }
      let card = measure()
      const region = regionNow()
      const point = markerAt ?? map.project(at)
      const standing = obstacles(avoid)
      // The body's height under the cap: whatever the card must lose comes
      // off the body alone, so the title and the band under it stay in view.
      const bodyOf = () => popup.getElement()?.querySelector<HTMLElement>(`[${POPUP_BODY_ATTR}]`) ?? null
      const first = bodyOf()
      const capped = first === null ? null : openingBodyCap(point, card, first.offsetHeight, region, standing)
      const applyCap = () => {
        const body = capped === null ? null : bodyOf()
        if (body) capPopupBody(body, capped!)
      }
      applyCap()
      if (capped !== null) card = measure()
      const placed = placePopup(point, card, region, standing)
      if (placed.anchor !== 'top') {
        // Built again on its other side, not closed: nothing fades.
        removeInstantly(popup)
        popup = build('bottom')
        applyCap()
      }
      // The map comes to the card rather than the card unfurling wherever its
      // point rested (TJ, 2026-09-29): a pan of what the fit asked for, with
      // the point riding along under the tip. `panBy` moves the camera, so
      // its sign is the point's move reversed.
      if (pan && (placed.dx !== 0 || placed.dy !== 0)) {
        map.panBy([-placed.dx || 0, -placed.dy || 0], { duration: POPUP_PAN_MS }, CARD_FIT_MOVE)
      }
      return { popup, dx: placed.dx, dy: placed.dy, capped, size: card }
    },
    openBare(at, content, { owner, offset }) {
      const root = createCardRoot()
      flushCards(() => root.render(content))
      const popup = make(at, root.element, owner, { ...popupOptions(map), closeButton: false, ...(offset !== undefined && { offset }) })
      popup.on('close', root.release)
      return popup
    },
    closeAll(owner) {
      board.closeAll(owner)
    },
  }
  return api
}
