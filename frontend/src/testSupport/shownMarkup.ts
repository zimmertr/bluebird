import { FOLDED_END, FOLDED_START } from '../utils/popup/popupChrome'

// A card's markup less every folded section's body, which `cardSection` keeps
// unseen at no height so the card holds its widest section's width: what a
// reader is shown, for a test that asks what a fold hides.
export function shownMarkup(html: string): string {
  return html.split(FOLDED_START).map((chunk, i) => (i === 0 ? chunk : chunk.slice(chunk.indexOf(FOLDED_END) + FOLDED_END.length))).join('')
}
