import type { Popup } from 'maplibre-gl'
import { describe, expect, it, vi } from 'vitest'
import { MENU_MS } from '../styles'
import { LEAVING_ATTR, enterPopup, leaveOnRemove, removeInstantly } from './popupMotion'

// A card comes and goes as a menu does (record 0415): 150ms, 4px toward or
// away from its point, and a closed card's fade is a copy left in its place,
// so the card itself goes at once.

function fakeEl(anchor: 'top' | 'bottom') {
  const ghost = {
    inert: false,
    attrs: {} as Record<string, string>,
    style: {} as Record<string, string>,
    setAttribute(name: string, value: string) {
      this.attrs[name] = value
    },
    animate: vi.fn(() => ({ finished: Promise.resolve() })),
    remove: vi.fn(),
  }
  const el = {
    className: `maplibregl-popup maplibregl-popup-anchor-${anchor}`,
    isConnected: true,
    animate: vi.fn(),
    cloneNode: vi.fn(() => ghost),
    after: vi.fn(),
  }
  return { el, ghost }
}

function fakePopup(el: unknown) {
  const remove = vi.fn()
  const popup = { getElement: () => el, remove } as unknown as Popup
  return { popup, remove }
}

describe('enterPopup', () => {
  it('fades a card below its point in from above, and one above it from below', () => {
    const below = fakeEl('top').el
    enterPopup(below as unknown as HTMLElement)
    expect(below.animate).toHaveBeenCalledWith(
      [{ opacity: 0, translate: '0 -4px' }, { opacity: 1, translate: '0 0' }],
      { duration: MENU_MS, easing: 'ease-out' },
    )
    const above = fakeEl('bottom').el
    enterPopup(above as unknown as HTMLElement)
    expect(above.animate.mock.calls[0][0]).toEqual([{ opacity: 0, translate: '0 4px' }, { opacity: 1, translate: '0 0' }])
  })
})

describe('leaveOnRemove', () => {
  it('removes the card at once and fades an inert copy out where it stood', async () => {
    const { el, ghost } = fakeEl('top')
    const { popup, remove } = fakePopup(el)
    leaveOnRemove(popup)
    popup.remove()
    expect(remove).toHaveBeenCalledOnce()
    expect(el.after).toHaveBeenCalledWith(ghost)
    expect(ghost.inert).toBe(true)
    expect(ghost.attrs).toEqual({ 'aria-hidden': 'true', [LEAVING_ATTR]: '' })
    expect(ghost.style.pointerEvents).toBe('none')
    expect(ghost.animate).toHaveBeenCalledWith(
      [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -4px' }],
      { duration: MENU_MS, easing: 'ease-out', fill: 'forwards' },
    )
    await Promise.resolve()
    await Promise.resolve()
    expect(ghost.remove).toHaveBeenCalledOnce()
  })

  it('leaves no copy of a card taken off to be built again', () => {
    const { el } = fakeEl('top')
    const { popup, remove } = fakePopup(el)
    leaveOnRemove(popup)
    removeInstantly(popup)
    expect(remove).toHaveBeenCalledOnce()
    expect(el.cloneNode).not.toHaveBeenCalled()
  })

  it('leaves no copy of a card no longer on the page', () => {
    const { el } = fakeEl('top')
    el.isConnected = false
    const { popup, remove } = fakePopup(el)
    leaveOnRemove(popup)
    popup.remove()
    expect(remove).toHaveBeenCalledOnce()
    expect(el.cloneNode).not.toHaveBeenCalled()
  })
})
