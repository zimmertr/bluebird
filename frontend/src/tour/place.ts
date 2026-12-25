import type { TourSpot } from '../utils/tourSteps'
import { clamp } from '../utils/numbers'
import { scrollToShow } from '../utils/keepInView'
import { ROOM_MS } from '../styles'

/**
 * Where the tutorial card stands, as arithmetic over rectangles (#536). Pure,
 * so the node suite proves the flips without a page: `Tour.tsx` measures and
 * this decides. The card prefers the right of its target, then below, then
 * above, then the left, taking the first side with room for it. Right first
 * because every panel section has the map beside it, and a card standing on
 * the map hides no control, where one hanging below covers the next section. A
 * target too big for any side (the map) gets the card inside its bottom edge.
 * Every answer is clamped inside the viewport margin, so a card never leaves
 * the screen.
 */

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

/**
 * How far the spotlight reaches past a control's own edge (#696): 8px, so a
 * button's shadow and a chip's edge stand inside the light rather than on its
 * rim, which is where 6px left a phone's Analyze.
 */
export const SPOTLIGHT_PAD = 8
/** The gap between the spotlight and the card. */
export const CARD_GAP = 12
/** The least the card keeps from a viewport edge. */
export const VIEWPORT_MARGIN = 16
/**
 * Below this width the card is a sheet along one edge rather than a box
 * beside its target. The number is where the box stops fitting beside the
 * docked panel: 360px of panel, the spotlight's pad, the gap, 320px of card
 * and the margin, 716px in all. Above
 * it the card has ONE place, to the right of what it frames; below it, one
 * edge. It is not the app's desktop breakpoint, because at 1000px the box
 * still fits and a sheet there hides the map for nothing.
 */
export const SHEET_MAX_W = 720

/**
 * Which edge the sheet takes: the bottom, unless the spotlight reaches into
 * the band the sheet would cover, in which case the top. The Analyze button
 * and the results sheet both stand at the bottom of a phone's screen, and a
 * card over the control it explains is the one place it must not be.
 */
export function sheetEdge(light: Box | null, cardHeight: number, viewportHeight: number): 'top' | 'bottom' {
  if (light === null) return 'bottom'
  return light.top + light.height > sheetBand(cardHeight, viewportHeight) ? 'top' : 'bottom'
}

/** The line a spotlight's bottom may not pass for the sheet to keep the bottom edge. */
function sheetBand(cardHeight: number, viewportHeight: number): number {
  return viewportHeight - cardHeight - 2 * VIEWPORT_MARGIN
}

/**
 * What a target placed on the map must keep clear of for the sheet to stay
 * at the bottom, in the viewport's pixels: the card itself and the margin
 * above it that `sheetEdge` reads, less the spotlight's pad, which the light
 * adds around the target. Handed to the popup's fit as the card's obstacle
 * rather than the card's own box, because a popup fitted only clear of the
 * card left its light inside the band, and the card then jumped to the top
 * edge and stood on the popup's title (measured on a 360x740 phone,
 * 2026-10-08: the light's bottom at 565.5 against a band at 562, #678).
 */
export function sheetKeepOut(card: { left: number; right: number }, cardHeight: number, viewportHeight: number, pad: number) {
  return {
    left: card.left,
    right: card.right,
    top: sheetBand(cardHeight, viewportHeight) - pad,
    bottom: viewportHeight - VIEWPORT_MARGIN,
  }
}

/**
 * Where a sheet stands when the step opened a surface below its target
 * (#696): just under the target's light, the existing placement's `below`,
 * with the surface's top edge as a floor the card must not cross. A phone's
 * Layers step lights the chip near the top and the Layers sheet up from the
 * bottom, and either edge of the screen put the card over one of them, so a
 * reader never saw the control that had opened the sheet. Null when the band
 * between the two cannot hold the card with its gap at each end; the sheet
 * then takes an edge as before.
 */
export function sheetBetween(light: Box, floor: number, cardHeight: number): number | null {
  const top = light.top + light.height + CARD_GAP
  return top + cardHeight + CARD_GAP <= floor ? top : null
}

/** Whether the card is a box beside its target or a sheet along the bottom. */
export function cardMode(viewportWidth: number): 'card' | 'sheet' {
  return viewportWidth < SHEET_MAX_W ? 'sheet' : 'card'
}

/** The smallest box holding every given box; `null` when there is none. */
export function unionBox(boxes: readonly (Box | null)[]): Box | null {
  const real = boxes.filter((b): b is Box => b !== null)
  if (real.length === 0) return null
  const top = Math.min(...real.map((b) => b.top))
  const left = Math.min(...real.map((b) => b.left))
  const bottom = Math.max(...real.map((b) => b.top + b.height))
  const right = Math.max(...real.map((b) => b.left + b.width))
  return { top, left, width: right - left, height: bottom - top }
}

/**
 * A section of a desk's card, at the card's full width, with the same room
 * above it as below: the gap the card keeps between two sections, which is
 * also what it keeps over the first and under the last (`DESK_CARD.body`).
 * The light took that gap below a section and none above it, so every section
 * stood high in its own light (TJ, 2026-12-15).
 */
export function sectionBox(own: Box, previous: Box | null, next: Box | null, column: Box): Box {
  const below = next ? next.top - (own.top + own.height) : null
  const room = below ?? (previous ? own.top - (previous.top + previous.height) : 0)
  return { top: own.top - room, left: column.left, width: column.width, height: own.height + 2 * room }
}

/**
 * A phone's tab (record 0427), which scrolls its own contents: lit from its
 * top edge to as far under what it holds as that stands from the top
 * (`room`), or to its foot where it holds more than it shows. Its whole box
 * is the sheet's height whatever is in it, so a short tab was mostly empty
 * light under its controls.
 */
export function tabBox(tab: Box, contents: Box | null, room: number): Box {
  if (contents === null) return tab
  return { ...tab, height: clamp(contents.top + contents.height + room - tab.top, 0, tab.height) }
}

/** The part of a box the one it stands in shows, top and bottom. */
export function within(box: Box, view: Box): Box {
  const top = clamp(box.top, view.top, view.top + view.height)
  const bottom = clamp(box.top + box.height, view.top, view.top + view.height)
  return { ...box, top, height: bottom - top }
}

/**
 * A table's column under its heading, down to the last row or to where the
 * table is cut off (`floor`), whichever comes first.
 */
export function columnBox(head: Box, table: Box, floor: number): Box {
  const bottom = Math.min(table.top + table.height, floor)
  return { ...head, height: Math.max(head.height, bottom - head.top) }
}

/** The spotlight's box: the target, grown by the pad on every side. */
/**
 * The part of a box above a line: what shows of a target that runs under
 * another surface (`TourStep.under`). A box wholly below the line is one of
 * no height at the line, so the dim keeps a hole where the target starts.
 */
export function clipAbove(box: Box, limitTop: number): Box {
  const bottom = Math.min(box.top + box.height, limitTop)
  const top = Math.min(box.top, limitTop)
  return { ...box, top, height: Math.max(0, bottom - top) }
}

/**
 * The radius a target's corners are drawn at, read off its computed corners:
 * the smallest of them, so a sheet rounded on its top edge alone counts as
 * square. Several elements framed together (a button and its menu) take the
 * smallest across them all, since the light is one box around the lot.
 */
export function cornerRadius(corners: readonly string[]): number {
  if (corners.length === 0) return 0
  const radii = corners.map((c) => parseFloat(c))
  return radii.some((r) => !(r > 0)) ? 0 : Math.min(...radii)
}

/**
 * How far the light reaches past the target: `SPOTLIGHT_PAD` around a control
 * and around any target rounded on every corner (Analyze, the Layers chip),
 * none around a section, a column or a square box, whose own padding or edges
 * already bound it.
 */
export function spotPad(spot: TourSpot | undefined, radiusPx: number): number {
  return spot === 'control' || radiusPx > 0 ? SPOTLIGHT_PAD : 0
}

/**
 * The light's corner: the target's own radius plus the pad, so the gap
 * between the control's edge and the light's is the pad all the way round,
 * corners included. A 16px corner under an 8px pad is 24px. A square
 * control's offset corner is the pad's own arc; an unpadded box stays square.
 */
export function spotRadius(radiusPx: number, pad: number): number {
  return pad === 0 ? 0 : radiusPx + pad
}

export function spotlight(target: Box, pad = SPOTLIGHT_PAD): Box {
  return {
    top: target.top - pad,
    left: target.left - pad,
    width: target.width + 2 * pad,
    height: target.height + 2 * pad,
  }
}

/** The card's top-left corner beside the spotlight, inside the viewport. */
export function placeCard(light: Box, card: Size, viewport: Size): { top: number; left: number } {
  const m = VIEWPORT_MARGIN
  const maxLeft = Math.max(m, viewport.width - card.width - m)
  const maxTop = Math.max(m, viewport.height - card.height - m)
  const centredLeft = clamp(light.left + light.width / 2 - card.width / 2, m, maxLeft)
  const centredTop = clamp(light.top + light.height / 2 - card.height / 2, m, maxTop)

  const right = light.left + light.width + CARD_GAP
  if (right + card.width + m <= viewport.width) return { top: centredTop, left: right }

  const below = light.top + light.height + CARD_GAP
  if (below + card.height + m <= viewport.height) return { top: below, left: centredLeft }

  const above = light.top - CARD_GAP - card.height
  if (above >= m) return { top: above, left: centredLeft }

  const left = light.left - CARD_GAP - card.width
  if (left >= m) return { top: centredTop, left }

  // Nothing fits beside it: the target is most of the screen. Stand inside
  // its bottom edge, where the map's own chrome is thinnest.
  const insideBottom = light.top + light.height - CARD_GAP - card.height
  return { top: clamp(insideBottom, m, maxTop), left: centredLeft }
}

/** What the overlay draws in one frame: the light, its corner radius, and a box card's corner. */
export interface Drawn {
  light: Box | null
  radius: number
  card: { top: number; left: number } | null
}

/**
 * How long the light and the card take to reach a new step at a desk, and the
 * most of it one frame may use, in milliseconds. A frame held up by a long
 * task (the demonstration report mounting under the Results card, 210 ms on
 * a phone) moves the glide on by two frames' worth rather than by its whole
 * length, so the light still travels after it rather than appearing at the
 * end.
 */
export const GLIDE_MS = 250
export const GLIDE_FRAME_MS = 33

/** How a glide runs: its length, and how far along it stands at each share of that length. */
export interface GlideMotion {
  ms: number
  ease: (k: number) => number
}

/** A desk's glide: a quarter second, leaving at once and settling (#786). */
export const DESK_GLIDE: GlideMotion = { ms: GLIDE_MS, ease: (k) => 1 - (1 - k) ** 3 }

/**
 * A phone's glide between its panel cards (#800): the results' own move
 * between two views of different heights, `MOTION.room`'s 160ms with a soft
 * start and stop (record 0479). The desk's quarter second eased out spent its
 * last 70ms on its last few pixels, so on a phone the light kept growing
 * after the card had changed (the maintainer, 2026-12-25).
 */
export const PHONE_GLIDE: GlideMotion = {
  ms: ROOM_MS,
  ease: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
}

/**
 * The corner a light is drawn with: no rounder than half its shorter side,
 * which is all the browser draws of a larger one. A pill's corner is
 * measured as a huge number (`9999px`), and a glide that eased from a square
 * corner toward that number drew a circle in its first frame (#800).
 */
export const drawnRadius = (radius: number, light: Box | null): number =>
  light === null ? radius : Math.min(radius, light.width / 2, light.height / 2)

/**
 * What to draw `elapsed` ms into the move from what stood on the screen when
 * the step changed (`from`) to what the step measures now (`to`), by the
 * `motion` given (#786). `to` is read again every frame, so a target riding a
 * sheet as it slides is followed where it is rather than chased, as a CSS
 * transition handed a new end every frame would chase it, restarting each
 * time and barely moving. A target yet to appear holds the light where it
 * stood; a part with nothing to start from (the first step, a card that was
 * a sheet) stands at its end at once. The corner eases between the two
 * corners as drawn, so a square light shrinking onto a pill rounds as it
 * shrinks.
 */
export function glide(from: Drawn | null, to: Drawn, elapsed: number, motion: GlideMotion = DESK_GLIDE): Drawn {
  if (from === null || elapsed >= motion.ms) return to
  if (to.light === null) return from
  const k = motion.ease(Math.max(0, elapsed) / motion.ms)
  const mix = (a: number, b: number) => a + (b - a) * k
  return {
    light:
      from.light === null
        ? to.light
        : {
            top: mix(from.light.top, to.light.top),
            left: mix(from.light.left, to.light.left),
            width: mix(from.light.width, to.light.width),
            height: mix(from.light.height, to.light.height),
          },
    radius:
      from.light === null ? to.radius : mix(drawnRadius(from.radius, from.light), drawnRadius(to.radius, to.light)),
    card:
      from.card === null || to.card === null
        ? to.card
        : { top: mix(from.card.top, to.card.top), left: mix(from.card.left, to.card.left) },
  }
}

/** Two boxes that draw the same pixels; a re-measure that changed nothing paints nothing. */
export function sameBox(a: Box | null, b: Box | null): boolean {
  if (a === null || b === null) return a === b
  return a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height
}

/**
 * How the panel scrolls a step's target into view. A section aligns its top
 * with the panel's top, so as much of it shows as the panel has room for; a
 * control or a surface scrolls only as far as it must. `nearest` alone left a
 * section taller than the panel where it stood whenever its top was already
 * in view: at 1300 by 763 the Metrics step lit two of its rows and left the
 * metric list under the panel's footer.
 */
export type ScrollBlock = 'start' | 'nearest'

export function scrollBlock(spot: TourSpot | undefined): ScrollBlock {
  return spot === 'section' ? 'start' : 'nearest'
}

/**
 * The scroll position that shows a target inside the one box that scrolls
 * it, given both as viewport boxes and the box's present position. This is
 * `scrollIntoView` for a single ancestor: that call scrolls EVERY ancestor
 * that can, the app's root included whenever a positioned descendant has
 * stretched its overflow, and it moved the whole page up a step at a time
 * over a 101-row report (2026-10-06). `nearest` moves the shorter way, the
 * top edge winning for a target taller than the box.
 */
export function scrollTopFor(block: ScrollBlock, target: Box, view: Box, current: number): number {
  if (block === 'start') return Math.max(0, current + target.top - view.top)
  const span = (box: Box) => ({ top: box.top, bottom: box.top + box.height })
  return Math.max(0, current + scrollToShow(span(view), span(target)))
}
