import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import AvalancheNotice from './AvalancheNotice'
import { render } from '../testSupport/render'

function setup() {
  const onAgree = vi.fn()
  const onDecline = vi.fn()
  const { user } = render(<AvalancheNotice onAgree={onAgree} onDecline={onDecline} />)
  return { user, onAgree, onDecline, card: screen.getByRole('alertdialog') }
}

describe('AvalancheNotice', () => {
  // The maintainer's wording, 2026-12-18. It is what a reader agrees to, so a
  // change here raises AVALANCHE_TERMS in viewPrefs.ts in the same edit.
  it('says the approved words, whole', () => {
    const { card } = setup()
    expect([...card.querySelectorAll('h2, p')].map((el) => el.textContent)).toEqual([
      'Avalanche danger is not safety advice',
      'Do not use Bluebird Forecast to determine whether or not it is safe to move through avalanche terrain. This data is obtained from avalanche.org. The data can be late, inaccurate, or missing. And each forecast covers an entire zone, not a specific slope.',
      'Before every trip, read the full forecast from your local avalanche center at avalanche.org.',
    ])
    expect(card.getAttribute('aria-labelledby')).toBe(screen.getByRole('heading').id)
    for (const link of screen.getAllByRole('link', { name: 'avalanche.org' })) {
      expect(link.getAttribute('href')).toBe('https://avalanche.org')
    }
  })

  it('agrees on its one button', async () => {
    const { user, onAgree, onDecline } = setup()
    await user.click(screen.getByRole('button', { name: 'I agree' }))
    expect(onAgree).toHaveBeenCalledOnce()
    expect(onDecline).not.toHaveBeenCalled()
  })

  // Every other way out declines, so nobody agrees by accident.
  it('declines on Cancel, Escape, Enter on the card and a press beside it', async () => {
    const { user, onAgree, onDecline, card } = setup()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    card.focus()
    fireEvent.keyDown(document, { key: 'Enter' })
    await user.click(card.parentElement!)
    expect(onDecline).toHaveBeenCalledTimes(4)
    await user.click(card)
    expect(onDecline).toHaveBeenCalledTimes(4)
    expect(onAgree).not.toHaveBeenCalled()
  })

  // The desk's Layers card under it closes on any press the document hears.
  it('keeps its presses from the menu under it', async () => {
    const { user } = setup()
    const heard = vi.fn()
    document.addEventListener('pointerdown', heard)
    await user.click(screen.getByRole('button', { name: 'I agree' }))
    document.removeEventListener('pointerdown', heard)
    expect(heard).not.toHaveBeenCalled()
  })
})
