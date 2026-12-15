import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { LIGHT_QUERY, THEME_SWITCHING_CLASS, useTheme } from './useTheme'
import { mediaList } from '../testSupport/mediaList'
import { THEME_KEY } from '../utils/viewPrefs'

describe('useTheme (#706, #843)', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })
  afterEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    vi.unstubAllGlobals()
  })

  it('follows a dark device with nothing stored, and leaves the root without the attribute', () => {
    const media = mediaList(false)
    const { result } = renderHook(() => useTheme())
    expect(media.list.media).toBe(LIGHT_QUERY)
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    // A mount reads; it never writes back what it read.
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  it('follows a light device with nothing stored', () => {
    mediaList(true)
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  // The sunset case: the open app repaints when the device changes, with no
  // reload, and stops listening when it unmounts.
  it('repaints when the device changes before any press', () => {
    const media = mediaList(false)
    const { unmount } = renderHook(() => useTheme())
    media.flip(true)
    expect(document.documentElement.dataset.theme).toBe('light')
    media.flip(false)
    expect(document.documentElement.dataset.theme).toBeUndefined()
    unmount()
    expect(media.listeners.size).toBe(0)
  })

  it('holds a pressed theme whatever the device says, and stores it by name', () => {
    const media = mediaList(true)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.toggle())
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    media.flip(false)
    media.flip(true)
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('starts on the stored theme over the device', () => {
    mediaList(false)
    localStorage.setItem(THEME_KEY, 'light')
    const { result } = renderHook(() => useTheme())
    expect(result.current.theme).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  // No control offers the device by name, so a press back to its theme hands
  // it the say again (record 0422).
  it('follows the device again once a press lands on its theme', () => {
    const media = mediaList(false)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.toggle())
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    act(() => result.current.toggle())
    expect(result.current.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
    media.flip(true)
    expect(result.current.theme).toBe('light')
  })

  // The device may have changed since a theme was pressed: what it wears at
  // the press is what counts.
  it('weighs a press against the device as it is now', () => {
    const media = mediaList(false)
    localStorage.setItem(THEME_KEY, 'dark')
    const { result } = renderHook(() => useTheme())
    media.flip(true)
    act(() => result.current.toggle())
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })

  // A switch lands in one frame (#786): transitions are held off while the
  // new tokens resolve and let go on the next frame, and a mount, which only
  // agrees with what `theme.js` wrote, holds nothing. A device change takes
  // the same path as a press.
  it('holds transitions off for the frame a switch lands in, and not on mount', () => {
    const media = mediaList(false)
    const frames: FrameRequestCallback[] = []
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb))
    const root = document.documentElement
    const { result } = renderHook(() => useTheme())
    expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false)
    expect(frames).toHaveLength(0)
    act(() => result.current.toggle())
    expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(true)
    expect(frames).toHaveLength(1)
    frames[0](0)
    expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(false)
    act(() => result.current.toggle())
    expect(frames).toHaveLength(2)
    frames[1](0)
    media.flip(true)
    expect(root.classList.contains(THEME_SWITCHING_CLASS)).toBe(true)
    expect(frames).toHaveLength(3)
    raf.mockRestore()
  })

  // A device that changes under a pressed theme changes nothing on screen.
  it('holds nothing when the device changes to the theme already on screen', () => {
    const media = mediaList(false)
    localStorage.setItem(THEME_KEY, 'light')
    const frames: FrameRequestCallback[] = []
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb))
    renderHook(() => useTheme())
    media.flip(true)
    expect(frames).toHaveLength(0)
    expect(document.documentElement.dataset.theme).toBe('light')
    raf.mockRestore()
  })

  it('lets go of a held switch when the next one starts', () => {
    mediaList(false)
    const frames: FrameRequestCallback[] = []
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => frames.push(cb))
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const { result, unmount } = renderHook(() => useTheme())
    act(() => result.current.toggle())
    act(() => result.current.toggle())
    expect(cancel).toHaveBeenCalledOnce()
    expect(document.documentElement.classList.contains(THEME_SWITCHING_CLASS)).toBe(true)
    unmount()
    expect(document.documentElement.classList.contains(THEME_SWITCHING_CLASS)).toBe(false)
    raf.mockRestore()
    cancel.mockRestore()
  })
})
