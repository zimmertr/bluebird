import { describe, expect, it } from 'vitest'
import { keyboardRoom } from './keyboardInset'

describe('keyboardRoom', () => {
  // 844px of screen, a 336px keyboard over its foot.
  it('reads the keyboard as the screen the visual viewport no longer shows', () => {
    expect(keyboardRoom(844, 508, 0)).toEqual({ insetPx: 336, visiblePx: 508 })
  })

  // Safari scrolls the visual viewport down to keep a field in view.
  it('counts a visual viewport scrolled down the page', () => {
    expect(keyboardRoom(844, 508, 40)).toEqual({ insetPx: 296, visiblePx: 508 })
  })

  it('reads no keyboard as nothing covered', () => {
    expect(keyboardRoom(844, 844, 0)).toEqual({ insetPx: 0, visiblePx: 844 })
    expect(keyboardRoom(844, 844.4, 0.2)).toEqual({ insetPx: 0, visiblePx: 844 })
  })
})
