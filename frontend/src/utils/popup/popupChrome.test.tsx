import { describe, expect, it } from 'vitest'
import {
  GRID_BAND_COLOR,
  HEADER_BAND_COLOR,
  POPUP_MAX_WIDTH_PX,
  POPUP_MIN_WIDTH_PX,
  RESULT_CARD_NARROW_PAD_PX,
  RESULT_CARD_PAD_PX,
  RESULT_POPUP_MAX_WIDTH_PX,
  SECTION_BAND_COLOR,
  WIDEST_GRID_PX,
  bodyContentHeight,
  cardWidthRange,
  compactGrid,
  fixPopupBody,
  popupWidth,
  resultPopupWidth,
} from './popupChrome'
import { CARD } from '../../styles'

// How wide a card may get and how tall its body stands. What is drawn in it
// is `components/MapCard.test.tsx`'s.

// No hue: the head band and every section's heading are the grid's own column
// slate (option H, TJ 2026-10-08).
describe("a card's bands", () => {
  it('are one shade', () => {
    expect([HEADER_BAND_COLOR, SECTION_BAND_COLOR]).toEqual([GRID_BAND_COLOR, GRID_BAND_COLOR])
  })
})

// The result popup's own width (TJ, 2026-10-08), against the widest grid
// measured in Chrome on macOS, `WIDEST_GRID_PX`.
describe('resultPopupWidth', () => {
  it('fits the widest grid measured on macOS', () => {
    expect(WIDEST_GRID_PX).toBe(360)
    expect(RESULT_POPUP_MAX_WIDTH_PX - 2 * RESULT_CARD_PAD_PX).toBeGreaterThanOrEqual(WIDEST_GRID_PX)
  })

  it('takes the map less 10px a side where the map is narrower', () => {
    expect(resultPopupWidth(1280)).toBe(`${RESULT_POPUP_MAX_WIDTH_PX}px`)
    expect(RESULT_POPUP_MAX_WIDTH_PX).toBe(393)
    expect(resultPopupWidth(360)).toBe('340px')
    expect(resultPopupWidth(320)).toBe('300px')
    expect(resultPopupWidth(0)).toBe('180px')
  })
})

// A reader's drag on the resize handle (TJ, 2026-11-03) runs from the width
// the card opened at, what its own lines ask for (TJ, 2026-11-04), to the
// map less 10px a side.
describe('cardWidthRange', () => {
  it('runs from the opening width to the map less 10px a side', () => {
    expect(cardWidthRange(1280, 312)).toEqual({ min: 312, max: 1260 })
    expect(cardWidthRange(360, 340)).toEqual({ min: 340, max: 340 })
    expect(cardWidthRange(360, 240.4)).toEqual({ min: 240, max: 340 })
    expect(resultPopupWidth(360)).toBe(`${cardWidthRange(360, 200).max}px`)
  })

  it("keeps the cards' floor for a card measured at less", () => {
    expect(POPUP_MIN_WIDTH_PX).toBe(180)
    expect(cardWidthRange(1280, 0)).toEqual({ min: 180, max: 1260 })
    // A map too narrow for the floor still lets the card keep it.
    expect(cardWidthRange(150, 0)).toEqual({ min: 180, max: 180 })
  })
})

// A map too narrow for the widest grid at full inset takes 1px insets and a
// 6px label gap (TJ, 2026-10-08 and 2026-10-22; 1px since 2026-11-04).
// Measured on macOS, a grid with a two-digit window total is then 318.2px,
// which a 360px phone's 320px of body holds.
describe('compactGrid', () => {
  it('keeps the full inset wherever the widest grid fits it', () => {
    expect(compactGrid(1280)).toBe(false)
    expect(compactGrid(412)).toBe(false)
  })

  it('takes the compact inset on a narrower map', () => {
    // 412px is where the widest grid stops fitting 16px sides, and where
    // `CARD.narrow` takes the sides to 10px (record 0416).
    expect(compactGrid(411)).toBe(true)
    expect(CARD.narrow).toBe('@max-[412px]:px-2.5')
    expect(WIDEST_GRID_PX + 2 * RESULT_CARD_PAD_PX + 2 * 10).toBe(412)
    expect(compactGrid(360)).toBe(true)
    // The narrow map's 10px sides (`CARD.narrow`) leave the compact grid room
    // for a two-digit total on a 360px phone.
    expect(parseFloat(resultPopupWidth(360)) - 2 * RESULT_CARD_NARROW_PAD_PX).toBeGreaterThanOrEqual(318.2)
    expect(parseFloat(resultPopupWidth(360)) - 2 * RESULT_CARD_PAD_PX).toBeLessThan(318.2)
  })
})

// A phone's map is the constraint, not the content: a 300px card on a 320px
// map is the whole map, and with the chart and table open the map can be a
// couple of hundred pixels tall.
describe('sizing a popup to the map it opens on', () => {
  it('takes the ceiling on a desktop-sized canvas', () => {
    expect(popupWidth(1200)).toBe(`${POPUP_MAX_WIDTH_PX}px`)
  })

  // The bug this exists for: subtracting a fixed margin from a phone-width map
  // still left the ceiling winning, so the card was 88% of the map.
  it('leaves a real band of map either side on a phone', () => {
    const px = Number(popupWidth(320).replace('px', ''))
    expect(px).toBeLessThan(POPUP_MAX_WIDTH_PX)
    expect(320 - px).toBeGreaterThanOrEqual(48)
  })

  it('never collapses to unreadable, however narrow the canvas', () => {
    expect(Number(popupWidth(0).replace('px', ''))).toBeGreaterThanOrEqual(180)
  })
})

// A drag's least is a short body's own height (TJ, 2026-11-04), read under the
// height a reader stood it at and put back, so the card does not move. jsdom
// lays nothing out, so the body's height here follows its two heights as a
// browser's would for 120px of sections.
describe('bodyContentHeight', () => {
  it('reads what a body holds under the height it stands at, and leaves that height', () => {
    const body = document.createElement('div')
    Object.defineProperty(body, 'offsetHeight', {
      get: () => {
        const cap = parseFloat(body.style.maxHeight)
        const least = parseFloat(body.style.minHeight)
        const capped = Number.isNaN(cap) ? 120 : Math.min(120, cap)
        return Number.isNaN(least) ? capped : Math.max(capped, least)
      },
    })
    fixPopupBody(body, 300)
    const classes = body.className
    expect(body.offsetHeight).toBe(300)
    expect(bodyContentHeight(body)).toBe(120)
    expect([body.style.maxHeight, body.style.minHeight, body.className]).toEqual(['300px', '300px', classes])
    expect(classes).not.toBe('')
    // A body standing whole reads its height and keeps no height at all.
    const whole = document.createElement('div')
    Object.defineProperty(whole, 'offsetHeight', { get: () => 80 })
    expect(bodyContentHeight(whole)).toBe(80)
    expect([whole.style.maxHeight, whole.style.minHeight, whole.className]).toEqual(['', '', ''])
  })
})
