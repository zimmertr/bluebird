import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import MapDrawBar from './MapDrawBar'
import { render } from '../testSupport/render'
import { DRAW_BAR, DRAW_BAR_NAME, STATUS } from '../styles'

// The draw bar on the map while a ring is drawn, at both widths (records
// 0384 and 0455): the area's name, the readout, Done and Cancel.

type Props = ComponentProps<typeof MapDrawBar>

function bar(over: Partial<Props> = {}) {
  const props: Props = {
    drawPointCount: 0,
    draftName: '',
    onDraftNameChange: () => {},
    areaNumber: 1,
    draftAreaKm2: null,
    areaTooLarge: false,
    maxAreaKm2: 100_000,
    onDone: () => {},
    onCancel: () => {},
    ...over,
  }
  return <MapDrawBar {...props} />
}

describe('MapDrawBar', () => {
  // The approved readout (record 0355): what to do, how far the ring is from
  // an area, then both ways to finish.
  it('says what to do, then counts to three, then names both ways to finish', () => {
    const { rerender } = render(bar())
    expect(screen.getByText('Press the map to place points')).toBeTruthy()
    rerender(bar({ drawPointCount: 2 }))
    expect(screen.getByText('2 of 3 points placed')).toBeTruthy()
    rerender(bar({ drawPointCount: 4, draftAreaKm2: 779 }))
    expect(screen.getByText('4 points placed. Press Done or Analyze.')).toBeTruthy()
    expect(screen.getByText('~779 km²')).toBeTruthy()
  })

  // Past the cap the size says so, and says it alone, in the error ink.
  it('names the cap past it, alone', () => {
    render(bar({ drawPointCount: 4, draftAreaKm2: 120_000, areaTooLarge: true }))
    expect(screen.getByText(/~120,000 km² \(max 100,000 km²\)/).className).toBe(STATUS.error)
    expect(screen.queryByText(/points placed/)).toBeNull()
  })

  // Done waits for a ring of three points, and Enter in the name is Done once
  // it can be.
  it('runs Done from its button or Enter once the ring has three points, and Cancel at any time', async () => {
    const onDone = vi.fn()
    const onCancel = vi.fn()
    const onDraftNameChange = vi.fn()
    const { user, rerender } = render(bar({ drawPointCount: 2, onDone, onCancel, onDraftNameChange, areaNumber: 2 }))
    const done = () => screen.getByRole('button', { name: 'Done' }) as HTMLButtonElement
    const name = () => screen.getByRole('textbox', { name: 'Area name' }) as HTMLInputElement
    expect(done().disabled).toBe(true)
    expect(name().placeholder).toBe('Area 2')
    expect(name().className).toBe(DRAW_BAR_NAME)
    await user.type(name(), 'F{Enter}')
    expect(onDraftNameChange).toHaveBeenLastCalledWith('F')
    expect(onDone).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onCancel).toHaveBeenCalledOnce()
    rerender(bar({ drawPointCount: 3, onDone, onCancel, draftName: 'Foobar' }))
    expect(name().value).toBe('Foobar')
    await user.type(name(), '{Enter}')
    await user.click(done())
    expect(onDone).toHaveBeenCalledTimes(2)
  })

  // Area greys under the press that starts the ring, and a phone's sheet
  // shuts over it, so Cancel takes the keyboard either left behind (#576).
  it('takes the keyboard a drawing left behind on Cancel', () => {
    ;(document.activeElement as HTMLElement | null)?.blur()
    render(bar())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('button', { name: 'Cancel' }).closest('div')!.className).toBe(DRAW_BAR)
  })
})
