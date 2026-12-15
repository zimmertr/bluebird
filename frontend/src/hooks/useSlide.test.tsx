import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSlide } from './useSlide'

// jsdom has no stylesheet, so the frame carries the transition itself.
function frame(transition: string) {
  const el = document.createElement('div')
  if (transition) {
    el.style.transitionProperty = 'grid-template-rows'
    el.style.transitionDuration = transition
  }
  document.body.append(el)
  return { current: el }
}
const slide = (ref: { current: HTMLElement }) =>
  renderHook(({ open }) => useSlide(open, ref), { initialProps: { open: false } })

describe('useSlide', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    document.body.replaceChildren()
  })

  it("slides for as long as the frame's own transition after a press", () => {
    const { result, rerender } = slide(frame('0.15s'))
    act(() => result.current.press())
    rerender({ open: true })
    expect(result.current.sliding).toBe(true)
    act(() => vi.advanceTimersByTime(149))
    expect(result.current.sliding).toBe(true)
    act(() => vi.advanceTimersByTime(1))
    expect(result.current.sliding).toBe(false)
  })

  // The tutorial lights a section on the frame it opens it.
  it('stands a section at once where no press opened it', () => {
    const { result, rerender } = slide(frame('0.15s'))
    rerender({ open: true })
    expect(result.current.sliding).toBe(false)
  })

  it('stands it at once where the frame moves nothing', () => {
    const { result, rerender } = slide(frame(''))
    act(() => result.current.press())
    rerender({ open: true })
    expect(result.current.sliding).toBe(false)
  })
})
