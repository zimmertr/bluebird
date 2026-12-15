import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import ControlsTabs from './ControlsTabs'
import { render } from '../testSupport/render'
import { controlsPanelId } from '../utils/controlsSummary'

// The three tabs at the top of a phone's Controls sheet (record 0427).
describe('ControlsTabs', () => {
  it('is a tab a section, the one that is up marked and the only Tab stop', () => {
    render(<ControlsTabs tab="forecast" onPick={() => {}} />)
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Destinations', 'Forecast', 'Metrics'])
    expect(tabs.map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false'])
    expect(tabs.map((t) => t.tabIndex)).toEqual([-1, 0, -1])
    expect(tabs[1].getAttribute('aria-controls')).toBe(controlsPanelId('forecast'))
    expect(screen.getByRole('tablist', { name: 'Controls' })).toBeTruthy()
  })

  it('picks the tab pressed', async () => {
    const onPick = vi.fn()
    const { user } = render(<ControlsTabs tab="destinations" onPick={onPick} />)
    await user.click(screen.getByRole('tab', { name: 'Metrics' }))
    expect(onPick).toHaveBeenCalledExactlyOnceWith('metrics')
  })

  it('moves along with the arrow keys, round either end, and to the ends with Home and End', async () => {
    const onPick = vi.fn()
    const { user } = render(<ControlsTabs tab="destinations" onPick={onPick} />)
    screen.getByRole('tab', { name: 'Destinations' }).focus()
    await user.keyboard('{ArrowRight}')
    expect(onPick).toHaveBeenLastCalledWith('forecast')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Forecast' }))
    // The tab that is up is still Destinations here, so left of it is the last.
    await user.keyboard('{ArrowLeft}')
    expect(onPick).toHaveBeenLastCalledWith('metrics')
    await user.keyboard('{Home}')
    expect(onPick).toHaveBeenLastCalledWith('destinations')
    await user.keyboard('{End}')
    expect(onPick).toHaveBeenLastCalledWith('metrics')
  })
})
