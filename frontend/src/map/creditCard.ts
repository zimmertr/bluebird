/**
 * The map's credits, opened (records 0432 and 0445): the card the (i) folds out, which a
 * press anywhere else, or Escape, folds away again. A press on the map does
 * only that (`spendPress`, record 0437). The library's own toggle
 * is the (i) itself, which the open card hides, since a card of six links
 * needs no control of its own on it; a drag of the map folds it too, which is
 * the library's.
 */

import { spendPress } from '../utils/spentPress'

/** The library's class for a compact attribution folded out. */
const SHOWN = 'maplibregl-compact-show'

/** Wires the card's ways shut. `button` is the (i), whose own press the library answers first. */
export function wireCreditCard(card: HTMLElement, button: HTMLElement): void {
  const doc = card.ownerDocument
  const fold = () => {
    card.classList.remove(SHOWN)
    doc.removeEventListener('pointerdown', onPress, true)
  }
  const onPress = (e: Event) => {
    if (card.contains(e.target as Node | null)) return
    fold()
    spendPress(e)
  }
  // The card takes the keyboard from the (i) it hides, so Tab goes on to its
  // links and Escape reaches it.
  card.tabIndex = -1
  button.addEventListener('click', () => {
    if (!card.classList.contains(SHOWN)) return
    card.focus({ preventScroll: true })
    doc.addEventListener('pointerdown', onPress, true)
  })
  card.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !card.classList.contains(SHOWN)) return
    e.stopPropagation()
    fold()
    button.focus({ preventScroll: true })
  })
}
