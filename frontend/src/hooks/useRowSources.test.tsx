import { beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { type RowSourcesInputs, useRowSources } from './useRowSources'
import { areaFindsKey, forgetAreaFinds, recordAreaFinds } from '../utils/areaFinds'
import type { ListedRow } from '../utils/customList'
import { geoKey } from '../utils/points'
import { place } from '../testSupport/fixtures'

const RING = { coordinates: [[[-121.9, 47.4], [-121.7, 47.4], [-121.7, 47.55], [-121.9, 47.4]]] }
const SI = { latitude: 47.488, longitude: -121.723 }
const ROWS: ListedRow[] = [{ name: 'Mount Adams', latitude: 46.2024, longitude: -121.4909 }]
const PLACES = [place()]
const AREAS = [RING]
const NAMES = ['']
const PEAKS = ['peak']
const LAKES = ['lake']

function inputs(over: Partial<RowSourcesInputs> = {}): RowSourcesInputs {
  return {
    csvRows: ROWS,
    places: PLACES,
    areas: AREAS,
    areaNames: NAMES,
    destinationTypes: PEAKS,
    includeUnnamedPeaks: false,
    analyzedTypesKey: null,
    ...over,
  }
}

beforeEach(() => forgetAreaFinds())

describe('useRowSources', () => {
  // The memoized table takes the map as a prop, so a render that changes
  // nothing must hand back the same one.
  it('holds one map until an input changes', () => {
    const { result, rerender } = renderHook((p: RowSourcesInputs) => useRowSources(p), { initialProps: inputs() })
    const first = result.current
    expect(first.get(geoKey(46.2024, -121.4909))).toEqual(['Coordinates'])
    rerender(inputs())
    expect(result.current).toBe(first)
    rerender(inputs({ places: [] }))
    expect(result.current).not.toBe(first)
  })

  it("adds an area to a row's sources the moment the area's search answers", () => {
    const { result } = renderHook(() => useRowSources(inputs()))
    const key = geoKey(SI.latitude, SI.longitude)
    expect(result.current.get(key)).toBeUndefined()
    act(() => recordAreaFinds(areaFindsKey(RING, 'peak'), [SI]))
    expect(result.current.get(key)).toEqual(['Area 1'])
  })

  // The report on screen was searched under its own kinds, which the panel
  // may have left since: an area found a row under either.
  it("reads an area under the report's kinds as well as the panel's", () => {
    recordAreaFinds(areaFindsKey(RING, 'peak'), [SI])
    const key = geoKey(SI.latitude, SI.longitude)
    const { result, rerender } = renderHook((p: RowSourcesInputs) => useRowSources(p), {
      initialProps: inputs({ destinationTypes: LAKES }),
    })
    expect(result.current.get(key)).toBeUndefined()
    rerender(inputs({ destinationTypes: LAKES, analyzedTypesKey: 'peak' }))
    expect(result.current.get(key)).toEqual(['Area 1'])
  })
})
