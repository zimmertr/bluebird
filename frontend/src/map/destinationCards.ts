/**
 * Every card that describes a place on the map, opened, kept current and
 * answered in one place (#832, TJ 2026-11-03): a ranked marker's, a pending
 * dot's, a clicked label's and a clicked spot's. What it says is one
 * function's (`cardModel` in `utils/destinationCard.ts`) and what it looks
 * like one component's (`components/MapCard.tsx`); this is what a card needs
 * a map for.
 *
 * Each card used to live in the module that found its click, so the ranked
 * card re-armed its grid after a redraw and the label's did not need to, the
 * pending card answered a remove one way and the label another, and the
 * ground's redraw was written three times. Here a card is a subject and a
 * popup, and every one of them is drawn, redrawn and answered the same way:
 *
 * - **drawn** with what the map knows now: the zoom, the ground under the
 *   point (`groundReadings.ts`), the state outlines a crag's search names its
 *   state by, and for a ranked row everything the table shows of it;
 * - **read** by every layer that is on, each for the section it has at the
 *   card's point (`mapPopups.readPoint`): the hazards within reach and the
 *   pictures painted there. Each is asked before the card is drawn, and
 *   every one that answers at once (a hazard always, a picture whose tile is
 *   decoded) is in the card's first paint, so the fit measures the whole
 *   card and no section pops in under the reader (TJ, 2026-11-03); only a
 *   value still on its way, the snow's numbers, lands later inside its
 *   section. Each is read again when a layer's picture or features change
 *   under it (`onPointChange`), so a fire that arrives after a pan joins the
 *   open cards and a layer switched off leaves them; closing the card aborts
 *   what it was still waiting for;
 * - **redrawn** where it stands whenever any of that changes: a ground read
 *   landing, the outlines arriving, a section landing, a grid column a
 *   reader sized, or a new ranking. React changes only what differs, so a
 *   redraw keeps the card's cap, its scroll, its folds and the reader's
 *   focus, and a card that grew past the free map is capped where it
 *   stands (`bodyCap`), or where the map's move leaves it when it grew in
 *   the air, as under the pan a card opens with; a table row's card is
 *   placed again and its flight steered instead (`steer`, `place`);
 * - **folded** by its chevrons: a fold the reader makes on one card's
 *   section holds for that section on every card until the page is reloaded
 *   (TJ, 2026-11-03), so a reader who shut the smoke on one marker is not
 *   shown it open on the next, and every card it changes is fitted again
 *   (record 0409), so an opened section grows the card rather than
 *   scrolling inside the height it opened at;
 * - **held** at the width it opened at (TJ, 2026-11-04): MapLibre centres a
 *   card on its point, so a card that widened when a value landed would
 *   move both its edges and its × under the reader. The card stands at the width
 *   the fit measured, which is its first paint's, and a line that lands
 *   wider is cut with its ellipsis or wraps;
 * - **sized** by the handle in its bottom-right corner, with a pointer or a
 *   finger (TJ, 2026-11-03): the drag sets the card's width and its body's
 *   height between the bounds the map gives (`cardBounds`, TJ 2026-11-04):
 *   the width from the one it opened at, so no drag cuts the lines the card
 *   asked that width for, and the height from the quarter of the map the
 *   app's cap keeps, or the body's own height where it holds less, both up
 *   to the room the card has where it stands, so no drag takes it past the
 *   map's edge. The size is that card's alone: the next card opens at its
 *   own, as a pinned chart card does (TJ, 2026-11-04). A double press on the
 *   handle puts the card back at the size it opened at;
 * - **answered** by its one button: a row in the analysis leaves it as the
 *   table's × does, and a place outside it joins it as a search by name does.
 *
 * The click that finds the subject stays with the layer that draws it
 * (`resultsLayer.ts`, `poiPopup.ts`) or the map's own (`mapPopups.ts` for a
 * spot), since only that layer knows how to read its feature.
 */
import type { Popup } from 'maplibre-gl'
import type * as maplibregl from 'maplibre-gl'
import { createElement, type PointerEvent as ReactPointerEvent } from 'react'
import MapCard, { type MapCardHandlers } from '../components/MapCard'
import type { DestinationResult } from '../types'
import { samePoi } from '../utils/basemapPoi'
import { pendingAsResult } from '../utils/customList'
import {
  type CardModel,
  type CardSubject,
  type CardView,
  cardModel,
  sectionOpen,
  subjectPlace,
  subjectPoint,
  subjectType,
} from '../utils/destinationCard'
import { cancelTouchEnd, type PressClock, secondPress } from '../utils/doublePress'
import type { Place } from '../utils/geocode'
import { MAP_TARGETS, type MapTarget } from '../utils/mapClick'
import type { ModelRow } from '../utils/model/modelCompare'
import type { PointAnswer, PointReading, PointSection } from '../utils/pointReadout'
import {
  POPUP_BODY_ATTR,
  capPopupBody,
  compactGrid,
  fixPopupBody,
} from '../utils/popup/popupChrome'
import { clamp } from '../utils/numbers'
import type { Point as ScreenPoint, Rect } from '../utils/popup/popupFit'
import { loadUsStates, usStatesNow } from '../utils/usStatesLoad'
import { afterReact, type CardRoot, createCardRoot, flushCards } from './cardRoot'
import type { MapController } from './controller'
import type { GridHeads } from './gridHeads'
import type { GroundReadings } from './groundReadings'
import { CARD_FIT_MOVE, type MapPopups } from './mapPopups'
import { beforeSlide, slideSection } from './sectionSlide'
import type { SpotMarkers } from './spotMarkers'

/** Where a card opens, beyond its point. */
export interface CardOpenOptions {
  /**
   * Where the card's point WILL stand, in the map container's pixels, for a
   * caller about to fly it there, as a table row's centring is.
   */
  markerAt?: ScreenPoint
  /** What else stands over the map, as viewport rects. */
  avoid?: readonly Rect[]
  /** Whether the map pans by the fit's move; a caller folding it into a flight says no. */
  pan?: boolean
  /**
   * For a caller flying the card's point to `markerAt`: asked when the card
   * changes size while the flight is in the air, so the caller can place it
   * again (`place`) and steer the flight to where that fit puts it, and the
   * card lands whole rather than being moved after it has landed.
   */
  steer?: () => void
}

/** A card on the map, and the move its fit asked of the map. */
export interface OpenedCard {
  popup: Popup
  dx: number
  dy: number
}

export interface DestinationCards {
  /** Open a card on this subject, fitted, capped and placed as every card is (`openCard`). */
  open(subject: CardSubject, at: maplibregl.LngLatLike, options?: CardOpenOptions): OpenedCard
  /**
   * Redraw every open card from the inputs as they stand. A ranked card finds
   * its row again among the displayed rows, so a new ranking moves its rank
   * and the number it marks, and a column the reader hides leaves it.
   */
  refresh(): void
  /** Whether a ranked card stands open on this destination. */
  hasOpenRanked(at: { latitude: number; longitude: number }): boolean
  /**
   * Fit the card standing on this point ahead of a flight again, for where
   * the flight will now set its point down (`markerAt`), and say the move,
   * which the caller folds into the flight it sends again: a flight aimed
   * again after a resize (record 0202) or after the card changed size in the
   * air (`steer`). Undefined where no such card stands, as one the reader
   * closed since.
   */
  place(at: { latitude: number; longitude: number }, options: { markerAt: ScreenPoint; avoid?: readonly Rect[] }):
    | { dx: number; dy: number }
    | undefined
  /**
   * Take the cards that stand where a fit placed them, as the map is about to
   * change size, and hand back what fits them again once it has. A resize
   * keeps the map's centre, so a card stands on a point that moved by half
   * the change and can run past the map's edge: the tutorial's Markers card
   * did, when a preview banner shortened the map after the card was framed.
   * Taken before the resize because MapLibre's resize starts a move of its
   * own, which loosens every card. A card the map moved under is the
   * reader's to place, and one riding a flight is aimed with it.
   */
  standing(): () => void
}

/** One open card, with what redraws it. */
interface Card {
  popup: Popup
  subject: CardSubject
  /** What React draws it into. */
  root: CardRoot
  /** What each press on it does, the same functions for as long as it stands. */
  handlers: MapCardHandlers
  /** What it says, as text, so a redraw that changes nothing draws nothing. */
  drawn: string
  /** The height its body was capped to, or null. */
  capped: number | null
  /**
   * The destination a label or a spot is registered as, or null. Held on the
   * card rather than re-read from the controller after a press: the
   * controller catches up on React's next render, and the button flips on
   * this one.
   */
  registered: Place | null
  /** What each layer said at its point, by the layer's target. */
  sections: Map<MapTarget, PointSection>
  /** Aborts every reading for it when it closes. */
  reading: AbortController
  /** Each layer's latest ask, so a slower answer cannot paint over a newer one. */
  seq: Map<MapTarget, number>
  /** Whether its cap waits for the map's move to end (`capWhenStill`). */
  capping: boolean
  /**
   * Whether the map has moved under it since it was placed, by the reader's
   * hand or the app's, any move but a card fit's own pan and the flight a
   * table row's card rides. Its place is the reader's from then on (TJ,
   * 2026-11-04): a redraw neither caps it against the map's edge nor pans
   * the map for it, which after a zoom shrank the card and brought it back
   * into view under the reader.
   */
  loose: boolean
  /**
   * Whether its body stands at a height the reader dragged to (`fixPopupBody`),
   * on this card or on one before it, rather than under a cap the app chose:
   * such a body is never capped again, since it holds what the reader asked.
   */
  fixed: boolean
  /**
   * Where a card opened ahead of a table row's flight stands in its one
   * re-fit (TJ, 2026-11-04): `flying` until the flight lands, `landed` from
   * then until the re-fit or the map's next move, and null for every other
   * card and once the re-fit is spent.
   */
  landing: 'flying' | 'landed' | null
  /**
   * Whether it changed size in the air with no flight steered to the new
   * fit, so it re-fits as it lands.
   */
  grew: boolean
  /** What else it was fitted around, which its re-fit is fitted around too. */
  avoid: readonly Rect[]
  /**
   * Its box as the fit last measured it. A redraw that leaves the box as it
   * was moves nothing: the ground's slope, which lands on every card a table
   * row opens, rewrites a line and keeps the height.
   */
  fitted: { width: number; height: number } | null
  /** The opener's `steer`, for a card whose flight can still be aimed again. */
  steer: (() => void) | null
  /** Counts its flights, so a landing heard from one the next replaced is not its own. */
  flights: number
  /**
   * Its handle's last press, since a double press is one gesture on it.
   */
  presses: PressClock
}

// What each kind of card is closed by, when a click elsewhere or an overlay
// switched off clears the board. A spot's card has no owner: what it carries
// is the layers' sections, which leave it when their layer goes off.
const OWNER: Record<Exclude<CardSubject['kind'], 'spot'>, MapTarget> = {
  ranked: 'result',
  pending: 'pending',
  label: 'poi',
}

export function mountDestinationCards(
  map: maplibregl.Map,
  deps: {
    controller: MapController
    popups: MapPopups
    /** The heads of a ranked card's grid, which a reader drags and sizes. */
    gridHeads: GridHeads
    /** The ground under each card's point; with none, no card reads it. */
    ground?: GroundReadings
    /** The marker under each spot's card; with none, a spot's card stands on bare map. */
    spots?: SpotMarkers
  },
): DestinationCards {
  const { controller, popups, gridHeads, ground, spots } = deps
  let cards: Card[] = []
  let refreshing = false
  // Every open spot card the reader has not added stands on a marker (record
  // 0358). One they added stands on its pending dot, or its ranked marker.
  const markSpots = () =>
    spots?.set(cards.filter((c) => c.subject.kind === 'spot' && c.registered === null).map((c) => subjectPoint(c.subject)))
  // Each section the reader folded or opened by hand, by its key, for the
  // session: the default is the card's (`sectionOpen`) until they do.
  const folds = new Map<string, boolean>()

  function viewOf(card: Card): CardView {
    const { subject: s } = card
    const at = subjectPoint(s)
    const shared: CardView = {
      mapZoom: map.getZoom(),
      // A crag's search names its state once the outlines are held; a card
      // opened before they land is redrawn when they do (`open`).
      usStates: usStatesNow(),
      ground: ground?.at(at.lat, at.lon),
      added: card.registered !== null,
      // In the map's rank, whatever order the layers answered in.
      sections: MAP_TARGETS.filter((kind) => card.sections.has(kind)).map((kind) => card.sections.get(kind)!),
      folds,
      // Whether an analysis exists, which folds every section but the
      // score (`sectionOpen`), and the forecast's fine print.
      analyzedAtMs: controller.inputs.analyzedAtMs,
    }
    if (s.kind !== 'ranked') return shared
    const live = controller.inputs
    const row = s.row
    return {
      ...shared,
      columns: live.popupColumns,
      // A per-model row names its own model; a single-model report has one
      // for every row. Same rule as the table's cells.
      modelId: (row as ModelRow).modelId ?? live.modelId,
      times: row.series_times ?? live.times,
      modelFallbackLabel: live.modelFallbackLabel,
      rankedBy: live.byScore ? null : live.sortBy,
      pointSample: live.pointSample,
      compact: compactGrid(map.getCanvas().clientWidth),
      widths: gridHeads.widths(),
      removable: true,
    }
  }

  // Draws each of these cards that now says something else, all in one pass,
  // and says which those were.
  function draw(which: readonly Card[]): Card[] {
    const changed: { card: Card; model: CardModel }[] = []
    for (const card of which) {
      const model = cardModel(card.subject, viewOf(card))
      const drawn = JSON.stringify(model)
      if (drawn === card.drawn) continue
      card.drawn = drawn
      changed.push({ card, model })
    }
    if (changed.length > 0)
      flushCards(() => {
        for (const { card, model } of changed) card.root.render(createElement(MapCard, { model, handlers: card.handlers }))
      })
    return changed.map(({ card }) => card)
  }
  const bodyOf = (card: Card) => card.popup.getElement()?.querySelector?.<HTMLElement>(`[${POPUP_BODY_ATTR}]`) ?? null

  const handlersOf = (card: () => Card): MapCardHandlers => ({
    onAction: () => act(card()),
    onFold: (key) => fold(card(), key),
    onScoreInfo: (button) => controller.inputs.onScoreInfo(button),
    onResizeDown: (e) => resize(card(), e),
    onHeadDown: gridHeads.headDown,
    onEdgeDown: gridHeads.edgeDown,
  })

  // A drag on the handle (TJ, 2026-11-03). MapLibre stands a card centred on
  // its point, so the card grows on both sides and its width takes twice the
  // pointer's travel, which keeps the handle under the pointer. The body
  // takes the travel down, held to the range the map gives it, and stands at
  // that height as the drag goes, so it scrolls under its header where it is
  // shorter than what it holds. The handle captures the pointer, so every
  // move of a drag that leaves the card, or of a finger that leaves the
  // handle, comes to it until the button or the finger lifts. The second
  // press of a double press starts no drag: it puts the card back (`restore`).
  function resize(card: Card, e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0) return
    const handle = e.currentTarget
    const { pointerId } = e
    e.preventDefault()
    e.stopPropagation()
    if (secondPress(card.presses, e)) {
      // The card shrinks out from under the finger, and a click Firefox for
      // Android aimed at the map left under it would open a spot's card.
      if (e.pointerType === 'touch') cancelTouchEnd()
      restore(card)
      return
    }
    handle.setPointerCapture(pointerId)
    // The reader sizes the card now, so no re-fit undoes it.
    card.landing = null
    const el = card.popup.getElement()
    const width0 = el?.offsetWidth ?? 0
    const body0 = bodyOf(card)?.offsetHeight ?? 0
    // The body's range, read once: the card's header does not change under
    // the drag, and the room is the card's where it stands as the drag starts.
    const bounds = popups.cardBounds(card.popup, card.avoid)
    const x0 = e.clientX
    const y0 = e.clientY
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const width = clamp(width0 + 2 * (ev.clientX - x0), bounds.width.min, bounds.width.max)
      const body = bodyOf(card)
      const tall = body ? clamp(body0 + ev.clientY - y0, bounds.body.min, bounds.body.max) : 0
      // Stopped short of the scale, the credits and whatever else stands
      // over the map, where the handle would go under them (TJ, 2026-11-04).
      const clear = bounds.clear(width, tall)
      popups.sizeCard(card.popup, clear.width)
      // A card with no body, a spot with no layer on, sizes its width alone.
      // The ceiling is the app's default and bounds nothing here (TJ,
      // 2026-11-04): the body stands at the height asked for, down to the
      // floor or its own height and up to the room where the card stands.
      if (body) {
        const height = Math.round(clear.body)
        card.capped = height
        card.fixed = true
        fixPopupBody(body, height)
      }
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      handle.removeEventListener('pointercancel', up)
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
    handle.addEventListener('pointercancel', up)
  }

  // A double press on the handle (TJ, 2026-11-04): the card goes back to the
  // size it opened at, the width its own lines asked for and its body under
  // the app's cap. Fitted again as a card that changed size after it landed
  // is, so it stands whole on its point, the map panning where it must.
  function restore(card: Card) {
    card.fixed = false
    popups.sizeCard(card.popup, popups.cardBounds(card.popup).width.min)
    refit(card)
  }

  // A chevron's press: the section folds or opens on every card. The flip is
  // of what the card showed, the default included. Each card that changed is
  // fitted again as it opened (record 0409): it grows to show an opened
  // section and shrinks with a folded one, where its old cap kept the height
  // it opened at and scrolled an opened grid inside it (the maintainer,
  // 2026-12-11). The card pressed pans the map where it must to stand whole,
  // as opening does; the others fit where they stand, so one press never
  // moves the map twice. A card the reader sized keeps their height. The fit
  // reads each card at its final size, and the section slides to it after.
  function fold(card: Card, key: string) {
    const opens = card.sections.get(key as MapTarget)?.opens
    folds.set(key, !sectionOpen(key, folds, controller.inputs.analyzedAtMs != null, opens))
    const before = new Map(cards.map((c) => [c, beforeSlide(c.popup.getElement(), key, bodyOf(c))]))
    const changed = draw(cards)
    for (const c of changed) refit(c, c === card)
    for (const c of changed) slideSection(c.popup.getElement(), key, before.get(c)!, bodyOf(c), c === card)
  }

  // The button. Reads the card's subject at the press, so a ranked card a new
  // ranking moved onto another row removes that row.
  function act(card: Card) {
    const s = card.subject
    const inputs = controller.inputs
    switch (s.kind) {
      case 'ranked':
        // The row's ×, which takes the card with it, since the row leaves.
        inputs.onRemoveResult(s.row)
        card.popup.remove()
        return
      case 'pending':
        // The pending row's ×, whatever named it (TJ, 2026-11-03): a removal
        // the Removed list can restore, as a ranked row's is.
        inputs.onRemoveResult(pendingAsResult(s.pending))
        card.popup.remove()
        return
      default:
        if (card.registered) {
          inputs.onRemovePoi(card.registered.lat, card.registered.lon)
          card.registered = null
        } else {
          const place = subjectPlace(s)!
          inputs.onAddPoi(place)
          card.registered = place
        }
        markSpots()
        write([card])
    }
  }

  // Each card as it now stands, drawn where it changed and then held to its
  // size. `grown` says what the map reads at the point landed, a layer's
  // section or the ground, which is what a table row's card re-fits for; a
  // press is the reader's and moves nothing, and a fold fits its cards itself
  // (`fold`).
  function write(which: readonly Card[], grown = false) {
    const standing = which.filter((card) => cards.includes(card))
    const scrolled = new Map(standing.map((card) => [card, bodyOf(card)?.scrollTop ?? 0]))
    for (const card of draw(standing)) settle(card, grown, scrolled.get(card)!)
  }

  function settle(card: Card, grown: boolean, scrolled: number) {
    const body = bodyOf(card)
    // A card that grew past the free map, a value having landed in it, is
    // capped where it stands; one capped already keeps its cap. While the
    // map moves, the point is somewhere along the way, as it is under a
    // table row's flight, and a cap measured there is a keyhole or nothing.
    // A table row's card that changes size in its flight is placed again
    // and its flight steered to the new place, so it lands whole; one that
    // changes size after it lands is fitted again once (`land`). A redraw
    // that leaves its box as it was moves nothing.
    if (card.landing === 'flying') {
      if (grown && resized(card)) {
        card.grew = true
        card.steer?.()
      }
    } else if (card.landing === 'landed') {
      if (grown && resized(card)) refit(card)
    } else if (body && card.capped === null) {
      // A card the map moved under takes the ceiling alone, wherever it is.
      if (card.loose) card.capped = popups.bodyCap(card.popup, false)
      else if (map.isMoving()) capWhenStill(card)
      else card.capped = popups.bodyCap(card.popup)
    }
    if (body && card.capped !== null) (card.fixed ? fixPopupBody : capPopupBody)(body, card.capped)
    // A re-fit measures the body uncapped, which runs its scroll to the top.
    if (body && body.scrollTop !== scrolled) body.scrollTop = scrolled
  }

  // Whether the card's box is not the one its fit measured.
  function resized(card: Card): boolean {
    const el = card.popup.getElement()
    if (!el || !card.fitted) return false
    return el.offsetWidth !== card.fitted.width || el.offsetHeight !== card.fitted.height
  }

  // A table row's card opens before its flight, and the layers that fetch
  // for the view the flight lands on (the hazards, the snow's tiles) answer
  // only once it has: their sections join the card after the fit placed it
  // (TJ, 2026-11-04). A section that joins in the air steers the flight
  // (`steer`); so the card fits again once, as it lands where it changed
  // size in the air with no flight steered for it, or at the first change
  // after, and the map's next move ends the wait, the card's place being the
  // reader's from then on.
  //
  // The landing is heard from the flight's own `moveend`, armed at its
  // `movestart`: a flight sent again starts by stopping the one in the air,
  // which ends that one with a `moveend` of its own.
  function land(card: Card) {
    card.landing = 'flying'
    const flight = ++card.flights
    const started = () => {
      map.off('movestart', started)
      if (card.flights === flight) map.on('moveend', landed)
    }
    const landed = () => {
      map.off('moveend', landed)
      if (!cards.includes(card) || card.flights !== flight || card.landing !== 'flying') return
      if (card.grew && resized(card)) {
        refit(card)
        return
      }
      card.landing = 'landed'
      const moved = () => {
        map.off('movestart', moved)
        if (card.landing === 'landed') card.landing = null
      }
      map.on('movestart', moved)
    }
    map.on('movestart', started)
  }

  // The one re-fit: the body measured afresh between the floor and the
  // ceiling, the side and the pan the fit asks for, as `openCard` does, or
  // with no pan where the caller says so.
  function refit(card: Card, pan = true) {
    card.landing = null
    card.loose = false
    card.capped = popups.refit(card.popup, { body: card.fixed ? card.capped : null, avoid: card.avoid, pan })?.capped ?? null
  }

  // The cap a card that grew in the air takes where the move set it down.
  function capWhenStill(card: Card) {
    if (card.capping) return
    card.capping = true
    const still = () => {
      map.off('moveend', still)
      card.capping = false
      if (!cards.includes(card) || card.capped !== null) return
      card.capped = popups.bodyCap(card.popup, !card.loose)
      const body = bodyOf(card)
      if (body && card.capped !== null) capPopupBody(body, card.capped)
    }
    map.on('moveend', still)
  }

  // One layer's section for the card, asked where the card stands: landed
  // at once where the layer answers at once, else when it answers, and again
  // when a value it was still asking for lands (`later`). Taken off the card
  // where the layer has nothing there or is off. A layer's answer that
  // arrives after the card asked it again is dropped, and one that fails is
  // warned about and leaves the card as it was. Landing writes the card,
  // which a card not yet drawn skips: its first paint is drawn with
  // whatever landed (`open`).
  function read(card: Card, kind: MapTarget, again: boolean) {
    const seq = (card.seq.get(kind) ?? 0) + 1
    card.seq.set(kind, seq)
    const stale = () => card.reading.signal.aborted || card.seq.get(kind) !== seq
    const failed = (err: unknown) => {
      if (!card.reading.signal.aborted) console.warn(`The ${kind} reading failed`, err)
    }
    const land = (reading: PointReading | null) => {
      if (stale()) return
      if (reading === null) card.sections.delete(kind)
      else card.sections.set(kind, reading.section)
      write([card], true)
      reading?.later
        ?.then((section) => {
          if (stale()) return
          card.sections.set(kind, section)
          write([card], true)
        })
        .catch(() => {})
    }
    const at = subjectPoint(card.subject)
    let answer: PointAnswer
    try {
      answer = popups.readPoint(kind, { lng: at.lon, lat: at.lat }, card.reading.signal, again)
    } catch (err) {
      failed(err)
      return
    }
    if (answer instanceof Promise) answer.then(land).catch(failed)
    else land(answer)
  }

  // The displayed row a ranked card now stands for: the same row where it is
  // still shown, else the row at its coordinates from the same model, since a
  // comparison stands one row per model on each destination and a card must
  // not swap models. A row the presentation no longer shows keeps the numbers
  // it was opened on and loses its rank, rather than closing under the reader
  // (TJ, 2026-10-08).
  function rerank(row: DestinationResult): CardSubject {
    const shown = controller.inputs.results
    const model = (row as ModelRow).modelId
    const now = shown.includes(row)
      ? row
      : shown.find(
          (r) => r.latitude === row.latitude && r.longitude === row.longitude && (r as ModelRow).modelId === model,
        )
    return now ? { kind: 'ranked', row: now, rank: shown.indexOf(now) + 1 } : { kind: 'ranked', row, rank: '' }
  }

  function refresh(grown = false) {
    for (const card of cards) if (card.subject.kind === 'ranked') card.subject = rerank(card.subject.row)
    write(cards, grown)
  }

  // Which destination a label or a spot already is, among those the reader
  // named. A label matches by name and distance, as a search's result does;
  // a spot by the coordinate it registers at.
  function registeredAs(s: CardSubject): Place | null {
    const named = controller.inputs.searchedPlaces
    if (s.kind === 'label') return named.find((p) => samePoi(s.poi, p)) ?? null
    if (s.kind === 'spot') {
      const at = subjectPoint(s)
      return named.find((p) => p.lat === at.lat && p.lon === at.lon) ?? null
    }
    return null
  }

  // Every move but a fit's own pan loosens the cards that stand placed. One
  // riding a table row's flight is placed where the flight lands, so the
  // flight is not a move under it.
  map.on('movestart', (e: unknown) => {
    if ((e as Partial<typeof CARD_FIT_MOVE> | undefined)?.cardFit) return
    for (const card of cards) if (card.landing !== 'flying') card.loose = true
  })
  ground?.onRead(() => refresh(true))
  gridHeads.onResize(() => refresh())
  // A layer whose picture or features changed is read again by every card,
  // which takes its section off where it now has nothing or is off. Only a
  // card that carries the layer's section is asked through its `refresh`;
  // every other is asked as a card opening there would be, so a card open
  // while the radar comes on over a dry point says what one opened after it
  // does: nothing, rather than the no-echo line a frame change keeps on a
  // card that had an echo.
  //
  // A layer switched on or off says so from a React effect, so the cards wait
  // for React to finish before they draw (`afterReact`).
  popups.onPointChange((kind) =>
    afterReact(() => {
      for (const card of cards) read(card, kind, card.sections.has(kind))
    }),
  )

  return {
    open(subject, at, { markerAt, avoid, pan = true, steer } = {}) {
      const root = createCardRoot()
      const card: Card = {
        popup: null as unknown as Popup,
        subject,
        root,
        handlers: handlersOf(() => card),
        drawn: '',
        capped: null,
        registered: registeredAs(subject),
        sections: new Map(),
        reading: new AbortController(),
        seq: new Map(),
        capping: false,
        loose: false,
        fixed: false,
        landing: null,
        grew: false,
        avoid: avoid ?? [],
        fitted: null,
        steer: steer ?? null,
        flights: 0,
        presses: { current: null },
      }
      // Every layer that is on, asked for what it has here before the card
      // is drawn, so each that answers at once is in the card the fit
      // measures and places, and on a table row's card, in the move the
      // flight folds in. One still decoding its tile lands a moment later.
      for (const kind of popups.pointKinds()) read(card, kind, false)
      draw([card])
      const placed = popups.openCard(at, root.element, {
        owner: subject.kind === 'spot' ? undefined : OWNER[subject.kind],
        result: true,
        markerAt,
        avoid,
        pan,
      })
      card.popup = placed.popup
      card.capped = placed.capped
      card.fitted = placed.size
      // Held at the width the fit measured, its first paint's, so nothing
      // that lands later widens it and moves it on its point (TJ, 2026-11-04):
      // the snow's numbers, a section a layer answers a moment late, the
      // ground's slope.
      popups.holdCard(placed.popup)
      // A point given for where the card WILL stand is a flight to come.
      if (markerAt) land(card)
      // The tutorial's marker step frames a ranked card (#536).
      if (subject.kind === 'ranked') placed.popup.getElement()?.setAttribute('data-tour', 'marker')
      cards.push(card)
      markSpots()
      placed.popup.on('close', () => {
        card.reading.abort()
        root.release()
        cards = cards.filter((c) => c !== card)
        markSpots()
      })
      // The markers asked for the outlines when a crag came into view, so
      // this waits only on a card opened before they landed.
      if (subjectType(subject) === 'crag' && usStatesNow() === null) {
        void loadUsStates().then((states) => {
          if (states) write([card])
        })
      }
      return { popup: placed.popup, dx: placed.dx, dy: placed.dy }
    },
    // Asked for from the map's effects, so once React has finished them, and
    // once for however many ask in one commit.
    refresh() {
      if (refreshing) return
      refreshing = true
      afterReact(() => {
        refreshing = false
        refresh()
      })
    },
    hasOpenRanked({ latitude, longitude }) {
      return cards.some(
        (c) => c.subject.kind === 'ranked' && c.subject.row.latitude === latitude && c.subject.row.longitude === longitude,
      )
    },
    place({ latitude, longitude }, { markerAt, avoid }) {
      const card = [...cards].reverse().find((c) => {
        const p = subjectPoint(c.subject)
        return c.landing === 'flying' && p.lat === latitude && p.lon === longitude
      })
      if (!card) return undefined
      // Drawn first for the map as it stands, as a card opening now would
      // be: a resize can change how the grid is laid out.
      write([card])
      if (avoid) card.avoid = avoid
      const fit = popups.refit(card.popup, {
        body: card.fixed ? card.capped : null,
        avoid: card.avoid,
        markerAt,
        pan: false,
      })
      if (!fit) return undefined
      card.capped = fit.capped
      card.fitted = fit.size
      card.grew = false
      // The flight it is about to ride.
      land(card)
      return { dx: fit.dx, dy: fit.dy }
    },
    standing() {
      const held = cards.filter((c) => !c.loose && c.landing !== 'flying')
      return () => {
        for (const card of held) if (cards.includes(card)) refit(card)
      }
    },
  }
}
