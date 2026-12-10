import { useRef } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import ScoreInfo from './ScoreInfo'
import { SCORING_PATH, SCORE_RULE_TEXT } from './ScoreRule'
import { render } from '../testSupport/render'

// What a card's score info button opens (record 0366): the rule on the one
// menu's card at a desk, in a sheet on a phone, closed by Escape.
function Info({ open = true, sheet = false, onOpenChange = () => {} }: { open?: boolean; sheet?: boolean; onOpenChange?: (open: boolean) => void }) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button ref={triggerRef}>About the Bluebird score</button>
      <ScoreInfo open={open} onOpenChange={onOpenChange} triggerRef={triggerRef} sheet={sheet} />
    </>
  )
}

describe('ScoreInfo', () => {
  it('draws nothing while shut', () => {
    render(<Info open={false} />)
    expect(screen.queryByText(SCORE_RULE_TEXT)).toBeNull()
  })

  it("opens on a desk with the score's name, the rule and the way to the Scoring page", () => {
    render(<Info />)
    expect(screen.getByText('Bluebird score')).toBeTruthy()
    expect(screen.getByText(SCORE_RULE_TEXT)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Open the Scoring page' }).getAttribute('href')).toBe(SCORING_PATH)
  })

  it('closes on Escape', () => {
    const onOpenChange = vi.fn()
    render(<Info onOpenChange={onOpenChange} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('stands in a sheet headed by the score on a phone', () => {
    render(<Info sheet />)
    expect(screen.getByRole('dialog', { name: 'Bluebird score' })).toBeTruthy()
    expect(screen.getByText(SCORE_RULE_TEXT)).toBeTruthy()
  })
})
