import { afterEach, describe, expect, it } from 'vitest'
import { StrictMode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { useChartMetrics } from './useChartMetrics'
import type { ChartMetrics } from '../utils/chart/chartData'
import type { ChartLayout } from '../utils/chart/chartLayout'
import { readViewPrefs } from '../utils/viewPrefs'

// `.tsx` for the DOM project: renderHook needs a document to mount into.
function setup(restored: ChartMetrics | undefined, storedLayout: ChartLayout | null = null) {
  return renderHook(() => useChartMetrics(restored, storedLayout), { wrapper: StrictMode })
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

  // A chart always has one (record 0390), so an empty list opens on the score.
  it("keeps a link's slots, and opens on the score where there are none", () => {
    expect(setup(['temp', 'aqi', 'wind', 'freeze']).result.current.metrics).toEqual(['temp', 'aqi', 'wind', 'freeze'])
    expect(setup([]).result.current.metrics).toEqual(['score'])
  })

  it('picks, adds, moves and removes any slot, and keeps its setters', () => {
    const { result } = setup(['precip'])
    const { pick, add, remove, move } = result.current
    act(() => result.current.add())
    expect(result.current.metrics).toHaveLength(2)
    act(() => result.current.pick(1, 'temp'))
    expect(result.current.metrics).toEqual(['precip', 'temp'])
    act(() => result.current.pick(0, 'temp'))
    expect(result.current.metrics).toEqual(['temp', 'precip'])
    act(() => result.current.move(1, 0))
    expect(result.current.metrics).toEqual(['precip', 'temp'])
    act(() => result.current.remove(0))
    act(() => result.current.remove(0))
    expect(result.current.metrics).toEqual(['temp'])
    expect(result.current.pick).toBe(pick)
    expect(result.current.add).toBe(add)
    expect(result.current.remove).toBe(remove)
    expect(result.current.move).toBe(move)
  })

  // The Metrics table's chart toggles (record 0290) move the same list the
  // chart's pickers do, and any one can be turned off but the last (record
  // 0390).
  it("draws and takes away the Metrics table's chart toggles, the first included", () => {
    const { result } = setup(undefined)
    const { chart } = result.current
    act(() => result.current.chart(['temp', 'wind'], true))
    expect(result.current.metrics).toEqual(['score', 'temp', 'wind'])
    act(() => result.current.chart(['score', 'temp'], false))
    expect(result.current.metrics).toEqual(['wind'])
    act(() => result.current.chart(['wind'], false))
    expect(result.current.metrics).toEqual(['wind'])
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
