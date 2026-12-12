import { describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import ScoreTryOut from './ScoreTryOut'
import { HOUR_EXAMPLE } from './ScoreDiagrams'
import { type ScoreExample, exampleScore } from '../utils/score/scoreExamples'
import { render } from '../testSupport/render'

// The Scoring page's hour to try (record 0366): every reading the reader
// moves re-scores the hour through the worked examples' own function.
const drawn = () => screen.getByRole('img').getAttribute('aria-label')
const label = (hour: ScoreExample) => `One hour: ${exampleScore(hour).score} kept of 100`

describe('ScoreTryOut', () => {
  it('opens on the worked hour', () => {
    render(<ScoreTryOut />)
    expect(drawn()).toBe(label(HOUR_EXAMPLE))
  })

  it('re-scores the hour as a slider moves', () => {
    render(<ScoreTryOut />)
    fireEvent.change(screen.getByRole('slider', { name: 'Wind' }), { target: { value: '45' } })
    fireEvent.change(screen.getByRole('slider', { name: 'AQI' }), { target: { value: '200' } })
    expect(drawn()).toBe(label({ ...HOUR_EXAMPLE, windMph: 45, aqi: 200 }))
    expect(screen.getByRole('slider', { name: 'Wind' }).getAttribute('aria-valuetext')).toBe('45 mph')
  })

  it('takes a sky, and a cloud base only under cloud', async () => {
    const { user } = render(<ScoreTryOut />)
    await user.click(screen.getByRole('button', { name: 'In cloud' }))
    expect(screen.getByRole('button', { name: 'In cloud' }).getAttribute('aria-pressed')).toBe('true')
    expect(drawn()).toBe(label({ ...HOUR_EXAMPLE, sky: { kind: 'in-cloud' } }))
    expect(screen.queryByRole('slider', { name: 'Cloud base' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Under cloud' }))
    fireEvent.change(screen.getByRole('slider', { name: 'Cloud base' }), { target: { value: '1000' } })
    expect(drawn()).toBe(label({ ...HOUR_EXAMPLE, sky: { kind: 'under', overheadFt: 1000 } }))
  })
})
