import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useCardSections } from './useCardSections'
import { PANEL_SECTIONS, type PanelSectionId } from '../utils/controlsSummary'

type Props = { held: PanelSectionId | null }
const start = (initialProps: Props = { held: null }) => renderHook((p: Props) => useCardSections(p), { initialProps })
const opened = (isOpen: (id: PanelSectionId) => boolean) => PANEL_SECTIONS.filter(isOpen)

// Which sections of a desk's controls card are open (#825; record 0363).
describe('useCardSections', () => {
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
    rerender({ held: 'metrics' })
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast', 'metrics'])
    rerender({ held: null })
    expect(opened(result.current.isOpen)).toEqual(['destinations', 'forecast'])
  })
})
