import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  areaFinds,
  areaFindsKey,
  areaFindsNow,
  forgetAreaFinds,
  recordAreaFinds,
  subscribeAreaFinds,
} from './areaFinds'
import { geoKey } from './points'

const RING = { coordinates: [[[-121.9, 47.4], [-121.7, 47.4], [-121.7, 47.55], [-121.9, 47.4]]] }
const MOVED = { coordinates: [[[-121.9, 47.4], [-121.6, 47.4], [-121.6, 47.6], [-121.9, 47.4]]] }
const A = { latitude: 47.45, longitude: -121.8 }
const B = { latitude: 47.5, longitude: -121.75 }

beforeEach(() => forgetAreaFinds())

describe('areaFinds', () => {
  // An area's answer is kept under its ring and the kinds it was asked for:
  // a moved vertex or another kind is another question.
  it('keeps what an area found under its ring and its kinds', () => {
    const key = areaFindsKey(RING, 'peak')
    expect(areaFinds(key)).toBeUndefined()
    recordAreaFinds(key, [A])
    expect([...areaFinds(key)!]).toEqual([geoKey(A.latitude, A.longitude)])
    expect(areaFinds(areaFindsKey(MOVED, 'peak'))).toBeUndefined()
    expect(areaFinds(areaFindsKey(RING, 'lake,peak'))).toBeUndefined()
  })

  // A run's answer leaves out a found row the reader's list claimed, which
  // the count's answer still holds, so a later answer adds and never erases.
  it('adds a later answer to an earlier one for the same question', () => {
    const key = areaFindsKey(RING, 'peak')
    recordAreaFinds(key, [A, B])
    recordAreaFinds(key, [A])
    expect(areaFinds(key)!.size).toBe(2)
  })

  it('tells its readers when an answer adds a row, and only then', () => {
    const key = areaFindsKey(RING, 'peak')
    const heard = vi.fn()
    const stop = subscribeAreaFinds(heard)
    const before = areaFindsNow()
    recordAreaFinds(key, [A])
    expect(heard).toHaveBeenCalledTimes(1)
    expect(areaFindsNow()).not.toBe(before)
    // The map a reader already holds is never changed under it.
    expect(before.has(key)).toBe(false)
    const after = areaFindsNow()
    recordAreaFinds(key, [A])
    expect(heard).toHaveBeenCalledTimes(1)
    expect(areaFindsNow()).toBe(after)
    stop()
    recordAreaFinds(key, [B])
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('lets the oldest question go once it holds more than a session asks', () => {
    const first = areaFindsKey(RING, 'kind-0')
    for (let i = 0; i < 40; i++) recordAreaFinds(areaFindsKey(RING, `kind-${i}`), [A])
    expect(areaFinds(first)).toBeUndefined()
    expect(areaFinds(areaFindsKey(RING, 'kind-39'))).toBeDefined()
  })
})
