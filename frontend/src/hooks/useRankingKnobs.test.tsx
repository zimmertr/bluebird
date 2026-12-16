import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useRankingKnobs } from './useRankingKnobs'
import { DEFAULT_FAMILY_KEY } from '../metrics'
import { NO_CONSTRAINTS } from '../utils/analysis/clientAnalyze'
import { DEFAULT_LIMIT, DEFAULT_SORT } from '../utils/urlState'

describe('useRankingKnobs', () => {
  it('opens on the defaults with nothing restored', () => {
    const { result } = renderHook(() => useRankingKnobs(null, 1500))
    expect(result.current.sortBy).toBe(DEFAULT_SORT)
    expect(result.current.sortDesc).toBe(false)
    expect(result.current.rowKeys).toEqual(DEFAULT_FAMILY_KEY)
    expect(result.current.constraints).toBe(NO_CONSTRAINTS)
    expect(result.current.limit).toBe(DEFAULT_LIMIT)
  })

  // A dropdown choice IS a ranking choice, so the row follows the ranking.
  it('moves the metric row with the ranking', () => {
    const { result } = renderHook(() => useRankingKnobs(null, 1500))
    act(() => result.current.setSortBy('wind_max_mph'))
    expect(result.current.sortBy).toBe('wind_max_mph')
    expect(result.current.rowKeys.wind).toBe('wind_max_mph')
  })

  it('lowers a restored limit to the ceiling that lands, and never raises one', () => {
    const { result, rerender } = renderHook(({ max }) => useRankingKnobs({ limit: 1200 }, max), {
      initialProps: { max: 1500 },
    })
    expect(result.current.limit).toBe(1200)
    rerender({ max: 800 })
    expect(result.current.limit).toBe(800)
    rerender({ max: 1500 })
    expect(result.current.limit).toBe(800)
  })

  it('clears the bounds and the cap together', () => {
    const { result } = renderHook(() => useRankingKnobs({ limit: 50 }, 1500))
    act(() => result.current.setConstraints({ ...NO_CONSTRAINTS, maxPrecipTotalIn: 0.1 }))
    act(() => result.current.clearFilters())
    expect(result.current.constraints).toBe(NO_CONSTRAINTS)
    expect(result.current.limit).toBe(DEFAULT_LIMIT)
  })

  // The score ranks a new visit (record 0359). It is a knob beside the metric
  // and its direction, so the panel keeps both while the score ranks, and
  // picking a metric is how a reader lets go of it.
  it('opens ranked on the score, and a metric lets go of it', () => {
    const { result } = renderHook(() => useRankingKnobs(null, 1500))
    expect(result.current.byScore).toBe(true)
    expect(result.current.liveKnobs.byScore).toBe(true)
    act(() => result.current.setSortBy('wind_max_mph'))
    expect(result.current.byScore).toBe(false)
    expect(result.current.liveKnobs).toMatchObject({ byScore: false, sortBy: 'wind_max_mph' })
    act(() => result.current.rankByScore())
    expect(result.current.byScore).toBe(true)
    // The metric it let go of is still the panel's, for when it is picked again.
    expect(result.current.sortBy).toBe('wind_max_mph')
  })

  // Lowest and Highest turn over what ranks and never change what ranks, and
  // the score and the metrics each keep their own (record 0440).
  it("turns over the ranking in force, the score's direction apart from the metric's", () => {
    const { result } = renderHook(() => useRankingKnobs(null, 1500))
    expect(result.current.rankDesc).toBe(true)
    act(() => result.current.setRankDesc(false))
    expect(result.current).toMatchObject({ byScore: true, rankDesc: false, scoreDesc: false, sortDesc: false })
    expect(result.current.liveKnobs.sortDesc).toBe(false)
    act(() => result.current.setSortBy('wind_max_mph'))
    act(() => result.current.setRankDesc(true))
    expect(result.current).toMatchObject({ byScore: false, rankDesc: true, scoreDesc: false, sortDesc: true })
    act(() => result.current.rankByScore())
    expect(result.current.rankDesc).toBe(false)
    const linked = renderHook(() => useRankingKnobs({ byScore: true, scoreDesc: false }, 1500))
    expect(linked.result.current.rankDesc).toBe(false)
  })

  // The trip length the score reads its best stretch at (record 0361): a knob
  // beside the ranking, which re-ranks the held field and fetches nothing.
  it('opens on an 8 hour trip, takes the reader\'s pick and restores a link\'s', () => {
    const { result } = renderHook(() => useRankingKnobs(null, 1500))
    expect(result.current.tripHours).toBe(8)
    expect(result.current.liveKnobs.tripHours).toBe(8)
    act(() => result.current.setTripHours(12))
    expect(result.current.tripHours).toBe(12)
    expect(result.current.liveKnobs.tripHours).toBe(12)
    // Picking a trip length lets go of nothing: the score still ranks.
    expect(result.current.byScore).toBe(true)
    const linked = renderHook(() => useRankingKnobs({ tripHours: 16 }, 1500))
    expect(linked.result.current.tripHours).toBe(16)
  })

  it('opens a link that ranks on a metric on that metric', () => {
    const { result } = renderHook(() => useRankingKnobs({ byScore: false, sortBy: 'aqi_max' }, 1500))
    expect(result.current.byScore).toBe(false)
    expect(result.current.sortBy).toBe('aqi_max')
  })

  // `present.ts` re-derives the table from this value, so a render that
  // changed no knob must hand back the same one.
  it('keeps liveKnobs and its callbacks stable across a render that changes no knob', () => {
    const { result, rerender } = renderHook(() => useRankingKnobs(null, 1500))
    const before = result.current
    rerender()
    expect(result.current.liveKnobs).toBe(before.liveKnobs)
    expect(result.current.setSortBy).toBe(before.setSortBy)
    expect(result.current.clearFilters).toBe(before.clearFilters)
  })
})
