import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Polygon } from 'geojson'
import { avalancheZone, fakeResponse } from '../testSupport/fixtures'
import {
  AVALANCHE_DATA_UNAVAILABLE,
  type AvalancheZones,
  DANGER_LEVELS,
  askAgainInMs,
  avalancheCellText,
  fetchAvalanche,
  forecastLinkLabel,
  levelAt,
  levelForWindow,
  paintedZones,
  zoneAt,
} from './avalanche'

const HOUR = 60 * 60 * 1000
const FROM = avalancheZone().valid_from!
const UNTIL = avalancheZone().valid_until!

const box = (west: number): Polygon => ({
  type: 'Polygon',
  coordinates: [[[west, 47], [west + 1, 47], [west + 1, 48], [west, 48], [west, 47]]],
})
const zones = (...features: AvalancheZones['features']): AvalancheZones => ({ type: 'FeatureCollection', features })
const zone = (west: number, over = {}): AvalancheZones['features'][number] => ({
  type: 'Feature',
  geometry: box(west),
  properties: avalancheZone(over),
})

afterEach(() => vi.unstubAllGlobals())

describe('levelAt', () => {
  // The National Avalanche Center asks that a rating come down when it ends.
  it('answers the level from its start to its end, and nothing outside them', () => {
    expect(levelAt(avalancheZone(), FROM)).toBe(3)
    expect(levelAt(avalancheZone(), UNTIL - 1)).toBe(3)
    expect(levelAt(avalancheZone(), UNTIL)).toBeNull()
    expect(levelAt(avalancheZone(), FROM - 1)).toBeNull()
    expect(levelAt(avalancheZone({ valid_from: null }), FROM - HOUR)).toBe(3)
  })

  it('never reads a missing rating, or one with no end, as a level', () => {
    for (const danger_level of [null, -1, 0, 2.5, 6]) expect(levelAt(avalancheZone({ danger_level }), FROM)).toBeNull()
    expect(levelAt(avalancheZone({ valid_until: null }), FROM)).toBeNull()
  })
})

describe('paintedZones', () => {
  it('writes the level shown now on each zone, 0 for none, and nothing else', () => {
    const held = zones(zone(-122), zone(-121, { danger_level: null }), zone(-120, { danger_level: 5 }))
    expect(paintedZones(held, FROM).features.map((f) => f.properties)).toEqual([{ level: 3 }, { level: 0 }, { level: 5 }])
    expect(paintedZones(held, UNTIL).features.map((f) => f.properties)).toEqual([{ level: 0 }, { level: 0 }, { level: 0 }])
  })
})

describe('zoneAt', () => {
  it('finds the zone around a point, in any part of it', () => {
    const split: AvalancheZones['features'][number] = {
      type: 'Feature',
      geometry: { type: 'MultiPolygon', coordinates: [box(-118).coordinates, box(-115).coordinates] },
      properties: avalancheZone({ zone: 'Split' }),
    }
    const held = zones(zone(-122, { zone: 'West' }), split)
    expect(zoneAt(held, 47.5, -121.5)?.properties.zone).toBe('West')
    expect(zoneAt(held, 47.5, -114.5)?.properties.zone).toBe('Split')
    expect(zoneAt(held, 46, -121.5)).toBeNull()
  })
})

describe('askAgainInMs', () => {
  it('waits for the next rating to end, and half an hour for one that already has', () => {
    const now = UNTIL - 2 * HOUR
    expect(askAgainInMs([avalancheZone(), avalancheZone({ valid_until: UNTIL + HOUR })], now)).toBe(2 * HOUR)
    expect(askAgainInMs([avalancheZone()], UNTIL)).toBe(HOUR / 2)
  })

  it('waits for nothing where no zone carries an end, and never past a day', () => {
    expect(askAgainInMs([avalancheZone({ valid_until: null })], FROM)).toBeNull()
    expect(askAgainInMs([], FROM)).toBeNull()
    // A timer past 24.8 days fires at once, which would ask in a loop.
    expect(askAgainInMs([avalancheZone({ valid_until: FROM + 400 * 24 * HOUR })], FROM)).toBe(24 * HOUR)
  })
})

describe('levelForWindow', () => {
  const now = FROM + HOUR
  it('answers where the rating covers some of the window, and not past it', () => {
    expect(levelForWindow(avalancheZone(), { startMs: UNTIL - HOUR, endMs: UNTIL + 48 * HOUR }, now)).toBe(3)
    expect(levelForWindow(avalancheZone(), { startMs: UNTIL, endMs: UNTIL + HOUR }, now)).toBeNull()
    expect(levelForWindow(avalancheZone(), { startMs: FROM - 48 * HOUR, endMs: FROM - HOUR }, now)).toBeNull()
  })

  it('answers nothing once the rating has ended, or with no report', () => {
    expect(levelForWindow(avalancheZone(), { startMs: FROM, endMs: UNTIL }, UNTIL)).toBeNull()
    expect(levelForWindow(avalancheZone(), null, now)).toBeNull()
  })
})

describe('the words', () => {
  it('marks a level from Considerable up, and tells no rating from no zone', () => {
    expect(DANGER_LEVELS.map((level) => avalancheCellText({ level }))).toEqual([
      'Low',
      'Moderate',
      '⚠️ Considerable',
      '⚠️ High',
      '⚠️ Extreme',
    ])
    expect(avalancheCellText({ level: null })).toBe('No rating')
    expect(avalancheCellText({ level: null, outsideWindow: true })).toBe('N/A')
    expect(avalancheCellText(undefined)).toBe('No coverage')
    // A failed check knows nothing about where the centers are.
    expect(avalancheCellText(undefined, true)).toBe('N/A')
  })

  it('names the center and the zone a link opens, as far as they are known', () => {
    expect(forecastLinkLabel(avalancheZone())).toBe(
      'Open the avalanche forecast from Northwest Avalanche Center, Stevens Pass',
    )
    expect(forecastLinkLabel({ center: null, zone: null })).toBe('Open the avalanche forecast')
  })
})

describe('fetchAvalanche', () => {
  it('asks the pod once for every zone, and says what failed in the layer\'s own sentence', async () => {
    const body = zones(zone(-122))
    const fetchMock = vi.fn(() => Promise.resolve(fakeResponse(body)))
    vi.stubGlobal('fetch', fetchMock)
    expect(await fetchAvalanche(new AbortController().signal)).toEqual(body)
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe('/api/avalanche')
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(fakeResponse({}, 503))))
    await expect(fetchAvalanche(new AbortController().signal)).rejects.toThrow(AVALANCHE_DATA_UNAVAILABLE)
  })
})
