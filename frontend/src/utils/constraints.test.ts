import { describe, expect, it } from 'vitest'
import { AnalyzeRequest, DestinationResult } from '../types'
import {
  Constraints,
  FAMILY_BOUNDS,
  NO_CONSTRAINTS,
  constraintFields,
  constraintsFromRequest,
  filterConstraints,
  hasConstraints,
  invertedFamilies,
} from './constraints'
import { RANKED_FAMILIES } from '../metrics'
import { resultRow } from '../testSupport/fixtures'

// A request with no bounds on it, which the round trips below fill in.
const REQUEST: AnalyzeRequest = {
  destination_types: [],
  forecast_model: 'ecmwf_ifs025',
  start_datetime: '2026-07-21T00:00:00Z',
  end_datetime: '2026-07-21T02:00:00Z',
  limit: 2,
  sort_by: 'precip_total_in',
  sort_desc: false,
}

// ── filterConstraints: the port of _filter_constraints ─────────────────────

function bounded(over: Partial<Constraints>): Constraints {
  return { ...NO_CONSTRAINTS, ...over }
}

function boundRow(name: string, over: Partial<DestinationResult>): DestinationResult {
  return resultRow({ name, latitude: 1, longitude: 2, ...over })
}

describe('filterConstraints', () => {
  it('returns the rows untouched when nothing is bounded', () => {
    const rows = [boundRow('a', {}), boundRow('b', {})]
    expect(filterConstraints(rows, NO_CONSTRAINTS)).toBe(rows)
  })

  it('bounds precipitation on the window total, in both directions', () => {
    const rows = [
      boundRow('dry', { precip_total_in: 0 }),
      boundRow('damp', { precip_total_in: 0.1 }),
      boundRow('wet', { precip_total_in: 1 }),
    ]
    expect(
      filterConstraints(rows, bounded({ maxPrecipTotalIn: 0.5 })).map((r) => r.name),
    ).toEqual(['dry', 'damp'])
    expect(
      filterConstraints(rows, bounded({ minPrecipTotalIn: 0.05 })).map((r) => r.name),
    ).toEqual(['damp', 'wet'])
  })

  it('reads the hottest hour for a ceiling, not the average', () => {
    // The whole point of the bound. Both rows average 60°F; only one of them
    // is somewhere you would actually go under an 80°F ceiling.
    const rows = [
      boundRow('mild', { temp_min_f: 50, temp_max_f: 70, temp_avg_f: 60 }),
      boundRow('spiky', { temp_min_f: 40, temp_max_f: 95, temp_avg_f: 60 }),
    ]
    expect(filterConstraints(rows, bounded({ maxTempF: 80 })).map((r) => r.name)).toEqual([
      'mild',
    ])
  })

  it('reads the coldest hour for a floor', () => {
    const rows = [
      boundRow('mild', { temp_min_f: 50, temp_max_f: 70 }),
      boundRow('frosty', { temp_min_f: 15, temp_max_f: 80 }),
    ]
    expect(filterConstraints(rows, bounded({ minTempF: 20 })).map((r) => r.name)).toEqual([
      'mild',
    ])
  })

  it('reads the calmest hour for a wind floor', () => {
    // Both rows average 6 mph; only one of them blows at least 5 mph all window.
    const rows = [
      boundRow('steady', { wind_min_mph: 5, wind_max_mph: 8, wind_avg_mph: 6 }),
      boundRow('lulls', { wind_min_mph: 1, wind_max_mph: 12, wind_avg_mph: 6 }),
    ]
    expect(filterConstraints(rows, bounded({ minWindMph: 5 })).map((r) => r.name)).toEqual([
      'steady',
    ])
  })

  it('reads the windiest hour for a wind ceiling', () => {
    const rows = [
      boundRow('calm', { wind_min_mph: 2, wind_max_mph: 12, wind_avg_mph: 6 }),
      boundRow('windy', { wind_min_mph: 1, wind_max_mph: 45, wind_avg_mph: 6 }),
    ]
    expect(filterConstraints(rows, bounded({ maxWindMph: 20 })).map((r) => r.name)).toEqual([
      'calm',
    ])
  })

  // Both ends read the window total, as precipitation's do: snowfall has no
  // minimum aggregate worth reading, and a floor is the powder a skier wants
  // where a ceiling is the snow a hiker wants to miss (#678).
  it('bounds snowfall on the window total at both ends', () => {
    const rows = [
      boundRow('dry', { snowfall_total_in: 0, snowfall_max_in_hr: 0 }),
      boundRow('dump', { snowfall_total_in: 14, snowfall_max_in_hr: 2.1 }),
    ]
    expect(filterConstraints(rows, bounded({ minSnowfallTotalIn: 6 })).map((r) => r.name)).toEqual([
      'dump',
    ])
    expect(filterConstraints(rows, bounded({ maxSnowfallTotalIn: 6 })).map((r) => r.name)).toEqual([
      'dry',
    ])
  })

  // A model that left the window's hours blank answers no total, and the
  // absence says nothing about the snow, so the row passes either bound.
  it('passes a row with no snowfall through either bound', () => {
    const rows = [boundRow('blank', { snowfall_total_in: null }), boundRow('dump', { snowfall_total_in: 14 })]
    expect(filterConstraints(rows, bounded({ minSnowfallTotalIn: 6 })).map((r) => r.name)).toEqual([
      'blank',
      'dump',
    ])
    expect(filterConstraints(rows, bounded({ maxSnowfallTotalIn: 6 })).map((r) => r.name)).toEqual([
      'blank',
    ])
  })

  it('bounds air quality on its worst hour', () => {
    const rows = [
      boundRow('clean', { aqi_avg: 20, aqi_max: 30 }),
      boundRow('smoky', { aqi_avg: 60, aqi_max: 140 }),
    ]
    expect(filterConstraints(rows, bounded({ maxAqi: 100 })).map((r) => r.name)).toEqual([
      'clean',
    ])
    expect(filterConstraints(rows, bounded({ minAqi: 100 })).map((r) => r.name)).toEqual([
      'smoky',
    ])
  })

  // Neither end of this family is the bad one, so the bound is read straight:
  // the floor asks that the level never dropped below the value, the ceiling
  // that it never rose above it.
  it('bounds the freezing level on the window low and the window high', () => {
    const rows = [
      boundRow('high', { freeze_min_ft: 9000, freeze_max_ft: 11000 }),
      boundRow('low', { freeze_min_ft: 2000, freeze_max_ft: 4000 }),
    ]
    expect(filterConstraints(rows, bounded({ minFreezeFt: 8000 })).map((r) => r.name)).toEqual([
      'high',
    ])
    expect(filterConstraints(rows, bounded({ maxFreezeFt: 5000 })).map((r) => r.name)).toEqual([
      'low',
    ])
  })

  it('lets a null freezing level through either bound', () => {
    // Five of the eight models publish none at all, so dropping these rows
    // would empty the table outright for anyone who set the bound under one
    // of them — a statement about the model, never about the weather.
    const rows = [
      boundRow('unknown', { freeze_min_ft: null, freeze_max_ft: null }),
      boundRow('low', { freeze_min_ft: 2000, freeze_max_ft: 4000 }),
    ]
    expect(filterConstraints(rows, bounded({ minFreezeFt: 8000 })).map((r) => r.name)).toEqual([
      'unknown',
    ])
    expect(filterConstraints(rows, bounded({ maxFreezeFt: 5000 })).map((r) => r.name)).toEqual([
      'unknown',
      'low',
    ])
  })

  it('lets a null air quality through either bound', () => {
    // Past the ~5-day horizon there is no air quality at all, and an absent
    // number is not evidence of bad air. Dropping these rows would empty a
    // long-window analysis the moment a ceiling was set.
    const rows = [
      boundRow('unknown', { aqi_avg: null, aqi_max: null }),
      boundRow('smoky', { aqi_avg: 60, aqi_max: 140 }),
    ]
    expect(filterConstraints(rows, bounded({ maxAqi: 100 })).map((r) => r.name)).toEqual([
      'unknown',
    ])
    expect(filterConstraints(rows, bounded({ minAqi: 100 })).map((r) => r.name)).toEqual([
      'unknown',
      'smoky',
    ])
  })

  it('combines every bound as an AND', () => {
    const rows = [
      boundRow('keeper', { precip_total_in: 0, temp_max_f: 70, wind_max_mph: 10, aqi_max: 40 }),
      boundRow('wet', { precip_total_in: 2, temp_max_f: 70, wind_max_mph: 10, aqi_max: 40 }),
      boundRow('hot', { precip_total_in: 0, temp_max_f: 99, wind_max_mph: 10, aqi_max: 40 }),
      boundRow('windy', { precip_total_in: 0, temp_max_f: 70, wind_max_mph: 50, aqi_max: 40 }),
      boundRow('smoky', { precip_total_in: 0, temp_max_f: 70, wind_max_mph: 10, aqi_max: 180 }),
    ]
    const kept = filterConstraints(
      rows,
      bounded({ maxPrecipTotalIn: 0.5, maxTempF: 80, maxWindMph: 20, maxAqi: 100 }),
    )
    expect(kept.map((r) => r.name)).toEqual(['keeper'])
  })

  it('keeps nothing when a range is inverted', () => {
    // The panel applies bounds live, so a pair inverted mid-edit keeps nothing
    // rather than raising. The API refuses the same pair at the door (#563).
    const rows = [boundRow('a', { temp_min_f: 50, temp_max_f: 70 })]
    expect(filterConstraints(rows, bounded({ minTempF: 90, maxTempF: 10 }))).toEqual([])
  })
})

describe('constraint round trips', () => {
  it('carries every forecast bound out to the wire fields and back, and the score\'s and the elevation\'s nowhere', () => {
    // Every key, each with its own value, so a dropped mapping or a min and a
    // max swapped on the way out cannot come back looking right. The score's
    // two are the browser's alone (PR 1048): the API returns no score. The
    // elevation's two are as well (#1095), though the API has fields for them:
    // sent, they would choose what is fetched.
    const c = Object.fromEntries(Object.keys(NO_CONSTRAINTS).map((k, i) => [k, i + 1])) as unknown as Constraints
    expect(constraintsFromRequest({ ...REQUEST, ...constraintFields(c) })).toEqual({
      ...c,
      minScore: null,
      maxScore: null,
      minElevationFt: null,
      maxElevationFt: null,
    })
    expect(Object.keys(constraintFields(c)).some((k) => /score|elevation/.test(k))).toBe(false)
  })

  it('reads an unbounded request as no bounds at all', () => {
    expect(constraintsFromRequest(REQUEST)).toEqual(NO_CONSTRAINTS)
    expect(hasConstraints(NO_CONSTRAINTS)).toBe(false)
    expect(hasConstraints(bounded({ maxAqi: 100 }))).toBe(true)
  })
})

// The cloud bounds read the window's extremes like the wind's, and a row the
// report never fetched clouds for carries nulls, which pass (#117, #670).
describe('filterConstraints on the cloud bounds', () => {
  const low = resultRow({ name: 'Low', cloud_deck_min_ft: 3000, cloud_deck_max_ft: 9000 })
  const high = resultRow({ name: 'High', cloud_deck_min_ft: 8000, cloud_deck_max_ft: 30066 })
  const none = resultRow({ name: 'None' })
  const names = (rows: readonly DestinationResult[]) => rows.map((r) => r.name)

  it('keeps a deck floor to the rows whose lowest deck clears it', () => {
    expect(names(filterConstraints([low, high, none], { ...NO_CONSTRAINTS, minCloudDeckFt: 6000 }))).toEqual(['High', 'None'])
  })

  it('keeps a deck ceiling to the rows whose highest deck stays under it', () => {
    expect(names(filterConstraints([low, high, none], { ...NO_CONSTRAINTS, maxCloudDeckFt: 10000 }))).toEqual(['Low', 'None'])
  })
})

// #803, W7: a floor above its ceiling admits no row, which the gate holds and
// the Metrics table marks.
describe('invertedFamilies', () => {
  it('names each metric whose floor is above its ceiling', () => {
    expect(invertedFamilies(NO_CONSTRAINTS)).toEqual([])
    expect(invertedFamilies({ ...NO_CONSTRAINTS, minTempF: 50, maxTempF: 20 })).toEqual(['temp'])
    expect(
      invertedFamilies({ ...NO_CONSTRAINTS, minWindMph: 30, maxWindMph: 10, minAqi: 80, maxAqi: 40 }).sort(),
    ).toEqual(['aqi', 'wind'])
  })

  it('reads equal ends and a single end as no contradiction', () => {
    expect(invertedFamilies({ ...NO_CONSTRAINTS, minTempF: 20, maxTempF: 20 })).toEqual([])
    expect(invertedFamilies({ ...NO_CONSTRAINTS, minTempF: 50 })).toEqual([])
  })

  // One table for the row and the check, covering every bound exactly once.
  it('pairs every ranked metric, the score and the elevation with two bounds, each used once', () => {
    expect(Object.keys(FAMILY_BOUNDS).sort()).toEqual([...RANKED_FAMILIES, 'score', 'elevation'].sort())
    const keys = Object.values(FAMILY_BOUNDS).flat()
    expect(new Set(keys).size).toBe(keys.length)
    expect([...keys].sort()).toEqual(Object.keys(NO_CONSTRAINTS).sort())
  })
})

// The score's bounds (PR 1048): one number for the window, so both ends read
// it, and a row with no score passes as every null does.
describe('filterConstraints on the score', () => {
  const low = resultRow({ name: 'Low', score: 40 })
  const high = resultRow({ name: 'High', score: 85 })
  const none = resultRow({ name: 'None', score: null })
  const names = (rows: readonly DestinationResult[]) => rows.map((r) => r.name)

  it('keeps a floor to the rows scoring at least it, and a ceiling to those under it', () => {
    expect(names(filterConstraints([low, high, none], { ...NO_CONSTRAINTS, minScore: 60 }))).toEqual(['High', 'None'])
    expect(names(filterConstraints([low, high, none], { ...NO_CONSTRAINTS, maxScore: 60 }))).toEqual(['Low', 'None'])
  })

  it('reads a floor over its ceiling as a contradiction', () => {
    expect(invertedFamilies({ ...NO_CONSTRAINTS, minScore: 80, maxScore: 50 })).toEqual(['score'])
  })
})

// The elevation's bounds (#1095) read the height the table shows, so the
// estimate under a dagger is tested and only a row showing none passes.
describe('filterConstraints on the elevation', () => {
  const low = resultRow({ name: 'Low', elevation_ft: 5000 })
  const high = resultRow({ name: 'High', elevation_ft: 9000 })
  const estimate = resultRow({ name: 'Estimate', elevation_ft: null, terrain_ft: 6200 })
  const none = resultRow({ name: 'None', elevation_ft: null, terrain_ft: null })
  const rows = [low, high, estimate, none]
  const kept = (c: Partial<Constraints>) => filterConstraints(rows, bounded(c)).map((r) => r.name)

  it('keeps a floor to the rows at least that high, and a ceiling to those at most', () => {
    expect(kept({ minElevationFt: 8000 })).toEqual(['High', 'None'])
    expect(kept({ maxElevationFt: 8000 })).toEqual(['Low', 'Estimate', 'None'])
    expect(kept({ minElevationFt: 5000, maxElevationFt: 9000 })).toEqual(['Low', 'High', 'Estimate', 'None'])
  })

  it('reads a recorded elevation over the estimate', () => {
    const both = resultRow({ name: 'Both', elevation_ft: 9000, terrain_ft: 6200 })
    expect(filterConstraints([both], bounded({ minElevationFt: 8000 }))).toEqual([both])
  })

  it('reads a floor over its ceiling as a contradiction', () => {
    expect(invertedFamilies(bounded({ minElevationFt: 9000, maxElevationFt: 5000 }))).toEqual(['elevation'])
  })
})
