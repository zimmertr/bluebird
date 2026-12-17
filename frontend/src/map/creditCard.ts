/**
 * The map's credits, opened (records 0432, 0445 and 0453): the card the (i)
 * folds out over itself, which a second press on the (i), a press anywhere
 * else, or Escape folds away again. A press on the map does only that
 * (`spendPress`, record 0437). The (i) is the library's own toggle, and stays
 * in sight under the card, so a card of a few links needs no control of its
 * own; a drag of the map folds it too, which is the library's.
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
  // The card takes the keyboard from the (i), so Tab goes on to its links and
  // Escape reaches it.
  card.tabIndex = -1
  button.addEventListener('click', () => {
    // The (i) folded it: nothing is left open for a press elsewhere to fold.
    if (!card.classList.contains(SHOWN)) return doc.removeEventListener('pointerdown', onPress, true)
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

/** A credit's words as the card orders them, a leading © set aside. */
export function creditKey(words: string): string {
  return words.replace(/^©\s*/, '').trim()
}

/**
 * Keeps the credits in alphabetical order, a © set aside (TJ, 2026-12-16;
 * record 0453), so a reader finds a provider where they would look for it.
 * The library orders them by the length of their markup and writes the line
 * again whenever a layer's credit comes or goes, so the order is put back
 * after every rewrite. Putting it back is itself a change the observer sees,
 * and finds the links already in order.
 */
export function keepCreditsSorted(inner: HTMLElement): void {
  const sort = () => {
    const links = [...inner.querySelectorAll('a')]
    const sorted = [...links].sort((a, b) =>
      creditKey(a.textContent ?? '').localeCompare(creditKey(b.textContent ?? ''), 'en', { sensitivity: 'base' }),
    )
    if (sorted.every((link, n) => link === links[n])) return
    inner.append(...sorted)
  }
  sort()
  new MutationObserver(sort).observe(inner, { childList: true })
}
