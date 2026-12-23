import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { TransitionEvent } from 'react'
import { useLayoutMotion } from './useLayoutMotion'
import { PANEL_MS } from '../styles'
import type { ResultsMode } from '../utils/viewPrefs'

const reduced = vi.hoisted(() => ({ on: false }))
vi.mock('../utils/motion', () => ({ prefersReducedMotion: () => reduced.on }))

type Props = { isDesktop: boolean; mode: ResultsMode; collapsed?: boolean; still?: boolean; sliding?: boolean }
const start = (initialProps: Props) => renderHook((p: Props) => useLayoutMotion(p), { initialProps })
const ended = (propertyName: string) => ({ propertyName }) as TransitionEvent<HTMLElement>

// While a desk's results panes move, the map holds one size, from the render
// that starts the move until it ends (#714; record 0202). The controls are a
// card over the map (record 0363), so opening or closing them is no move.
describe('useLayoutMotion', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    reduced.on = false
  })
  afterEach(() => vi.useRealTimers())

  it('holds nothing at rest', () => {
    expect(start({ isDesktop: true, mode: 'table' }).result.current.motion).toBeNull()
  })

  it('names a results pane moving on a mode change', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'table' })
    rerender({ isDesktop: true, mode: 'both' })
    expect(result.current.motion).toBe('panes')
    act(() => result.current.onTransitionEnd(ended('grid-template-rows')))
    expect(result.current.motion).toBeNull()
  })

  // The collapse chevron shuts and opens the panes at the press's speed.
  it('names the results panes moving on the collapse chevron, both ways', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'both', collapsed: false })
    rerender({ isDesktop: true, mode: 'both', collapsed: true })
    expect(result.current.motion).toBe('panes')
    act(() => result.current.onTransitionEnd(ended('grid-template-rows')))
    expect(result.current.motion).toBeNull()
    rerender({ isDesktop: true, mode: 'both', collapsed: false })
    expect(result.current.motion).toBe('panes')
  })

  it('lets go at a move\'s end and at nothing else', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'table' })
    rerender({ isDesktop: true, mode: 'both' })
    act(() => result.current.onTransitionEnd(ended('background-color')))
    expect(result.current.motion).toBe('panes')
  })

  it('lets go after a while when no end comes', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'table' })
    rerender({ isDesktop: true, mode: 'both' })
    act(() => vi.advanceTimersByTime(PANEL_MS * 2))
    expect(result.current.motion).toBe('panes')
    act(() => vi.advanceTimersByTime(PANEL_MS * 2))
    expect(result.current.motion).toBeNull()
  })

  // A move whose end comes after the fallback let go (a slow frame, a
  // background tab) must leave the next move held from its first frame: an
  // end with nothing moving settles nothing.
  it('holds the next move whole after an end that came late', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'table' })
    rerender({ isDesktop: true, mode: 'both' })
    act(() => vi.advanceTimersByTime(PANEL_MS * 4))
    expect(result.current.motion).toBeNull()
    act(() => result.current.onTransitionEnd(ended('grid-template-rows')))
    rerender({ isDesktop: true, mode: 'table' })
    expect(result.current.motion).toBe('panes')
    act(() => vi.advanceTimersByTime(PANEL_MS))
    expect(result.current.motion).toBe('panes')
  })

  // A pane opened and shut again before its move ends asks for the layout it
  // last settled at, and moves back from wherever it got to.
  it('holds a move that turns back until the move back ends', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'both' })
    rerender({ isDesktop: true, mode: 'table' })
    expect(result.current.motion).toBe('panes')
    rerender({ isDesktop: true, mode: 'both' })
    expect(result.current.motion).toBe('panes')
    act(() => vi.advanceTimersByTime(PANEL_MS))
    expect(result.current.motion).toBe('panes')
    act(() => result.current.onTransitionEnd(ended('grid-template-rows')))
    expect(result.current.motion).toBeNull()
    // Settled where it started, so a later press is a move again.
    rerender({ isDesktop: true, mode: 'table' })
    expect(result.current.motion).toBe('panes')
  })

  it('lets a move that turned back go after a while when no end comes', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'both' })
    rerender({ isDesktop: true, mode: 'table' })
    rerender({ isDesktop: true, mode: 'both' })
    expect(result.current.motion).toBe('panes')
    act(() => vi.advanceTimersByTime(PANEL_MS * 3))
    expect(result.current.motion).toBeNull()
  })

  // A press changes the panes at once (record 0479), so the map is held for
  // the results' slide alone, and for nothing between two views of one height.
  it('holds a press for its slide, and not for panes that stand still', () => {
    const { result, rerender } = start({ isDesktop: true, mode: 'table' })
    rerender({ isDesktop: true, mode: 'both', still: true, sliding: true })
    expect(result.current.motion).toBe('panes')
    rerender({ isDesktop: true, mode: 'both', still: true, sliding: false })
    expect(result.current.motion).toBeNull()
    rerender({ isDesktop: true, mode: 'summary', still: true })
    expect(result.current.motion).toBeNull()
    // The chevron after it slides the panes, from the view the press left.
    rerender({ isDesktop: true, mode: 'summary', collapsed: true })
    expect(result.current.motion).toBe('panes')
  })

  it('holds nothing on a phone or under a reduced-motion setting', () => {
    const phone = start({ isDesktop: false, mode: 'table' })
    phone.rerender({ isDesktop: false, mode: 'chart' })
    expect(phone.result.current.motion).toBeNull()
    reduced.on = true
    const desk = start({ isDesktop: true, mode: 'table' })
    desk.rerender({ isDesktop: true, mode: 'both' })
    expect(desk.result.current.motion).toBeNull()
    // Settled where it stands, so the setting turned off later starts no move.
    reduced.on = false
    desk.rerender({ isDesktop: true, mode: 'both' })
    expect(desk.result.current.motion).toBeNull()
  })
})
