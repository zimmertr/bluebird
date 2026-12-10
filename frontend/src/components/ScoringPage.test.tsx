import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import ScoringPage from './ScoringPage'
import { SCORE_RULE_TEXT } from './ScoreRule'
import { SCORE_EXAMPLES } from '../utils/score/scoreExamples'
import { LOSS_CURVES } from '../utils/score/factors'
import { render } from '../testSupport/render'

// The score at full length (record 0366): the rule, each curve with its
// points, and the worked examples, every number from the scoring code.
describe('ScoringPage', () => {
  it('opens on the rule the info popup gives, with no link to itself', () => {
    render(<ScoringPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Scoring' })).toBeTruthy()
    expect(screen.getByText(SCORE_RULE_TEXT)).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'Open the Scoring page' })).toBeNull()
  })

  it("prints each curve's points as its table", () => {
    render(<ScoringPage />)
    const wind = screen.getByRole('heading', { level: 3, name: 'Wind' }).parentElement!
    const rows = within(wind).getAllByRole('row').slice(1)
    expect(rows.map((r) => [...r.querySelectorAll('td')].map((c) => Number(c.textContent)))).toEqual(
      LOSS_CURVES.wind.map(([x, y]) => [x, y]),
    )
  })

  it('lists every worked example', () => {
    render(<ScoringPage />)
    const table = screen.getByRole('columnheader', { name: 'Sky' }).closest('table')!
    expect(within(table).getAllByRole('row')).toHaveLength(SCORE_EXAMPLES.length + 1)
    expect(within(table).getAllByText('Nothing').length).toBeGreaterThan(0)
  })

  // Detailed diagrams (the maintainer, 2026-12-10): one for how an hour is
  // scored, one per curve, the skies, the day's best stretch and the colours.
  it('draws a diagram for each part of the rule', () => {
    render(<ScoringPage />)
    const names = screen.getAllByRole('img').map((d) => d.getAttribute('aria-label'))
    expect(names).toContainEqual(expect.stringMatching(/^One hour: \d+ kept of 100$/))
    expect(names).toContain('Visibility: what each sky costs an hour')
    expect(names).toContainEqual(expect.stringMatching(/^A day: the best \d+ hours average \d+$/))
    expect(names).toContain("The score's colours from 0 to 100")
    expect(names.filter((n) => n?.includes(': points lost by reading, in '))).toHaveLength(Object.keys(LOSS_CURVES).length)
  })
})
