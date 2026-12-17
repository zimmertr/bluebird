import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import BottomSheet, { type KeptSheet } from './BottomSheet'
import { MenuSelect } from './Menu'
import { ScoreInfoButton } from './ScoreInfo'
import { render } from '../testSupport/render'
import { SHEET_PAGE } from '../styles'

// A menu opened from inside a phone's Controls sheet is a page of that sheet
// (record 0450): its title and its rows over the tabs, with an arrow back to
// them, rather than a second sheet over the first.
const KEPT: KeptSheet = { open: true, tourRuns: false, held: null, restPx: 540, onHeld: () => {} }
const OPTIONS = [
  { value: 'gfs', label: 'NOAA GFS' },
  { value: 'icon', label: 'DWD ICON' },
]

function Controls({ open = true, onClose = () => {} }: { open?: boolean; onClose?: () => void }) {
  const [model, setModel] = useState('gfs')
  return (
    <BottomSheet heading="Controls" onClose={onClose} kept={{ ...KEPT, open }}>
      <MenuSelect label="Model" shape="field" value={model} options={OPTIONS} onChange={setModel} className="w-40" sheet />
    </BottomSheet>
  )
}

const field = (reads: string) => screen.getByRole('button', { name: `Model ${reads}`, hidden: true })
const page = () => screen.getByRole('dialog', { name: 'Model' })

describe('SheetPage', () => {
  it("takes the Controls sheet over with the menu's name, its rows and a way back", async () => {
    const { user } = render(<Controls />)
    await user.click(field('NOAA GFS'))
    // Inside the sheet it was opened from, not at the end of the body.
    expect(screen.getByRole('dialog', { name: 'Controls' }).contains(page())).toBe(true)
    expect(page().className).toBe(SHEET_PAGE.page)
    expect(within(page()).getByRole('listbox', { name: 'Model' })).toBeTruthy()
    await user.click(within(page()).getByRole('button', { name: 'Model' }))
    expect(screen.queryByRole('dialog', { name: 'Model' })).toBeNull()
    expect(document.activeElement).toBe(field('NOAA GFS'))
  })

  it('goes back on a pick', async () => {
    const { user } = render(<Controls />)
    await user.click(field('NOAA GFS'))
    await user.click(screen.getByRole('option', { name: 'DWD ICON' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Model' })).toBeNull())
    expect(field('DWD ICON')).toBeTruthy()
  })

  // One step at a time: the page holds the keyboard, so the sheet under it
  // does not hear the key.
  it('goes back on Escape and leaves the sheet up, which its own Done shuts', async () => {
    const onClose = vi.fn()
    const { user } = render(<Controls onClose={onClose} />)
    await user.click(field('NOAA GFS'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Model' })).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    await user.click(field('NOAA GFS'))
    await user.click(within(page()).getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('goes with the sheet, so the sheet opens next on its tabs', async () => {
    const { user, rerender } = render(<Controls />)
    await user.click(field('NOAA GFS'))
    rerender(<Controls open={false} />)
    expect(screen.queryByRole('dialog', { name: 'Model', hidden: true })).toBeNull()
  })

  // The score's explanation opens from Metrics and from a marker card, where
  // no sheet stands, so it is a sheet of its own in both (record 0457).
  it("opens the score's explanation as a sheet of its own over the Controls sheet", async () => {
    const { user } = render(
      <BottomSheet heading="Controls" onClose={() => {}} kept={KEPT}>
        <ScoreInfoButton sheet />
      </BottomSheet>,
    )
    await user.click(screen.getByRole('button', { name: /Bluebird score/, hidden: true }))
    const sheet = screen.getByRole('dialog', { name: 'Bluebird score' })
    expect(screen.getByRole('dialog', { name: 'Controls', hidden: true }).contains(sheet)).toBe(false)
    expect(sheet.className).not.toBe(SHEET_PAGE.page)
    expect(within(sheet).queryByRole('button', { name: 'Bluebird score' })).toBeNull()
  })
})
