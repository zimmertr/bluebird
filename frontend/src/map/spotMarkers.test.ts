import { describe, expect, it } from 'vitest'
import { stubMap } from '../testSupport/stubMap'
import { MARKER_HALO_PAINT, MARKER_PAINT, PENDING_COLOR } from './mapStyles'
import { mountSpotMarkers } from './spotMarkers'

describe('mountSpotMarkers', () => {
  // The dot a destination wears before a run, ring and all, so the marker a
  // spot's card stands on is the one it becomes when added (record 0358).
  it('draws a pending dot and its dark ring, empty until told', () => {
    const stub = stubMap()
    mountSpotMarkers(stub.map)
    expect(stub.stack).toEqual(['spot-markers-halo', 'spot-markers-circles'])
    expect(stub.paint['spot-markers-halo']).toEqual(MARKER_HALO_PAINT)
    expect(stub.paint['spot-markers-circles']).toEqual({ ...MARKER_PAINT, 'circle-color': PENDING_COLOR })
    expect(stub.calls).toContainEqual([
      'addSource',
      'spot-markers',
      { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    ])
  })

  it('stands a point for each spot it is handed, and none once they go', () => {
    const stub = stubMap()
    const spots = mountSpotMarkers(stub.map)
    spots.set([
      { lat: 48.79012, lon: -121.83211 },
      { lat: 47.5, lon: -120.9 },
    ])
    expect(stub.sources['spot-markers'].data).toEqual({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [-121.83211, 48.79012] }, properties: {} },
        { type: 'Feature', geometry: { type: 'Point', coordinates: [-120.9, 47.5] }, properties: {} },
      ],
    })
    spots.set([])
    expect(stub.sources['spot-markers'].data).toEqual({ type: 'FeatureCollection', features: [] })
  })
})
