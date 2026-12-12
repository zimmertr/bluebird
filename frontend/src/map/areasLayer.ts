/**
 * The finished areas (records 0355 and 0384): each area's shape in the draw
 * colour and its label inside it, the name its chip in the Destinations
 * section shows. The ring being drawn or edited is `drawRing.ts`'s, the one
 * editable shape.
 *
 * An area's outline and its label take a click, which opens that area for
 * editing as its chip does (TJ, 2026-12-11). Its inside never does, so a peak
 * or a bare point inside an area still opens its own card. The outline widens
 * while the pointer is over either, the way the cursor turns to a pointer.
 */
import type * as maplibregl from 'maplibre-gl'
import type { FeatureCollection } from 'geojson'
import type { GeoPolygon } from '../types'
import { areasData } from '../utils/drawGeometry'
import type { MapController } from './controller'
import { addLayerAt } from './layerOrder'
import type { MapPopups } from './mapPopups'
import {
  AREA_EDGE_SLOP_PX,
  AREA_LABEL_LAYOUT,
  AREA_LABEL_PAINT,
  AREA_LINE_WIDTH_HOVER,
  DRAW_COLOR,
  DRAW_FILL_OPACITY,
  DRAW_LINE_WIDTH,
} from './mapStyles'

export interface AreasLayer {
  /**
   * Draw these areas under their names (`areaLabel`), leaving out the one at
   * `hidden` (the one being edited).
   */
  set: (areas: readonly GeoPolygon[], hidden: number | null, names: readonly string[]) => void
}

export function mountAreasLayer(
  map: maplibregl.Map,
  deps: { popups: Pick<MapPopups, 'register'>; controller: MapController },
): AreasLayer {
  map.addSource('areas', { type: 'geojson', data: areasData([], null) as FeatureCollection })
  addLayerAt(map, {
    id: 'areas-fill',
    type: 'fill',
    source: 'areas',
    filter: ['==', ['get', 'kind'], 'area'],
    paint: { 'fill-color': DRAW_COLOR, 'fill-opacity': DRAW_FILL_OPACITY },
  })
  addLayerAt(map, {
    id: 'areas-line',
    type: 'line',
    source: 'areas',
    filter: ['==', ['get', 'kind'], 'area'],
    paint: {
      'line-color': DRAW_COLOR,
      'line-width': ['case', ['boolean', ['feature-state', 'hover'], false], AREA_LINE_WIDTH_HOVER, DRAW_LINE_WIDTH],
    },
  })
  addLayerAt(map, {
    id: 'areas-label',
    type: 'symbol',
    source: 'areas',
    filter: ['==', ['get', 'kind'], 'label'],
    layout: { 'text-field': ['get', 'label'], ...AREA_LABEL_LAYOUT },
    paint: AREA_LABEL_PAINT,
  })

  // The area the pointer is over, by its number from 1, whose outline is lit.
  let lit: number | null = null
  const light = (n: number | null) => {
    if (n === lit) return
    if (lit !== null) map.setFeatureState({ source: 'areas', id: lit }, { hover: false })
    if (n !== null) map.setFeatureState({ source: 'areas', id: n }, { hover: true })
    lit = n
  }
  const numberOf = (feature: maplibregl.MapGeoJSONFeature): number | null => {
    const n = feature.properties?.n
    return typeof n === 'number' && n >= 1 ? n : null
  }
  deps.popups.register({
    target: 'area',
    // The label first, so a click on it names its own area even where it
    // stands over another one's edge.
    layers: ['areas-label', 'areas-line'],
    slopPx: AREA_EDGE_SLOP_PX,
    open: ({ feature }) => {
      const n = numberOf(feature)
      if (n === null) return false
      light(null)
      deps.controller.inputs.onEditArea(n - 1)
    },
    hover: (feature) => light(feature ? numberOf(feature) : null),
  })

  return {
    set(areas, hidden, names) {
      // A redraw can renumber the areas, so no outline stays lit across one.
      light(null)
      const source = map.getSource('areas') as maplibregl.GeoJSONSource | undefined
      source?.setData(areasData(areas, hidden, names) as FeatureCollection)
    },
  }
}
