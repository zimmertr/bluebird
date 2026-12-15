import { beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useCardSections } from './useCardSections'
import { PANEL_SECTIONS, type PanelSectionId } from '../utils/controlsSummary'
import { type SectionsOpen, readViewPrefs } from '../utils/viewPrefs'

type Props = { held: PanelSectionId | null; stored: SectionsOpen | null }
const start = (over: Partial<Props> = {}) =>
  renderHook((p: Props) => useCardSections(p), { initialProps: { held: null, stored: null, ...over } })
const opened = (isOpen: (id: PanelSectionId) => boolean) => PANEL_SECTIONS.filter(isOpen)

// Which sections of a desk's controls card are open (#825; record 0363).
describe('useCardSections', () => {
  beforeEach(() => localStorage.clear())

  it('opens on Destinations and Forecast, with Metrics collapsed', () => {
    expect(opened(start().result.current.isOpen)).toEqual(['destinations', 'forecast'])
  })

  // The maintainer, 2026-12-09: opening one never collapses another.
  it('opens and collapses each section on its own press, leaving the others', () => {
    const { result } = start()
    act(() => result.current.toggle('metrics'))
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast', 'metrics'])
    act(() => result.current.toggle('destinations'))
    expect(opened(result.current.isOpen)).toEqual(['forecast', 'metrics'])
    act(() => result.current.toggle('destinations'))
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast', 'metrics'])
  })

  // The tutorial's step shows its section open and gives the reader's back.
  it("shows the section the tutorial holds, and the reader's own after it", () => {
    const { result, rerender } = start()
    rerender({ held: 'metrics', stored: null })
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast', 'metrics'])
    rerender({ held: null, stored: null })
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast'])
  })

  // Record 0424: only what was pressed is remembered, so the rest keep
  // following the default.
  it('remembers the sections a reader pressed and no others', () => {
    const { result } = start()
    expect(readViewPrefs().sectionsOpen).toBeNull()
    act(() => result.current.toggle('metrics'))
    expect(readViewPrefs().sectionsOpen).toEqual({ metrics: true })
    act(() => result.current.toggle('destinations'))
    expect(readViewPrefs().sectionsOpen).toEqual({ metrics: true, destinations: false })
    act(() => result.current.toggle('metrics'))
    expect(readViewPrefs().sectionsOpen).toEqual({ metrics: false, destinations: false })
  })

  it('opens as this browser last left the sections', () => {
    expect(opened(start({ stored: { metrics: true, destinations: false } }).result.current.isOpen)).toEqual(['forecast', 'metrics'])
    expect(opened(start({ stored: { destinations: false, forecast: false } }).result.current.isOpen)).toEqual([])
  })

  // The tutorial's step and a drawn area hold a section open. Neither is the
  // reader's answer, and a press that could not fold it is not one either.
  it('remembers nothing of a section held open, a press on it included', () => {
    const { result, rerender } = start({ held: 'metrics' })
    act(() => result.current.toggle('metrics'))
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast', 'metrics'])
    expect(readViewPrefs().sectionsOpen).toBeNull()
    rerender({ held: null, stored: null })
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast'])
  })
})
