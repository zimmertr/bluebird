import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '../testSupport/render'
import { GLIDE_ATTR, finishGlide, useGlide } from './useGlide'

function Box({ k }: { k: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useGlide(ref, k, 150)
  return <div ref={ref} />
}

// The chip row's glide (record 0412): drawn back at its old place and eased
// to its new one when the key changes, and nothing on any other render.
describe('useGlide', () => {
  const place = { left: 0, top: 0 }
  const animate = vi.fn()
  const setUp = () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ ...place }) as DOMRect)
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate })
  }
  afterEach(() => {
    delete (HTMLElement.prototype as { animate?: unknown }).animate
    vi.restoreAllMocks()
    animate.mockReset()
    Object.assign(place, { left: 0, top: 0 })
  })

  it('eases the element from its old place when the key changes', () => {
    setUp()
    const { rerender } = render(<Box k="a" />)
    expect(animate).not.toHaveBeenCalled()
    Object.assign(place, { left: 30, top: -10 })
    rerender(<Box k="b" />)
    expect(animate).toHaveBeenCalledWith([{ transform: 'translate(-30px, 10px)' }, { transform: 'none' }], {
      duration: 150,
      easing: 'ease-out',
    })
  })

  it('does nothing when the key stays, or when the element did not move', () => {
    setUp()
    const { rerender } = render(<Box k="a" />)
    Object.assign(place, { left: 30 })
    rerender(<Box k="a" />)
    expect(animate).not.toHaveBeenCalled()
    Object.assign(place, { left: 0 })
    rerender(<Box k="b" />)
    expect(animate).not.toHaveBeenCalled()
  })

  it('stands the element at its new place under reduced motion', () => {
    setUp()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }))
    try {
      const { rerender } = render(<Box k="a" />)
      Object.assign(place, { left: 30 })
      rerender(<Box k="b" />)
      expect(animate).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  // A menu opening from a button in a glide lands the glide first, so it
  // measures the button where it ends rather than part way (record 0412).
  it('finishes the glide a button stands in', () => {
    const finish = vi.fn()
    const row = document.createElement('div')
    row.setAttribute(GLIDE_ATTR, '')
    const button = document.createElement('button')
    row.append(button)
    Object.defineProperty(row, 'getAnimations', { value: () => [{ finish }] })
    finishGlide(button)
    expect(finish).toHaveBeenCalledOnce()
    // Outside any glide, nothing to finish.
    expect(() => finishGlide(document.createElement('button'))).not.toThrow()
  })
})
