/**
 * The marker under a pressed spot's card (record 0358).
 *
 * A press on bare map opens a card whose arrow pointed at nothing: the place
 * it described had no mark, so the reader could not tell the card's point
 * from the ground around it. Each open spot card now stands on a dot in the
 * colour a destination wears before a run (`PENDING_COLOR`), the dot it
 * becomes when the reader adds it.
 *
 * A source and two layers of its own rather than rows in the pending dots'
 * source, because those are the reader's destinations and these are not: a
 * dot here takes no click, carries no name and leaves with its card.
 */
import type * as maplibregl from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { emptyFC, setSource } from './basemap'
import { addLayerAt } from './layerOrder'
import { MARKER_HALO_PAINT, MARKER_PAINT, PENDING_COLOR } from './mapStyles'

const SOURCE = 'spot-markers'

export interface SpotMarkers {
  /** The points that wear a marker now: every open spot card not yet added. */
  set(points: readonly { lat: number; lon: number }[]): void
}

export function mountSpotMarkers(map: maplibregl.Map): SpotMarkers {
  map.addSource(SOURCE, { type: 'geojson', data: emptyFC as FeatureCollection })
  addLayerAt(map, { id: 'spot-markers-halo', type: 'circle', source: SOURCE, paint: MARKER_HALO_PAINT })
  addLayerAt(map, {
    id: 'spot-markers-circles',
    type: 'circle',
    source: SOURCE,
    paint: { ...MARKER_PAINT, 'circle-color': PENDING_COLOR },
  })
  return {
    set(points) {
      setSource(map, SOURCE, {
        type: 'FeatureCollection',
        features: points.map(({ lat, lon }) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lon, lat] },
          properties: {},
        })),
      })
    },
  }
}
