import { SECTION_BODY_ATTR } from '../utils/popup/popupChrome'

/** What a reader reads off a rendered card, each run of whitespace one space. */
export function cardText(card: Element): string {
  return (card.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/**
 * The same less every folded section's body, which a card keeps unseen at no
 * height so it holds its widest section's width: what a fold hides.
 */
export function shownText(card: Element): string {
  const copy = card.cloneNode(true) as Element
  for (const folded of copy.querySelectorAll(`[${SECTION_BODY_ATTR}][aria-hidden="true"]`)) folded.remove()
  return cardText(copy)
}
