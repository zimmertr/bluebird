/**
 * A card section's slide as its fold is pressed (record 0420): the body runs
 * from the height it stood at to the one it takes, over the 150ms every card
 * and menu moves in, the way a section of the controls card does.
 *
 * Separate from `destinationCards.ts` because it is the one part of a fold
 * that is only a picture. A fold writes the card's markup whole and fits the
 * card at its final size, and both are done before this starts, so a slide
 * cut short by a redraw leaves the card right.
 */
import { MENU_MS } from '../styles'
import { keepInView } from '../utils/keepInView'
import { prefersReducedMotion } from '../utils/motion'
import { SECTION_BODY_ATTR } from '../utils/popup/popupChrome'

const bodyOf = (card: HTMLElement | undefined, key: string) =>
  card?.querySelector?.<HTMLElement>(`[${SECTION_BODY_ATTR}="${key}"]`) ?? null

/** How tall the section's body stands now, mid-slide included; 0 while folded or absent. */
export function sectionHeight(card: HTMLElement | undefined, key: string): number {
  return bodyOf(card, key)?.offsetHeight ?? 0
}

/**
 * Slides the section's body from `from` to the height its markup gives it.
 * `scroller` is the card's scrolling body where the card was the one pressed:
 * an opening section is kept in view as it grows.
 */
export function slideSection(card: HTMLElement | undefined, key: string, from: number, scroller: HTMLElement | null): void {
  const body = bodyOf(card, key)
  // A test's stub popup has no DOM to move.
  if (!body?.animate) return
  const to = body.offsetHeight
  const ms = prefersReducedMotion() ? 0 : MENU_MS
  if (ms > 0 && from !== to) {
    const seen = { overflow: 'hidden', visibility: 'visible' }
    body.animate([{ ...seen, height: `${from}px` }, { ...seen, height: `${to}px` }], { duration: ms, easing: 'ease-out' })
  }
  if (scroller && to > from) keepInView(scroller, body.previousElementSibling ?? body, body, ms)
}
