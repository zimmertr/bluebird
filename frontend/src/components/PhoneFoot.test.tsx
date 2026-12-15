import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen } from '@testing-library/react'
import PhoneFoot from './PhoneFoot'
import BottomSheet from './BottomSheet'
import { render, placeAt } from '../testSupport/render'
import { panelMessages } from '../testSupport/fixtures'
import { ANALYZE_SPLIT, MAP_FAB_SLOT } from '../styles'
import type { FooterMessage } from '../utils/notices'

// The foot of a phone's map (#696): where the Analyze split stands (record
// 0135, record 0377). What the split does is its own suite.
function foot(over: Partial<Parameters<typeof PhoneFoot>[0]> = {}) {
  return (
    <PhoneFoot
      fabBottomPx={120}
      onFabPx={() => {}}
      analyzeEnabled
      word="Analyze"
      onAnalyze={() => {}}
      messages={panelMessages()}
      {...over}
    />
  )
}
const MESSAGES: FooterMessage[] = [
  { key: 'window:aqi-horizon', text: 'Info line.', severity: 'info' },
  { key: 'cue:model-changed', text: 'A new forecast model requires a new analysis.', label: 'Forecast model', severity: 'pending' },
]
// The slot's observer, fired by hand.
function stubResizeObserver() {
  const callbacks: (() => void)[] = []
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        callbacks.push(cb)
      }
      observe() {}
      disconnect() {}
    },
  )
  return () => callbacks.forEach((cb) => cb())
}
const button = () => screen.getByRole('button', { name: /^(Analyz|Try again)/ }) as HTMLButtonElement
const count = () => screen.getByRole('button', { name: /^\d+ messages?$/ })
const slotOf = () => button().parentElement!.parentElement!

// In an afterEach so a failed assertion cannot leave the fake observer behind.
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('PhoneFoot', () => {
  // A card a tap opens keeps clear of the split, as it does of the rows and
  // the player (TJ, 2026-11-04): the fit finds every `data-map-overlay` at
  // the click, and the slot carries the mark, count half and all.
  it('is a surface a card keeps clear of, the count with it', () => {
    render(foot({ messages: panelMessages({ messages: MESSAGES }) }))
    expect(slotOf().className).toBe(MAP_FAB_SLOT)
    expect(slotOf().hasAttribute('data-map-overlay')).toBe(true)
    expect(slotOf().contains(count())).toBe(true)
    expect(document.querySelectorAll('[data-map-overlay]')).toHaveLength(1)
    // The split at a phone's size, its run half the tour's Analyze step.
    expect(button().parentElement!.className).toBe(ANALYZE_SPLIT.fab)
    expect(button().dataset.tour).toBe('analyze')
  })

  // A full-screen results sheet stands over the button (#837): it stays
  // where it is and is out of reach until the sheet comes down. A drag on
  // the sheet moves it by `--sheet-shift`, as a transform.
  it('goes out of reach under a full-screen sheet, and rides a drag by transform', () => {
    const { rerender } = render(foot())
    const slot = slotOf
    expect(slot().hasAttribute('inert')).toBe(false)
    expect(slot().style.transform).toBe('translateY(var(--sheet-shift, 0px))')
    rerender(foot({ covered: true }))
    expect(slot().hasAttribute('inert')).toBe(true)
    rerender(foot({ covered: false }))
    expect(slot().hasAttribute('inert')).toBe(false)
  })

  // Placed where it is told: the slot, which holds the split whole.
  it('stands where it is told', () => {
    render(foot())
    expect(slotOf().style.bottom).toBe('120px')
  })

  // The opened credit line stops short of the split, so its width, count
  // half and all, is reported.
  it("reports the split's width", () => {
    const fire = stubResizeObserver()
    const onFabPx = vi.fn()
    render(foot({ onFabPx }))
    placeAt(slotOf(), { left: 254, top: 674, width: 120.1, height: 56 })
    act(() => fire())
    expect(onFabPx).toHaveBeenLastCalledWith(120.1)
  })

  // Every phone sheet opens over the button and leaves it alone (TJ,
  // 2026-10-21; record 0207): the same element where it stood, neither inert
  // nor greyed, while the sheet holds the keyboard. The sheet's dim and its
  // modality keep the button from a press, so nothing here has to.
  for (const controls of [false, true]) {
    it(`leaves the button as it was under ${controls ? 'the Controls sheet' : 'a menu sheet'}`, () => {
      function Page() {
        const [open, setOpen] = useState(false)
        const close = () => setOpen(false)
        const kept = { open, tourRuns: false, held: null, restPx: 540, onHeld: () => {} }
        return (
          <>
            {foot()}
            <button onClick={() => setOpen(true)}>Open</button>
            {controls ? (
              <BottomSheet heading="Controls" onClose={close} kept={kept}>
                <div>Destinations</div>
              </BottomSheet>
            ) : (
              open && (
                <BottomSheet heading="Layers" onClose={close}>
                  <div>Smoke</div>
                </BottomSheet>
              )
            )}
          </>
        )
      }
      render(<Page />)
      const fab = button()
      const asItWas = () => {
        expect(document.querySelector('[data-tour="analyze"]')).toBe(fab)
        expect(fab.hasAttribute('inert')).toBe(false)
        expect(fab.disabled).toBe(false)
        expect(slotOf().style.bottom).toBe('120px')
        expect(fab.parentElement!.className).toBe(ANALYZE_SPLIT.fab)
      }
      asItWas()
      fireEvent.click(screen.getByRole('button', { name: 'Open' }))
      const sheet = screen.getByRole('dialog', { name: controls ? 'Controls' : 'Layers' })
      expect(sheet.getAttribute('aria-modal')).toBe('true')
      expect(sheet.contains(document.activeElement)).toBe(true)
      asItWas()
      fireEvent.click(screen.getByRole('button', { name: 'Done' }))
      asItWas()
    })
  }
})
