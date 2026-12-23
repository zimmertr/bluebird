import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAGE_MS } from '../../styles'
import { leavingPage, slidePage } from './pageSlide'

// The Summary's cards turning a page (#956): jsdom animates nothing, so the
// element's own `animate` is stood in for and read.
describe('a turned page', () => {
  const runs: { el: HTMLElement; frames: Keyframe[]; run: { onfinish: (() => void) | null; finish: () => void } }[] = []
  let list: HTMLElement
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'animate', {
      configurable: true,
      value(this: HTMLElement, frames: Keyframe[], timing: KeyframeAnimationOptions) {
        expect(timing.duration).toBe(PAGE_MS)
        const run = { onfinish: null, finish: vi.fn() }
        runs.push({ el: this, frames, run })
        return run
      },
    })
    Object.defineProperty(HTMLElement.prototype, 'getAnimations', { configurable: true, value: () => [] })
    const frame = document.createElement('div')
    frame.innerHTML = '<ol><li>One</li></ol>'
    list = frame.querySelector('ol')!
    Object.defineProperty(list, 'offsetWidth', { value: 1000 })
  })
  afterEach(() => {
    runs.length = 0
    for (const name of ['animate', 'getAnimations']) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name]
    vi.unstubAllGlobals()
  })

  it('slides the next set in as a copy of the last one leaves the other way', () => {
    const leaving = leavingPage(list)!
    list.innerHTML = '<li>Two</li>'
    slidePage(list, leaving, 1, 0)
    expect(leaving.textContent).toBe('One')
    expect([leaving.inert, leaving.getAttribute('aria-hidden')]).toEqual([true, 'true'])
    expect(runs.map((r) => [r.el.textContent, r.frames.map((f) => f.transform)])).toEqual([
      ['Two', ['translateX(1000px)', 'none']],
      ['One', ['none', 'translateX(-1000px)']],
    ])
    runs[1].run.onfinish!()
    expect(list.nextElementSibling).toBeNull()
  })

  // The last page shares some cards with the one before, so it turns less far.
  it('turns as far as the set moved, and the other way going back', () => {
    slidePage(list, leavingPage(list)!, -0.4, 0)
    expect(runs[0].frames[0].transform).toBe('translateX(-400px)')
  })

  it('drops a slide still running when the next press comes', () => {
    const finish = vi.fn()
    slidePage(list, leavingPage(list)!, 1, 0)
    Object.defineProperty(list, 'getAnimations', { value: () => [{ finish }] })
    leavingPage(list)
    expect(finish).toHaveBeenCalledOnce()
    expect(list.nextElementSibling).toBeNull()
  })

  it('moves nothing for a reader who asked for less motion', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }))
    expect(leavingPage(list)).toBeNull()
  })
})
