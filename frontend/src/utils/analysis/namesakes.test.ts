import { describe, expect, it } from 'vitest'
import type { DiscoveredDestination } from '../../types'
import { discovered } from '../../testSupport/fixtures'
import { geoKey } from '../points'
import { MERGE_RADIUS_M, claimNamesakes, distanceM } from './namesakes'

// One degree of latitude on the pod's sphere, so an offset reads in metres.
const M_PER_DEG = (2 * Math.PI * 6_371_000) / 360
const north = (lat: number, metres: number) => lat + metres / M_PER_DEG

// A list's point for a summit, and rows an area found around it. The
// distances are test values, not a measurement of any real pair of points.
const LAT = 46.851731
const LON = -121.760395
const listed = (over: Partial<DiscoveredDestination> = {}) =>
  discovered({ name: 'Mount Rainier', type: 'peak', latitude: LAT, longitude: LON, elevation_ft: null, osm_id: null, ...over })
const pasted = (over: Partial<DiscoveredDestination> = {}) => listed({ type: 'custom', ...over })
const found = (metres: number, over: Partial<DiscoveredDestination> = {}) =>
  discovered({ name: 'Mount Rainier', type: 'peak', latitude: north(LAT, metres), longitude: LON, elevation_ft: 14411, osm_id: 'node/9', ...over })
const mine = (...rows: DiscoveredDestination[]) => new Set(rows.map((r) => geoKey(r.latitude, r.longitude)))
const OTHER = discovered({ name: 'Little Tahoma', latitude: 46.85, longitude: -121.71, osm_id: 'node/2' })

describe('distanceM', () => {
  it('reads a degree of latitude as the pod does, on a 6,371 km sphere', () => {
    expect(distanceM(46, -121, 47, -121)).toBeCloseTo(111_194.93, 1)
    expect(distanceM(LAT, LON, north(LAT, 128), LON)).toBeCloseTo(128, 3)
    expect(distanceM(LAT, LON, LAT, LON)).toBe(0)
  })
})

describe('claimNamesakes', () => {
  // The decision (record 0496): a list's Mount Rainier and an area's Mount
  // Rainier are one row, the reader's.
  it("makes a list's peak and an area's peak of one name 128 m apart one row, the reader's", () => {
    const reader = listed()
    const twin = found(128)
    const { candidates, claims } = claimNamesakes([OTHER, twin, reader], mine(reader))
    // The reader's row stands at its own coordinate and in its own place, and
    // takes what the found row knew that it did not.
    expect(candidates).toEqual([OTHER, { ...reader, elevation_ft: 14411, osm_id: 'node/9' }])
    expect(claims).toEqual([{ reader: candidates[1], found: twin }])
  })

  it('keeps the two apart at 400 m, past the radius', () => {
    const reader = listed()
    const far = found(400)
    const out = claimNamesakes([far, reader], mine(reader))
    expect(out.candidates).toEqual([far, reader])
    expect(out.claims).toEqual([])
  })

  it('reaches as far as the radius and no farther', () => {
    const reader = listed()
    expect(claimNamesakes([found(MERGE_RADIUS_M - 0.5), reader], mine(reader)).claims).toHaveLength(1)
    expect(claimNamesakes([found(MERGE_RADIUS_M + 0.5), reader], mine(reader)).claims).toHaveLength(0)
  })

  it('needs the same name, to the letter', () => {
    const reader = listed()
    const out = claimNamesakes([found(50, { name: 'Mt. Rainier' }), reader], mine(reader))
    expect(out.candidates).toHaveLength(2)
  })

  // A crag named for the peak it stands on is its own place (record 0159).
  it("leaves a crag of the same name beside a list's peak, which merges with its own kind alone", () => {
    const reader = listed()
    const crag = found(60, { type: 'crag', osm_id: 'way/4' })
    const out = claimNamesakes([crag, reader], mine(reader))
    expect(out.candidates).toEqual([crag, reader])
  })

  it('gives a pasted row beside that crag alone the crag for its kind', () => {
    const reader = pasted()
    const crag = found(60, { type: 'crag', osm_id: 'way/4', elevation_ft: null })
    const out = claimNamesakes([crag, reader], mine(reader))
    expect(out.candidates).toEqual([{ ...reader, type: 'crag', osm_id: 'way/4' }])
  })

  it('gives a pasted row beside two found rows of its name the nearer, and leaves the other', () => {
    const reader = pasted()
    const crag = found(200, { type: 'crag', osm_id: 'way/4' })
    const peak = found(90)
    const out = claimNamesakes([crag, peak, reader], mine(reader))
    expect(out.candidates).toEqual([crag, { ...reader, type: 'peak', elevation_ft: 14411, osm_id: 'node/9' }])
    expect(out.claims.map((c) => c.found)).toEqual([peak])
  })

  it("keeps the reader's own elevation and OSM id where it has them", () => {
    const reader = listed({ elevation_ft: 14410, osm_id: 'node/77' })
    const out = claimNamesakes([found(128), reader], mine(reader))
    expect(out.candidates).toEqual([reader])
  })

  // The pod never merges a summit by a name the app made up for it, and two
  // unnamed summits of one height are two summits.
  it('never merges a summit named for its height, as the pod never does', () => {
    const picked = discovered({ name: 'Peak 5961', latitude: LAT, longitude: LON, elevation_ft: 5961, osm_id: 'node/5' })
    const unnamed = discovered({ name: 'Peak 5961', latitude: north(LAT, 80), longitude: LON, elevation_ft: 5961, osm_id: 'node/6' })
    const typed = { ...picked, type: 'custom' }
    expect(claimNamesakes([unnamed, picked], mine(picked)).candidates).toEqual([unnamed, picked])
    expect(claimNamesakes([unnamed, typed], mine(typed)).candidates).toEqual([unnamed, typed])
  })

  it('lets one found row be claimed once, by the first of the reader\'s rows to reach it', () => {
    const first = listed()
    const second = pasted({ latitude: north(LAT, 30) })
    const twin = found(128)
    const out = claimNamesakes([twin, first, second], mine(first, second))
    expect(out.candidates.map((c) => [c.type, c.osm_id])).toEqual([
      ['peak', 'node/9'],
      ['custom', null],
    ])
  })

  it('leaves a field with no row of the reader\'s, or none found, as it came', () => {
    const twin = found(128)
    expect(claimNamesakes([OTHER, twin], new Set())).toEqual({ candidates: [OTHER, twin], claims: [] })
    const reader = listed()
    expect(claimNamesakes([reader], mine(reader))).toEqual({ candidates: [reader], claims: [] })
  })

  // A field already through here has no twin left to claim, so a retry that
  // forecasts a held field changes nothing (record 0204).
  it('changes nothing the second time', () => {
    const reader = listed()
    const once = claimNamesakes([OTHER, found(128), reader], mine(reader))
    const twice = claimNamesakes(once.candidates, mine(reader))
    expect(twice.candidates).toEqual(once.candidates)
    expect(twice.claims).toEqual([])
  })
})
