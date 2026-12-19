import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchAvalanche } = vi.hoisted(() => ({ fetchAvalanche: vi.fn() }))
vi.mock('../../utils/avalanche', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/avalanche')>()),
  fetchAvalanche: (signal: AbortSignal) => fetchAvalanche(signal),
}))

import { AVALANCHE_CREDIT_LAYER, AVALANCHE_FILL_LAYER, AVALANCHE_LINE_LAYER, mountAvalanche } from './avalanche'
import { AVALANCHE_LABEL, type AvalancheProps, type AvalancheZones } from '../../utils/avalanche'
import { avalancheZone } from '../../testSupport/fixtures'
import { fakeMapPopups } from '../../testSupport/fakeMapPopups'
import { stubMap } from '../../testSupport/stubMap'

const HOUR = 60 * 60 * 1000
const FROM = avalancheZone().valid_from!
const UNTIL = avalancheZone().valid_until!
const UNDER = { lng: -121.5, lat: 47.5, zoom: 8 }
const CLEAR = { lng: -100, lat: 40, zoom: 8 }
const signal = () => new AbortController().signal

const held = (over: Partial<AvalancheProps> = {}): AvalancheZones => ({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [[[-122, 47], [-121, 47], [-121, 48], [-122, 48], [-122, 47]]] },
      properties: avalancheZone(over),
    },
  ],
})

function setup() {
  const stub = stubMap({ canvasWidth: 800 })
  const fake = fakeMapPopups()
  const onFailing = vi.fn()
  const layer = mountAvalanche(stub.map, { popups: fake.popups, online: null, onFailing })
  const levels = () =>
    (stub.sources.avalanche.data as AvalancheZones).features.map((f) => (f.properties as unknown as { level: number }).level)
  return { stub, layer, levels, onFailing, ...fake, target: fake.points[0] }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(FROM + HOUR)
  fetchAvalanche.mockReset()
  fetchAvalanche.mockResolvedValue(held())
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('mountAvalanche', () => {
  it('adds its credit, its fill and the outline over it, and asks for nothing yet', () => {
    const { stub } = setup()
    expect(stub.stack).toEqual([AVALANCHE_CREDIT_LAYER, AVALANCHE_FILL_LAYER, AVALANCHE_LINE_LAYER])
    expect(fetchAvalanche).not.toHaveBeenCalled()
  })

  it('draws each zone at its level when switched on, and clears when switched off', async () => {
    const { layer, levels, target } = setup()
    layer.update({ show: true })
    layer.update({ show: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(fetchAvalanche).toHaveBeenCalledTimes(1)
    expect(levels()).toEqual([3])
    expect(target.shown()).toBe(true)
    layer.update({ show: false })
    expect(levels()).toEqual([])
    expect(target.shown()).toBe(false)
    expect(await target.read(UNDER, signal())).toBeNull()
    // Nothing is asked for at the rating's end by a layer that is off.
    await vi.advanceTimersByTimeAsync(48 * HOUR)
    expect(fetchAvalanche).toHaveBeenCalledTimes(1)
  })

  // The ended rating comes down at its end, whether or not the next answers.
  it('takes a rating down the moment it ends, then draws the next one', async () => {
    const { layer, levels } = setup()
    layer.update({ show: true })
    await vi.advanceTimersByTimeAsync(0)
    let answer: (zones: AvalancheZones) => void = () => {}
    fetchAvalanche.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    await vi.advanceTimersByTimeAsync(UNTIL - Date.now())
    expect(fetchAvalanche).toHaveBeenCalledTimes(2)
    expect(levels()).toEqual([0])
    answer(held({ danger_level: 4, valid_from: UNTIL, valid_until: UNTIL + 24 * HOUR }))
    await vi.advanceTimersByTimeAsync(0)
    expect(levels()).toEqual([4])
    layer.dispose()
  })

  it('reports a failure and asks again when the pod says to', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    fetchAvalanche.mockRejectedValueOnce(Object.assign(new Error('Avalanche data unavailable.'), { retryAfterS: 60 }))
    const { layer, levels, onFailing } = setup()
    layer.update({ show: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(onFailing).toHaveBeenLastCalledWith(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(levels()).toEqual([3])
    expect(onFailing).toHaveBeenLastCalledWith(false)
    layer.dispose()
  })

  it('gives every card its zone, and tells the open ones when the zones land', async () => {
    const { layer, target, refreshed, points } = setup()
    expect(points.map((p) => p.target)).toEqual(['avalanche'])
    layer.update({ show: true })
    await vi.advanceTimersByTimeAsync(0)
    expect(refreshed).toEqual(['avalanche'])
    expect((await target.read(UNDER, signal()))?.section).toMatchObject({ kind: 'avalanche', layer: AVALANCHE_LABEL, title: 'Considerable' })
    expect(await target.read(CLEAR, signal())).toBeNull()
    layer.dispose()
  })
})
