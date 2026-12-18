import { afterEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useMapOverlays } from './useMapOverlays'
import { DEFAULT_LAYER_OPACITY } from '../utils/layerOpacity'
import { VIEW_KEY, readViewPrefs } from '../utils/viewPrefs'

// Hoisted: a link's restored state is one object for the session.
const LINK = {
  showRadar: true,
  showGrid: true,
  showTrailClosures: true,
  showRelief: true,
  showTerrain: true,
  showFireActivity: true,
  showSlope: true,
}
// A browser that kept nothing, and one that kept both habits.
const NOTHING = { showPlayer: null, layerOpacity: null }
const KEPT = { showPlayer: false, layerOpacity: { ...DEFAULT_LAYER_OPACITY, slope: 70 } }

afterEach(() => {
  localStorage.clear()
})

describe('useMapOverlays', () => {
  it('starts every overlay off', () => {
    const fresh = renderHook(() => useMapOverlays(null, NOTHING)).result.current
    expect([
      fresh.showWildfires,
      fresh.showAreaClosures,
      fresh.showTrailClosures,
      fresh.showRadar,
      fresh.showSmoke,
      fresh.showSnow,
      fresh.showCloud,
      fresh.showGrid,
      fresh.showContours,
      fresh.showRelief,
      fresh.showSatellite,
      fresh.showTerrain,
      fresh.showFireActivity,
      fresh.showSlope,
    ].some(Boolean)).toBe(false)
  })

  it('restores what a link carried', () => {
    const linked = renderHook(() => useMapOverlays(LINK, NOTHING)).result.current
    expect([linked.showRadar, linked.showGrid]).toEqual([true, true])
    expect([linked.showAreaClosures, linked.showTrailClosures]).toEqual([false, true])
    expect(linked.showFireActivity).toBe(true)
    expect(linked.showSlope).toBe(true)
    expect([linked.showContours, linked.showRelief, linked.showSatellite, linked.showTerrain]).toEqual([
      false,
      true,
      false,
      true,
    ])
  })

  // Null is no decision, and the player is off on every device until the
  // reader turns it on (#1079).
  it('keeps the player off until the reader turns it on', () => {
    const { result } = renderHook(() => useMapOverlays(null, NOTHING))
    expect(result.current.showPlayer).toBeNull()
    expect(result.current.playerShown).toBe(false)
    act(() => result.current.setShowPlayer(true))
    expect(result.current.showPlayer).toBe(true)
    expect(result.current.playerShown).toBe(true)
  })

  // The player's switch and the opacity levels are this browser's habits
  // (#864): a link carries neither, and the browser's storage holds both.
  it('opens the player and the opacity levels on what this browser kept, whatever the link says', () => {
    const opened = renderHook(() => useMapOverlays(LINK, KEPT)).result.current
    expect(opened.playerShown).toBe(false)
    expect(opened.layerOpacity).toEqual({ ...DEFAULT_LAYER_OPACITY, slope: 70 })
    const fresh = renderHook(() => useMapOverlays(LINK, NOTHING)).result.current
    expect(fresh.showPlayer).toBeNull()
    expect(fresh.layerOpacity).toEqual(DEFAULT_LAYER_OPACITY)
  })

  it('keeps a decision about the player and a moved level in this browser', () => {
    const { result } = renderHook(() => useMapOverlays(null, NOTHING))
    // Nothing decided is nothing kept: the player's default and the sliders'
    // start are not answers.
    expect(localStorage.getItem(VIEW_KEY)).toBe('{}')
    act(() => result.current.setShowPlayer(false))
    act(() => result.current.setLayerOpacity('satellite', 80))
    expect(readViewPrefs()).toMatchObject({
      showPlayer: false,
      layerOpacity: { ...DEFAULT_LAYER_OPACITY, satellite: 80 },
    })
    // A level put back where it starts is no answer again.
    act(() => result.current.setLayerOpacity('satellite', DEFAULT_LAYER_OPACITY.satellite))
    expect(readViewPrefs().layerOpacity).toBeNull()
    expect(readViewPrefs().showPlayer).toBe(false)
  })

  it('keeps its setters stable across renders', () => {
    const { result, rerender } = renderHook(() => useMapOverlays(null, NOTHING))
    const before = result.current
    rerender()
    expect(result.current.setShowRadar).toBe(before.setShowRadar)
    expect(result.current.setShowPlayer).toBe(before.setShowPlayer)
    expect(result.current.setShowTerrain).toBe(before.setShowTerrain)
    expect(result.current.setLayerOpacity).toBe(before.setLayerOpacity)
  })
})
