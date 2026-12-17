import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import WelcomeModal from './WelcomeModal'
import { render } from '../testSupport/render'
import { BUTTON_PRIMARY, DIALOG_FOOT } from '../styles'

// The dialog's copy is settled; what this suite holds is the layout #687
// changed: both actions in one foot that stays in view while the body
// scrolls, at one height.
describe('WelcomeModal', () => {
  it('keeps both actions in the sticky foot, under the body', () => {
    render(<WelcomeModal onDismiss={() => {}} onTutorial={() => {}} />)
    const search = screen.getByRole('button', { name: 'Search now' })
    const tutorial = screen.getByRole('button', { name: 'Take the tutorial' })
    const foot = search.parentElement as HTMLElement
    expect(tutorial.parentElement).toBe(foot)
    expect(foot.className).toBe(DIALOG_FOOT.bar)
    // The foot is the card's last child, so the body scrolls above it.
    expect(foot.parentElement?.lastElementChild).toBe(foot)
    expect(foot.parentElement?.getAttribute('role')).toBe('dialog')
  })

  // A phone's map folds its credits from the first paint, which OpenStreetMap's
  // guideline allows where a splash screen carries its credit (record 0432),
  // so it stands in the foot, which is in view at every size.
  it("carries OpenStreetMap's credit in the foot, under the actions", () => {
    render(<WelcomeModal onDismiss={() => {}} onTutorial={() => {}} />)
    const credit = screen.getByRole('link', { name: '© OpenStreetMap contributors' })
    expect(credit.getAttribute('href')).toBe('https://www.openstreetmap.org/copyright')
    expect(credit.previousElementSibling).toBe(screen.getByRole('button', { name: 'Take the tutorial' }))
    expect(credit.className).toBe(DIALOG_FOOT.credit)
  })

  it('stands the tutorial at the primary height', () => {
    render(<WelcomeModal onDismiss={() => {}} onTutorial={() => {}} />)
    expect(screen.getByRole('button', { name: 'Search now' }).className).toBe(BUTTON_PRIMARY)
    expect(screen.getByRole('button', { name: 'Take the tutorial' }).className).toBe(DIALOG_FOOT.secondary)
  })

  it('dismisses, or starts the tour, from the foot', async () => {
    const onDismiss = vi.fn()
    const onTutorial = vi.fn()
    const { user } = render(<WelcomeModal onDismiss={onDismiss} onTutorial={onTutorial} />)
    await user.click(screen.getByRole('button', { name: 'Search now' }))
    await user.click(screen.getByRole('button', { name: 'Take the tutorial' }))
    expect(onDismiss).toHaveBeenCalledOnce()
    expect(onTutorial).toHaveBeenCalledOnce()
  })

  // Enter against the card is the "I have read this" key; on a button it is
  // that button's own click, so the dialog leaves it alone.
  it('dismisses on Enter against the card, and leaves Enter on a button to the button', () => {
    const onDismiss = vi.fn()
    render(<WelcomeModal onDismiss={onDismiss} onTutorial={() => {}} />)
    expect(document.activeElement).toBe(screen.getByRole('dialog'))
    fireEvent.keyDown(document, { key: 'Enter' })
    expect(onDismiss).toHaveBeenCalledOnce()
    screen.getByRole('button', { name: 'Take the tutorial' }).focus()
    fireEvent.keyDown(document, { key: 'Enter' })
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('holds the tour while a draw or a run is under way', () => {
    render(<WelcomeModal onDismiss={() => {}} onTutorial={() => {}} tutorialWaits />)
    expect((screen.getByRole('button', { name: 'Take the tutorial' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
