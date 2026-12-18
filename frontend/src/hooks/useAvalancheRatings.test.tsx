import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { AvalancheProps } from '../utils/avalanche'
import { avalancheZone, fakeResponse } from '../testSupport/fixtures'
import { checkRunning } from '../utils/fireProximity'
import { geoKey } from '../utils/points'
import { useAvalancheRatings } from './useAvalancheRatings'

const HOUR = 60 * 60 * 1000
const FROM = avalancheZone().valid_from!
const UNTIL = avalancheZone().valid_until!
const INSIDE = { latitude: 47.5, longitude: -121.5 }
const OUTSIDE = { latitude: 40, longitude: -100 }
const FIELD = [INSIDE, OUTSIDE]
const WINDOW = { startMs: FROM, endMs: UNTIL + 48 * HOUR }
const AT = geoKey(INSIDE.latitude, INSIDE.longitude)

const body = (over: Partial<AvalancheProps> = {}) => ({
  type: 'FeatureCollection',
  fetched_at: 0,
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [[[-122, 47], [-121, 47], [-121, 48], [-122, 48], [-122, 47]]] },
      properties: avalancheZone(over),
    },
  ],
})

let fetchMock: ReturnType<typeof vi.fn>
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(FROM + HOUR)
  fetchMock = vi.fn(() => Promise.resolve(fakeResponse(body())))
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const settle = () => act(() => vi.advanceTimersByTimeAsync(0))

describe('useAvalancheRatings', () => {
  // No rating reaches the page before the notice is agreed to, and the layer
  // being on is how this hook knows it was.
  it('asks for nothing while the layer is off', async () => {
    const { result } = renderHook(() => useAvalancheRatings(FIELD, 1, false, WINDOW))
    await settle()
    expect(fetchMock).not.toHaveBeenCalled()
    expect([result.current.on, result.current.ratings.size]).toEqual([false, 0])
    // Not a check the table's clock waits for.
    expect(checkRunning(result.current.status)).toBe(false)
  })

  it('rates each destination inside a zone, and drops them all when the layer goes off', async () => {
    const { result, rerender } = renderHook(({ on }) => useAvalancheRatings(FIELD, 1, on, WINDOW), {
      initialProps: { on: true },
    })
    await settle()
    expect(result.current.status).toBe('ready')
    expect([...result.current.ratings]).toEqual([[AT, { level: 3, zone: avalancheZone(), outsideWindow: true }]])
    rerender({ on: false })
    expect(result.current.ratings.size).toBe(0)
  })

  it('rates nothing for a window the forecast does not reach', async () => {
    const later = { startMs: UNTIL + HOUR, endMs: UNTIL + 48 * HOUR }
    const { result } = renderHook(() => useAvalancheRatings(FIELD, 1, true, later))
    await settle()
    // The zone is kept, so its row can say it has no rating and link to it.
    expect([result.current.status, [...result.current.ratings]]).toEqual([
      'ready',
      [[AT, { level: null, zone: avalancheZone(), outsideWindow: true }]],
    ])
  })

  // The window is not why, so the footnote about it would be wrong.
  it('marks no zone whose center has no rating out', async () => {
    fetchMock.mockReturnValue(Promise.resolve(fakeResponse(body({ danger_level: null }))))
    const { result } = renderHook(() => useAvalancheRatings(FIELD, 1, true, WINDOW))
    await settle()
    expect([...result.current.ratings]).toEqual([[AT, { level: null, zone: avalancheZone({ danger_level: null }) }]])
  })

  it('marks a rating only where the window outlasts it', async () => {
    const { result, rerender } = renderHook(({ endMs }) => useAvalancheRatings(FIELD, 1, true, { startMs: FROM, endMs }), {
      initialProps: { endMs: UNTIL },
    })
    await settle()
    expect(result.current.ratings.get(AT)?.outsideWindow).toBeUndefined()
    rerender({ endMs: UNTIL + 1 })
    expect(result.current.ratings.get(AT)?.outsideWindow).toBe(true)
  })

  it('takes an ended rating down and asks for the next one', async () => {
    const { result } = renderHook(() => useAvalancheRatings(FIELD, 1, true, WINDOW))
    await settle()
    let answer: (res: Response) => void = () => {}
    fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)))
    await act(() => vi.advanceTimersByTimeAsync(UNTIL - Date.now()))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result.current.ratings.get(AT)?.level).toBeNull()
    answer(fakeResponse(body({ danger_level: 4, valid_from: UNTIL, valid_until: UNTIL + 24 * HOUR })))
    await settle()
    expect(result.current.ratings.get(AT)?.level).toBe(4)
  })
})
