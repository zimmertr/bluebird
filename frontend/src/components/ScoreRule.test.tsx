import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import ScoreRule, { SCORE_LIMITS_TEXT, SCORING_PATH } from './ScoreRule'
import { render } from '../testSupport/render'
import { SCORE_RULE } from '../styles'

// The rule, the line over the table and the table, every number read from
// the scoring code (record 0366).
describe('ScoreRule', () => {
  it('draws the table with the three heads and a row per factor', () => {
    render(<ScoreRule />)
    for (const head of ['Fine', 'Serious', 'Dangerous']) expect(screen.getByRole('columnheader', { name: head })).toBeTruthy()
    for (const row of ['Visibility', 'Wind', 'Precipitation', 'AQI', 'Cold', 'Heat'])
      expect(screen.getByRole('rowheader', { name: row })).toBeTruthy()
    expect(screen.getByText('A serious problem takes 70 points from an hour. A dangerous one takes all 100.')).toBeTruthy()
  })

  it('links to the Scoring page only where asked', () => {
    const { unmount } = render(<ScoreRule />)
    expect(screen.queryByRole('link')).toBeNull()
    unmount()
    render(<ScoreRule link />)
    expect(screen.getByRole('link', { name: 'Scoring page' }).getAttribute('href')).toBe(SCORING_PATH)
  })

  // The card says what the score cannot see, where every score's (i) opens
  // it; the page lists each in a section of its own (record 0387).
  it('says what the score does not read on the card, and leaves it to the page there', () => {
    const { unmount } = render(<ScoreRule />)
    expect(screen.queryByText(SCORE_LIMITS_TEXT)).toBeNull()
    unmount()
    render(<ScoreRule tier="card" link />)
    expect(screen.getByText(SCORE_LIMITS_TEXT).className).toBe(SCORE_RULE.card.body)
    expect(SCORE_LIMITS_TEXT).toBe(
      'The score reads the weather alone, not avalanche danger, snow on the ground or trail conditions.',
    )
  })

  // The page reads at its own size, the (i)'s card at a map menu's (TJ,
  // 2026-12-11).
  it('sets its words at the tier it is asked for', () => {
    const { unmount } = render(<ScoreRule />)
    expect(screen.getByText(/^A score of 100/).className).toBe(SCORE_RULE.page.body)
    unmount()
    render(<ScoreRule tier="card" />)
    expect(screen.getByText(/^A score of 100/).className).toBe(SCORE_RULE.card.body)
  })
})
