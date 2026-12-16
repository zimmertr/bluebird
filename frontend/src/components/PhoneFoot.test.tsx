import { describe, expect, it, vi } from 'vitest'
import PhoneFoot from './PhoneFoot'
import { render } from '../testSupport/render'
import { MAP_SLOT } from '../styles'

// The foot of a phone's map (#696): the map's own buttons over the results
// sheet (record 0433). Analyze stood under them until it joined the chip row
// (record 0448).
function foot(over: Partial<Parameters<typeof PhoneFoot>[0]> = {}) {
  return (
    <PhoneFoot
      mapButtonsPx={188}
      mapButtonsShown
      onCompassSlot={() => {}}
      onTerrainSlot={() => {}}
      onLocateSlot={() => {}}
      {...over}
    />
  )
}

describe('PhoneFoot', () => {
  // In a desk's order, each in a slot the map stands it in. They ride the
  // sheet by transform, go out of reach under a full one, and step off,
  // keeping their slots, where a sheet dragged high leaves them no room.
  it('hands up a slot for each map button, compass over 3D over locate', () => {
    const [onCompassSlot, onTerrainSlot, onLocateSlot] = [vi.fn(), vi.fn(), vi.fn()]
    const slots = { onCompassSlot, onTerrainSlot, onLocateSlot }
    const { rerender } = render(foot(slots))
    const [compass, terrain, locate] = [onCompassSlot, onTerrainSlot, onLocateSlot].map((f) => f.mock.calls[0][0] as HTMLElement)
    const column = compass.parentElement!
    expect([...column.children]).toEqual([compass, terrain, locate])
    for (const slot of column.children) expect(slot.className).toBe(MAP_SLOT.slot)
    expect(column.className).toBe(MAP_SLOT.stack)
    expect(column.style.bottom).toBe('188px')
    expect(column.style.transform).toBe('translateY(var(--sheet-shift, 0px))')
    expect([column.hasAttribute('data-map-overlay'), column.hasAttribute('inert')]).toEqual([true, false])

    rerender(foot({ ...slots, covered: true }))
    expect(column.hasAttribute('inert')).toBe(true)
    rerender(foot({ ...slots, mapButtonsShown: false }))
    expect(column.className.split(' ')).toContain(MAP_SLOT.away)
    expect([column.hasAttribute('data-map-overlay'), column.hasAttribute('inert')]).toEqual([false, true])
    expect(onLocateSlot).toHaveBeenCalledTimes(1)
  })
})
