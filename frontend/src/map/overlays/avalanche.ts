/**
 * The avalanche danger overlay (#1062): one fill and one line over every
 * forecast zone, in the danger scale's own colours, the section a card carries
 * for the zone its point stands in, and the fetch that runs while it is on.
 *
 * Switched on only once the reader has agreed to the notice in front of it
 * (`useMapOverlays`), so nothing here asks. What this module does own is the
 * clock: a rating ends, and a map left open past that end repaints the zone
 * as unrated and asks for the next one.
 */
import type * as maplibregl from 'maplibre-gl'
import type { ExpressionSpecification } from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { emptyFC, setSource } from '../basemap'
import { addLayerAt } from '../layerOrder'
import { mountCredit } from '../credit'
import type { MapPopups } from '../mapPopups'
import { overlayRecovery, retryAfterOf } from './recovery'
import {
  AVALANCHE_CREDIT,
  type AvalancheZones,
  DANGER_FILL,
  DANGER_LEVELS,
  EXTREME_EDGE,
  UNRATED_EDGE,
  UNRATED_FILL,
  ZONE_EDGE,
  ZONE_OPACITY,
  askAgainInMs,
  fetchAvalanche,
  paintedZones,
} from '../../utils/avalanche'
import { avalancheSectionAt } from '../../utils/hazardSections'
import { isAbort } from '../../utils/abort'

export const AVALANCHE_FILL_LAYER = 'avalanche-fill'
export const AVALANCHE_LINE_LAYER = 'avalanche-outline'
/** avalanche.org's credit while the layer is on (`mountCredit`). */
export const AVALANCHE_CREDIT_LAYER = 'avalanche-credit'
const SOURCE = 'avalanche'

export interface AvalancheOverlay {
  update(next: { show: boolean }): void
  dispose(): void
}

const FILL: ExpressionSpecification = [
  'match',
  ['get', 'level'],
  1, DANGER_FILL[1],
  2, DANGER_FILL[2],
  3, DANGER_FILL[3],
  4, DANGER_FILL[4],
  5, DANGER_FILL[5],
  UNRATED_FILL,
]
const EXTREME = DANGER_LEVELS[4]

export function mountAvalanche(
  map: maplibregl.Map,
  deps: {
    popups: MapPopups
    /** Where the browser's `online` is heard; the window when absent. */
    online?: EventTarget | null
    /** Hears the layer start and stop failing (record 0344). */
    onFailing?: (failing: boolean) => void
  },
): AvalancheOverlay {
  map.addSource(SOURCE, { type: 'geojson', data: emptyFC as FeatureCollection })
  const credit = mountCredit(map, AVALANCHE_CREDIT_LAYER, AVALANCHE_CREDIT)
  addLayerAt(map, {
    id: AVALANCHE_FILL_LAYER,
    type: 'fill',
    source: SOURCE,
    paint: { 'fill-color': FILL, 'fill-opacity': ZONE_OPACITY },
  })
  addLayerAt(map, {
    id: AVALANCHE_LINE_LAYER,
    type: 'line',
    source: SOURCE,
    // Two zones share an edge, so the thick red one goes on last.
    layout: { 'line-sort-key': ['get', 'level'] },
    paint: {
      'line-color': ['match', ['get', 'level'], EXTREME, EXTREME_EDGE, 0, UNRATED_EDGE, ZONE_EDGE],
      'line-width': ['match', ['get', 'level'], EXTREME, 3.5, 1.25],
    },
  })

  deps.popups.register({
    target: 'avalanche',
    layers: [AVALANCHE_FILL_LAYER],
    ground: true,
    open: ({ lngLat }) => deps.popups.openSpot(lngLat),
  })
  let held: AvalancheZones | null = null
  deps.popups.registerPoint({
    target: 'avalanche',
    shown: () => showing,
    paints: () => false,
    read: (at) => {
      const section = held && avalancheSectionAt(held, at, Date.now())
      return section ? { section } : null
    },
  })

  let showing = false
  let abort: AbortController | null = null
  let expiry: ReturnType<typeof setTimeout> | undefined
  const recovery = overlayRecovery(load, { timed: true, online: deps.online, onFailing: deps.onFailing })

  // Draws what is held as it stands now, and waits for the next rating to end.
  function draw() {
    if (held === null) return
    const now = Date.now()
    setSource(map, SOURCE, paintedZones(held, now))
    deps.popups.refreshPoint('avalanche')
    clearTimeout(expiry)
    const wait = askAgainInMs(held.features.map((zone) => zone.properties), now)
    if (wait === null) return
    expiry = setTimeout(() => {
      // Taken down first: the fetch may fail, and an ended rating must not
      // stand on the map while it is tried again.
      draw()
      load()
    }, wait)
  }

  function load() {
    abort?.abort()
    const ac = new AbortController()
    abort = ac
    fetchAvalanche(ac.signal)
      .then((zones) => {
        if (ac.signal.aborted) return
        held = zones
        draw()
        recovery.succeeded()
      })
      .catch((err) => {
        if (ac.signal.aborted || isAbort(err)) return
        console.warn('Avalanche overlay fetch failed', err)
        recovery.failed(retryAfterOf(err))
      })
  }

  function stop() {
    clearTimeout(expiry)
    abort?.abort()
    abort = null
    recovery.stop()
  }

  return {
    update({ show }) {
      if (show === showing) return
      showing = show
      credit(show)
      if (show) {
        load()
        return
      }
      stop()
      held = null
      setSource(map, SOURCE, emptyFC)
      deps.popups.refreshPoint('avalanche')
    },
    dispose: stop,
  }
}
