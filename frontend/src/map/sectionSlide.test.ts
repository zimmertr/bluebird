import { describe, expect, it, vi } from 'vitest'
import { MENU_MS } from '../styles'
import { beforeSlide, slideSection } from './sectionSlide'

// A card of one section, its body at `height`, with what the slide was asked for.
function stand(height: number) {
  const animate = vi.fn()
  const body = { offsetHeight: height, animate, previousElementSibling: null, getBoundingClientRect: () => ({ top: 0, bottom: 0 }) }
  const card = { querySelector: (selector: string) => (selector === '[data-section-body="forecast"]' ? body : null) }
  return { card: card as unknown as HTMLElement, animate }
}
const scrollerAt = (scrollTop: number) =>
  ({ scrollTop, getBoundingClientRect: () => ({ top: 0, bottom: 0 }) }) as unknown as HTMLElement

describe('slideSection', () => {
  it("runs the body between its two heights at the card's speed", () => {
    const { card, animate } = stand(212)
    slideSection(card, 'forecast', { height: 0, scrolled: 0 }, scrollerAt(0), true)
    const [frames, timing] = animate.mock.calls[0]
    expect(frames.map((f: { height: string }) => f.height)).toEqual(['0px', '212px'])
    expect(timing.duration).toBe(MENU_MS)
  })

  // Writing the folded markup ran the card to its top, so the pressed heading
  // jumped out from under the pointer before its body had moved.
  it('puts the scroll back as a section folds, and leaves it as one opens', () => {
    const before = { height: 212, scrolled: 180 }
    const folding = scrollerAt(0)
    slideSection(stand(0).card, 'forecast', before, folding, true)
    expect(folding.scrollTop).toBe(180)
    const opening = scrollerAt(0)
    slideSection(stand(212).card, 'forecast', { height: 0, scrolled: 180 }, opening, false)
    expect(opening.scrollTop).toBe(0)
  })

  it('moves nothing where the section kept its height', () => {
    const { card, animate } = stand(80)
    slideSection(card, 'forecast', { height: 80, scrolled: 0 }, scrollerAt(0), true)
    expect(animate).not.toHaveBeenCalled()
  })
})

describe('beforeSlide', () => {
  it('reads the section and the scroll, and 0 where there is neither', () => {
    expect(beforeSlide(stand(212).card, 'forecast', scrollerAt(40))).toEqual({ height: 212, scrolled: 40 })
    expect(beforeSlide(stand(212).card, 'smoke', null)).toEqual({ height: 0, scrolled: 0 })
  })
})
