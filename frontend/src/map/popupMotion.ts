import type { Popup } from 'maplibre-gl'
import { MENU_MS } from '../styles'
import { prefersReducedMotion } from '../utils/motion'
import { SECTION_BODY_ATTR } from '../utils/popup/popupChrome'

/**
 * A card on the map comes and goes the way every menu does (record 0415):
 * a 150ms fade with a 4px slide, toward its point as it opens and away as
 * it goes (`MENU_MS`, `MENU_MOTION`). A card below its point drops from it,
 * as a menu drops from its button; one above rises from it.
 *
 * MapLibre takes a card off the page the moment it is removed, and the app
 * acts on that at once (the board forgets it, the card controller lets it
 * go), so a fade cannot hold the card itself. What fades is a copy left in
 * its place: inert, hidden from a screen reader, taking no press, and gone
 * when the fade ends. The card is gone in the same moment it always was.
 *
 * Under a reduced-motion setting, where a phone's tutorial cuts, or in a
 * browser without the Web Animations API, a card simply appears and goes.
 */

/** The 4px a card starts and ends off its place: up for one standing below its point, down for one above it. */
function offset(el: Element): string {
  return /\bmaplibregl-popup-anchor-top\b/.test(el.className) ? '0 -4px' : '0 4px'
}

// Where a phone's tutorial cuts (#800, record 0498), a card stands at once
// as every transition does there (`index.css`): its 4px slide carried the
// tour's light along with it after the step had landed.
const touringCut = () =>
  typeof document !== 'undefined' && document.documentElement.getAttribute('data-touring') === 'cut'

function moves(el: Element | undefined): el is HTMLElement {
  return (
    el !== undefined && !prefersReducedMotion() && !touringCut() && typeof (el as HTMLElement).animate === 'function'
  )
}

/** Fades a card in from 4px off its place. */
export function enterPopup(el: HTMLElement | undefined) {
  if (!moves(el)) return
  el.animate([{ opacity: 0, translate: offset(el) }, { opacity: 1, translate: '0 0' }], {
    duration: MENU_MS,
    easing: 'ease-out',
  })
}

/** The library's own remove, for a card taken off to be built again rather than closed. */
const instant = new WeakMap<Popup, () => Popup>()

/**
 * Makes every later `remove` of this card fade a copy out where it stood,
 * the library's close button and every close the app makes alike, since
 * the button calls the same method.
 */
export function leaveOnRemove(popup: Popup) {
  const remove = popup.remove.bind(popup)
  instant.set(popup, remove)
  popup.remove = () => {
    const el = popup.getElement()
    if (moves(el) && el.isConnected) {
      const ghost = el.cloneNode(true) as HTMLElement
      // A folded section's body stands at no height, there for the width it
      // asks, which the card holds by now (`holdCard`). The copy leaves it
      // out, since laying out fifty hidden forecasts was most of a close.
      for (const folded of ghost.querySelectorAll(`[${SECTION_BODY_ATTR}][aria-hidden="true"]`)) folded.replaceChildren()
      ghost.inert = true
      ghost.setAttribute('aria-hidden', 'true')
      ghost.setAttribute(LEAVING_ATTR, '')
      ghost.style.pointerEvents = 'none'
      el.after(ghost)
      const done = () => ghost.remove()
      ghost
        .animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: offset(el) }], {
          duration: MENU_MS,
          easing: 'ease-out',
          fill: 'forwards',
        })
        .finished.then(done, done)
    }
    return remove()
  }
}

/**
 * `then` once a card that has closed has finished fading, or at once where
 * nothing fades: for what only tidies up after the card, so that closing many
 * holds up neither the press that closed them nor the fade. Counted from the
 * next frame, which is when the fade starts: on a slow phone, closing fifty
 * cards runs past the fade's own length before a frame is drawn.
 */
export function afterLeaving(card: Element, then: () => void): void {
  if (moves(card)) requestAnimationFrame(() => setTimeout(then, MENU_MS))
  else queueMicrotask(then)
}

/** Takes a card off at once, with no fade: a card being built again on its other side is not closing. */
export function removeInstantly(popup: Popup): Popup {
  return (instant.get(popup) ?? popup.remove.bind(popup))()
}

/** What the fading copy carries, so a reader of the page (a test included) can tell it from a card. */
export const LEAVING_ATTR = 'data-popup-leaving'
