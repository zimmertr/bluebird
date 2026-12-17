/**
 * The Forest Service closure overlays (#550): one module for both layers, the
 * closed ground (`area`) and the closed trails, roads and sites (`trail`),
 * each mounted once by `mountFeatures` and switched by its own toggle.
 *
 * One module rather than two because the two differ only in what they draw:
 * the viewport fetch re-asked on a settled pan is the wildfire overlay's, and
 * one copy of it per kind would be two places for the same timing bug. Like
 * the fire overlay, the layers are added once when the map loads and `update`
 * only fills and empties them, so the fetch's abort and the kind's popups are
 * torn down in the one place they are made.
 */
import type * as maplibregl from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { emptyFC, setSource } from '../basemap'
import { addLayerAt } from '../layerOrder'
import { mountCredit } from '../credit'
import { FIRE_REFETCH_DEBOUNCE_MS, fireDetailFor } from './wildfires'
import { CLOSURE_COLOR, CLOSURE_EDGE, USFS_CREDIT, fetchClosures, type ClosureKind } from '../../utils/closures'
import { closureSectionAt } from '../../utils/hazardSections'
import { viewBoxOf } from '../../utils/viewBox'
import { MARKER_STROKE } from '../mapStyles'
import type { MapPopups } from '../mapPopups'
import { overlayRecovery, retryAfterOf } from './recovery'
import { isAbort } from '../../utils/abort'

/** Each kind's source id. */
export const CLOSURE_SOURCES: Record<ClosureKind, string> = {
  area: 'closures-area',
  trail: 'closures-trail',
}
/** The Forest Service's credit while each layer is on (`mountCredit`); the card says it once for both. */
export const CLOSURE_CREDIT_LAYERS: Record<ClosureKind, string> = {
  area: 'closure-area-credit',
  trail: 'closure-trail-credit',
}

export const CLOSURE_AREA_FILL_LAYER = 'closure-area-fill'
export const CLOSURE_TRAIL_LINE_LAYER = 'closure-trail-line'
export const CLOSURE_TRAIL_SITE_LAYER = 'closure-trail-site'

/**
 * How far from a closed trail or site a click still lands on it, in screen
 * pixels: about the reach of the 2.5px line's own width again on each side
 * and a finger's error beyond it.
 */
export const CLOSURE_TRAIL_SLOP_PX = 6

export interface ClosureOverlay {
  update(next: { show: boolean }): void
  dispose(): void
}

/**
 * The layers one kind draws, lowest first, and which of them answer a click,
 * in the order a click that lands on two of them reads them.
 *
 * The area is the fire perimeter's treatment in the closure hue: a light fill
 * under a firm edge. The trail kind carries lines and points in one source, so
 * each layer filters to its geometry: a dashed line, because a closed trail is
 * still a trail and a solid one would read as a road on the basemap, and a
 * white-rimmed dot for a closed trailhead or site, which has no length to dash.
 */
function layersFor(kind: ClosureKind, source: string): { specs: maplibregl.LayerSpecification[]; clickable: string[] } {
  if (kind === 'area') {
    return {
      specs: [
        {
          id: CLOSURE_AREA_FILL_LAYER,
          type: 'fill',
          source,
          paint: { 'fill-color': CLOSURE_COLOR, 'fill-opacity': 0.2 },
        },
        {
          id: 'closure-area-outline',
          type: 'line',
          source,
          paint: { 'line-color': CLOSURE_EDGE, 'line-width': 1.5, 'line-opacity': 0.9 },
        },
      ],
      clickable: [CLOSURE_AREA_FILL_LAYER],
    }
  }
  return {
    specs: [
      {
        id: CLOSURE_TRAIL_LINE_LAYER,
        type: 'line',
        source,
        filter: ['==', '$type', 'LineString'],
        paint: {
          'line-color': CLOSURE_COLOR,
          'line-width': 2.5,
          'line-dasharray': [2, 1.5],
          'line-opacity': 0.9,
        },
      },
      {
        id: CLOSURE_TRAIL_SITE_LAYER,
        type: 'circle',
        source,
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': 4.5,
          'circle-color': CLOSURE_COLOR,
          'circle-stroke-color': MARKER_STROKE,
          'circle-stroke-width': 1.5,
        },
      },
    ],
    // A site before the line it sits on: the dot is the smaller target.
    clickable: [CLOSURE_TRAIL_SITE_LAYER, CLOSURE_TRAIL_LINE_LAYER],
  }
}

export function mountClosures(
  map: maplibregl.Map,
  kind: ClosureKind,
  // `online` is where the browser's `online` is heard; the window when absent.
  // `onFailing` hears the layer start and stop failing (record 0344).
  deps: { popups: MapPopups; online?: EventTarget | null; onFailing?: (failing: boolean) => void },
): ClosureOverlay {
  // The closed ground under the fire perimeters and the closed trails over
  // them, both under the drawing UI and the result markers (`layerOrder.ts`).
  // Data is populated on demand by `update`; the layers render nothing until
  // then.
  const source = CLOSURE_SOURCES[kind]
  map.addSource(source, { type: 'geojson', data: emptyFC as FeatureCollection })
  const credit = mountCredit(map, CLOSURE_CREDIT_LAYERS[kind], USFS_CREDIT)
  const { specs, clickable } = layersFor(kind, source)
  for (const spec of specs) addLayerAt(map, spec)

  // A click on a closure opens the spot's card there, whose closure section
  // describes the order (#832; a card of the order's own until then, TJ
  // 2026-10-08); nothing opens on a hover, which would cover the destinations
  // inside the closure. A closed trail is a 2.5px line, so it answers a click
  // within a few pixels of it: a finger rarely lands exactly on it. Every
  // card asks the layer for the order at its point, from the closures held.
  const target = kind === 'area' ? 'closure-area' : 'closure-trail'
  deps.popups.register({
    target,
    layers: clickable,
    ground: true,
    ...(kind === 'trail' && { slopPx: CLOSURE_TRAIL_SLOP_PX }),
    open: ({ lngLat }) => deps.popups.openSpot(lngLat),
  })
  let held: FeatureCollection | null = null
  deps.popups.registerPoint({
    target,
    shown: () => showing,
    paints: () => false,
    read: (at) => {
      const section = held && closureSectionAt(held, kind, at)
      return section ? { section } : null
    },
  })

  // The fetch that runs while the overlay is on: this kind's closures for the
  // current viewport, re-fetched (debounced) as the reader pans and zooms.
  // Best-effort: a failed fetch leaves the overlay empty and never disrupts
  // the map or an analysis, and says so through `onFailing` (record 0344).
  let showing = false
  let abort: AbortController | null = null
  let debounce: ReturnType<typeof setTimeout> | undefined
  // A failed fetch is asked again when the browser comes back online, and no
  // sooner than the pod's Retry-After (`recovery.ts`, #580). No timer: a pan
  // already asks again.
  const recovery = overlayRecovery(() => void refresh(), { online: deps.online, onFailing: deps.onFailing })

  async function refresh() {
    abort?.abort()
    const ac = new AbortController()
    abort = ac
    // The view as it would lie flat, as the fire perimeters ask for it.
    const bbox = viewBoxOf(map)
    // The same coarse-or-full choice as the fire perimeters, because the pod
    // simplifies both at the same tolerance.
    const detail = fireDetailFor(bbox[0], bbox[2], map.getCanvas().clientWidth)
    try {
      const fc = await fetchClosures(bbox, kind, detail, ac.signal)
      if (ac.signal.aborted) return
      setSource(map, source, fc)
      held = fc
      // An order the pan brought in joins the open cards it reaches.
      deps.popups.refreshPoint(target)
      recovery.succeeded()
    } catch (err) {
      if (ac.signal.aborted || isAbort(err)) return
      console.warn('Closure overlay fetch failed', err)
      recovery.failed(retryAfterOf(err))
    }
  }
  function onMoveEnd() {
    clearTimeout(debounce)
    debounce = setTimeout(refresh, FIRE_REFETCH_DEBOUNCE_MS)
  }
  function stopFetching() {
    clearTimeout(debounce)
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
        refresh()
        map.on('moveend', onMoveEnd)
        return
      }
      stopFetching()
      setSource(map, source, emptyFC)
      held = null
      // A section about a closure the map no longer draws leaves its card.
      deps.popups.refreshPoint(target)
    },
    dispose() {
      stopFetching()
    },
  }
}
