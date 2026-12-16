/**
 * A provider's credit on the map's credits card for as long as it is shown
 * (record 0453). MapLibre's attribution control credits a source while any of
 * its layers is visible, empty or not, and an overlay's GeoJSON layers stand
 * visible with nothing in them while the overlay is off, so a credit on their
 * source would stand for good. Each credit rides an empty source of its own
 * under one empty layer instead, and showing that layer is what credits it:
 * no request, and nothing drawn. The source and the layer share the id.
 */

import type * as maplibregl from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import { emptyFC } from './basemap'
import { addLayerAt } from './layerOrder'

/** Mounts the credit, shown from the start when `shown`, and returns its switch. */
export function mountCredit(
  map: maplibregl.Map,
  id: string,
  credit: string,
  shown = false,
): (show: boolean) => void {
  map.addSource(id, { type: 'geojson', data: emptyFC as FeatureCollection, attribution: credit })
  addLayerAt(map, { id, type: 'circle', source: id, ...(shown ? {} : { layout: { visibility: 'none' } }) })
  let now = shown
  return (show) => {
    if (show === now) return
    now = show
    map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none')
  }
}
