import type { SectionRow } from '../utils/pointReadout'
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

/** One line of a section as a reader reads it, for a test of what a layer says with no page to draw it on. */
export function rowText(row: SectionRow | string): string {
  if (typeof row === 'string') return row
  return `${row.label}: ${typeof row.value === 'string' ? row.value : ''}`
}
