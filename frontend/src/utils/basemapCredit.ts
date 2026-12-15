/**
 * The basemap's credit as the map's corner says it (TJ, 2026-11-03).
 *
 * OpenFreeMap's style hands MapLibre one attribution string for its one
 * source, `OpenFreeMap © OpenMapTiles Data from OpenStreetMap`, and the
 * attribution control joins each SOURCE's string to the next with a pipe, so
 * the corner read `MapLibre | Open-Meteo.com | © Mapterhorn | OpenFreeMap ©
 * OpenMapTiles Data from OpenStreetMap`: three credits run together after
 * five parted by pipes. The style is rewritten as it is fetched, before the
 * map takes it (`transformStyle`), so that source says its three credits the
 * way the rest of the credits do: OpenMapTiles asks for `© OpenMapTiles` to
 * be shown, and OpenStreetMap's guideline for `© OpenStreetMap contributors`,
 * linked to its copyright page. OpenFreeMap asks for a credit and names no
 * mark, and wears the one the others do (TJ, 2026-12-14; record 0432). The
 * pipe is the library's separator, which `map.css` draws nothing for. Nothing
 * else in the style changes, and a style with no such source comes back as it
 * was.
 */
import type { StyleSpecification } from 'maplibre-gl'
import { withLabelFonts } from './labelFonts'
import { OPENSTREETMAP } from './openStreetMap'

const link = (href: string, text: string) =>
  `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`

/** The basemap source's attribution: three credits, parted as the control parts sources. */
export const BASEMAP_CREDIT = [
  link('https://openfreemap.org', '© OpenFreeMap'),
  link('https://www.openmaptiles.org/', '© OpenMapTiles'),
  link(OPENSTREETMAP.href, OPENSTREETMAP.credit),
].join(' | ')

/** The host the basemap's tiles come from; a source whose TileJSON is there is the one credited. */
const TILE_HOST = 'tiles.openfreemap.org'

/** Whether a source's TileJSON is OpenFreeMap's, read off its URL's host rather than its words. */
function fromOpenFreeMap(source: StyleSpecification['sources'][string]): boolean {
  const url = 'url' in source && typeof source.url === 'string' ? source.url : null
  if (!url) return false
  try {
    return new URL(url).hostname === TILE_HOST
  } catch {
    return false
  }
}

/** The style with every OpenFreeMap source credited as `BASEMAP_CREDIT`; `setStyle`'s `transformStyle`. */
export function creditBasemap(_previous: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification {
  const sources = Object.entries(next.sources ?? {})
  if (!sources.some(([, s]) => fromOpenFreeMap(s))) return next
  return {
    ...next,
    sources: Object.fromEntries(
      sources.map(([id, s]) => [id, fromOpenFreeMap(s) ? { ...s, attribution: BASEMAP_CREDIT } : s]),
    ),
  }
}

/**
 * The options every load of the basemap style passes to `setStyle`: the
 * style credited as above, with its labels drawn in the app's typeface
 * (`withLabelFonts`, record 0360).
 */
export const BASEMAP_STYLE_OPTIONS = {
  transformStyle: (previous: StyleSpecification | undefined, next: StyleSpecification): StyleSpecification =>
    withLabelFonts(creditBasemap(previous, next)),
} as const
