import { afterEach, describe, expect, it } from 'vitest'
import { StrictMode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { useChartMetrics } from './useChartMetrics'
import type { ChartMetric, ChartMetrics } from '../utils/chart/chartData'
import type { ChartLayout } from '../utils/chart/chartLayout'
import { readViewPrefs } from '../utils/viewPrefs'

// `.tsx` for the DOM project: renderHook needs a document to mount into.
function setup(restored: ChartMetrics | undefined, storedLayout: ChartLayout | null = null, ranked: ChartMetric = 'score') {
  return renderHook((p: { ranked: ChartMetric }) => useChartMetrics(restored, storedLayout, p.ranked), {
    wrapper: StrictMode,
    initialProps: { ranked },
  })
}

afterEach(() => {
  localStorage.clear()
})

describe('useChartMetrics', () => {
  // The score alone, the ranking a session opens on (PR 1048).
  it('opens on the score with one panel', () => {
    const { result } = setup(undefined)
    expect(result.current.metrics).toEqual(['score'])
  })

  // A chart always has one (record 0390), so an empty list opens on the
  // ranking's, and the ranking's chart leads a link's slots (record 0400).
  it("keeps a link's slots behind the ranking's, and opens on the ranking's alone where there are none", () => {
    expect(setup(['temp', 'aqi', 'wind', 'freeze'], null, 'temp').result.current.metrics).toEqual(['temp', 'aqi', 'wind', 'freeze'])
    expect(setup(['aqi', 'temp'], null, 'temp').result.current.metrics).toEqual(['temp', 'aqi'])
    expect(setup(['temp', 'aqi', 'wind', 'freeze']).result.current.metrics).toEqual(['score', 'temp', 'aqi', 'wind'])
    expect(setup([]).result.current.metrics).toEqual(['score'])
    expect(setup(undefined, null, 'aqi').result.current.metrics).toEqual(['aqi'])
  })

  // The ranking's panel leads and is held (record 0400); every other is free.
  it("picks, adds, moves and removes any slot but the ranking's, and keeps its setters", () => {
    const { result } = setup(['precip', 'temp'], null, 'precip')
    const { pick, add, remove, move } = result.current
    act(() => result.current.add())
    const third = result.current.metrics[2]
    expect(result.current.metrics).toHaveLength(3)
    act(() => result.current.pick(1, 'wind'))
    expect(result.current.metrics).toEqual(['precip', 'wind', third])
    act(() => result.current.pick(0, 'temp'))
    act(() => result.current.pick(1, 'precip'))
    expect(result.current.metrics).toEqual(['precip', 'wind', third])
    act(() => result.current.move(1, 2))
    expect(result.current.metrics).toEqual(['precip', third, 'wind'])
    act(() => result.current.move(1, 0))
    act(() => result.current.remove(0))
    expect(result.current.metrics).toEqual(['precip', third, 'wind'])
    act(() => result.current.remove(2))
    expect(result.current.metrics).toEqual(['precip', third])
    expect(result.current.pick).toBe(pick)
    expect(result.current.add).toBe(add)
    expect(result.current.remove).toBe(remove)
    expect(result.current.move).toBe(move)
  })

  // A new ranking moves the first panel to its chart, as production does,
  // rather than adding one: the old ranking's goes, or trades places with
  // the new one where the reader had drawn it (the maintainer, 2026-12-11).
  it("moves the first panel to a new ranking's chart", () => {
    const { result, rerender } = setup(undefined)
    rerender({ ranked: 'aqi' })
    expect(result.current.metrics).toEqual(['aqi'])
    rerender({ ranked: 'score' })
    expect(result.current.metrics).toEqual(['score'])
    const drawn = setup(['score', 'temp', 'wind'])
    drawn.rerender({ ranked: 'wind' })
    expect(drawn.result.current.metrics).toEqual(['wind', 'temp', 'score'])
    drawn.rerender({ ranked: 'aqi' })
    expect(drawn.result.current.metrics).toEqual(['aqi', 'temp', 'score'])
  })

  // The Metrics table's chart toggles (record 0290) move the same list the
  // chart's pickers do, and any one can be turned off but the ranking's
  // (record 0400) and the last (record 0390).
  it("draws and takes away the Metrics table's chart toggles, all but the ranking's", () => {
    const { result } = setup(undefined)
    const { chart } = result.current
    act(() => result.current.chart(['temp', 'wind'], true))
    expect(result.current.metrics).toEqual(['score', 'temp', 'wind'])
    act(() => result.current.chart(['score', 'temp'], false))
    expect(result.current.metrics).toEqual(['score', 'wind'])
    act(() => result.current.chart(['wind'], false))
    expect(result.current.metrics).toEqual(['score'])
    expect(result.current.chart).toBe(chart)
  })

  // The arrangement is this browser's habit (#864): it opens on what the
  // browser kept, never on a link, and a pick is kept for the next visit.
  it('opens on the layout this browser kept, and keeps a new pick', () => {
    const { result } = setup(undefined, '2x2')
    expect(result.current.layout).toBe('2x2')
    act(() => result.current.setLayout('row'))
    expect(result.current.layout).toBe('row')
    expect(readViewPrefs().chartLayout).toBe('row')
  })

  it('keeps nothing while nobody has picked a layout', () => {
    const { result } = setup(undefined)
    expect(result.current.layout).toBeNull()
    expect(readViewPrefs().chartLayout).toBeNull()
  })
})
