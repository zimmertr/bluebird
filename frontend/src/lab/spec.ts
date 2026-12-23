// Lab for issue 1129: what the Type column says for each way of adding a
// destination, and a Source column that says where a row came from. Local to
// the lab branch: none of this ships.
import type { GeoPolygon } from '../types'
import { LAB_ENCODE } from '../utils/urlParams'

export const TITLE = 'Type and Source (#1129)'
export const INTRO = 'One report with a row of every kind: two lists that share peaks, two drawn areas (one renamed), a searched town, two map picks and two pasted rows. Scroll each table to Type and Source. Sorting by either works. The CSV is not wired in this lab.'

export interface Knobs {
  listType: 'custom' | 'peak'
  pastedType: 'custom' | 'coordinates'
  source: 'off' | 'on'
  several: 'all' | 'count' | 'first'
  sourceMax: number
  wordSearch: string
  wordMap: string
  wordPasted: string
}
export interface Knob {
  key: keyof Knobs; label: string; group: string; kind: 'select' | 'range' | 'check' | 'text'
  options?: [string, string][]; min?: number; max?: number; step?: number; unit?: string
  start: Knobs[keyof Knobs]; when?: (k: Knobs) => boolean; note?: string
}
const on = (k: Knobs) => k.source === 'on'
export const KNOBS: Knob[] = [
  { key: 'listType', label: 'A list row reads', group: 'Type', kind: 'select', start: 'custom', options: [['custom', 'Custom (today)'], ['peak', 'Peak']],
    note: 'As Peak, its name links to Peakbagger where it linked to OpenStreetMap.' },
  { key: 'pastedType', label: 'A pasted row reads', group: 'Type', kind: 'select', start: 'custom', options: [['custom', 'Custom (today)'], ['coordinates', 'Coordinates, like a bare map spot']] },
  { key: 'source', label: 'Source column', group: 'Source', kind: 'select', start: 'off', options: [['off', 'None (today)'], ['on', 'Shown, after Type']],
    note: 'Whether it shows by default or waits in the Columns menu is yours to say; the lab only shows how it reads.' },
  { key: 'several', label: 'A row on several lists', group: 'Source', kind: 'select', start: 'all', when: on, options: [['all', 'Every list, by name'], ['count', 'The first and a count'], ['first', 'The first alone']],
    note: 'Sort by Source to see what each does to a list that shares its peaks.' },
  { key: 'sourceMax', label: 'Widest', group: 'Source', kind: 'range', min: 80, max: 480, step: 10, start: 240, when: on },
  { key: 'wordSearch', label: 'A searched place', group: 'Source', kind: 'text', start: 'Search', when: on },
  { key: 'wordMap', label: 'A map pick', group: 'Source', kind: 'text', start: 'Map', when: on },
  { key: 'wordPasted', label: 'A pasted row', group: 'Source', kind: 'text', start: 'Pasted', when: on },
]
export const PRESETS: { name: string; knobs: Partial<Knobs> }[] = [
  { name: 'Today', knobs: { listType: 'custom', pastedType: 'custom', source: 'off' } },
  { name: 'Type fix only', knobs: { listType: 'peak', source: 'off' } },
  { name: 'Type and Source', knobs: { listType: 'peak', source: 'on' } },
]

// The made-up report every frame opens on.
const ring = (w: number, s: number, e: number, n: number): GeoPolygon =>
  ({ type: 'Polygon', coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] })
const AREAS = [ring(-121.95, 48.7, -121.55, 48.9), ring(-121.5, 47.38, -121.3, 47.5)]
const PINS = [
  { label: 'Bellingham', description: 'Bellingham, Whatcom County, Washington', kind: 'city', lat: 48.7519, lon: -122.4787 },
  { label: 'Artist Point', description: 'Artist Point, Whatcom County, Washington', kind: 'viewpoint', lat: 48.8463, lon: -121.6929 },
  { label: '48.80000, -121.90000', description: '', kind: 'coordinates', lat: 48.8, lon: -121.9 },
]
/** How a place restored from the frame's link was added, by its name; one added in the frame says so itself. */
export const ORIGINS: Record<string, 'search' | 'map'> = { Bellingham: 'search', 'Artist Point': 'map', '48.80000, -121.90000': 'map' }
const PASTED = '48.6712, -121.2470, Base camp\n48.5100, -121.0500'

export interface FrameSpec { id: string; label: string; w: number; h: number; src: string; steps: string; origin?: string; first?: boolean }
const dayOf = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
const SRC =
  `/?list=wa-bulger-list,wa-top-100&type=peak,lake,trailhead&mode=days&d1=${dayOf(0)}&d2=${dayOf(1)}` +
  `&polyname=${encodeURIComponent('Baker weekend')},&poly=${AREAS.map(LAB_ENCODE.polygon).join('_')}` +
  `&pins=${LAB_ENCODE.pins(PINS)}&customz=${LAB_ENCODE.csv(PASTED)}`
export const FRAMES: FrameSpec[] = [
  { id: 'desk', label: 'Desk', w: 1380, h: 900, src: SRC, steps: 'table', first: true },
  { id: 'phone', label: 'Phone', w: 390, h: 844, src: SRC, steps: 'table', first: true },
  { id: 'small', label: 'Small phone', w: 360, h: 740, src: SRC, steps: 'table' },
]

type Step = (d: Document) => HTMLElement | null | undefined | 'skip'
const button = (d: Document, named: (b: HTMLButtonElement) => boolean) => [...d.querySelectorAll('button')].find(named)
const report = (): Step => {
  let seen = 0
  return (d) => {
    if (!d.querySelector('table tbody tr')) return null
    seen += 1
    return seen > 4 ? 'skip' : null
  }
}
export const SCENARIOS: Record<string, Step[]> = {
  table: [
    // The lists arrive a moment after the page: hold Analyze until their rows are listed, or six seconds.
    (() => { let ticks = 0; return ((d) => { ticks += 1; return d.querySelectorAll('table tbody tr').length > 100 || ticks > 24 ? 'skip' : null }) as Step })(),
    (d) => button(d, (b) => b.textContent === 'Analyze' && !b.disabled && b.getAttribute('aria-disabled') !== 'true'),
    report(),
    (d) => button(d, (b) => b.getAttribute('aria-label') === 'Show table only' && !b.disabled),
  ],
}

// What the drawn areas find, in place of the pod's discovery: a summit the
// lists also hold, a few places of other kinds, and nothing from Overpass.
const FOUND = {
  north: [
    { name: 'Mount Baker', type: 'peak', latitude: 48.7768, longitude: -121.8132, elevation_ft: 10781, osm_id: 'node/1' },
    { name: 'Table Mountain', type: 'peak', latitude: 48.8469, longitude: -121.7057, elevation_ft: 5742, osm_id: 'node/2' },
    { name: 'Lake Ann', type: 'lake', latitude: 48.8275, longitude: -121.6388, elevation_ft: 4700, osm_id: 'way/3' },
    { name: 'Heliotrope Ridge Trailhead', type: 'trailhead', latitude: 48.8021, longitude: -121.8958, elevation_ft: 3700, osm_id: 'node/4' },
  ],
  south: [
    { name: 'Snoqualmie Mountain', type: 'peak', latitude: 47.4587, longitude: -121.4162, elevation_ft: 6278, osm_id: 'node/5' },
    { name: 'Snow Lake', type: 'lake', latitude: 47.4664, longitude: -121.4551, elevation_ft: 4016, osm_id: 'way/6' },
    { name: 'Denny Creek Trailhead', type: 'trailhead', latitude: 47.4153, longitude: -121.4433, elevation_ft: 2300, osm_id: 'node/7' },
  ],
}
export const API = (url: URL, init?: RequestInit): unknown => {
  if (url.pathname !== '/api/destinations') return undefined
  let body: { polygon?: { coordinates: number[][][] }; custom_destinations?: { name?: string; latitude: number; longitude: number; elevation_ft?: number }[] } = {}
  try { body = JSON.parse(String(init?.body)) as typeof body } catch { /* an empty request */ }
  const found = body.polygon ? (body.polygon.coordinates[0][0][1] > 48 ? FOUND.north : FOUND.south) : []
  // The reader's own rows come back as the pod sends them: typed `custom`.
  const own = (body.custom_destinations ?? []).map((c) => ({
    name: c.name ?? `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`, type: 'custom', latitude: c.latitude, longitude: c.longitude,
    elevation_ft: c.elevation_ft ?? Math.round(5000 + (Math.abs(Math.sin(c.latitude * 91.7 + c.longitude * 37.3)) * 4500)), osm_id: null,
  }))
  const destinations = [...found, ...own]
  return { destinations, total: destinations.length, total_found: destinations.length, truncated: false, elevation_lookup_complete: true }
}
