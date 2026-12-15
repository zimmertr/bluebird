import { describe, expect, it } from 'vitest'
import ScoreCell from './ScoreCell'
import { render } from '../testSupport/render'
import { resultRow } from '../testSupport/fixtures'
import { TABLE } from '../styles'
import { SCORE_SCALE, colorOnScale, hexToRgb, scoreBadgeInk } from '../utils/colors'

const HOUR = 3_600_000
const T0 = Date.UTC(2026, 11, 12, 17)
const TIMES = [0, 1, 2, 3].map((h) => T0 + h * HOUR)
const rgb = (hex: string) => `rgb(${hexToRgb(hex).join(', ')})`

// The score in the table (PR 1048, task 8): the card's badge and the strip of
// the window's daylight hours, the best stretch marked.
describe('ScoreCell', () => {
  const row = resultRow({
    score: 72.4,
    score_hours: [40, 80, 90, null],
    score_lit: [true, true, true, true],
    best_start_ms: TIMES[1],
    best_end_ms: TIMES[2] + HOUR,
  })

  it('shows the score on a badge in its own colour', () => {
    const { container } = render(<ScoreCell row={row} times={TIMES} />)
    const badge = container.firstElementChild!.firstElementChild as HTMLElement
    expect(badge.className).toBe(TABLE.scoreBadge)
    expect(badge.textContent).toBe('72')
    expect(badge.style.background).toBe(rgb(colorOnScale(72, SCORE_SCALE)))
    expect(badge.style.color).toBe(rgb(scoreBadgeInk(72)))
    expect(container.textContent).toBe('72')
  })

  it('draws a bar per scored hour, as tall as its score, and marks the best stretch', () => {
    const { container } = render(<ScoreCell row={row} times={TIMES} />)
    const strip = container.querySelector('[aria-hidden="true"]')!
    const hours = [...strip.querySelectorAll(':scope > span > span')]
    expect(hours).toHaveLength(3)
    expect(hours.map((h) => (h.firstElementChild as HTMLElement).style.height)).toEqual(['40%', '80%', '90%'])
    expect(hours.map((h) => h.lastElementChild!.className)).toEqual([TABLE.stripRest, TABLE.stripBest, TABLE.stripBest])
  })

  it('draws no strip for a row with no scored hours', () => {
    const { container } = render(<ScoreCell row={resultRow({ score: 50 })} times={TIMES} />)
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
  })
})
