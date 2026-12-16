/**
 * The satellite fire detections (#799): their source and starburst layer, the
 * section a card carries for the hotspot within reach of its point, the
 * viewport fetch that runs while the layer is on, and the minute timer that
 * moves each detection into its next age band.
 *
 * One file owns what one switch turns on and off, so the fetch's abort, the
 * timer and the cards are torn down in the same place they are made. The layer is added
 * once, when the map loads, over the fire perimeters and the closures and
 * under every name on the map, the drawn ring and the result markers
 * (`layerOrder.ts`): a detection is
 * a point, and a point over an area it falls in reads where an area over the
 * point would tint it. `update` only fills and empties it.
 *
 * Each detection is a 12-point starburst, as CalTopo draws them: one SDF
 * image (`starburstSdf`) registered under `FIRE_STAR_IMAGE`, painted per band
 * through `icon-color` and edged with a dark halo, so one image serves all
 * three bands. Overlap is allowed, so a cluster stays a cluster, and the stars
 * take no room from the map's labels.
 *
 * A click on a star opens the spot's card at the star, with the hotspot's
 * section on it (`hotspotSectionAt`), the way a click on a perimeter or a
 * marker opens a card (the maintainer, 2026-10-29; one card for every click,
 * #832), through the map's one click (`map/mapPopups.ts`), which also gives
 * the star its pointer and Shift its pin.
 */
import type * as maplibregl from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { emptyFC, setSource } from '../basemap'
import { addLayerAt } from '../layerOrder'
import { mountCredit } from '../credit'
import type { MapPopups } from '../mapPopups'
import { overlayRecovery, retryAfterOf } from './recovery'
import { FIRE_REFETCH_DEBOUNCE_MS } from './wildfires'
import {
  FIRE_ACTIVITY_COLOR,
  FIRE_ACTIVITY_HALO_WIDTH,
  FIRE_ACTIVITY_ICON_SIZE,
  FIRE_ACTIVITY_MINZOOM,
  FIRE_ACTIVITY_RECOLOR_MS,
  FIRE_ACTIVITY_SORT_KEY,
  FIRE_ACTIVITY_STROKE,
  FIRE_STAR_PIXEL_RATIO,
  fetchFireActivity,
  starburstSdf,
  withAgeBands,
  FIRMS_CREDIT,
} from '../../utils/fireActivity'
import { hotspotSectionAt } from '../../utils/hazardSections'
import type { FireActivityResponse } from '../../types'
import type { BBox } from '../../utils/wildfires'
import { isAbort } from '../../utils/abort'

export const FIRE_ACTIVITY_SOURCE = 'fire-activity'
export const FIRE_ACTIVITY_LAYER = 'fire-activity-points'
/** The FIRMS credit while detections are on (`mountCredit`). */
export const FIRE_ACTIVITY_CREDIT_LAYER = 'fire-activity-credit'
/** The starburst's image in the map's sprite, an SDF the layer tints per band. */
export const FIRE_STAR_IMAGE = 'fire-activity-star'

/**
 * The view as the box the route takes, read as the wildfire overlay reads it.
 * One function, so the one line that turns the map's bounds into a box can be
 * swapped for a flat-box helper without touching the fetch.
 */
export function fireActivityBox(map: maplibregl.Map): BBox {
  const b = map.getBounds()
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]
}

export interface FireActivityOverlay {
  update(next: { show: boolean }): void
  dispose(): void
}

export function mountFireActivity(
  map: maplibregl.Map,
  deps: {
    popups: MapPopups
    /** Where the browser's `online` is heard; the window when absent. */
    online?: EventTarget | null
    /** The clock the bands are read against; `Date.now` when absent. */
    now?: () => number
    /** Hears the layer start and stop failing (record 0344). */
    onFailing?: (failing: boolean) => void
  },
): FireActivityOverlay {
  const now = deps.now ?? Date.now
  map.addSource(FIRE_ACTIVITY_SOURCE, { type: 'geojson', data: emptyFC as FeatureCollection })
  const credit = mountCredit(map, FIRE_ACTIVITY_CREDIT_LAYER, FIRMS_CREDIT)
  // Registered before the layer names it; MapLibre draws nothing for an
  // unknown icon and only warns.
  if (!map.hasImage(FIRE_STAR_IMAGE)) {
    map.addImage(FIRE_STAR_IMAGE, starburstSdf(), { sdf: true, pixelRatio: FIRE_STAR_PIXEL_RATIO })
  }
  addLayerAt(map, {
    id: FIRE_ACTIVITY_LAYER,
    type: 'symbol',
    source: FIRE_ACTIVITY_SOURCE,
    minzoom: FIRE_ACTIVITY_MINZOOM,
    layout: {
      'icon-image': FIRE_STAR_IMAGE,
      'icon-size': FIRE_ACTIVITY_ICON_SIZE,
      // Every detection draws, so a cluster reads as a cluster, and none
      // hides a peak's or a town's name beneath it.
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      // Newer over older where stars overlap.
      'symbol-sort-key': FIRE_ACTIVITY_SORT_KEY,
    },
    paint: {
      'icon-color': FIRE_ACTIVITY_COLOR,
      'icon-halo-color': FIRE_ACTIVITY_STROKE,
      'icon-halo-width': FIRE_ACTIVITY_HALO_WIDTH,
    },
  })

  // The card opens on the star rather than where the click landed, so two
  // clicks on one star open one card in one place. Every card asks the layer
  // for the hotspot within reach of its point, from the detections held; its
  // age is read at the ask and stays as it was while the card is open.
  deps.popups.register({
    target: 'fire-activity',
    layers: [FIRE_ACTIVITY_LAYER],
    open: ({ feature, lngLat }) => {
      deps.popups.openSpot(feature.geometry.type === 'Point' ? (feature.geometry.coordinates as [number, number]) : lngLat)
    },
  })
  deps.popups.registerPoint({
    target: 'fire-activity',
    shown: () => showing,
    paints: () => false,
    read: (at) => {
      const section = held && hotspotSectionAt(held, at, now())
      return section ? { section } : null
    },
  })

  let showing = false
  let abort: AbortController | null = null
  let debounce: ReturnType<typeof setTimeout> | undefined
  let recolor: ReturnType<typeof setInterval> | undefined
  // The last answer, and the bands it was last drawn in, so the minute timer
  // repaints only when a detection crossed into its next band.
  let held: FireActivityResponse | null = null
  let drawnBands: string | null = null
  // A failed fetch is asked again when the browser comes back online, and no
  // sooner than the pod's Retry-After (`recovery.ts`, #580). No timer: a pan
  // already asks again.
  const recovery = overlayRecovery(() => void refresh(), { online: deps.online, onFailing: deps.onFailing })

  function draw() {
    if (held === null) return
    const { data, bands } = withAgeBands(held, now())
    if (bands === drawnBands) return
    drawnBands = bands
    setSource(map, FIRE_ACTIVITY_SOURCE, data)
  }

  async function refresh() {
    // Below the floor the layer draws nothing, so a fetch would buy points no
    // one sees, over the widest box the route answers. What is held stays,
    // for the zoom back in.
    if (map.getZoom() < FIRE_ACTIVITY_MINZOOM) return
    abort?.abort()
    const ac = new AbortController()
    abort = ac
    try {
      const fc = await fetchFireActivity(fireActivityBox(map), ac.signal)
      if (ac.signal.aborted) return
      held = fc
      drawnBands = null
      draw()
      // A detection the pan brought in joins the open cards within its reach.
      deps.popups.refreshPoint('fire-activity')
      recovery.succeeded()
    } catch (err) {
      if (ac.signal.aborted || isAbort(err)) return
      console.warn('Fire activity overlay fetch failed', err)
      recovery.failed(retryAfterOf(err))
    }
  }
  function onMoveEnd() {
    clearTimeout(debounce)
    debounce = setTimeout(refresh, FIRE_REFETCH_DEBOUNCE_MS)
  }
  function stop() {
    clearTimeout(debounce)
    clearInterval(recolor)
    recolor = undefined
    abort?.abort()
    abort = null
    map.off('moveend', onMoveEnd)
    recovery.stop()
  }

  return {
    update({ show }) {
      if (show === showing) return
      showing = show
      credit(show)
      if (show) {
        void refresh()
        map.on('moveend', onMoveEnd)
        // The bands move with the clock, not with the data: a detection seen
        // 11 hours 59 minutes ago is orange a minute later, with no fetch.
        recolor = setInterval(draw, FIRE_ACTIVITY_RECOLOR_MS)
        return
      }
      stop()
      held = null
      drawnBands = null
      setSource(map, FIRE_ACTIVITY_SOURCE, emptyFC)
      // A section about a star the map no longer draws leaves its card.
      deps.popups.refreshPoint('fire-activity')
    },
    dispose() {
      stop()
    },
  }
}
