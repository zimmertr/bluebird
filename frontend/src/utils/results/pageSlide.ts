/**
 * The Summary's cards turning to another five (#956): the set on screen slides
 * out as the next slides in from the arrow's side, `PAGE_MS` for the whole
 * width. A card in both sets, as the last page shares some with the one
 * before, crosses to its new place.
 *
 * The set leaving is a copy of the markup, because React has written the next
 * one over it by the time anything can move. The copy is inert, hidden from a
 * screen reader, and gone when the slide ends.
 */
import { PAGE_MS } from '../../styles'
import { prefersReducedMotion } from '../motion'

/** A copy of the set on screen, taken before the next is drawn, or null where nothing is to move. */
export function leavingPage(list: HTMLElement | null): HTMLElement | null {
  if (!list || typeof list.animate !== 'function' || prefersReducedMotion()) return null
  endSlide(list)
  const copy = list.cloneNode(true) as HTMLElement
  copy.inert = true
  copy.setAttribute('aria-hidden', 'true')
  return copy
}

/** Ends a slide still running, so a second press starts from where its cards were going. */
function endSlide(list: HTMLElement): void {
  for (const slide of list.getAnimations()) slide.finish()
  while (list.nextElementSibling) list.nextElementSibling.remove()
}

/**
 * Slides `list`, holding the next set, in over `leaving`. `pages` is how far
 * it turned in sets, negative for back, and `scrolled` how far the box they
 * scroll in was moved up meanwhile, which the copy makes up for.
 */
export function slidePage(list: HTMLElement, leaving: HTMLElement, pages: number, scrolled: number): void {
  const px = pages * list.offsetWidth
  Object.assign(leaving.style, { position: 'absolute', top: `${-scrolled}px`, left: '0', width: '100%' })
  // A desk's cards are ruled to the foot of the results, so the copy is as tall as they were.
  if (scrolled === 0) leaving.style.minHeight = '100%'
  list.after(leaving)
  const timing = { duration: PAGE_MS, easing: 'ease-out' }
  list.animate([{ transform: `translateX(${px}px)` }, { transform: 'none' }], timing)
  const out = leaving.animate([{ transform: 'none' }, { transform: `translateX(${-px}px)` }], timing)
  out.onfinish = () => leaving.remove()
}
