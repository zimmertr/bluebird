/**
 * One provider's credit as the map's credits card shows it (records 0432 and
 * 0453): its words, linked to where it asks, in a new tab. Every credit is a
 * link, because `map.css` draws the library's own text between two of them at
 * no size. A © leads the words only where the provider asks for one.
 */
export function creditLink(href: string, words: string): string {
  return `<a href="${href}" target="_blank" rel="noopener noreferrer">${words}</a>`
}
