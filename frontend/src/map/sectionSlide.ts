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

/** Where a card stood before its markup was rewritten. */
export interface Before {
  /** The section's body, mid-slide included; 0 while folded or absent. */
  height: number
  /** How far the card's own scroller had run. */
  scrolled: number
}

export function beforeSlide(card: HTMLElement | undefined, key: string, scroller: HTMLElement | null): Before {
  return { height: bodyOf(card, key)?.offsetHeight ?? 0, scrolled: scroller?.scrollTop ?? 0 }
}

/**
 * Slides the section's body from where it stood to the height its markup
 * gives it. `scroller` is the card's scrolling body, and `pressed` the card
 * the reader pressed, whose opening section is kept in view as it grows.
 */
export function slideSection(
  card: HTMLElement | undefined,
  key: string,
  { height: from, scrolled }: Before,
  scroller: HTMLElement | null,
  pressed: boolean,
): void {
  const body = bodyOf(card, key)
  // A test's stub popup has no DOM to move.
  if (!body?.animate) return
  const to = body.offsetHeight
  const ms = prefersReducedMotion() ? 0 : MENU_MS
  if (ms > 0 && from !== to) {
    const seen = { overflow: 'hidden', visibility: 'visible' }
    body.animate([{ ...seen, height: `${from}px` }, { ...seen, height: `${to}px` }], { duration: ms, easing: 'ease-out' })
  }
  if (!scroller) return
  // The folded markup is shorter, so writing it ran the card back to its top.
  // Put back under the slide's first frame, the scroll runs up with the body.
  if (to < from) scroller.scrollTop = scrolled
  if (to > from && pressed) keepInView(scroller, body.previousElementSibling ?? body, body, ms)
}
