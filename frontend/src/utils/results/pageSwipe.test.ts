import { describe, expect, it } from 'vitest'
import { swipeTurn } from './pageSwipe'

/** A finger at each distance, `stepMs` apart. */
const path = (stepMs: number, ...px: number[]) => px.map((v, i) => ({ at: i * stepMs, px: v }))

describe('swipeTurn', () => {
  it('turns on a quarter of the card, however slowly it went', () => {
    expect(swipeTurn(path(400, 0, -40, -98), 390)).toBe(1)
    expect(swipeTurn(path(400, 0, 40, 98), 390)).toBe(-1)
    expect(swipeTurn(path(400, 0, -40, -97), 390)).toBe(0)
  })

  it('turns on a flick, and not on a twitch', () => {
    expect(swipeTurn(path(16, 0, -10, -22, -36), 390)).toBe(1)
    expect(swipeTurn(path(16, 0, 10, 22, 36), 390)).toBe(-1)
    expect(swipeTurn(path(16, 0, -10, -20), 390)).toBe(0)
  })

  it('turns nothing where the finger is on its way back, or never left', () => {
    expect(swipeTurn(path(16, 0, -80, -160, -130, -110), 390)).toBe(0)
    expect(swipeTurn(path(16, 0, 80, 160, 130, 110), 390)).toBe(0)
    // A finger settling a few px back as it lifts still means the turn.
    expect(swipeTurn(path(16, 0, -80, -160, -156), 390)).toBe(1)
    expect(swipeTurn(path(16, 0), 390)).toBe(0)
    expect(swipeTurn([], 390)).toBe(0)
  })
})
