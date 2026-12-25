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

/** Where a desk's two rows end, from the map's top edge (`MAP_ROWS`). */
export const MAP_ROWS_PX = 82

/** Where a phone's end: its rows are 40px each where a desk's are 32 (record 0447). */
export const PHONE_ROWS_PX = 98

/**
 * The gap between a chip and the menu standing under it (#714), and the one
 * gap the map's buttons keep: 6px between the two rows, between the chips,
 * and from any button to what hangs under it, so the cluster reads as one
 * even piece (TJ, 2026-12-16; it was 4px under a button and 12px between the
 * rows). `MAP_CHIP_MENU`'s `mt-1.5` and `MAP_ROWS`' gaps in `styles.ts`; the
 * tests there hold them to this number.
 */
export const CHIP_MENU_GAP_PX = 6

/**
 * The top a phone's resting sheet reserves map below: the inset the legend
 * stack had under a coarse pointer's column of search, Controls and Layers,
 * 44px rows 4px apart from a 12px inset.
 *
 * A phone has stood no legend on its map since #696, its key being the Legend
 * sheet's, and no column since its two rows (`PHONE_ROWS_PX`). The number stays
 * on purpose: the sheet rests where it has since #249, so its half height is
 * the one a reader knows. Its full height is `DRAGGED_MAP_PX`'s.
 */
export const RESTING_TOP_PX = 156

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
 * ask a desk window 112px taller before Split mode opens, and would lower a
 * phone's resting sheet by as much, on a phone whose legend is a sheet of
 * its own and stands nowhere on the map (#696).
 */
export const LEGEND_STACK_PX = 182

/**
 * The gap between the top of the results and the bottom of the forecast player:
 * the band MapLibre's two bottom controls stand in, one per corner, each
 * centred in it by `map.css`.
 *
 * Sized by the taller control plus the library's own margin on BOTH sides of
 * it. Measured in Chrome on macOS 2026-09-13 against maplibre-gl's stylesheet:
 * the attribution's (i) is a 20px line plus 2px of padding top
 * and bottom (`CORNER_CONTROL_PX`), and the scale bar is a 20px line plus its 2px
 * rule. Each stands the map's own inset up (`CORNER_MARGIN_PX`), as far from
 * the map's foot as the rows stand from its top and everything stands from its
 * sides (TJ, 2026-12-16; record 0452), where the library's 10px left the foot
 * 2px tighter than the other three. The band keeps the same inset between the
 * control and the player above it, so a control is exactly as far from the
 * player as it is from the results. Re-measure if the library changes either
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
/** The map's edge inset (`MAP_EDGE.publish`'s 0.75rem), which everything on the map stands in from each side. */
export const MAP_EDGE_INSET_PX = 12
export const CORNER_MARGIN_PX = MAP_EDGE_INSET_PX
export const TRANSPORT_GAP_PX = CORNER_CONTROL_PX + 2 * CORNER_MARGIN_PX

/**
 * The gap a desk's legend and controls cards keep below themselves when no
 * timeline is on: the same band, since the scale and the (i) stand in it under
 * them (record 0445). The controls card spells it in `DESK_CARD.card`.
 */
export const LEGEND_GAP_PX = TRANSPORT_GAP_PX

/**
 * The transport's own height under a finger, its tallest: one line (record
 * 0463) of 32px controls (record 0223), 3px over and under them and the bar's
 * 1px edges. 36px under a mouse, whose controls are 28px.
 */
export const TRANSPORT_HEIGHT_PX = 40

/**
 * What the resting layouts leave at the map's foot for the player, on screen
 * or not: the 48px gap and the 68px two-line bar it was sized for. Kept when
 * the bar became one line, so the room that gave back is the map's, for the
 * cards over it, rather than the results' (#1079; record 0463).
 */
export const FOOT_RESERVE_PX = TRANSPORT_GAP_PX + 68

/**
 * The band the timeline transport occupies, which the legend stack clears while
 * the bar is on screen. Derived rather than measured, so the gap above cannot
 * move without the clearance above the bar moving with it.
 */
export const TRANSPORT_BAND_PX = TRANSPORT_GAP_PX + TRANSPORT_HEIGHT_PX

/**
 * The same band at a desk, where the bar stands the map's own inset up
 * (#1079; record 0462). The scale and the (i) stand in the bottom-left corner
 * there (record 0445), and a desk's map is wide enough that the centred bar
 * never reaches them, so the gap a phone keeps for the two held nothing.
 */
export const DESK_TRANSPORT_BAND_PX = CORNER_MARGIN_PX + TRANSPORT_HEIGHT_PX

/**
 * The sheet's header bar, which is also the sheet's collapsed height.
 *
 * 87px on a coarse pointer: 12px of padding, the 32px title row, as tall as
 * its collapse chevron (record 0443), the 8px gap, the 34px actions line (the
 * mode switch and the button group, 32px controls in a 1px-bordered well,
 * record 0223, side by side on one line since #687 drops their words where the
 * bar is narrow, `BAR_LABEL`), and the sheet's own 1px top border. The rule
 * under the bar is the grip's, counted in `GRIP_PX`. It was 71 while the
 * chevron was pulled into a 20px row, 84 with 44px controls and a rule of its
 * own, 104 when the actions were links that wrapped onto a second row, and
 * briefly 106 when they were buttons that wrapped onto three.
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
export const SHEET_HEADER_PX = 87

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
export const RESTING_MAP_PX = RESTING_TOP_PX + LEGEND_STACK_PX + FOOT_RESERVE_PX

/**
 * The gap between a phone's map buttons, and over the player they stand on:
 * 12px, where two presses reaching 6px past a button meet (record 0254).
 */
export const MAP_BUTTON_GAP_PX = 12

/**
 * Map that stays uncovered at a phone's full stop, which is as high as a drag
 * leaves the sheet short of full screen, and where Chart and Split rest
 * (record 0467): the two rows and the map's one gap under them. It is a
 * phone's question alone, a desk's results being docked. The sheet stands
 * over the scale and the (i) there, whose band it used to leave: what was
 * left of the map was too little to use, so it needed no scale.
 */
export const DRAGGED_MAP_PX = PHONE_ROWS_PX + CHIP_MENU_GAP_PX

/**
 * The map over a phone's foot at its highest: the rows and the band under
 * them the scale and the (i) stand in. The foot rises with the sheet this far
 * and no farther (`phoneFootPx`), so a sheet past it slides over the two
 * rather than pushing them onto the chips.
 */
export const FOOT_MAP_PX = PHONE_ROWS_PX + TRANSPORT_GAP_PX

/**
 * The room the player takes over that band: its bar and the gap it keeps
 * under the rows. A full sheet leaves the two while the reader has the player
 * on (`draggedMapFloorPx`), so a chart and its playhead stay on screen
 * together.
 */
export const PLAYER_ROOM_PX = TRANSPORT_HEIGHT_PX + MAP_BUTTON_GAP_PX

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
 * how tall the results may be (`FOOT_RESERVE_PX`).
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
  // either pointer: the rows are the same height under a finger.
  const reserve = MAP_ROWS_PX + LEGEND_STACK_PX + FOOT_RESERVE_PX
  return reserve + barPx + gripCount * DOCKED_GRIP_PX
}

/**
 * The chart and the table open at the same height, and at the height that
 * leaves the map its whole legend stack.
 *
 * One number for both, because they are two halves of one answer and an 8px
 * difference between them read as a mistake. The value is what Split mode can
 * spend on a 1000px-tall window: 1000 less the docked map floor
 * (`dockedMapFloorPx`, 438 with two grips) is 562, and two panels of 220 fit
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
  return (playerOn ? FOOT_MAP_PX + PLAYER_ROOM_PX : DRAGGED_MAP_PX) + sheetChromePx(gripCount)
}

/**
 * The map a phone's results sheet leaves at full screen (#837): none. The
 * sheet's chrome is the whole floor, so its panels take every pixel of the
 * map and the sheet's top edge is the map's. A drag on the grip is the one
 * way there: the sheet opens at rest, a phone's Chart and Split lift to the cap
 * (`draggedMapFloorPx`, records 0155 and 0467) and the tutorial holds the
 * same, so full screen is never a default.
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
 * the two the map's rows would stand over the sheet's bar. Anywhere lower holds where it was let go, as it always has.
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
 * How far above the map's bottom edge a desk's legend card stops. `liftPx` is
 * the sheet's height (0 where the results are docked), so the legend keeps
 * exactly the clearance it keeps on a full-height map: the map's
 * inset over a desk's transport when the bar is on screen, and the plain gap
 * otherwise.
 */
export function legendBottomPx(liftPx: number, timelineShown: boolean): number {
  return liftPx + (timelineShown ? DESK_TRANSPORT_BAND_PX + MAP_EDGE_INSET_PX : LEGEND_GAP_PX)
}

/**
 * How far a desk's open controls card reaches in from the map's left edge
 * (record 0363): the inset it stands at and its 414px (`DESK_CARD.card`;
 * `styles.test.ts` holds the two to one number). What a framing move leaves
 * clear on that edge while the card is open (`framePadding`).
 */
export const DESK_CARD_W_PX = 414
export const DESK_CARD_REACH_PX = MAP_EDGE_INSET_PX + DESK_CARD_W_PX

/**
 * A desk's legend card's width (`CHIP_CARD_W.key`): the chip row's, the
 * controls button's 230px less 2.5px (`--map-row` in `MAP_ROWS.stack`).
 */
export const LEGEND_CARD_W_PX = 227.5

/**
 * The player's width on any map wide enough to matter here: the 30rem of
 * `TimelineTransport`'s `w-[min(30rem,calc(100%-1.5rem))]`. The `100% - 1.5rem`
 * arm only wins under 504px of map, a phone's.
 */
export const TRANSPORT_W_PX = 480

/**
 * The narrowest map on which the centred player cannot reach under a desk's
 * legend card, so the card need not stop above it. The bar's left edge is
 * half the map less half the bar; the card's right edge is the inset plus its
 * width, and the two keep one more inset between them so they never stand
 * closer than either stands to the map's edge. 983px.
 */
export const LEGEND_BESIDE_TRANSPORT_PX = 2 * (2 * MAP_EDGE_INSET_PX + LEGEND_CARD_W_PX) + TRANSPORT_W_PX

/**
 * The same line while the chip row stands beside a desk's open controls card
 * (record 0363): the map's one gap past the card's right edge, so the legend
 * card's right edge is the controls card's width and that gap further in, and
 * the line is twice that wider. 1823px at the card's 414px.
 */
export const LEGEND_BESIDE_CARD_TRANSPORT_PX =
  LEGEND_BESIDE_TRANSPORT_PX + 2 * (DESK_CARD_W_PX + CHIP_MENU_GAP_PX)

/**
 * How far up the chip row stands beside a desk's open controls card: the
 * search pill's 32px row and the 6px under it, which the card holds
 * (`MAP_ROWS`). The chips are then the map's first row.
 */
export const CARD_CHIPS_RISE_PX = 38

/**
 * Where the map's rows end around a desk's controls card, from the map's
 * top edge: the two rows of a shut card, or the chip row alone beside an
 * open one. The chips stand beside an open card whatever its height, and
 * under the bar while it is shut (TJ, 2026-12-11; record 0389): they moved
 * under the card wherever the legend had room there (record 0381), so
 * opening a section or running an analysis could send them across the map.
 */
export function legendRowsPx(cardOpen: boolean): number {
  return cardOpen ? MAP_ROWS_PX - CARD_CHIPS_RISE_PX : MAP_ROWS_PX
}

/** The custom properties the legend's card reads off the rows, which `MapRows` sets around a desk's open card. */
export const LEGEND_ROWS_VAR = '--legend-rows'
export const LEGEND_LINE_VAR = '--legend-line'

/** What the rows publish for the legend's card beside a desk's open controls card (`legendMaxCss`). */
export const CARD_OPEN_ROW_VARS: Readonly<Record<string, string>> = {
  [LEGEND_ROWS_VAR]: `${legendRowsPx(true)}px`,
  [LEGEND_LINE_VAR]: `${LEGEND_BESIDE_CARD_TRANSPORT_PX}px`,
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
 * two custom properties the rows publish (`CARD_OPEN_ROW_VARS`), because
 * beside a desk's open controls card (records 0363 and 0389) the chip row is
 * the map's first row and the legend's card stands past the controls card.
 * Unset, they are the two rows of a shut card and of a phone.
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
 * The edge a phone's foot stands on: the scale, the (i), the player and the
 * map's buttons. The results sheet's top edge, up to one band under the rows
 * (`FOOT_MAP_PX`), where it stops and a higher sheet covers it. `mapPx` is
 * the map's whole height.
 */
export function phoneFootPx(liftPx: number, mapPx: number): number {
  return Math.min(liftPx, mapPx - FOOT_MAP_PX)
}

/**
 * How far a drag on a phone's results sheet moves that foot, down positive
 * (#837): from where it stood on the lift the drag began at to where it would
 * stand with the sheet `risePx` higher. The drag moves it by this, as a
 * transform, so a move renders nothing (record 0259); the release renders the
 * new lift, which puts it all where this said.
 */
export function footShiftPx(liftPx: number, risePx: number, mapPx: number): number {
  return phoneFootPx(liftPx, mapPx) - phoneFootPx(liftPx + risePx, mapPx)
}

/**
 * The least map the Controls sheet leaves on a phone (record 0427): 160px, the
 * two rows and 62px under them. A map tall enough for the sheet to reach
 * `CONTROLS_FIT_PX` (record 0454) shows more. At 160 that is any map of 832px
 * or taller, so Metrics stands whole on a 390 by 844 phone and on the
 * maintainer's under a preview's banner (record 0470).
 */
export const CONTROLS_MAP_PX = 160

/**
 * The most the Controls sheet opens at, less the home indicator's band: the
 * height its tallest tab, Metrics, stands whole in (record 0454). Measured
 * 2026-12-16 on the preview of PR 1085 at a phone's width: 434px of rows and
 * the tab's 16px either side, and 105px of grip, tabs and foot; 26px more since
 * a phone reads a step larger, its controls with it (record 0459), measured by
 * the browser suite at 390x844, where the tab needed 482px of the 458 it had
 * at 573px; and 75px more for the Elevation row, its headings and the line
 * under them (record 0470), the tab's 557px measured on an emulated 390px
 * touch phone, 2026-12-18. A taller
 * phone shows more map over it rather than empty room under the rows; the
 * browser suite fails a sheet this leaves Metrics scrolling in, or one with
 * more than a few pixels to spare.
 */
export const CONTROLS_FIT_PX = 672

/**
 * The Controls sheet's height on a phone whose map is `mapPx` tall and whose
 * home indicator's band is `safeBottomPx`: the map less `CONTROLS_MAP_PX`,
 * never under half the map (#927; record 0292) and never over what its
 * tallest tab needs (record 0454). On a map under 320px, a small phone
 * held sideways, the strip would take most of the screen and leave the sheet
 * little more than its tabs.
 */
export function controlsSheetPx(mapPx: number, safeBottomPx = 0): number {
  const share = Math.max(mapPx - CONTROLS_MAP_PX, Math.round(Math.max(0, mapPx) / 2))
  return Math.min(share, CONTROLS_FIT_PX + safeBottomPx)
}

/**
 * Whether the player fits on a phone's map over the foot, under the rows and
 * a gap clear of them. A full sheet leaves the player its room while it is on
 * (`draggedMapFloorPx`); a sheet dragged high before the player came on
 * leaves none, and the bar then steps off until there is room again rather
 * than standing over the chips.
 */
export function transportFits(footPx: number, mapPx: number): boolean {
  return footPx + TRANSPORT_BAND_PX <= mapPx - PHONE_ROWS_PX - MAP_BUTTON_GAP_PX
}

/**
 * A phone's map buttons (record 0433): 3D and locate, with the compass over
 * them while the map is turned or tilted, 40px each (record 0447).
 */
const MAP_BUTTON_PX = 40

/**
 * Where the lowest of them stands: its foot on the scale's and the (i)'s at
 * the map's other end (record 0448), and over the player while it is up, so
 * they rise with the results sheet as those do.
 */
export function mapButtonsBottomPx(footPx: number, playerShown: boolean): number {
  return footPx + (playerShown ? TRANSPORT_BAND_PX + MAP_BUTTON_GAP_PX : CORNER_MARGIN_PX)
}

/**
 * Whether the map has room for them under its rows. A sheet dragged high
 * takes it, and they step off as the player does (`transportFits`) rather than
 * cover the chips. Measured with the compass, so a turn of the map cannot
 * take the other two away.
 */
export function mapButtonsFit(bottomPx: number, mapPx: number): boolean {
  const top = bottomPx + 3 * MAP_BUTTON_PX + 2 * MAP_BUTTON_GAP_PX
  return top <= mapPx - PHONE_ROWS_PX - MAP_BUTTON_GAP_PX
}

/**
 * Where the timeline transport's bottom edge goes, on the same terms: over
 * the band the scale and the (i) stand in on a phone, and on their line, the
 * map's inset up, at a desk (`DESK_TRANSPORT_BAND_PX`).
 */
export function transportBottomPx(liftPx: number, desk: boolean): number {
  return liftPx + (desk ? CORNER_MARGIN_PX : TRANSPORT_GAP_PX)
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
