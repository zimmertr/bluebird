import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import PanelFooter from './PanelFooter'
import { render } from '../testSupport/render'
import { CARD, CONTROLS_SHEET } from '../styles'

// The footer is the four document links: Analyze and its messages stand on
// the map at either width (record 0377).

type Props = ComponentProps<typeof PanelFooter>

function props(over: Partial<Props> = {}): Props {
  return { onTutorial: () => {}, ...over }
}

describe('PanelFooter', () => {
  it('links the tour at its path and starts it in place on a plain click', async () => {
    const onTutorial = vi.fn()
    const { user } = render(<PanelFooter {...props({ onTutorial })} />)
    const link = screen.getByRole('link', { name: 'Tutorial' })
    expect(link.getAttribute('href')).toBe('/tutorial')
    expect(link.getAttribute('target')).toBeNull()
    await user.click(link)
    expect(onTutorial).toHaveBeenCalledOnce()
  })

  it('answers no click on the tour link while it waits, and says so', async () => {
    const onTutorial = vi.fn()
    const { user } = render(<PanelFooter {...props({ onTutorial, tutorialWaits: true })} />)
    const link = screen.getByRole('link', { name: 'Tutorial' })
    expect(link.getAttribute('aria-disabled')).toBe('true')
    await user.click(link)
    expect(onTutorial).not.toHaveBeenCalled()
  })

  // Four links apart on space alone (record 0366).
  it('reads Tutorial, Scoring, Privacy, Terms with no dot between them', () => {
    render(<PanelFooter {...props()} />)
    const row = screen.getByRole('link', { name: 'Tutorial' }).parentElement!
    expect([...row.querySelectorAll('a')].map((a) => a.textContent)).toEqual(['Tutorial', 'Scoring', 'Privacy', 'Terms'])
    expect(row.textContent).not.toContain('·')
  })

  it('links the three document pages in a new tab', () => {
    render(<PanelFooter {...props()} />)
    for (const [name, href] of [
      ['Scoring', '/scoring'],
      ['Privacy', '/privacy'],
      ['Terms', '/terms'],
    ]) {
      const link = screen.getByRole('link', { name })
      expect(link.getAttribute('href')).toBe(href)
      expect(link.getAttribute('target')).toBe('_blank')
    }
  })

  // No Analyze, no count and no live region at either width: those are the
  // map's.
  it('draws the links alone at either width, as the foot of its card or its sheet', () => {
    for (const phone of [false, true]) {
      const { container, unmount } = render(<PanelFooter {...props({ phone })} />)
      expect(screen.queryByRole('button')).toBeNull()
      expect(screen.queryByRole('status')).toBeNull()
      expect(container.textContent).toBe('TutorialScoringPrivacyTerms')
      expect((container.firstElementChild as HTMLElement).className).toContain(phone ? CONTROLS_SHEET.foot : CARD.foot)
      unmount()
    }
  })
})
