// Avalanche danger ratings from avalanche.org, read from Bluebird Forecast's
// own `GET /api/avalanche` (#1062).
//
// A rating is a copy of a forecaster's judgment about a whole zone for about a
// day, and the National Avalanche Center's API guide asks two things of anyone
// who shows one: do not change what it means, and take it down when it expires.
// So every reader here goes through `levelAt`, which answers null the moment a
// rating is past its end, and null is drawn and written as `No rating` or
// `N/A`, never as Low.
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import { apiFetch, overlayFeatures } from './apiFetch'
import { creditLink } from './creditLink'
import { pointInRing, polygonsOf, WARNING_MARK } from './fireProximity'
import { UNAVAILABLE } from './unavailableCell'
import type { BBox } from './wildfires'

const AVALANCHE_URL = '/api/avalanche'

/** The Layers menu's row, the legend's section, the table's column and a card's section. */
export const AVALANCHE_LABEL = 'Avalanche danger'

/** Where a reader is sent for the real forecast, and what the links to it say. */
export const AVALANCHE_ORG_HREF = 'https://avalanche.org'
export const AVALANCHE_ORG = 'avalanche.org'

/** avalanche.org on the map's credits card while the layer is drawn (record 0453). */
export const AVALANCHE_CREDIT = creditLink(AVALANCHE_ORG_HREF, AVALANCHE_ORG)

/** The North American Public Avalanche Danger Scale's five levels. */
export const DANGER_LEVELS = [1, 2, 3, 4, 5] as const
export type DangerLevel = (typeof DANGER_LEVELS)[number]

/** The scale's own words. */
export const DANGER_NAMES: Record<DangerLevel, string> = {
  1: 'Low',
  2: 'Moderate',
  3: 'Considerable',
  4: 'High',
  5: 'Extreme',
}

/** What a zone with no rating is called, which is never a level. */
export const NO_RATING = 'No rating'

/**
 * The scale's published colours, as avalanche.org's own map paints them. One
 * value for both themes, because the map under them stays light in both and
 * because a danger colour that moved with the theme would be a second scale.
 * The guide asks for a dark line round a zone, a thick red one at Extreme, and
 * grey under a blue line where there is information and no rating.
 */
export const DANGER_FILL: Record<DangerLevel, string> = {
  1: '#55b64f',
  2: '#f4e500',
  3: '#ff9933',
  4: '#e32321',
  5: '#231f20',
}
export const UNRATED_FILL = '#888888'
export const ZONE_EDGE = '#484848'
export const EXTREME_EDGE = '#e32321'
export const UNRATED_EDGE = '#104efb'
export const ZONE_OPACITY = 0.5

/** A level's cell in the legend: its fill, and white on the two dark ones or near black on the rest. */
export function dangerSwatch(level: DangerLevel): { backgroundColor: string; color: string } {
  return { backgroundColor: DANGER_FILL[level], color: level >= 4 ? '#ffffff' : '#141b21' }
}

/**
 * Where avalanche.org has zones: one box a center round the 93 zones it listed
 * on 2026-12-18, each side at least 0.05 degrees clear of them. The Layers menu
 * greys the row over a view outside them all. One box a center because the
 * zones are small and far apart: a box round the contiguous states kept the
 * row live over Michigan, states away from the nearest zone. A center that joins
 * needs a line here, or its row stays grey over it alone.
 */
export const AVALANCHE_EXTENTS: readonly BBox[] = [
  [-149.9, 60, -148.7, 61.4], // Chugach
  [-149.4, 61.6, -149, 61.9], // Hatcher Pass
  [-146.5, 60.9, -145.1, 61.4], // Valdez
  [-146.1, 60.3, -144.7, 60.9], // Cordova
  [-145.9, 63, -145.1, 63.6], // Eastern Alaska Range
  [-137, 59.1, -135.3, 60], // Haines
  [-135.1, 58.1, -134, 58.9], // Coastal Alaska
  [-124, 45.1, -119.7, 49.1], // Northwest
  [-122.8, 41, -121.8, 41.8], // Mount Shasta
  [-122.8, 41.9, -121.4, 43.8], // Southern Oregon
  [-122, 43.5, -121, 44.6], // Central Oregon
  [-120.7, 38.4, -119.7, 39.7], // Sierra
  [-119.7, 37.9, -119.1, 38.6], // Bridgeport
  [-119.4, 37, -118.3, 38.2], // Eastern Sierra
  [-118.4, 44.6, -116.9, 46.1], // Wallowa
  [-117.1, 47.3, -115.4, 49.1], // Idaho Panhandle
  [-116.4, 44.2, -115.7, 45.5], // Payette
  [-115.6, 43.2, -113.8, 44.6], // Sawtooth
  [-115.1, 47.7, -113.1, 49.1], // Flathead
  [-114.8, 45.6, -113.1, 47.5], // West Central Montana
  [-113.1, 37.4, -109, 42.4], // Utah
  [-111.9, 44.4, -109.8, 46.1], // Gallatin
  [-111.9, 35.1, -111.2, 35.6], // Kachina Peaks
  [-111.4, 42.3, -109.7, 44.2], // Bridger-Teton
  [-108.5, 36.9, -104.8, 41.1], // Colorado
  [-108.1, 40.9, -105.9, 45.1], // Eastern Wyoming
  [-105.7, 36.4, -105.2, 36.8], // Taos
  [-74.5, 43.9, -73.4, 44.6], // Adirondacks
  [-71.5, 44.1, -71.1, 44.5], // Mount Washington
]

/** A zone's properties, as `GET /api/avalanche` returns them. */
export interface AvalancheProps {
  zone: string | null
  center: string | null
  /** 1 to 5, or null for no rating. */
  danger_level: number | null
  /** Epoch ms. */
  valid_from: number | null
  valid_until: number | null
  /** The center's own forecast for the zone. */
  url: string | null
}
export type AvalancheZone = Feature<Polygon | MultiPolygon, AvalancheProps>
export type AvalancheZones = FeatureCollection<Polygon | MultiPolygon, AvalancheProps> & { fetched_at?: number }

/** What a failed fetch says while the layer is on (record 0344). */
export const AVALANCHE_DATA_UNAVAILABLE = 'Avalanche data unavailable. Try again later.'

/** Every zone in the country: one response, so a pan asks for nothing. */
export async function fetchAvalanche(signal: AbortSignal): Promise<AvalancheZones> {
  const res = await apiFetch(AVALANCHE_URL, { signal })
  return overlayFeatures<AvalancheZones>(res, AVALANCHE_DATA_UNAVAILABLE, 'Avalanche data could not be read.')
}

/** The zone's level while its rating holds, and null before it starts, once it ends, or where there is none. */
export function levelAt(props: AvalancheProps, nowMs: number): DangerLevel | null {
  const level = DANGER_LEVELS.find((l) => l === props.danger_level)
  if (level === undefined || props.valid_until === null || nowMs >= props.valid_until) return null
  return props.valid_from !== null && nowMs < props.valid_from ? null : level
}

/** The zones with `level` written on each for the map's paint: 1 to 5, or 0 for no rating now. */
export function paintedZones(zones: AvalancheZones, nowMs: number): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: zones.features.map((zone) => ({ ...zone, properties: { level: levelAt(zone.properties, nowMs) ?? 0 } })),
  }
}

/** The zone a point stands in, or null. Holes are ignored, as the closure check ignores them. */
export function zoneAt(zones: AvalancheZones, lat: number, lon: number): AvalancheZone | null {
  const inside = (zone: AvalancheZone) =>
    polygonsOf(zone.geometry).some((rings) => rings.length > 0 && pointInRing(lon, lat, rings[0]))
  return zones.features.find(inside) ?? null
}

/** How long the server holds one copy, so asking sooner for a newer rating gets the same one. */
const SERVER_HOLDS_MS = 30 * 60 * 1000
/** The longest wait: a timer set past 24.8 days fires at once, and no rating runs near it. */
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * How long until these zones should be asked for again: when the next rating
 * ends, or in half an hour while one already has, since its center may have
 * published since. Null where no zone carries an end. This is what takes an
 * expired rating off a page that was left open.
 */
export function askAgainInMs(zones: readonly Pick<AvalancheProps, 'valid_until'>[], nowMs: number): number | null {
  const waits = zones.flatMap(({ valid_until: end }) => (end === null ? [] : [end > nowMs ? end - nowMs : SERVER_HOLDS_MS]))
  return waits.length === 0 ? null : Math.min(DAY_MS, ...waits)
}

/**
 * The level a destination's row shows: the zone's, while it holds and only
 * where it covers some of the forecast window. A forecast reaches about a day,
 * so a window starting past it has none, and today's number beside next
 * weekend's weather would read as next weekend's.
 */
export function levelForWindow(
  props: AvalancheProps,
  window: { startMs: number; endMs: number } | null,
  nowMs: number,
): DangerLevel | null {
  const level = levelAt(props, nowMs)
  if (level === null || window === null) return null
  const starts = props.valid_from ?? -Infinity
  return window.startMs < props.valid_until! && window.endMs >= starts ? level : null
}

/**
 * The two marks a cell can carry for the forecast window's sake, each with its
 * line under the table (the maintainer, 2026-12-18). `‡` stands on a rating
 * that ends before the window does, and `§` on the `N/A` of a window the
 * rating in effect does not reach, ahead of it or behind. Two lines because
 * one table can hold both, zones ending at different times. The table's own
 * idiom for a number that covers less than the window, the Model cell's `*`,
 * and signs of their own because a row can carry them all. Neither line names
 * a time, for the zones' reason; each card gives its own.
 */
export const RATING_WINDOW_MARK = '‡'
export const RATING_WINDOW_NOTE = `${RATING_WINDOW_MARK} Avalanche ratings are based on current data, not your forecast window.`
export const RATING_MISSED_MARK = '§'
export const RATING_MISSED_NOTE = `${RATING_MISSED_MARK} Avalanche ratings are not available for this forecast window.`

/**
 * Whether a level wears the app's warning mark, in the table and on a card
 * alike: from Considerable up (the maintainer, 2026-12-18). The mark says
 * something is wrong here in the Wildfire and Closure columns, and on every
 * level it told no two rows apart. Low and Moderate still show their number in
 * its colour, so neither reads as a place with nothing to say.
 */
export const dangerWarns = (level: DangerLevel): boolean => level >= 3

/** What a row in no center's zone says. */
export const NO_COVERAGE = 'No coverage'

/**
 * The table's cell in words. Each missing rating says why: `No coverage` is a
 * place no center forecasts, `No rating` a zone whose center has none out,
 * which the card says too, and `N/A` a window the rating in effect does not
 * reach, which the cell marks. `N/A` is also every row of a check that
 * failed, because only an answer can say a place has no center.
 */
export function avalancheCellText(
  rating: { level: DangerLevel | null; outsideWindow?: true } | undefined,
  failed = false,
): string {
  if (!rating) return failed ? UNAVAILABLE : NO_COVERAGE
  if (rating.level === null) return rating.outsideWindow ? UNAVAILABLE : NO_RATING
  return `${dangerWarns(rating.level) ? `${WARNING_MARK} ` : ''}${DANGER_NAMES[rating.level]}`
}

/** What a screen reader hears for a link to a zone's forecast. */
export function forecastLinkLabel(props: Pick<AvalancheProps, 'center' | 'zone'>): string {
  const whose = [props.center, props.zone].filter(Boolean).join(', ')
  return `Open the avalanche forecast${whose ? ` from ${whose}` : ''}`
}
