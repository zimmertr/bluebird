/**
 * A press on the map that put something away does nothing else (record 0437).
 *
 * The search field and its results, the credits, the Layers card and every menu shut
 * on the press itself, before the map knows of it, so the click that followed
 * still reached the map and opened a card on the spot: one tap did two things,
 * and only one of them was meant. Whatever shuts on a press hands it here, and
 * the click that press ends in is kept from the map. The next tap is the map's.
 *
 * The map alone. A press on a button keeps its click, so moving from one menu
 * to the next is still one press.
 */

/** The library's box for the map itself, which every click on it goes through. */
const MAP_BOX = '.maplibregl-canvas-container'

let release: (() => void) | null = null

/** Keep the click this press ends in from the map, when the press landed on it, and say whether it did. */
export function spendPress(press: Event): boolean {
  const target = press.target
  if (!(target instanceof Element) || !target.closest(MAP_BOX)) return false
  release?.()
  const doc = target.ownerDocument
  const swallow = (e: Event) => {
    release?.()
    if (e.target instanceof Element && e.target.closest(MAP_BOX)) e.stopPropagation()
  }
  // A press that turned into a drag ends in no click, so the next press lets
  // go of this one.
  const next = () => release?.()
  release = () => {
    doc.removeEventListener('click', swallow, true)
    doc.removeEventListener('pointerdown', next, true)
    release = null
  }
  doc.addEventListener('click', swallow, true)
  doc.addEventListener('pointerdown', next, true)
  return true
}
