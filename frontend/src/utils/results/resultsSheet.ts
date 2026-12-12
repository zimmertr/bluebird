// The results sheet on a phone (#249): how tall it is, how tall it may rest, and
// how far the map's own bottom chrome rides up to clear it.
//
// On a phone the results are parked OVER the map's bottom edge instead of taking
// a share of the column, so the map keeps its full height and the legend stack,
// the timeline and the map's attribution measure from the sheet's top edge
// rather than from the bottom of the screen. Every number the anchors need is
// derived here rather than in `MapStage.tsx`, because `MapStage.tsx` renders the
// map, which no Vitest project can stand up without a mock, and these are the numbers that decide
// whether a legend is on screen at all.
//
// Desktop is mostly unaffected: the panel is docked below the map there,
// nothing is covered, and every lift here is 0. The numbers it does take are
// `dockedMapFloorPx`, the map floor, and `legendMaxCss`, the legend card's
// height. A docked panel does not cover the map, but it does take its height
// out of the same column, so "enough map for the legend" is the same question
// at both widths and is answered from the same constants.

import { resolvePanelHeights } from '../layout'
import { SHEET_SNAP_PX } from '../sheetDrag'

/** Where the map's two rows end, from the map's top edge (`MAP_ROWS`), at both widths since #714. */
export const MAP_ROWS_PX = 88

/**
 * The top a phone's resting sheet reserves map below: the inset the legend
 * stack had under a coarse pointer's column of search, Controls and Layers,
 * 44px rows 4px apart from a 12px inset.
 *
 * A phone has stood no legend on its map since #696, its key being the Legend
 * sheet's, and no column since its two rows (`MAP_ROWS_PX`). The number stays
 * on purpose: the sheet rests where it has since #249, so its half height is
 * the one a reader knows. Its full height is the Analyze button's
 * (`DRAGGED_MAP_PX`).
 */
export const RESTING_TOP_PX = 156

/**
 * The phone's Analyze button (#696; record 0135), an extended floating action
 * button in Material's sense: 56px tall (`FAB_PX`), 16px off the map's right
 * edge and off whatever it stands on (`FAB_INSET_PX`). `FAB_STRIP_PX` is the
 * map a full sheet leaves it, the button and an inset above and below, so the
 * sheet's highest stop is that strip under the chip row.
 */
export const FAB_PX = 56
export const FAB_INSET_PX = 16
export const FAB_STRIP_PX = FAB_INSET_PX + FAB_PX + FAB_INSET_PX

/** The gap the player keeps above the button. */
export const FAB_GAP_PX = 8

/**
 * What the legend needs to render with no scrolling: ONE card holding the
 * metric key and a section per layer that is on. Measured in Chrome 2026-09-17
 * with every layer on, the forecast grid drawn and a freezing-level ranking
 * held. The same number at both widths, because the card is one fixed width
 * (`CHIP_CARD_W.key`) and a legend row is read rather than operated, so no part of
 * it takes a coarse pointer's target.
 *
 * It has been 245, then 265, then 313 as bands and layers joined — a six-band
 * freezing-level key (2026-09-14) and then the snow depth overlay's own section
 * (#446). #454 merged the two boxes into one and turned both scale keys into
 * strips, first with their numbers under them (196) and then with the numbers
 * inside the strip (182), which is where 131px of that went.
 *
 * **Re-measure when a SECTION joins, not when a band does.** A scale is one
 * line plus its label whatever its band count, so the six-band key that cost
 * 20px here in September costs nothing now; what still moves this number is
 * another layer, or a section growing a line.
 *
 * Re-measured 2026-10-29 in the built image at 1440 wide, the card at its
 * 224px, a freezing-level ranking held and the forecast grid drawn: the same
 * five sections as in September still measure 182, the two closure sections
 * (#550) make it 222, and every layer on since #799, fire activity and slope
 * angle among them, makes it 294. The ground layers (relief, contours,
 * imagery) key nothing. The number stays at 182 all the same. Past it the
 * card scrolls inside the map's height (`legendMaxCss`), so no key is lost,
 * while every pixel here is a pixel the results lose at rest: 112 more would
 * ask a desk window 112px taller before Both mode opens, and would lower a
 * phone's resting sheet by as much, on a phone whose legend is a sheet of
 * its own and stands nowhere on the map (#696).
 */
export const LEGEND_STACK_PX = 182

/** The gap the legend keeps below itself when no timeline is on. */
export const LEGEND_GAP_PX = 32

/**
 * The gap between the top of the results and the bottom of the forecast player:
 * the band MapLibre's two bottom controls stand in, one per corner, each
 * centred in it by `map.css`.
 *
 * Sized by the taller control plus the library's own margin on BOTH sides of
 * it. Measured in Chrome on macOS 2026-09-13 against maplibre-gl's stylesheet:
 * the compact attribution a phone gets is a 20px line plus 2px of padding top
 * and bottom (`CORNER_CONTROL_PX`), the scale bar is a 20px line plus its 2px
 * rule, and the expanded attribution a desk gets is a bare 20px line. The
 * library keeps 10px between a control and the container's edge
 * (`CORNER_MARGIN_PX`), and the band keeps that same 10px between the control
 * and the player above it, so a control is exactly as far from the player as
 * it is from the results — and stands exactly where the library would put it
 * with no player on screen at all. Re-measure if the library changes either
 * control's box.
 *
 * A band of the control plus ONE margin was tried first (#249 review, round
 * two): it sat the attribution's top edge against the player's bottom edge.
 * The bar used to sit 40px up with no reason recorded for the number, which was
 * both more room than the credits need and, because the lift under it was an
 * ESTIMATE of the results' height rather than the height itself, a different
 * gap in every results mode (#249 review).
 */
export const CORNER_CONTROL_PX = 24
export const CORNER_MARGIN_PX = 10
export const TRANSPORT_GAP_PX = CORNER_CONTROL_PX + 2 * CORNER_MARGIN_PX

/**
 * The transport's own height, in its tallest state: the axis switch appears
 * once two axes exist, and on a coarse pointer its halves and the play button
 * are a finger's 32px (record 0223). Measured 2026-10-22 at 360, 390, 402 and
 * 430 wide with radar and a two-day report; the one-axis bar is 50.5px and is
 * left the same band.
 */
export const TRANSPORT_HEIGHT_PX = 68

/**
 * The band the timeline transport occupies, which the legend stack clears while
 * the bar is on screen. Derived rather than measured, so the gap above cannot
 * move without the clearance above the bar moving with it.
 */
export const TRANSPORT_BAND_PX = TRANSPORT_GAP_PX + TRANSPORT_HEIGHT_PX

/**
 * The sheet's header bar, which is also the sheet's collapsed height.
 *
 * 71px on a coarse pointer: 12px of padding, the 20px title row, the 4px
 * gap, the 34px actions line (the mode switch and the button group, 32px
 * controls in a 1px-bordered well, record 0223, side by side on one line
 * since #687 drops their words where the bar is narrow, `BAR_LABEL`), and the
 * sheet's own 1px top border. The rule under the bar is the grip's, counted
 * in `GRIP_PX`. Measured 2026-10-22 at 360, 390, 402 and 430 wide on a coarse
 * pointer. It was 84 with 44px controls and a rule of its own, 104 when the
 * actions were links that wrapped onto a second row, and briefly 106 when
 * they were buttons that wrapped onto three.
 *
 * Re-measure when the bar gains a member, because one glyph more than the
 * line holds at 360px wide wraps the group and moves this number.
 *
 * This is an ESTIMATE and is used only where an estimate is the right answer:
 * the resting reserve the panel clamp takes, and the camera padding, both of
 * which must be the same number before and after a drag. What the map's bottom
 * chrome rides is the sheet's MEASURED height (`useResultsLayout` observes the element),
 * because an estimate that was 20px out put a different gap under the player in
 * every results mode. Re-measure if a member joins or leaves the bar.
 */
export const SHEET_HEADER_PX = 71

/**
 * One drag grip, of which the sheet carries one or two. `h-2` is 8px, but
 * `TAP.grip` floors it at 24px on a coarse pointer, which is what a phone
 * sheet actually carries — and under-counting it was half of why the estimate
 * above drifted per results mode.
 */
const GRIP_PX = 24

/**
 * Map that stays uncovered while the sheet rests: the legend stack, its top
 * inset, and the band the timeline sits in. The transport band is counted
 * whether or not a timeline is on screen, because a map overlay must never
 * change the height of the results — toggling radar would otherwise resize the
 * sheet under the reader's hand.
 */
export const RESTING_MAP_PX = RESTING_TOP_PX + LEGEND_STACK_PX + TRANSPORT_BAND_PX

/**
 * Map that stays uncovered however high the reader drags, which is a phone's
 * question alone (a desk's results are docked): the two rows and the strip
 * under them the Analyze button stands on (#696). It reserved the old column
 * and the player's band until then, 280px, which left the button nowhere to
 * stand under a full sheet. The player now stands above the button, and a
 * full sheet leaves it its room too while it is on (`PLAYER_ROOM_PX`).
 */
export const DRAGGED_MAP_PX = MAP_ROWS_PX + FAB_STRIP_PX

/**
 * The room the player takes above the button: its bar and the gap under it.
 * A full sheet leaves it while the reader has the player on (`draggedMapFloorPx`),
 * so a chart and its playhead stay on screen together; with the player off,
 * a phone's default, the sheet stops at the button's strip alone.
 */
export const PLAYER_ROOM_PX = FAB_GAP_PX + TRANSPORT_HEIGHT_PX

/**
 * The results bar above the docked panels: the mode segment, the row count and
 * the export links. Measured in Chrome at 1440x1000, 2026-09-14 (35px) and
 * rounded up. The sheet's own header is taller and is `SHEET_HEADER_PX`; this
 * is the docked half of the same bar, with no grab handle and no sheet border.
 *
 * One line, which is the bar wherever it is 896px wide or more. It is the
 * estimate for the frame before `useResultsLayout` has measured the bar, and
 * the measurement wins from then on, because a narrower bar is taller: beside
 * the docked panel at 1024 the title stood over the actions, 59px, and a
 * three-digit Removed count wrapped the button group onto a line of its own,
 * 85px (#714, measured 2026-10-20). Counted at 36 there, the map came up 23 or
 * 49px short of the room the floor below keeps for it whenever the floor bound.
 * A desk's bar is the window's width since #825 (record 0363), 1024px at the
 * least, so it is the one line; the measurement stays for whatever makes a
 * bar taller next.
 */
export const RESULTS_BAR_PX = 36

/**
 * One drag grip as the docked panel draws it (`h-2`). The sheet's grips are
 * floored at 24 by `TAP.grip`, and this is the same control on a pointer.
 */
export const DOCKED_GRIP_PX = 8

/**
 * The map floor the panel clamp takes where the results are DOCKED below the
 * map rather than parked over it.
 *
 * Same question as `restingMapFloorPx`, same three constants: the stack's
 * inset, the stack itself, and the band the timeline stands in — counted
 * whether or not a bar is on screen, because a map overlay must never decide
 * how tall the results may be.
 *
 * What differs is the chrome. A docked panel covers nothing, but its bar and
 * its grips come out of the same column as the map, and `resolvePanelHeights`
 * clamps only the two panel heights. So they are part of the floor here, or
 * the map ends up short of it by exactly their height — which is what put the
 * bottom of the legend stack under the results bar before this existed.
 *
 * It replaces the fixed 280 `resolvePanelHeights` defaults to: that number
 * predated the legend stack and was under half of what the stack now needs.
 *
 * `barPx` is the bar's height as `useResultsLayout` measured it, and
 * `RESULTS_BAR_PX` until it has.
 */
export function dockedMapFloorPx(gripCount: number, barPx: number = RESULTS_BAR_PX): number {
  // The legend card hangs from its chip, so its top is where the rows end, at
  // either pointer: the rows are the same 92px under a finger.
  const reserve = MAP_ROWS_PX + LEGEND_STACK_PX + TRANSPORT_BAND_PX
  return reserve + barPx + gripCount * DOCKED_GRIP_PX
}

/**
 * The chart and the table open at the same height, and at the height that
 * leaves the map its whole legend stack.
 *
 * One number for both, because they are two halves of one answer and an 8px
 * difference between them read as a mistake. The value is what Both mode can
 * spend on a 1000px-tall window: 1000 less the docked map floor
 * (`dockedMapFloorPx`, 434 with two grips) is 566, and two panels of 220 fit
 * inside it with the map a few pixels clear of its floor. They were 288 and
 * 280, chosen before the legend stack had a number, and at those heights the
 * bottom of the stack sat under the results bar on exactly this window.
 *
 * Shared with the phone, where the sheet's own floors take over; they are the
 * starting heights either way, and the reader's drag replaces them.
 */
export const DEFAULT_PANEL_HEIGHT = 220

/** The sheet's own chrome: the header bar plus each grip it renders. */
export function sheetChromePx(gripCount: number): number {
  return SHEET_HEADER_PX + gripCount * GRIP_PX
}

/**
 * The cap as a map floor, which is the form `clampPanelHeight` takes: the
 * sheet's chrome is part of what covers the map, so the panels inside it may
 * only have what is left.
 */
export function draggedMapFloorPx(gripCount: number, playerOn = false): number {
  return DRAGGED_MAP_PX + (playerOn ? PLAYER_ROOM_PX : 0) + sheetChromePx(gripCount)
}

/**
 * The map a phone's results sheet leaves at full screen (#837): none. The
 * sheet's chrome is the whole floor, so its panels take every pixel of the
 * map and the sheet's top edge is the map's. A drag on the grip is the one
 * way there: the sheet opens at rest, a phone's Chart lifts to the cap
 * (`draggedMapFloorPx`, record 0155) and the tutorial holds the same, so full
 * screen is never a default.
 */
export function fullScreenMapFloorPx(gripCount: number): number {
  return sheetChromePx(gripCount)
}

/** Where a phone's results sheet goes when a drag on its map grip is let go. */
export type SheetTopRelease = 'full' | 'cap' | 'hold'

/**
 * Where a drag on a phone's results sheet comes to rest (#837), from the
 * dragged panel's height when the finger lets go (`panelPx`), the most it may
 * have under the cap (`capPx`) and the most at full screen (`fullPx`).
 *
 * Within `SHEET_SNAP_PX` of full screen it goes there, the menu sheets' snap.
 * Above the cap but short of that it falls back to the cap, because between
 * the two the map's rows and its Analyze button would stand over the sheet's
 * bar. Anywhere lower holds where it was let go, as it always has.
 */
export function sheetTopRelease(panelPx: number, capPx: number, fullPx: number): SheetTopRelease {
  if (fullPx - panelPx <= SHEET_SNAP_PX) return 'full'
  if (panelPx > capPx) return 'cap'
  return 'hold'
}

/**
 * The map floor the panel clamp takes on a phone before the reader has set a
 * height of their own. It is not "some map" but "enough map for the legend
 * stack to sit above the sheet", and it is bigger than the docked floor because
 * the sheet's own chrome is part of what covers the map.
 */
export function restingMapFloorPx(gripCount: number): number {
  return RESTING_MAP_PX + sheetChromePx(gripCount)
}

/**
 * The sheet's height: its chrome plus the panels inside it, or its header alone
 * while the collapse chevron is down.
 */
export function sheetHeightPx({
  collapsed,
  gripCount,
  panelsPx,
}: {
  collapsed: boolean
  gripCount: number
  panelsPx: number
}): number {
  if (collapsed) return SHEET_HEADER_PX
  return sheetChromePx(gripCount) + panelsPx
}

/**
 * How far the results cover the map, which is what every anchor below measures
 * from.
 *
 * `measuredPx` is the sheet element's own height, observed in `useResultsLayout`. It is
 * the answer wherever it exists, because the alternative — adding up a header,
 * its grips and the panel heights — is an estimate, and an estimate that is
 * 20px out puts the forecast player a different distance above the results in
 * every results mode. It was: the header was over-counted by 20px and each grip
 * under-counted by 16, so the four modes sat 44.5, 44.5, 28.5 and 60.5px clear
 * of a panel they were all meant to clear by the same amount (#249 review).
 *
 * `estimatePx` covers the frame before the observer has reported, and `docked`
 * is every width where the results are a sibling of the map rather than a sheet
 * over it — there the map's own bottom edge IS the top of the results, so
 * nothing rides anything.
 */
export function resolveSheetLift({
  docked,
  measuredPx,
  estimatePx,
  footPx = 0,
}: {
  docked: boolean
  measuredPx: number | null
  estimatePx: number
  /**
   * A phone's home indicator band (record 0145), which is the datum on a
   * phone with no sheet: the chrome on the map's foot stands above it. 0 on
   * a desk, where the docked lift stays 0.
   */
  footPx?: number
}): number {
  if (docked) return footPx
  return measuredPx ?? estimatePx
}

/**
 * How far the sheet stands up the map when it opens, before anyone has dragged
 * a grip. This is the camera's bottom padding: `fitBounds` and `flyTo` measure
 * into the whole container, which on a phone runs on behind the sheet, so a
 * fitted polygon or a pasted list otherwise lands under it.
 *
 * The RESTING lift rather than the live one, and from the default panel heights
 * rather than the reader's: a camera move must not depend on a height the
 * reader is dragging at the time, and a reader who drags the sheet over the map
 * has chosen to cover it. So this answers the same number for the whole
 * session, and only the results mode moves it.
 */
export function restingLiftPx({
  collapsed,
  gripCount,
  chartShown,
  tableShown,
  chartPx,
  tablePx,
  availPx,
}: {
  collapsed: boolean
  gripCount: number
  chartShown: boolean
  tableShown: boolean
  chartPx: number
  tablePx: number
  availPx: number
}): number {
  const { chart, table } = resolvePanelHeights(chartPx, tablePx, {
    chartShown,
    tableShown,
    availPx,
    mapMinPx: restingMapFloorPx(gripCount),
  })
  return sheetHeightPx({ collapsed, gripCount, panelsPx: chart + table })
}

/**
 * How far above the map's bottom edge the legend stops. `liftPx` is the
 * sheet's height (0 where the results are docked), so the legend keeps
 * exactly the clearance it keeps on a full-height map: the transport's band
 * when the bar is on screen, and the plain gap otherwise.
 */
export function legendBottomPx(liftPx: number, timelineShown: boolean): number {
  return liftPx + (timelineShown ? TRANSPORT_BAND_PX : LEGEND_GAP_PX)
}

/**
 * The gap between a chip and the menu standing under it at a desk (#714):
 * 4px, half the 8px between the pill and the chip row, so the card reads as
 * its chip's (TJ, 2026-10-18). `MAP_CHIP_MENU`'s `mt-1` in `styles.ts`; the
 * test there holds the two to one number.
 */
export const CHIP_MENU_GAP_PX = 4

/** The map's edge inset (`MAP_EDGE.publish`'s 0.75rem), which the legend card stands in from the left. */
export const MAP_EDGE_INSET_PX = 12

/**
 * How far a desk's open controls card reaches in from the map's left edge
 * (record 0363): the inset it stands at and its 392px (`DESK_CARD.card`;
 * `styles.test.ts` holds the two to one number). What a framing move leaves
 * clear on that edge while the card is open (`framePadding`).
 */
export const DESK_CARD_W_PX = 392
export const DESK_CARD_REACH_PX = MAP_EDGE_INSET_PX + DESK_CARD_W_PX

/** A desk's legend card's width (`CHIP_CARD_W.key`, `w-56`). */
export const LEGEND_CARD_W_PX = 224

/**
 * The player's width on any map wide enough to matter here: the 23rem of
 * `TimelineTransport`'s `w-[min(23rem,calc(100%-4rem))]`. The `100% - 4rem`
 * arm only wins under 432px of map, where the bar meets the card anyway.
 */
export const TRANSPORT_W_PX = 368

/**
 * The narrowest map on which the centred player cannot reach under a desk's
 * legend card, so the card need not stop above it. The bar's left edge is
 * half the map less half the bar; the card's right edge is the inset plus its
 * width, and the two keep one more inset between them so they never stand
 * closer than either stands to the map's edge. 864px.
 */
export const LEGEND_BESIDE_TRANSPORT_PX = 2 * (2 * MAP_EDGE_INSET_PX + LEGEND_CARD_W_PX) + TRANSPORT_W_PX

/**
 * The same line while the chip row stands beside a desk's open controls card
 * (record 0363): one inset past the card's right edge, so the legend card's
 * right edge is the controls card's width and that inset further in, and the
 * line is twice that wider. 1672px at the card's 392px.
 */
export const LEGEND_BESIDE_CARD_TRANSPORT_PX =
  LEGEND_BESIDE_TRANSPORT_PX + 2 * (DESK_CARD_W_PX + MAP_EDGE_INSET_PX)

/**
 * How far up the chip row stands beside a desk's open controls card: the
 * search pill's 32px row and the 12px under it, which the card holds
 * (`MAP_ROWS`). The chips are then the map's first row.
 */
export const CARD_CHIPS_RISE_PX = 44

/** The chip row's height (`MAP_ROWS.chips`, `h-8`) and the gap the rows keep between them (`MAP_ROWS.stack`, `gap-3`). */
export const CHIP_ROW_PX = 32
export const MAP_ROWS_GAP_PX = 12

/**
 * The least of the legend's card a reader gets under a desk's open controls
 * card before the chip row moves beside it: the ranked metric's key and two
 * layers' lines, 120px. Under that the card would scroll from its second
 * line, or the chips would hang off the map's foot.
 */
export const LEGEND_UNDER_CARD_MIN_PX = 120

/**
 * The Layers menu's height with every row drawn, its tallest chip menu: 456px
 * for its 13 rows (measured 2026-12-11 on the PR 1048 preview). Under a
 * desk's open controls card the chips stand only while half of it fits
 * between the chip row and the window's foot (TJ, 2026-12-11): under that
 * the menu fell off the window and scrolled from its first group, where
 * beside the card it has the window's whole height. A new layer row moves
 * the number: measure it again then.
 */
export const LAYERS_MENU_PX = 456
export const CHIP_MENU_UNDER_CARD_MIN_PX = LAYERS_MENU_PX / 2

/**
 * Where the chip row stands around a desk's open controls card (record
 * 0363): under it, in the card's own column, or beside it, as the map's
 * first row. `cardPx` is the card's height as it stands, and `menuPx` the
 * most a chip's menu may stand under the row there, down to one inset over
 * the window's foot: the Layers menu is taller than the map left under the
 * card and opens over the results, as it does on any short map, but never
 * off the window, where its last rows could not be reached.
 */
export type CardChips = { side: 'under'; cardPx: number; menuPx: number } | { side: 'beside' }

/**
 * Where the map's rows end around a desk's controls card, from the map's top
 * edge: the two rows of a shut card, the chip row alone beside an open one,
 * and under an open one the inset, the card, the gap and the chip row.
 */
export function legendRowsPx(chips: Pick<CardChips, 'side'> | null, cardPx = 0): number {
  if (chips === null) return MAP_ROWS_PX
  if (chips.side === 'beside') return MAP_ROWS_PX - CARD_CHIPS_RISE_PX
  return MAP_EDGE_INSET_PX + cardPx + MAP_ROWS_GAP_PX + CHIP_ROW_PX
}

/**
 * Where the chip row stands around a desk's open controls card on a map
 * `mapPx` tall (the maintainer, 2026-11-17): under the card wherever the
 * legend's card then has `LEGEND_UNDER_CARD_MIN_PX` of the map under its
 * chip, so the key shares the card's column and the map to the card's right
 * stays clear; beside the card where it has not, a short map after a run or
 * a tall section open, so the chips never hang off the map's foot. A card
 * not measured yet (`cardPx` 0) reads as beside. `belowPx` is the window
 * under the map's top edge, which bounds a chip's menu under the card: under
 * `CHIP_MENU_UNDER_CARD_MIN_PX`, half the Layers menu, the chips stand beside
 * the card too (TJ, 2026-12-11).
 */
export function cardChips(mapPx: number, cardPx: number, belowPx = Number.POSITIVE_INFINITY): CardChips {
  const rows = legendRowsPx({ side: 'under' }, cardPx)
  const room = mapPx - rows - CHIP_MENU_GAP_PX - LEGEND_GAP_PX
  if (cardPx <= 0 || room < LEGEND_UNDER_CARD_MIN_PX) return { side: 'beside' }
  const menuPx = belowPx - rows - CHIP_MENU_GAP_PX - MAP_EDGE_INSET_PX
  if (menuPx < CHIP_MENU_UNDER_CARD_MIN_PX) return { side: 'beside' }
  return { side: 'under', cardPx, menuPx }
}

/** The custom properties the two chip cards read off the rows, which `MapRows` sets around a desk's open card. */
export const LEGEND_ROWS_VAR = '--legend-rows'
export const LEGEND_LINE_VAR = '--legend-line'
export const CHIP_MENU_MAX_VAR = '--chip-menu-max'

/**
 * The tallest a desk's Layers menu may be: as tall as its rows, but for
 * under a desk's open controls card, where the rows publish the window left
 * under the chip (`CardChips.menuPx`) and the menu scrolls past it.
 */
export const CHIP_MENU_MAX_CSS = `var(${CHIP_MENU_MAX_VAR}, none)`

/** What the rows publish for the two chip cards around a desk's open controls card (`legendMaxCss`, `CHIP_MENU_MAX_CSS`). */
export function legendRowVars(chips: CardChips): Record<string, string> {
  if (chips.side === 'beside') {
    return { [LEGEND_ROWS_VAR]: `${legendRowsPx(chips)}px`, [LEGEND_LINE_VAR]: `${LEGEND_BESIDE_CARD_TRANSPORT_PX}px` }
  }
  return {
    [LEGEND_ROWS_VAR]: `${legendRowsPx(chips, chips.cardPx)}px`,
    [LEGEND_LINE_VAR]: `${LEGEND_BESIDE_TRANSPORT_PX}px`,
    ...(Number.isFinite(chips.menuPx) ? { [CHIP_MENU_MAX_VAR]: `${Math.max(0, Math.floor(chips.menuPx))}px` } : {}),
  }
}

/**
 * The tallest a desk's legend card may be (#714): the map below the rows and
 * the gap under its chip, less the floor `legendBottomPx` keeps. A CSS length,
 * because the card hangs from its chip inside the rows and cannot see the
 * map's height; the map wrapper is a size container (`MAP_EDGE.publish`), so
 * `100cqh` is it. Past this the card scrolls inside itself.
 *
 * With the player on screen the card clears its band only where the two
 * would meet: on a map narrower than `LEGEND_BESIDE_TRANSPORT_PX`. Wider, the
 * bar stands clear to the card's right and the card keeps the plain gap, as
 * it does with no player at all. The map's width is `100cqw` off the same
 * container, and the clamp is a step on it: under the line the product is
 * past the band's extra height within a thousandth of a pixel, and from the
 * line up it is negative and clamps to nothing. A step in CSS because the
 * card cannot see the map's width any more than its height, and a container
 * query would want the line spelled as a literal class Tailwind can scan.
 *
 * Where the rows end, and the line the card clears the player under, are
 * two custom properties the rows publish (`legendRowVars`), because around a
 * desk's open controls card (record 0363) both move with where the chip row
 * stands, which only the rows know (`cardChips`). Unset, they are the two
 * rows of a shut card and of a phone.
 */
export function legendMaxCss(liftPx: number, timelineShown: boolean): string {
  const rows = `var(${LEGEND_ROWS_VAR}, ${MAP_ROWS_PX}px)`
  const base = CHIP_MENU_GAP_PX + legendBottomPx(liftPx, false)
  if (!timelineShown) return `calc(100cqh - ${rows} - ${base}px)`
  const extra = legendBottomPx(liftPx, true) - legendBottomPx(liftPx, false)
  const line = `var(${LEGEND_LINE_VAR}, ${LEGEND_BESIDE_TRANSPORT_PX}px)`
  return `calc(100cqh - ${rows} - ${base}px - clamp(0px, (${line} - 100cqw) * 1000, ${extra}px))`
}

/**
 * Where the phone's Analyze button stands (#696; record 0135). One thing
 * moves it and nothing else, Material's rule for a floating button: the
 * sheet, whose top edge it rides 16px above at every height. Never higher
 * than one inset under the chip row (`mapPx`, the map's whole height), which
 * is where a dragged sheet stops anyway (`DRAGGED_MAP_PX`). The notice band
 * that stood on the sheet's edge and raised the button by its height went
 * with record 0208: the panel's messages are a count on the button now, and
 * a list it opens.
 */
export function fabBottomPx(liftPx: number, mapPx: number): number {
  const highest = mapPx - MAP_ROWS_PX - FAB_INSET_PX - FAB_PX
  return Math.min(liftPx + FAB_INSET_PX, highest)
}

/**
 * How far a drag on a phone's results sheet moves the Analyze button, down
 * positive (#837): from where it stood on the lift the drag began at to
 * where it would stand with the sheet `risePx` higher. The drag moves the
 * button, the player on it and the scale and credit beside it by this, as a
 * transform, so a move renders nothing (record 0259); the release renders the
 * new lift, which puts them all where this said.
 */
export function fabShiftPx(liftPx: number, risePx: number, mapPx: number): number {
  return fabBottomPx(liftPx, mapPx) - fabBottomPx(liftPx + risePx, mapPx)
}

/**
 * Where a phone's scale and (i) stand: on the Analyze button's row, at its
 * left, each with its bottom on the button's bottom edge (record 0140; TJ,
 * 2026-10-14). `map.css` stands each control on the library's 10px margin
 * inside the corner band, so the band starts that margin under the button,
 * and the opened credit line, taller than the band, grows up from the same
 * edge. They were centred on the button's middle until the maintainer read
 * it on a Pixel: the credit line opened above the button's top and the
 * collapsed controls stood 6px higher than the button's foot.
 */
export function phoneCornerLiftPx(fabBottom: number): number {
  return fabBottom - CORNER_MARGIN_PX
}

/**
 * The map the Controls sheet leaves on a phone (#696; record 0141): 256px,
 * so its top stands 256px down the map at every size. The number was a sum,
 * the two rows (92), the strip a full results sheet leaves the Analyze
 * button (88), and the notice band at its fullest on the sheet's edge (10
 * over the edge and 66 of band). The band went with record 0208 and the
 * button stands under the sheet's dim (record 0207), so nothing above the
 * sheet needs the 164px under the rows; the sheet keeps them so it opens at
 * the height a reader knows, and taking them back is the maintainer's call.
 */
export const CONTROLS_MAP_PX = 256

/**
 * The Controls sheet's height on a phone whose map is `mapPx` tall: the map
 * less `CONTROLS_MAP_PX`, and never under half the map (#927; record 0292).
 * Upright, 256px is well under half, so the sheet opens where it always
 * has; sideways, the strip took most of the screen and left the sheet its
 * title alone, or nothing at all on a map 256px tall or less.
 */
export function controlsSheetPx(mapPx: number): number {
  return Math.max(mapPx - CONTROLS_MAP_PX, Math.round(Math.max(0, mapPx) / 2))
}

/**
 * The player on a phone stands on the Analyze button rather than on the sheet
 * (#696): its bottom edge 8px above the button's top. Answered as the edge
 * `transportBottomPx` measures from, so the bar keeps one way of placing
 * itself.
 */
export function transportStandPx(fabBottom: number): number {
  return fabBottom + FAB_PX + FAB_GAP_PX - TRANSPORT_GAP_PX
}

/**
 * Whether the player fits on a phone's map above the button, under the rows
 * and one inset clear of them. A full sheet leaves the player its room while
 * it is on (`draggedMapFloorPx`); a sheet dragged high before the player came
 * on leaves none, and the bar then steps off until there is room again rather
 * than standing over the chips.
 */
export function transportFits(fabBottom: number, mapPx: number): boolean {
  const top = fabBottom + FAB_PX + FAB_GAP_PX + TRANSPORT_HEIGHT_PX
  return top <= mapPx - MAP_ROWS_PX - FAB_INSET_PX
}

/** Where the timeline transport's bottom edge goes, on the same terms. */
export function transportBottomPx(liftPx: number): number {
  return liftPx + TRANSPORT_GAP_PX
}

/**
 * Where MapLibre's own bottom corners go: the scale bar on the left and the
 * attribution on the right, published to `map.css` as `--map-corner-lift`.
 *
 * Those two are the library's, anchored to the container's bottom edge, and on
 * a phone the results sheet stands on that edge. So the corners ride the
 * sheet's own height, which lands them in the band between the top of the
 * results and the forecast player above it — the band `TRANSPORT_GAP_PX`
 * exists to keep clear, and the one place on this edge nothing else stands.
 * The band's height is published beside the lift (`--map-corner-band`) so the
 * stylesheet can centre each control in it rather than stand it on the edge.
 *
 * One number for both corners, at every width. On a desktop the results are
 * docked, the container ends where they begin, and the lift is 0 — which is
 * the same band, measured from the same edge.
 */
export function mapCornerLiftPx(liftPx: number): number {
  return liftPx
}
