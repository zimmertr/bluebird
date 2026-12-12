import { describe, it, expect } from 'vitest'
import { clampPanelHeight, resolvePanelHeights } from '../layout'
import {
  DEFAULT_PANEL_HEIGHT,
  DRAGGED_MAP_PX,
  FAB_GAP_PX,
  FAB_INSET_PX,
  FAB_PX,
  FAB_STRIP_PX,
  CONTROLS_MAP_PX,
  MAP_ROWS_PX,
  PLAYER_ROOM_PX,
  LEGEND_GAP_PX,
  LEGEND_STACK_PX,
  RESTING_TOP_PX,
  RESTING_MAP_PX,
  RESULTS_BAR_PX,
  SHEET_HEADER_PX,
  TRANSPORT_BAND_PX,
  CORNER_CONTROL_PX,
  CORNER_MARGIN_PX,
  TRANSPORT_GAP_PX,
  TRANSPORT_HEIGHT_PX,
  dockedMapFloorPx,
  draggedMapFloorPx,
  fullScreenMapFloorPx,
  sheetTopRelease,
  fabShiftPx,
  controlsSheetPx,
  fabBottomPx,
  phoneCornerLiftPx,
  transportFits,
  transportStandPx,
  legendBottomPx,
  legendMaxCss,
  legendRowsPx,
  legendRowVars,
  cardChips,
  CHIP_MENU_MAX_CSS,
  LEGEND_UNDER_CARD_MIN_PX,
  CARD_CHIPS_RISE_PX,
  CHIP_MENU_GAP_PX,
  DESK_CARD_W_PX,
  LEGEND_BESIDE_CARD_TRANSPORT_PX,
  LEGEND_BESIDE_TRANSPORT_PX,
  LEGEND_CARD_W_PX,
  MAP_EDGE_INSET_PX,
  TRANSPORT_W_PX,
  mapCornerLiftPx,
  resolveSheetLift,
  restingLiftPx,
  restingMapFloorPx,
  sheetChromePx,
  sheetHeightPx,
  transportBottomPx,
  CHIP_MENU_UNDER_CARD_MIN_PX,
  LAYERS_MENU_PX,
} from './resultsSheet'
import { SHEET_SNAP_PX } from '../sheetDrag'
// `?raw` reads the sources as text, so the offsets the anchors here mirror can be
// asserted without a DOM. The classes quoted below are already in the bundle
// because styles.ts spells them; quoting one that is NOT would emit its CSS,
// which is the trap `styles.test.ts` documents. What App.tsx,
// useResultsLayout.ts and TimelineTransport.tsx spell is held by the `app-` checks in
// tools/eslint/checks/app.js.
import stylesSource from '../../styles.ts?raw'
import transportSource from '../../components/TimelineTransport.tsx?raw'

// What `legendMaxCss` reads off the rows, with the shut card's two rows and line as the fallbacks.
const ROWS = `var(--legend-rows, ${MAP_ROWS_PX}px)`
const LINE = `var(--legend-line, ${LEGEND_BESIDE_TRANSPORT_PX}px)`

describe('sheetHeightPx', () => {
  it('is the header alone while the results are collapsed', () => {
    expect(sheetHeightPx({ collapsed: true, gripCount: 2, panelsPx: 560 })).toBe(SHEET_HEADER_PX)
  })

  it('adds the grips and the panels when the results are open', () => {
    // A grip is 24px on a coarse pointer, which is what a phone sheet carries:
    // `h-2` with `TAP.grip`'s floor under it.
    const grip = sheetChromePx(1) - SHEET_HEADER_PX
    expect(grip).toBe(24)
    // One grip, a 280px table: the table-only sheet.
    expect(sheetHeightPx({ collapsed: false, gripCount: 1, panelsPx: 280 })).toBe(
      SHEET_HEADER_PX + grip + 280,
    )
    // Two grips, a chart and a table: Both mode.
    expect(sheetHeightPx({ collapsed: false, gripCount: 2, panelsPx: 400 })).toBe(
      SHEET_HEADER_PX + 2 * grip + 400,
    )
  })
})

describe('the map chrome anchors', () => {
  it('leaves every offset alone where the results are docked', () => {
    expect(legendBottomPx(0, false)).toBe(LEGEND_GAP_PX)
    expect(legendBottomPx(0, true)).toBe(TRANSPORT_BAND_PX)
    expect(transportBottomPx(0)).toBe(TRANSPORT_GAP_PX)
  })

  it('rides the whole bottom cluster up by the sheet, keeping the gaps it had', () => {
    const lift = 392
    expect(legendBottomPx(lift, false) - lift).toBe(LEGEND_GAP_PX)
    expect(legendBottomPx(lift, true) - lift).toBe(TRANSPORT_BAND_PX)
    expect(transportBottomPx(lift) - lift).toBe(TRANSPORT_GAP_PX)
    // The legend clears the transport by the same margin either way, so the bar
    // appearing never lands it under a control.
    expect(legendBottomPx(lift, true) - transportBottomPx(lift)).toBe(
      TRANSPORT_BAND_PX - TRANSPORT_GAP_PX,
    )
  })

  // The rows are four numbers in the role (`MAP_ROWS`): the 12px inset, the
  // 32px pill row, 12px between and the 32px chip row. Their sum is what every
  // anchor under them reads, a desk's legend card included (#714).
  it('ends the rows where the role\'s four numbers do, at both widths', () => {
    expect(stylesSource).toContain("row: `relative z-20 h-8 ${YIELD_EMPTY}`")
    expect(stylesSource).toContain("chips: `flex h-8 items-center gap-1.5 ${YIELD_EMPTY}`")
    expect(MAP_ROWS_PX).toBe(12 + 32 + 12 + 32)
    // The phone's resting reserve keeps the column it was measured with.
    expect(RESTING_TOP_PX).toBe(156)
    expect(RESTING_TOP_PX).toBeGreaterThan(MAP_ROWS_PX)
  })

  // A desk's legend card hangs 4px under its chip and scrolls inside what is
  // left of the map under the rows and that gap, above the same floor the
  // stack kept.
  it('caps a desk\'s legend card at the map under the rows, less the floor', () => {
    expect(CHIP_MENU_GAP_PX).toBe(4)
    expect(legendMaxCss(0, false)).toBe(`calc(100cqh - ${ROWS} - ${CHIP_MENU_GAP_PX + LEGEND_GAP_PX}px)`)
    expect(stylesSource).toContain('[container-type:size]')
  })

  // With the player on, the card clears its band only on a map narrow enough
  // for the centred bar to reach under it; wider, it keeps the plain gap.
  it('clears the player only where the bar reaches under the card', () => {
    const base = CHIP_MENU_GAP_PX + LEGEND_GAP_PX
    const extra = TRANSPORT_BAND_PX - LEGEND_GAP_PX
    expect(legendMaxCss(0, true)).toBe(
      `calc(100cqh - ${ROWS} - ${base}px - clamp(0px, (${LINE} - 100cqw) * 1000, ${extra}px))`,
    )
    expect(legendMaxCss(120, true)).toBe(
      `calc(100cqh - ${ROWS} - ${base + 120}px - clamp(0px, (${LINE} - 100cqw) * 1000, ${extra}px))`,
    )
    // The clamp is a step: evaluate it at a few map widths the way CSS would.
    const reserve = (mapW: number) => LEGEND_GAP_PX + Math.min(extra, Math.max(0, (LEGEND_BESIDE_TRANSPORT_PX - mapW) * 1000))
    expect(reserve(LEGEND_BESIDE_TRANSPORT_PX)).toBe(LEGEND_GAP_PX)
    expect(reserve(1648)).toBe(LEGEND_GAP_PX)
    expect(reserve(LEGEND_BESIDE_TRANSPORT_PX - 1)).toBe(TRANSPORT_BAND_PX)
    expect(reserve(737)).toBe(TRANSPORT_BAND_PX)
  })

  // Around a desk's open controls card (record 0363) the rows end where the
  // chip row stands. Beside the card it is the map's first row, 44px higher,
  // and the legend's card stands the controls card's reach further right, so
  // the line it clears the player under moves out by twice that: 1672px.
  // Under the card it is the inset, the card, the gap and the chip row, in
  // the card's own column, so the line is the shut card's.
  it('ends the rows where the chip row stands around an open controls card', () => {
    expect(CARD_CHIPS_RISE_PX).toBe(44)
    expect(LEGEND_BESIDE_CARD_TRANSPORT_PX).toBe(1672)
    expect(LEGEND_BESIDE_CARD_TRANSPORT_PX - LEGEND_BESIDE_TRANSPORT_PX).toBe(2 * (DESK_CARD_W_PX + MAP_EDGE_INSET_PX))
    expect(legendRowsPx(null)).toBe(MAP_ROWS_PX)
    expect(legendRowsPx({ side: 'beside' })).toBe(44)
    expect(legendRowsPx({ side: 'under' }, 335)).toBe(12 + 335 + 12 + 32)
    expect(legendRowVars({ side: 'beside' })).toEqual({ '--legend-rows': '44px', '--legend-line': '1672px' })
    expect(legendRowVars({ side: 'under', cardPx: 335, menuPx: 461.5 })).toEqual({
      '--legend-rows': '391px',
      '--legend-line': `${LEGEND_BESIDE_TRANSPORT_PX}px`,
      '--chip-menu-max': '461px',
    })
    // With no window to bound it, a menu under the card is as tall as its rows.
    expect(legendRowVars({ side: 'under', cardPx: 335, menuPx: Number.POSITIVE_INFINITY })).not.toHaveProperty('--chip-menu-max')
    expect(CHIP_MENU_MAX_CSS).toBe('var(--chip-menu-max, none)')
  })

  // Under the card wherever the legend then has 120px of the map: the
  // collapsed card, 335px, on the 594px map the maintainer screenshotted
  // (2026-11-17), with 167px to spare. Beside it on the 380px map a
  // 1389x868 window leaves after a run with both panes open, where the chips
  // would hang off the map's foot, and before a run with Metrics open (723px
  // of an 825px map). A card not measured yet reads as beside.
  it('stands the chips under the card where the legend has room there, and beside it where it has not', () => {
    expect(LEGEND_UNDER_CARD_MIN_PX).toBe(120)
    expect(cardChips(594, 335)).toEqual({ side: 'under', cardPx: 335, menuPx: Number.POSITIVE_INFINITY })
    expect(cardChips(380, 335)).toEqual({ side: 'beside' })
    expect(cardChips(825, 535).side).toBe('under')
    expect(cardChips(825, 723)).toEqual({ side: 'beside' })
    // A chip's menu under the card stops one inset over the window's foot:
    // 868px of window under the map's top, less the rows, the gap and the inset.
    expect(cardChips(594, 335, 868)).toEqual({ side: 'under', cardPx: 335, menuPx: 868 - 391 - CHIP_MENU_GAP_PX - 12 })
    // The line itself: the rows, the gap under the chip, the key's least and its floor.
    const least = 12 + 335 + 12 + 32 + CHIP_MENU_GAP_PX + LEGEND_UNDER_CARD_MIN_PX + LEGEND_GAP_PX
    expect(cardChips(least, 335).side).toBe('under')
    expect(cardChips(least - 1, 335).side).toBe('beside')
    expect(cardChips(2000, 0)).toEqual({ side: 'beside' })
  })

  // And only while half the Layers menu fits between the chip row and the
  // window's foot (TJ, 2026-12-11): the 725px window TJ screenshotted showed
  // 213px of its 456px and scrolled the rest, so there the chips stand
  // beside the card, where the menu has the window's whole height.
  it('stands the chips beside the card where half the Layers menu would not fit under them', () => {
    expect(LAYERS_MENU_PX).toBe(456)
    expect(CHIP_MENU_UNDER_CARD_MIN_PX).toBe(228)
    const rows = 12 + 335 + 12 + 32
    const fits = rows + CHIP_MENU_GAP_PX + 12 + CHIP_MENU_UNDER_CARD_MIN_PX
    expect(cardChips(594, 335, fits)).toEqual({ side: 'under', cardPx: 335, menuPx: 228 })
    expect(cardChips(594, 335, fits - 1)).toEqual({ side: 'beside' })
  })

  // The line is where the bar's left edge stands one inset clear of the
  // card's right edge, read off the widths the two components spell.
  it('puts the line where the centred bar clears the card by one inset', () => {
    expect(MAP_EDGE_INSET_PX).toBe(12)
    expect(stylesSource).toContain(`[--map-edge-inset:${MAP_EDGE_INSET_PX / 16}rem]`)
    expect(LEGEND_CARD_W_PX).toBe(224)
    expect(stylesSource).toContain("key: 'w-56'")
    expect(TRANSPORT_W_PX).toBe(368)
    expect(transportSource).toContain(`w-[min(${TRANSPORT_W_PX / 16}rem,calc(100%-4rem))]`)
    const w = LEGEND_BESIDE_TRANSPORT_PX
    expect(w / 2 - TRANSPORT_W_PX / 2).toBe(MAP_EDGE_INSET_PX + LEGEND_CARD_W_PX + MAP_EDGE_INSET_PX)
    expect(w).toBe(864)
  })

  // The band above the results holds the taller of MapLibre's two bottom
  // controls with the library's own margin on BOTH sides of it (one margin
  // stood the attribution against the player), and the band the legend clears
  // is that gap plus the bar standing in it. Derived rather than measured a
  // second time, so the three cannot drift.
  it('sizes the transport band from the gap and the bar', () => {
    expect(CORNER_CONTROL_PX).toBe(24)
    expect(CORNER_MARGIN_PX).toBe(10)
    expect(TRANSPORT_GAP_PX).toBe(CORNER_CONTROL_PX + 2 * CORNER_MARGIN_PX)
    expect(TRANSPORT_GAP_PX).toBe(44)
    expect(TRANSPORT_BAND_PX).toBe(TRANSPORT_GAP_PX + TRANSPORT_HEIGHT_PX)
    expect(legendBottomPx(0, true) - transportBottomPx(0)).toBe(TRANSPORT_HEIGHT_PX)
  })

  // The one gap the review is about: the distance from the top of the results
  // to the bottom of the player, which must be the same number in every
  // results mode and with the results collapsed.
  it('keeps one gap under the player in every results state', () => {
    // Four states as they render on a phone: table, chart, both, collapsed.
    // The lift is the sheet's MEASURED height, so these are four different
    // heights and one gap rather than four gaps.
    for (const measuredPx of [387.5, 395.5, 416.5, 83.5]) {
      const lift = resolveSheetLift({ docked: false, measuredPx, estimatePx: 392 })
      expect(transportBottomPx(lift) - lift).toBe(TRANSPORT_GAP_PX)
    }
    // Docked, the map's own bottom edge is the top of the results.
    expect(transportBottomPx(resolveSheetLift({ docked: true, measuredPx: 300, estimatePx: 392 })))
      .toBe(TRANSPORT_GAP_PX)
  })

  // The estimate is the first frame's answer and nothing else's: it has to
  // guess a header bar whose height depends on the pointer type.
  it('prefers the measurement to the estimate', () => {
    expect(resolveSheetLift({ docked: false, measuredPx: 387.5, estimatePx: 392 })).toBe(387.5)
    expect(resolveSheetLift({ docked: false, measuredPx: null, estimatePx: 392 })).toBe(392)
  })
})

// MapLibre's scale bar and attribution are the library's controls, anchored to
// the map container's bottom edge — which carries the results: docked below the
// map at a desk, a sheet standing on it on a phone. Both corners therefore ride
// the results' own height, which puts them in the band the transport's gap
// keeps clear above them.
describe('mapCornerLiftPx', () => {
  it('leaves the corners on the bottom edge where the results are docked', () => {
    expect(mapCornerLiftPx(0)).toBe(0)
  })

  it('rides the sheet, landing under the transport rather than over it', () => {
    expect(mapCornerLiftPx(392)).toBe(392)
    // The band between the results and the bar is the transport's own gap, and
    // the corner sits inside it rather than taking a step of its own.
    expect(transportBottomPx(392) - mapCornerLiftPx(392)).toBe(TRANSPORT_GAP_PX)
  })
})

describe('the resting height', () => {
  it('counts the transport band whether or not a timeline is on screen', () => {
    // A map overlay must never resize the results, so the reserve is one number.
    expect(RESTING_MAP_PX).toBe(RESTING_TOP_PX + LEGEND_STACK_PX + TRANSPORT_BAND_PX)
  })

  it('reserves the sheet its own chrome on top of the map it must not cover', () => {
    expect(restingMapFloorPx(1)).toBe(RESTING_MAP_PX + sheetChromePx(1))
    expect(restingMapFloorPx(2)).toBeGreaterThan(restingMapFloorPx(1))
  })

  // The acceptance criterion of #249, as arithmetic: at the viewport the issue
  // measured, every legend section fits above the resting sheet with no
  // scrolling, in each results mode — with the timeline on, which is the tighter
  // of the two clearances.
  //
  // Both mode used to be the exception, and it had lost ground twice: the
  // freezing level's six-band key made the stack 20px taller (2026-09-14), and
  // the search field moving above the Controls button made the column it hangs
  // under 52px taller in the same week. Its two panels floor at 120 each, so
  // the sheet could hand the map only 202px of the 265 the stack wanted, and
  // the key's last bands scrolled. #454 cut the stack to 182 — one box, and
  // both scale keys drawn as a strip with their numbers inside it — so every
  // mode now clears it outright, Both included, with 20px to spare.
  describe.each([
    ['table only', { chartShown: false, tableShown: true }, 1, LEGEND_STACK_PX],
    ['chart only', { chartShown: true, tableShown: false }, 1, LEGEND_STACK_PX],
    ['chart and table', { chartShown: true, tableShown: true }, 2, LEGEND_STACK_PX],
  ])('at 402x874, %s', (_mode, shown, gripCount, wanted) => {
    const VIEWPORT = 874

    it('rests low enough for the legend stack it can hold', () => {
      const { chart, table } = resolvePanelHeights(288, 280, {
        ...shown,
        availPx: VIEWPORT,
        mapMinPx: restingMapFloorPx(gripCount),
      })
      const sheet = sheetHeightPx({ collapsed: false, gripCount, panelsPx: chart + table })
      const visibleMap = VIEWPORT - sheet
      const legendBand = visibleMap - RESTING_TOP_PX - legendBottomPx(0, true)
      expect(legendBand).toBeGreaterThanOrEqual(wanted)
      // The transport occupies the band's bottom 112px, so it clears the map's
      // button column — the collision the issue reports beside the legends.
      expect(visibleMap - TRANSPORT_BAND_PX).toBeGreaterThan(RESTING_TOP_PX)
      // And the criterion the issue pins the trade to: the sheet covers less map
      // than the panel it replaces, which took the map down to 161px.
      expect(visibleMap).toBeGreaterThanOrEqual(161)
    })
  })

  // A phone short enough that the legend cannot fit however the sheet rests:
  // the panels hold their own floors and the legend scrolls, which is what it
  // does on any map too short for it. It must not collapse the sheet instead.
  it('keeps the panels usable on a viewport too short for both', () => {
    const VIEWPORT = 650
    const { chart, table } = resolvePanelHeights(288, 280, {
      chartShown: false,
      tableShown: true,
      availPx: VIEWPORT,
      mapMinPx: restingMapFloorPx(1),
    })
    expect(chart).toBe(0)
    expect(table).toBe(120)
    expect(VIEWPORT - sheetHeightPx({ collapsed: false, gripCount: 1, panelsPx: table })).toBe(435)
  })
})

// The drag is capped where a full sheet still leaves the Analyze button its
// strip under the chip row (#696). The resting reserve above holds only until
// the reader takes hold of a grip; this one holds however far they pull.
describe('the drag cap', () => {
  it('leaves the rows and the button\'s strip: 88 and 16 + 56 + 16', () => {
    expect(MAP_ROWS_PX).toBe(88)
    expect(FAB_STRIP_PX).toBe(FAB_INSET_PX + FAB_PX + FAB_INSET_PX)
    expect([FAB_INSET_PX, FAB_PX, FAB_STRIP_PX]).toEqual([16, 56, 88])
    expect(DRAGGED_MAP_PX).toBe(176)
  })

  // With the player on, a full sheet also leaves the bar its room over the
  // button, so a chart and its playhead stay on screen together.
  it('leaves the player its room while it is on, and it fits there', () => {
    expect(PLAYER_ROOM_PX).toBe(FAB_GAP_PX + TRANSPORT_HEIGHT_PX)
    expect(draggedMapFloorPx(2, true) - draggedMapFloorPx(2)).toBe(PLAYER_ROOM_PX)
    const mapPx = 740
    const lift = mapPx - DRAGGED_MAP_PX - PLAYER_ROOM_PX
    expect(transportFits(fabBottomPx(lift, mapPx), mapPx)).toBe(true)
    expect(transportFits(fabBottomPx(lift + 1, mapPx), mapPx)).toBe(false)
  })

  // `clampPanelHeight` is given a map floor rather than a sheet height, and the
  // sheet's own chrome is part of what covers the map, so the two forms of the
  // cap have to agree for every grip count the sheet can carry.
  it.each([1, 2])('reads as a map floor for a sheet with %i grips', (gripCount) => {
    const availPx = 757
    const panelsPx = availPx - draggedMapFloorPx(gripCount)
    expect(sheetHeightPx({ collapsed: false, gripCount, panelsPx })).toBe(availPx - DRAGGED_MAP_PX)
  })

  it('stops a long drag with the button\'s strip left under the rows', () => {
    const VIEWPORT = 757
    const { table } = resolvePanelHeights(288, 280, {
      chartShown: false,
      tableShown: true,
      availPx: VIEWPORT,
      mapMinPx: restingMapFloorPx(1),
    })
    const lift = (panelsPx: number) => sheetHeightPx({ collapsed: false, gripCount: 1, panelsPx })
    const capped = lift(clampPanelHeight(table, 600, 0, VIEWPORT, draggedMapFloorPx(1)))
    expect(capped).toBe(VIEWPORT - DRAGGED_MAP_PX)
    // The button at the sheet's edge and an inset under the rows.
    const fab = fabBottomPx(capped, VIEWPORT)
    expect(fab).toBe(capped + FAB_INSET_PX)
    expect(VIEWPORT - fab - FAB_PX).toBe(MAP_ROWS_PX + FAB_INSET_PX)
  })
})

// Full screen (#837): past the cap a drag runs on to the map's top, and the
// release decides whether the sheet stays there.
describe('full screen', () => {
  // The sheet's chrome is the whole floor, so the sheet is the map's height.
  it.each([1, 2])('leaves no map under a sheet with %i grips', (gripCount) => {
    const availPx = 757
    const panelsPx = availPx - fullScreenMapFloorPx(gripCount)
    expect(sheetHeightPx({ collapsed: false, gripCount, panelsPx })).toBe(availPx)
  })

  it('goes full within the snap of the top, falls back to the cap above it, and holds below it', () => {
    const cap = 400
    const full = 576
    expect(sheetTopRelease(full, cap, full)).toBe('full')
    expect(sheetTopRelease(full - SHEET_SNAP_PX, cap, full)).toBe('full')
    expect(sheetTopRelease(full - SHEET_SNAP_PX - 1, cap, full)).toBe('cap')
    expect(sheetTopRelease(cap + 1, cap, full)).toBe('cap')
    expect(sheetTopRelease(cap, cap, full)).toBe('hold')
    expect(sheetTopRelease(120, cap, full)).toBe('hold')
  })

  // A drag moves the map's foot by what the button would move, as a
  // transform: with the sheet, and no higher than one inset under the rows.
  it('moves the foot with the sheet, up to the button\'s highest place', () => {
    const mapPx = 740
    expect(fabShiftPx(200, 0, mapPx)).toBe(0)
    expect(fabShiftPx(200, 100, mapPx)).toBe(-100)
    expect(fabShiftPx(200, -50, mapPx)).toBe(50)
    const highest = mapPx - MAP_ROWS_PX - FAB_INSET_PX - FAB_PX
    expect(fabShiftPx(200, 2000, mapPx)).toBe(fabBottomPx(200, mapPx) - highest)
  })

  // The band between the cap and the top is the rows and the button's strip,
  // wider than the snap, so a release short of the top lands on the cap.
  it('is farther above the cap than the snap reaches', () => {
    expect(draggedMapFloorPx(1) - fullScreenMapFloorPx(1)).toBe(DRAGGED_MAP_PX)
    expect(DRAGGED_MAP_PX).toBeGreaterThan(SHEET_SNAP_PX)
  })
})

// The phone's Analyze button (record 0135): one thing moves it, the sheet,
// and the player stands on it. The notice band it used to rise over went
// with the message badge (record 0208).
describe('the Analyze button', () => {
  it('rides the sheet\'s top edge 16px above it at any height', () => {
    for (const lift of [0, 84, 300]) expect(fabBottomPx(lift, 844)).toBe(lift + FAB_INSET_PX)
  })

  // The scale, the (i) and the opened credit line stand on the button's
  // row with their bottoms on the button's bottom edge (TJ, 2026-10-14): each
  // stands on the library's 10px margin inside the corner band, so the band
  // starts that margin under the button.
  it('stands the map corners on the button\'s bottom edge', () => {
    const fab = 120
    expect(CORNER_MARGIN_PX).toBe(10)
    expect(phoneCornerLiftPx(fab) + CORNER_MARGIN_PX).toBe(fab)
  })

  // A sheet dragged to its cap puts the button under the chip row, and no
  // lift past the cap raises it over the rows.
  it('never rises over the rows', () => {
    const lift = 844 - DRAGGED_MAP_PX
    expect(fabBottomPx(lift, 844)).toBe(lift + FAB_INSET_PX)
    const fab = fabBottomPx(lift + 60, 844)
    expect(844 - fab - FAB_PX).toBe(MAP_ROWS_PX + FAB_INSET_PX)
  })

  // The player's bottom 8px over the button's top, and off the map while
  // that would cross the rows.
  it('carries the player, which steps off when there is no room', () => {
    expect(transportBottomPx(transportStandPx(120))).toBe(120 + FAB_PX + FAB_GAP_PX)
    expect(transportFits(16, 844)).toBe(true)
    const top = (fab: number) => fab + FAB_PX + FAB_GAP_PX + TRANSPORT_HEIGHT_PX
    const highest = 844 - MAP_ROWS_PX - FAB_INSET_PX
    expect(transportFits(highest - top(0), 844)).toBe(true)
    expect(transportFits(highest - top(0) + 1, 844)).toBe(false)
  })
})

// What the camera leaves clear of the sheet. `fitBounds` measures into the
// whole container, which on a phone runs on behind the sheet.
describe('the camera padding', () => {
  const defaults = { chartPx: 288, tablePx: 280 }

  it('is the lift the sheet reserves at 402x874', () => {
    // The sheet's chrome plus a default-height table (71 + 24 + 280) is 375,
    // and the resting reserve leaves 412 at this height (874 less
    // `RESTING_MAP_PX`), so the table stands at its own default and the lift
    // is the sheet's own height. #454's last 14px are what bought that: at a
    // 196px stack the reserve was the binding edge and the table was clamped
    // to 398.
    const lift = restingLiftPx({
      collapsed: false,
      gripCount: 1,
      chartShown: false,
      tableShown: true,
      availPx: 874,
      ...defaults,
    })
    expect(lift).toBe(375)
    expect(874 - lift).toBeGreaterThanOrEqual(RESTING_MAP_PX)
  })

  // The other side of the same clamp: a viewport short enough that the reserve
  // asks for more map than is left once the table holds its own floor. The
  // panel floors win there, as they do in `clampPanelHeight`, and the lift is
  // the sheet's own smallest height rather than the reserve. The line moves
  // with the reserve: 757 crossed it when the column above the legends grew by
  // a row (2026-09-14) and crossed back when #454 took 83px out of the stack,
  // and 667, the shortest phone the app is read on, crossed back when the
  // player and the sheet's header came down to a finger's 32px (record 0223),
  // so the case is asserted at 650.
  it('falls back to the sheet floor on a viewport the reserve cannot have', () => {
    const lift = restingLiftPx({
      collapsed: false,
      gripCount: 1,
      chartShown: false,
      tableShown: true,
      availPx: 650,
      ...defaults,
    })
    expect(lift).toBe(sheetChromePx(1) + 120)
    expect(lift).toBe(215)
    expect(650 - lift).toBeLessThan(RESTING_MAP_PX)
  })

  it('is the header alone while the results are collapsed', () => {
    expect(
      restingLiftPx({
        collapsed: true,
        gripCount: 0,
        chartShown: false,
        tableShown: false,
        availPx: 874,
        ...defaults,
      }),
    ).toBe(SHEET_HEADER_PX)
  })
})

// The desktop half of the same question: the results are docked below the map
// rather than parked over it, so nothing is covered — but the bar and the grips
// come out of the same column, and `resolvePanelHeights` clamps only the panels.
describe('dockedMapFloorPx', () => {
  // It replaces `resolvePanelHeights`' own default, which was 280 — a number
  // that predates the legend stack and is under half of what the stack needs.
  it('is the rows, the legend card and the band, plus the chrome the panels are stacked under', () => {
    expect(dockedMapFloorPx(0)).toBe(
      MAP_ROWS_PX + LEGEND_STACK_PX + TRANSPORT_BAND_PX + RESULTS_BAR_PX,
    )
    // Lower than the phone's reserve by exactly the inset the two disagree on.
    expect(RESTING_MAP_PX - (dockedMapFloorPx(0) - RESULTS_BAR_PX)).toBe(
      RESTING_TOP_PX - MAP_ROWS_PX,
    )
    expect(dockedMapFloorPx(2) - dockedMapFloorPx(1)).toBe(dockedMapFloorPx(1) - dockedMapFloorPx(0))
  })

  // The one-line estimate holds until the bar is measured, and the bar's own
  // height replaces it after: 85px, as it was beside the docked panel at
  // 1024 with a three-digit Removed count (#714).
  it('counts the bar as measured once it is', () => {
    expect(dockedMapFloorPx(1, RESULTS_BAR_PX)).toBe(dockedMapFloorPx(1))
    expect(dockedMapFloorPx(1, 85) - dockedMapFloorPx(1)).toBe(85 - RESULTS_BAR_PX)
  })

  // The acceptance criterion for the desktop half, at the viewport the change
  // was measured on: both panels open at their default height, and the map
  // still holds the whole legend stack above the transport's band.
  it('leaves the whole stack on screen at 1440x1000 in Both mode', () => {
    const VIEWPORT = 1000
    const gripCount = 2
    const { chart, table } = resolvePanelHeights(DEFAULT_PANEL_HEIGHT, DEFAULT_PANEL_HEIGHT, {
      chartShown: true,
      tableShown: true,
      availPx: VIEWPORT,
      mapMinPx: dockedMapFloorPx(gripCount),
    })
    // Nothing is clamped: the defaults are chosen to fit this window.
    expect({ chart, table }).toEqual({ chart: DEFAULT_PANEL_HEIGHT, table: DEFAULT_PANEL_HEIGHT })
    const visibleMap = VIEWPORT - RESULTS_BAR_PX - gripCount * 8 - chart - table
    // The card hangs from its chip, where the rows end.
    const legendBand = visibleMap - MAP_ROWS_PX - legendBottomPx(0, true)
    expect(legendBand).toBeGreaterThanOrEqual(LEGEND_STACK_PX)
  })
})

// The panel defaults are one number, and the number is what Both mode can
// spend on a 1000px window under the floor above. That both panels read it is
// the `results-layout-hook` check.
describe('the default panel heights', () => {
  it('fit inside the docked floor on the window they were measured at', () => {
    expect(2 * DEFAULT_PANEL_HEIGHT).toBeLessThanOrEqual(1000 - dockedMapFloorPx(2))
  })
})

// The Controls sheet (#696; record 0141): the panel on a phone, a fixed share
// of the map that leaves the rows and the strip a full results sheet leaves
// the button, plus the 76px the notice band on its edge used to take. The
// band went with the message badge (record 0208) and the number stayed, so
// the sheet opens where it did; taking the band's room back is a call of its
// own.
describe('the Controls sheet', () => {
  it('leaves the rows, the button\'s strip and the room the band had above it', () => {
    expect(CONTROLS_MAP_PX).toBe(256)
    expect(CONTROLS_MAP_PX).toBeGreaterThan(DRAGGED_MAP_PX)
    expect(controlsSheetPx(844)).toBe(844 - CONTROLS_MAP_PX)
  })

  // Never under half the map (#927; record 0292): a phone held sideways
  // opened the sheet as a strip, or as nothing on a map 256px tall or less.
  it('opens at half the map at least, which leaves an upright phone as it was', () => {
    expect(controlsSheetPx(740)).toBe(740 - CONTROLS_MAP_PX)
    expect(controlsSheetPx(512)).toBe(256)
    expect(controlsSheetPx(390)).toBe(195)
    expect(controlsSheetPx(256)).toBe(128)
    expect(controlsSheetPx(100)).toBe(50)
    expect(controlsSheetPx(0)).toBe(0)
  })
})

// The home indicator's band (record 0145) is the datum before there is a
// sheet, and a desk's docked lift stays 0.
describe('resolveSheetLift and the safe area', () => {
  it('stands the foot on the band with no sheet, and on the sheet with one', () => {
    expect(resolveSheetLift({ docked: true, measuredPx: null, estimatePx: 84, footPx: 34 })).toBe(34)
    expect(resolveSheetLift({ docked: true, measuredPx: null, estimatePx: 84 })).toBe(0)
    expect(resolveSheetLift({ docked: false, measuredPx: 118, estimatePx: 84, footPx: 34 })).toBe(118)
  })
})
