import { describe, expect, it } from 'vitest'
import { scoreMarks } from './scoreMarks'

// The table TJ approved on 2026-12-09, read off the curves (record 0366).
describe('scoreMarks', () => {
  it('reads each factor at fine, serious and dangerous', () => {
    expect(scoreMarks()).toEqual([
      { label: 'Visibility', fine: 'Clear', serious: 'In cloud', dangerous: '' },
      { label: 'Wind', fine: '10 mph', serious: '40 mph', dangerous: '50 mph' },
      { label: 'Precipitation', fine: 'None', serious: '0.1 in/hr', dangerous: '0.3 in/hr' },
      { label: 'AQI', fine: '50', serious: '200', dangerous: '300' },
      { label: 'Cold', fine: '40°F', serious: '-10°F', dangerous: '-20°F' },
      { label: 'Heat', fine: '75°F', serious: '100°F', dangerous: '105°F' },
    ])
  })
})
