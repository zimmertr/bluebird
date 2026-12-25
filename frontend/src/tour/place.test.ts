import { describe, expect, it } from 'vitest'
import { ROOM_MS } from '../styles'
import {
  CARD_GAP,
  cardMode,
  clipAbove,
  cornerRadius,
  glide,
  GLIDE_FRAME_MS,
  GLIDE_MS,
  PHONE_GLIDE,
  placeCard,
  sameBox,
  scrollBlock,
  scrollTopFor,
  columnBox,
  sectionBox,
  SHEET_MAX_W,
  sheetBetween,
  sheetEdge,
  sheetKeepOut,
  SPOTLIGHT_PAD,
  spotlight,
  spotPad,
  spotRadius,
  tabBox,
  unionBox,
  VIEWPORT_MARGIN,
  within,
} from './place'

const card = { width: 320, height: 160 }
const viewport = { width: 1280, height: 800 }

describe('the spotlight', () => {
  it('grows the target by the pad on every side', () => {
    expect(spotlight({ top: 100, left: 200, width: 50, height: 20 })).toEqual({
      top: 100 - SPOTLIGHT_PAD,
      left: 200 - SPOTLIGHT_PAD,
      width: 50 + 2 * SPOTLIGHT_PAD,
      height: 20 + 2 * SPOTLIGHT_PAD,
    })
  })

  // #696: the phone's Analyze button stood on the light's rim. Every rounded
  // target now takes 8px of light, and the light's corner is the target's
  // radius plus that pad, so the gap is 8px round the corners too.
  it("pads a rounded target by 8px and rounds the light by the target's radius plus the pad", () => {
    expect(SPOTLIGHT_PAD).toBe(8)
    // A target rounded 16px on every corner.
    const fab = cornerRadius(['16px', '16px', '16px', '16px'])
    expect(fab).toBe(16)
    expect(spotPad(undefined, fab)).toBe(8)
    expect(spotRadius(fab, spotPad(undefined, fab))).toBe(24)
    // A chip is a pill: its radius is whatever the pill's huge figure is, plus 8.
    const chip = cornerRadius(['3.35544e+07px', '3.35544e+07px', '3.35544e+07px', '3.35544e+07px'])
    expect(spotPad(undefined, chip)).toBe(8)
    expect(spotRadius(chip, 8)).toBeGreaterThan(chip)
  })

  it('leaves a section and a square or top-rounded box unpadded and square', () => {
    for (const corners of [['0px', '0px', '0px', '0px'], ['16px', '16px', '0px', '0px'], []]) {
      const r = cornerRadius(corners)
      expect(r).toBe(0)
      for (const spot of ['section', 'column', 'box', undefined] as const) {
        expect(spotPad(spot, r)).toBe(0)
        expect(spotRadius(r, spotPad(spot, r))).toBe(0)
      }
    }
    // A control is padded whatever its corners: a square one gets the pad's own arc.
    expect(spotPad('control', 0)).toBe(SPOTLIGHT_PAD)
    expect(spotRadius(0, SPOTLIGHT_PAD)).toBe(SPOTLIGHT_PAD)
  })

  it('takes the smallest corner across everything it frames', () => {
    // The Layers button (8px) and its menu (8px) beside a 4px control.
    expect(cornerRadius(['8px', '8px', '8px', '8px', '4px', '4px', '4px', '4px'])).toBe(4)
  })

  it('compares boxes by value, and null only to null', () => {
    const a = { top: 1, left: 2, width: 3, height: 4 }
    expect(sameBox(a, { ...a })).toBe(true)
    expect(sameBox(a, { ...a, top: 0 })).toBe(false)
    expect(sameBox(null, null)).toBe(true)
    expect(sameBox(a, null)).toBe(false)
  })
})

describe('the sheet', () => {
  it('is for phone widths alone, not for every window under the desktop breakpoint', () => {
    expect(cardMode(SHEET_MAX_W - 1)).toBe('sheet')
    expect(cardMode(SHEET_MAX_W)).toBe('card')
    expect(cardMode(1000)).toBe('card')
  })

  it('leaves room for a box beside the docked panel at the breakpoint', () => {
    expect(SHEET_MAX_W).toBeGreaterThanOrEqual(360 + SPOTLIGHT_PAD + CARD_GAP + card.width + VIEWPORT_MARGIN)
  })

  it('takes the bottom edge unless the target stands there', () => {
    expect(sheetEdge({ top: 100, left: 0, width: 300, height: 40 }, 160, 800)).toBe('bottom')
    expect(sheetEdge({ top: 700, left: 0, width: 300, height: 40 }, 160, 800)).toBe('top')
    expect(sheetEdge(null, 160, 800)).toBe('bottom')
  })

  // The room a popup must leave the card (#678): a target ending at the
  // keep-out's top lights up to the band and the card stays at the bottom;
  // one pixel lower and it would move to the top, onto the target. The
  // numbers are the 360x740 phone the tutorial was measured on.
  it('keeps the card at the bottom for a target that stops at its keep-out', () => {
    const keepOut = sheetKeepOut({ left: 16, right: 344 }, 146, 740, SPOTLIGHT_PAD)
    expect(keepOut).toEqual({ left: 16, right: 344, top: 562 - SPOTLIGHT_PAD, bottom: 724 })
    const reaching = (bottom: number) => spotlight({ top: 160, left: 40, width: 280, height: bottom - 160 })
    expect(sheetEdge(reaching(keepOut.top), 146, 740)).toBe('bottom')
    expect(sheetEdge(reaching(keepOut.top + 1), 146, 740)).toBe('top')
  })
})

// A phone's Layers step (#696): the card stands under the chip's light and
// above the sheet the step opened, with the gap at each end, or takes an
// edge when that band cannot hold it.
describe('the sheet between a target and the surface it opened', () => {
  const chip = { top: 60, left: 300, width: 76, height: 44 }
  it('stands just under the light', () => {
    expect(sheetBetween(chip, 500, 180)).toBe(60 + 44 + CARD_GAP)
  })
  it('stops at the floor, gap included', () => {
    const top = 60 + 44 + CARD_GAP
    expect(sheetBetween(chip, top + 180 + CARD_GAP, 180)).toBe(top)
    expect(sheetBetween(chip, top + 180 + CARD_GAP - 1, 180)).toBeNull()
  })
})

describe('a section of the card', () => {
  // The card keeps 8px over the first section, between two, and under the last.
  const column = { top: 100, left: 0, width: 414, height: 600 }
  const own = { top: 208, left: 16, width: 382, height: 200 }
  const before = { top: 108, left: 16, width: 382, height: 92 }
  const after = { top: 416, left: 16, width: 382, height: 36 }
  const centred = { top: 200, left: 0, width: 414, height: 216 }
  it('is as wide as the card, with the same room above it as below', () => {
    for (const [previous, next] of [
      [before, after],
      [null, after],
      [before, null],
    ]) {
      expect(sectionBox(own, previous, next, column)).toEqual(centred)
    }
  })
  it('is cut off where the card is', () => {
    expect(within(centred, column)).toEqual(centred)
    expect(within(centred, { ...column, height: 200 })).toEqual({ ...centred, height: 100 })
    expect(within(centred, { ...column, top: 250 })).toEqual({ ...centred, top: 250, height: 166 })
    expect(within(centred, { ...column, top: 500 })).toEqual({ ...centred, top: 500, height: 0 })
  })
})

describe("a phone's tab", () => {
  const tab = { top: 300, left: 0, width: 360, height: 400 }
  const contents = (height: number) => ({ top: 316, left: 16, width: 328, height })
  it('is lit as far under what it holds as that stands from its top', () => {
    expect(tabBox(tab, contents(100), 16)).toEqual({ ...tab, height: 132 })
  })
  it('is lit whole where it holds more than it shows, or nothing at all', () => {
    expect(tabBox(tab, contents(900), 16)).toEqual(tab)
    expect(tabBox(tab, null, 16)).toEqual(tab)
  })
})

describe("a table's column", () => {
  const head = { top: 500, left: 200, width: 160, height: 45 }
  it('runs from its heading to the last row, or to where the table is cut off', () => {
    const table = { top: 480, left: 0, width: 1200, height: 200 }
    expect(columnBox(head, table, 900)).toEqual({ ...head, height: 180 })
    expect(columnBox(head, table, 620)).toEqual({ ...head, height: 120 })
    // Never shorter than the heading it starts from.
    expect(columnBox(head, table, 510)).toEqual(head)
  })
})

describe('the union', () => {
  it('holds every box, and skips the ones that are not there', () => {
    expect(unionBox([{ top: 10, left: 10, width: 20, height: 20 }, null, { top: 40, left: 5, width: 10, height: 100 }])).toEqual({
      top: 10,
      left: 5,
      width: 25,
      height: 130,
    })
    expect(unionBox([null, null])).toBeNull()
  })
})

describe('the card', () => {
  it('stands to the right of a panel section, level with its middle', () => {
    const light = { top: 100, left: 0, width: 360, height: 300 }
    expect(placeCard(light, card, viewport)).toEqual({ top: 250 - 80, left: 360 + CARD_GAP })
  })

  it('hangs below a control near the top right edge, centred on it', () => {
    const light = { top: 100, left: 1000, width: 100, height: 40 }
    expect(placeCard(light, card, viewport)).toEqual({ top: 140 + CARD_GAP, left: 1050 - 160 })
  })

  it('rises above a control at the bottom right', () => {
    const light = { top: 700, left: 1100, width: 100, height: 60 }
    expect(placeCard(light, card, viewport)).toEqual({
      top: 700 - CARD_GAP - card.height,
      left: viewport.width - card.width - VIEWPORT_MARGIN,
    })
  })

  it('stands inside the bottom edge of a target that fills the screen', () => {
    const light = { top: 0, left: 0, width: 1280, height: 800 }
    expect(placeCard(light, card, viewport)).toEqual({
      // The viewport margin binds before the gap does.
      top: viewport.height - card.height - VIEWPORT_MARGIN,
      left: 640 - 160,
    })
  })

  it('never leaves the viewport margin', () => {
    const light = { top: 10, left: 5, width: 20, height: 20 }
    const at = placeCard(light, card, viewport)
    expect(at.left).toBeGreaterThanOrEqual(VIEWPORT_MARGIN)
    expect(at.top).toBeGreaterThanOrEqual(VIEWPORT_MARGIN)
  })
})

describe('clipAbove', () => {
  const box = { top: 100, left: 10, width: 50, height: 200 }

  it('cuts a box at the line and leaves one above it alone', () => {
    expect(clipAbove(box, 250)).toEqual({ ...box, height: 150 })
    expect(clipAbove(box, 400)).toEqual(box)
  })

  it('keeps a box wholly under the line as no height at the line', () => {
    expect(clipAbove(box, 50)).toEqual({ ...box, top: 50, height: 0 })
  })
})

// A section taller than the panel stayed where it stood under `nearest` once
// its top was in view, so the Metrics step lit only its top two rows.
describe('the scroll to a step', () => {
  it('brings a section to the top of the panel', () => {
    expect(scrollBlock('section')).toBe('start')
  })

  it('moves a control or a surface only as far as it must', () => {
    expect(scrollBlock('control')).toBe('nearest')
    expect(scrollBlock('box')).toBe('nearest')
    expect(scrollBlock(undefined)).toBe('nearest')
  })

  // One box, the panel's own; the position it should take, never a call that
  // scrolls every ancestor.
  describe('scrollTopFor', () => {
    const view = { top: 100, left: 0, width: 360, height: 500 }

    it('puts a section at the top of the box', () => {
      expect(scrollTopFor('start', { top: 400, left: 0, width: 360, height: 200 }, view, 50)).toBe(350)
      expect(scrollTopFor('start', { top: 20, left: 0, width: 360, height: 200 }, view, 300)).toBe(220)
    })

    it('leaves a target already in view where it is', () => {
      expect(scrollTopFor('nearest', { top: 150, left: 0, width: 360, height: 200 }, view, 50)).toBe(50)
    })

    it('moves the shorter way to a target outside the box', () => {
      expect(scrollTopFor('nearest', { top: 20, left: 0, width: 360, height: 60 }, view, 300)).toBe(220)
      expect(scrollTopFor('nearest', { top: 550, left: 0, width: 360, height: 100 }, view, 50)).toBe(100)
    })

    it('shows the top of a target taller than the box', () => {
      expect(scrollTopFor('nearest', { top: 400, left: 0, width: 360, height: 900 }, view, 50)).toBe(350)
    })

    it('never asks for a negative position', () => {
      expect(scrollTopFor('start', { top: 20, left: 0, width: 360, height: 60 }, view, 0)).toBe(0)
    })
  })
})

// The move between two steps (#786): from what stood on the screen toward
// what the step measures in this frame, easing out.
describe('glide', () => {
  const from = { light: { top: 0, left: 0, width: 100, height: 40 }, radius: 0, card: { top: 0, left: 200 } }
  const to = { light: { top: 400, left: 100, width: 300, height: 80 }, radius: 24, card: { top: 400, left: 500 } }

  it('starts where the last step stood and ends on this one', () => {
    expect(glide(from, to, 0)).toEqual(from)
    expect(glide(from, to, GLIDE_MS)).toEqual(to)
    expect(glide(from, to, GLIDE_MS * 2)).toEqual(to)
  })

  it('eases out, so the light leaves at once and settles', () => {
    const half = glide(from, to, GLIDE_MS / 2)
    // Seven eighths of the way at half the time.
    expect(half.light).toEqual({ top: 350, left: 87.5, width: 275, height: 75 })
    expect(half.radius).toBe(21)
    expect(half.card).toEqual({ top: 350, left: 462.5 })
    const first = glide(from, to, GLIDE_FRAME_MS).light!.top
    expect(first).toBeGreaterThan(400 * (GLIDE_FRAME_MS / GLIDE_MS))
  })

  // A target riding a sheet is a new end every frame; the glide reaches it
  // wherever it is by then rather than where it was when the step changed.
  it('ends on where the target is now, not where it was', () => {
    const moved = { ...to, light: { ...to.light!, top: 600 } }
    expect(glide(from, moved, GLIDE_MS / 2).light!.top).toBe(525)
    expect(glide(from, moved, GLIDE_MS)).toEqual(moved)
  })

  it('holds where it stood while the target has yet to appear', () => {
    expect(glide(from, { ...to, light: null }, GLIDE_MS / 2)).toEqual(from)
  })

  // A phone's panel cards move at the results' own speed and curve (#800,
  // record 0479): 160ms, starting and stopping softly, so the light neither
  // jumps at the press nor creeps on after the card has changed.
  it('runs a phone\'s glide over the results\' 160ms, soft at both ends', () => {
    expect(PHONE_GLIDE.ms).toBe(ROOM_MS)
    expect(glide(from, to, ROOM_MS, PHONE_GLIDE)).toEqual(to)
    const top = (ms: number) => glide(from, to, ms, PHONE_GLIDE).light!.top
    expect(top(ROOM_MS / 2)).toBeCloseTo(200)
    // Its first frame and its last each cover less than a frame's even share.
    const share = 400 * (16 / ROOM_MS)
    expect(top(16)).toBeLessThan(share)
    expect(400 - top(ROOM_MS - 16)).toBeLessThan(share)
  })

  // A pill's corner is measured as a huge number, and a glide toward it from
  // a square drew a circle in its first frame (#800): the corner eases
  // between the two as the browser draws them.
  it('eases the corner between the two as drawn, never past half the light', () => {
    const pill = { ...to, light: { top: 400, left: 100, width: 200, height: 56 }, radius: 3.4e38 }
    const mid = glide(from, pill, GLIDE_MS / 2)
    expect(mid.radius).toBeGreaterThan(0)
    expect(mid.radius).toBeLessThanOrEqual(28)
    expect(mid.radius).toBeLessThanOrEqual(Math.min(mid.light!.width, mid.light!.height) / 2)
    // And back: from a pill to a square box, the corner shrinks from the pill's half height.
    const back = glide(pill, from, 1)
    expect(back.radius).toBeLessThanOrEqual(28)
  })

  it('stands a part with nothing to start from at its end at once', () => {
    expect(glide(null, to, 0)).toEqual(to)
    expect(glide({ ...from, light: null }, to, 0)).toMatchObject({ light: to.light, radius: to.radius })
    // A card that was a sheet, or is one now, has no corner to move.
    expect(glide({ ...from, card: null }, to, 0).card).toEqual(to.card)
    expect(glide(from, { ...to, card: null }, 0).card).toBeNull()
  })
})
