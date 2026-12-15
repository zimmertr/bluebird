import { describe, expect, it } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useCloudDeck } from './useCloudDeck'

const ROWS = [{ longitude: -121.76, latitude: 46.85, series: { cloud_deck_ft: [1000, 2000, 3000], cloud_top_ft: [4000, 5000, 6000] } }]

describe('useCloudDeck', () => {
  it('draws the hour under the playhead, and the middle hour with no player', () => {
    const base = (show: boolean, index: number | null) => renderHook(() => useCloudDeck(show, ROWS, index, 3)).result.current
    expect(base(true, 2).cloudDeck).toEqual([{ lon: -121.76, lat: 46.85, baseFt: 3000, topFt: 6000 }])
    expect(base(true, null).cloudDeck).toEqual([{ lon: -121.76, lat: 46.85, baseFt: 2000, topFt: 5000 }])
    expect(base(false, 2)).toEqual({ cloudDeck: null, cloudOffered: true })
  })

  it('offers nothing without a report or over one with no cloud reading', () => {
    const none = { cloudDeck: null, cloudOffered: false }
    expect(renderHook(() => useCloudDeck(true, null, null, 0)).result.current).toEqual(none)
    const archive = [{ ...ROWS[0], series: { cloud_deck_ft: [null, null, null], cloud_top_ft: null } }]
    expect(renderHook(() => useCloudDeck(true, archive, 1, 3)).result.current).toEqual(none)
  })

  // The map is memoized, so a render that changed nothing hands it the same field.
  it('keeps one answer while nothing it reads changes', () => {
    const { result, rerender } = renderHook(() => useCloudDeck(true, ROWS, 1, 3))
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })
})
