import { apiFetch } from './apiFetch'
import { matchesSearch } from './listbox'
import manifest from '../coordinate-lists/lists.json'
import type { DiscoveryType } from '../types'

// The ready-made lists Search by list puts in
// the box (#838, #848). `src/coordinate-lists/lists.json` is the list of them:
// one entry per list with the name and description the menu reads, the region
// it stands under, its peak count and where its rows came from, and the
// regions themselves, which the menu sorts A to Z under each parent. Every name, description and heading
// there is a user-facing string the maintainer approves before it lands.
//
// The manifest replaced a directory read by file name, where a file's name
// was the menu's string. A file name cannot carry a region, a count or a
// source, and it cannot go in a share link, which a list's `id` can: an id is
// a slug that never changes once shipped. Each CSV is named by that id and
// holds rows only. `presetLists.test.ts` holds the manifest to its schema and
// to the directory: every CSV has one entry, every entry one CSV, and each
// `peaks` is its file's row count.
//
// Each list is a hashed asset fetched on the pick that asks for it. A fetch
// rather than a lazy `import()` for `usStatesLoad.ts`'s reason: a stale tab's
// failed import reloads the page (`staleChunk.ts`), and a list is not worth a
// reader's drawn ring. `?url&no-inline` because each list sits just under
// Vite's 4 kB inline limit, which would put every one of them in the cold
// load's script as a data URL. The glob is only how a file's hashed URL is
// found: the manifest, not the directory, says what the menu holds.
const files = import.meta.glob('../coordinate-lists/*.csv', {
  query: '?url&no-inline',
  eager: true,
  import: 'default',
}) as Record<string, string>

/**
 * The line the Analyze button's list carries while the last list asked for
 * did not arrive (#838): a refusal or a dropped connection, which only a
 * stale tab or an offline reader meets. The map's own failure line's shape.
 */
export const PRESET_LIST_FAILED_NOTE = 'The list could not load. Try again later.'

export interface PresetList {
  /** The manifest's slug: stable for good, so a share link can name the list by it. */
  id: string
  name: string
  description: string
  /** The name of the region the menu shows it under. */
  region: string
  peaks: number
  url: string
}

export interface PresetRegion {
  name: string
  /** The places the region covers when its heading names none, which a search also matches. */
  places: readonly string[]
  /** The heading this one opens under (#892): a country's continent, a region's country. Null at the top. */
  parent: string | null
}

const regions: readonly PresetRegion[] = manifest.regions.map((region) => ({
  name: region.name,
  places: region.places ?? [],
  parent: region.parent ?? null,
}))

// Each heading's own, A to Z, with every heading followed by the ones under
// it, so a parent still comes before its children. Sorted here rather than
// in the manifest so a heading added later lands in its place unasked (the
// maintainer, 2026-11-12, on #892). The lists under a heading keep the
// manifest's order, which leads with the list a reader looks for first
// (Munros before Munro Tops).
function alphabetical(parent: string | null): PresetRegion[] {
  return regions
    .filter((region) => region.parent === parent)
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .flatMap((region) => [region, ...alphabetical(region.name)])
}

/**
 * The menu's headings, in its order: A to Z under each parent. A heading
 * stands at the top or under the one its `parent` names, so the manifest's
 * flat array is a tree: a continent, the countries in it, a country's
 * regions. A list's `region` is whichever heading it sits under, at any
 * depth. One with no list anywhere under it is not shown.
 */
export const PRESET_REGIONS: readonly PresetRegion[] = alphabetical(null)

/**
 * What every list's rows are (#1129): the manifest's one `kind`, the row type
 * a ring's search gives the same summit. The table's Type column, the marker
 * card, the file and the row's link all read a list's row through it, so a
 * list of peaks reads `Peak` and links to Peakbagger, where it read `Custom`,
 * which says how a row got here and nothing about what it is.
 */
export const PRESET_LIST_KIND = manifest.kind as DiscoveryType

/** Every list, in the manifest's order, which is the order its region shows them in. */
export const PRESET_LISTS: readonly PresetList[] = manifest.lists.map((list) => ({
  id: list.id,
  name: list.name,
  description: list.description,
  region: list.region,
  peaks: list.peaks,
  url: files[`../coordinate-lists/${list.file}`],
}))

/** The list a share link names by its id (`list=`, #864), or undefined for an id this build does not ship. */
export function presetListById(id: string): PresetList | undefined {
  return PRESET_LISTS.find((list) => list.id === id)
}

// Each list's words for the map's search: its name, its region's and every
// region's above it with the places each also answers to, as the lists' menu
// reads them, so `colorado 14` finds the Colorado 14ers there too.
const regionByName = new Map(PRESET_REGIONS.map((region) => [region.name, region]))
function regionWords(name: string | null): string {
  const region = name === null ? undefined : regionByName.get(name)
  return region ? `${region.name} ${region.places.join(' ')} ${regionWords(region.parent)}` : ''
}
const LIST_WORDS = PRESET_LISTS.map((list) => ({ list, words: `${list.name} ${regionWords(list.region)}` }))

/** The fewest letters the map's search finds a list with: one letter is in nearly every name. */
export const LIST_SEARCH_MIN = 2

/** The most lists the map's search shows above its places, which would otherwise push the places out of its box. */
export const LIST_SEARCH_MAX = 5

/**
 * The lists the map's search shows as the reader types (PR 1048), in the
 * manifest's order with the ones whose name starts with the search first,
 * leaving out those already added. The lists ship with the app, so this
 * asks nothing of the network, which Nominatim's rule against searching as
 * the reader types is about.
 */
export function findLists(query: string, added: readonly string[] = []): PresetList[] {
  const q = query.trim()
  if (q.length < LIST_SEARCH_MIN) return []
  const found = LIST_WORDS.filter(({ list, words }) => !added.includes(list.id) && matchesSearch(words, q)).map(
    ({ list }) => list,
  )
  const lead = q.toLowerCase()
  const starts = found.filter((list) => list.name.toLowerCase().startsWith(lead))
  return [...starts, ...found.filter((list) => !starts.includes(list))].slice(0, LIST_SEARCH_MAX)
}

// Every list that has arrived this session, by URL, so adding one again, or
// opening a link that names one, asks the network once.
const held = new Map<string, string>()

/** The list's text, or null when it cannot be had. Never rejects. */
export async function fetchPresetList(list: PresetList): Promise<string | null> {
  const kept = held.get(list.url)
  if (kept !== undefined) return kept
  try {
    const res = await apiFetch(list.url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    // Without the file's ending newline: in the box it is an empty last line,
    // which hides one of the two the box shows (the maintainer, 2026-11-03).
    const text = (await res.text()).trimEnd()
    held.set(list.url, text)
    return text
  } catch (err) {
    console.warn('Coordinate list failed to load', err)
    return null
  }
}

/** Tests only: forget what arrived. */
export function forgetPresetLists(): void {
  held.clear()
}
