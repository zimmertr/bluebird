import { beforeEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useControlsTab } from './useControlsTab'
import type { PanelSectionId } from '../utils/controlsSummary'
import { readViewPrefs } from '../utils/viewPrefs'

type Props = { held: PanelSectionId | null; drawing: boolean; stored: PanelSectionId | null }
const REST: Props = { held: null, drawing: false, stored: null }
const start = (over: Partial<Props> = {}) =>
  renderHook((p: Props) => useControlsTab(p), { initialProps: { ...REST, ...over } })

// Which tab of a phone's Controls sheet is up (record 0427).
describe('useControlsTab', () => {
  beforeEach(() => localStorage.clear())

  it('opens on Destinations until a tab is pressed, and on the last one pressed after', () => {
    const { result } = start()
    expect(result.current.tab).toBe('destinations')
    expect(readViewPrefs().controlsTab).toBeNull()
    act(() => result.current.pick('metrics'))
    expect(result.current.tab).toBe('metrics')
    expect(start({ stored: readViewPrefs().controlsTab }).result.current.tab).toBe('metrics')
  })

  it("shows the tab the tutorial holds, gives the reader's back, and remembers neither", () => {
    const { result, rerender } = start({ stored: 'forecast' })
    rerender({ ...REST, stored: 'forecast', held: 'metrics' })
    expect(result.current.tab).toBe('metrics')
    rerender({ ...REST, stored: 'forecast' })
    expect(result.current.tab).toBe('forecast')
    expect(readViewPrefs().controlsTab).toBeNull()
  })

  // The sheet comes back when the area is done, onto the area's own row.
  it('turns to Destinations as an area is drawn, and stays there once it is done', () => {
    const { result, rerender } = start({ stored: 'forecast' })
    rerender({ ...REST, stored: 'forecast', drawing: true })
    expect(result.current.tab).toBe('destinations')
    rerender({ ...REST, stored: 'forecast' })
    expect(result.current.tab).toBe('destinations')
    expect(readViewPrefs().controlsTab).toBeNull()
  })
})
