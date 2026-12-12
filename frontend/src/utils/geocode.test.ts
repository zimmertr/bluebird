import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  orderByView,
  searchPlaces,
  searchView,
  parseCoordinates,
  boundsAround,
  boundsForPoints,
  placeFromNominatimRow,
  isPeakKind,
} from './geocode'
import { fakeResponse } from '../testSupport/fixtures'

describe('parseCoordinates', () => {
  it('parses "lat, lon"', () => {
    expect(parseCoordinates('36.57862, -118.29107')).toEqual({ lat: 36.57862, lon: -118.29107 })
  })

  it('parses a parenthesized pair', () => {
    expect(parseCoordinates('(36.57862, -118.29107)')).toEqual({ lat: 36.57862, lon: -118.29107 })
  })

  it('parses a space-separated pair', () => {
    expect(parseCoordinates('36.57862 -118.29107')).toEqual({ lat: 36.57862, lon: -118.29107 })
  })

  it('parses a comma with no space', () => {
    expect(parseCoordinates('36.57862,-118.29107')).toEqual({ lat: 36.57862, lon: -118.29107 })
  })

  it('parses integer coordinates', () => {
    expect(parseCoordinates('47, -120')).toEqual({ lat: 47, lon: -120 })
  })

  it('tolerates surrounding whitespace', () => {
    expect(parseCoordinates('  36.5, -118.2  ')).toEqual({ lat: 36.5, lon: -118.2 })
  })

  it('rejects place names', () => {
    expect(parseCoordinates('Mt Whitney')).toBeNull()
    expect(parseCoordinates('Mt Whitney, ca')).toBeNull()
  })

  it('rejects out-of-range latitude', () => {
    expect(parseCoordinates('91, 0')).toBeNull()
    expect(parseCoordinates('-90.1, 0')).toBeNull()
  })

  it('rejects out-of-range longitude', () => {
    expect(parseCoordinates('0, 181')).toBeNull()
    expect(parseCoordinates('0, -180.5')).toBeNull()
  })

  it('rejects a lone number and empty input', () => {
    expect(parseCoordinates('36.5')).toBeNull()
    expect(parseCoordinates('')).toBeNull()
  })
})

describe('boundsAround', () => {
  it('spans the requested diameter, centered, at the equator', () => {
    const [[w, s], [e, n]] = boundsAround({ lat: 0, lon: 0 }, 10)
    expect(n - s).toBeCloseTo(10 / 69.05, 5)
    expect(e - w).toBeCloseTo(10 / 69.17, 5)
    expect((w + e) / 2).toBeCloseTo(0, 8)
    expect((s + n) / 2).toBeCloseTo(0, 8)
  })

  it('widens the longitude span at high latitude', () => {
    const [[w], [e]] = boundsAround({ lat: 60, lon: 10 }, 10)
    // cos(60°) = 0.5 → the box must be ~2× wider in degrees than at the equator
    expect(e - w).toBeCloseTo(10 / 69.17 / 0.5, 5)
  })

  it('grows to a feature bbox larger than the minimum view', () => {
    const bounds = boundsAround({ lat: 0, lon: 0, bbox: [-1, -2, 1, 2] }, 10)
    expect(bounds).toEqual([
      [-1, -2],
      [1, 2],
    ])
  })

  it('ignores a bbox smaller than the minimum view', () => {
    const [[, s], [, n]] = boundsAround(
      { lat: 0, lon: 0, bbox: [-0.001, -0.001, 0.001, 0.001] },
      10,
    )
    expect(n - s).toBeCloseTo(10 / 69.05, 5)
  })
})

describe('boundsForPoints', () => {
  it('returns null for an empty list', () => {
    expect(boundsForPoints([], 10)).toBeNull()
  })

  it('spans the minimum diameter, centered, for a single point', () => {
    const [[w, s], [e, n]] = boundsForPoints([{ latitude: 0, longitude: 0 }], 10)!
    expect(n - s).toBeCloseTo(10 / 69.05, 5)
    expect(e - w).toBeCloseTo(10 / 69.17, 5)
    expect((w + e) / 2).toBeCloseTo(0, 8)
    expect((s + n) / 2).toBeCloseTo(0, 8)
  })

  it('envelopes spread points exactly, with no extra padding', () => {
    const bounds = boundsForPoints(
      [
        { latitude: 45, longitude: -122 },
        { latitude: 48, longitude: -120 },
        { latitude: 46, longitude: -121 },
      ],
      10,
    )
    expect(bounds).toEqual([
      [-122, 45],
      [-120, 48],
    ])
  })

  it('expands a tight cluster to the minimum diameter, keeping its center', () => {
    const [[w, s], [e, n]] = boundsForPoints(
      [
        { latitude: 46.85, longitude: -121.76 },
        { latitude: 46.852, longitude: -121.758 },
      ],
      10,
    )!
    expect(n - s).toBeCloseTo(10 / 69.05, 5)
    expect((s + n) / 2).toBeCloseTo(46.851, 6)
    expect((w + e) / 2).toBeCloseTo(-121.759, 6)
    // cos(46.85°) scaling → wider in degrees than the same box at the equator
    expect(e - w).toBeGreaterThan(10 / 69.17)
  })

  it('widens the longitude span at high latitude', () => {
    const [[w], [e]] = boundsForPoints([{ latitude: 60, longitude: 10 }], 10)!
    // cos(60°) = 0.5 → the box must be ~2× wider in degrees than at the equator
    expect(e - w).toBeCloseTo(10 / 69.17 / 0.5, 5)
  })

  it('pads only the axis below the minimum', () => {
    // A 3°-long east-west line at the equator: longitude already exceeds the
    // floor and must stay exact; degenerate latitude must grow to it.
    const [[w, s], [e, n]] = boundsForPoints(
      [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 3 },
      ],
      10,
    )!
    expect(w).toBe(0)
    expect(e).toBe(3)
    expect(n - s).toBeCloseTo(10 / 69.05, 5)
  })
})

describe('placeFromNominatimRow', () => {
  const row = {
    name: 'Mount Whitney',
    display_name: 'Mount Whitney, Inyo County, California, United States',
    type: 'peak',
    lat: '36.5785091',
    lon: '-118.2922585',
    boundingbox: ['36.4185091', '36.7385091', '-118.4522585', '-118.1322585'] as [
      string,
      string,
      string,
      string,
    ],
  }

  it('reorders the bbox from [S,N,W,E] to [W,S,E,N]', () => {
    expect(placeFromNominatimRow(row).bbox).toEqual([
      -118.4522585, 36.4185091, -118.1322585, 36.7385091,
    ])
  })

  it('parses coordinates and keeps the short name', () => {
    const place = placeFromNominatimRow(row)
    expect(place.label).toBe('Mount Whitney')
    expect(place.lat).toBeCloseTo(36.5785091)
    expect(place.lon).toBeCloseTo(-118.2922585)
    expect(place.kind).toBe('peak')
  })

  it('falls back to the first display_name segment when name is missing', () => {
    const place = placeFromNominatimRow({ ...row, name: undefined })
    expect(place.label).toBe('Mount Whitney')
  })

  it('humanizes underscored OSM types', () => {
    expect(placeFromNominatimRow({ ...row, type: 'nature_reserve' }).kind).toBe('nature reserve')
  })

  it('converts the extratags ele tag from meters to feet', () => {
    const place = placeFromNominatimRow({ ...row, extratags: { ele: '4421' } })
    expect(place.elevationFt).toBe(14505) // matches osm/query.py: round(m × 3.28084)
  })

  it('leaves elevation unset without extratags or with a non-numeric ele', () => {
    expect(placeFromNominatimRow(row).elevationFt).toBeUndefined()
    expect(placeFromNominatimRow({ ...row, extratags: null }).elevationFt).toBeUndefined()
    expect(
      placeFromNominatimRow({ ...row, extratags: { ele: '4421 m' } }).elevationFt,
    ).toBeUndefined()
  })

  it('builds osmId in the backend osm_id format', () => {
    const place = placeFromNominatimRow({ ...row, osm_type: 'node', osm_id: 944865772 })
    expect(place.osmId).toBe('node/944865772')
  })

  it('leaves osmId unset when the Nominatim row has no OSM ref', () => {
    expect(placeFromNominatimRow(row).osmId).toBeUndefined()
    expect(placeFromNominatimRow({ ...row, osm_type: 'node' }).osmId).toBeUndefined()
  })
})

describe('isPeakKind', () => {
  it('treats peaks and volcanos as peaks, everything else not', () => {
    expect(isPeakKind('peak')).toBe(true)
    expect(isPeakKind('volcano')).toBe(true)
    expect(isPeakKind('city')).toBe(false)
    expect(isPeakKind('lake')).toBe(false)
    expect(isPeakKind('coordinates')).toBe(false) // SearchBox's local parse
    expect(isPeakKind('')).toBe(false)
  })
})

// The Type column made this visible: Nominatim types a town as the OSM tag on
// its boundary relation, so Issaquah arrived as "Administrative".
describe('what a searched place is called', () => {
  const row = (over: Record<string, unknown>) =>
    placeFromNominatimRow({
      name: 'X',
      display_name: 'X, Somewhere',
      lat: '47.5',
      lon: '-122.0',
      ...over,
    } as Parameters<typeof placeFromNominatimRow>[0])

  it('prefers the place kind over the bureaucratic one', () => {
    expect(row({ type: 'administrative', addresstype: 'city' }).kind).toBe('city')
    expect(row({ type: 'boundary', addresstype: 'town' }).kind).toBe('town')
  })

  // OSM's bare `yes` (as in `building=yes`) names no kind, so the place
  // kind stands in for it the way it does for a boundary.
  it('prefers the place kind over a bare yes', () => {
    expect(row({ type: 'yes', addresstype: 'building' }).kind).toBe('building')
  })

  it('leaves a real feature type alone', () => {
    expect(row({ type: 'peak', addresstype: 'peak' }).kind).toBe('peak')
    expect(row({ type: 'water', addresstype: 'water' }).kind).toBe('water')
  })

  it('keeps the raw type when there is nothing better to fall back to', () => {
    expect(row({ type: 'administrative' }).kind).toBe('administrative')
  })

  it('still humanizes underscores', () => {
    expect(row({ type: 'nature_reserve' }).kind).toBe('nature reserve')
  })
})

// A search prefers the map's view (PR 1048): the pod forwards it to
// Nominatim, and the browser puts the places inside it first.
describe('searching from the map', () => {
  const WASHINGTON = [-124.8, 45.5, -116.9, 49] as const
  const at = (label: string, lat: number, lon: number) => ({ label, lat, lon })

  it('sends a view the pod can read, and none it cannot', () => {
    expect(searchView([-122, 47, -121, 48])).toEqual([-122, 47, -121, 48])
    // A view panned a world over comes back onto the globe.
    expect(searchView([238, 47, 239, 48])).toEqual([-122, 47, -121, 48])
    // Over the antimeridian, or the whole world: nothing to prefer.
    expect(searchView([175, -20, 185, -10])).toBeNull()
    expect(searchView([-300, -80, 300, 80])).toBeNull()
  })

  it('puts the places in view first, the nearest its centre leading, and keeps the rest in order', () => {
    const ordered = orderByView(
      [at('Sugarloaf, New York', 41.3, -74.3), at('Sugarloaf, far edge', 48.9, -117), at('Sugarloaf, Arizona', 33.6, -111.6), at('Sugarloaf, central', 47.3, -120.8)],
      WASHINGTON,
    )
    expect(ordered.map((p) => p.label)).toEqual([
      'Sugarloaf, central',
      'Sugarloaf, far edge',
      'Sugarloaf, New York',
      'Sugarloaf, Arizona',
    ])
    expect(orderByView([at('a', 1, 1)], null)).toEqual([at('a', 1, 1)])
  })

  describe('the request', () => {
    afterEach(() => vi.unstubAllGlobals())

    it('carries the view as the route\'s bbox, and no bbox without one', async () => {
      const fetched = vi.fn<(url: string) => Promise<Response>>(async () => fakeResponse([]))
      vi.stubGlobal('fetch', fetched)
      await searchPlaces('Sugarloaf', undefined, 10, WASHINGTON)
      expect(String(fetched.mock.calls[0][0])).toContain('&bbox=-124.8000,45.5000,-116.9000,49.0000')
      await searchPlaces('Sugarloaf')
      expect(String(fetched.mock.calls[1][0])).not.toContain('bbox')
    })
  })
})
