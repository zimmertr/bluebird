import { describe, expect, it } from 'vitest'
import { scrollToShow } from './keepInView'

describe('scrollToShow', () => {
  const view = { top: 100, bottom: 300 }

  it('stays put while the section is whole in view', () => {
    expect(scrollToShow(view, { top: 120, bottom: 280 })).toBe(0)
  })

  it('scrolls down by what is under the cut', () => {
    expect(scrollToShow(view, { top: 250, bottom: 360 })).toBe(60)
  })

  it('stops with the heading at the top where the section is taller than the view', () => {
    expect(scrollToShow(view, { top: 250, bottom: 700 })).toBe(150)
  })

  it('scrolls up to a heading above the view', () => {
    expect(scrollToShow(view, { top: 80, bottom: 200 })).toBe(-20)
  })
})
