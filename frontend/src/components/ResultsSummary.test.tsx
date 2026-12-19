import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import ResultsSummary from './ResultsSummary'
import { render } from '../testSupport/render'
import { resultRow, series } from '../testSupport/fixtures'
import { HOUR_MS } from '../utils/forecastWindow'
import { geoKey } from '../utils/points'
import { scoreRows } from '../utils/score/windowScore'

// A day in daylight at the fixture's summit, the second destination windier.
const TIMES = Array.from({ length: 24 }, (_, i) => Date.UTC(2099, 6, 9, 7) + i * HOUR_MS)
const all = (v: number) => TIMES.map(() => v)
const row = (name: string, wind: number, longitude: number) =>
  resultRow({
    name,
    longitude,
    elevation_ft: 6000,
    series: series({ wind_mph: all(wind), temp_f: all(60), precip_in: all(0), aqi: all(20), cloud_deck_ft: all(40_000) }),
  })
const ROWS = scoreRows([row('Goat Mountain', 5, -121.6), row('Church Mountain', 30, -121.8)], TIMES)

function props(over: Partial<ComponentProps<typeof ResultsSummary>> = {}): ComponentProps<typeof ResultsSummary> {
  return {
    results: ROWS,
    times: TIMES,
    sortBy: 'wind_avg_mph',
    sortDesc: true,
    byScore: true,
    over: 'window',
    emptyReason: null,
    onFocusResult: () => {},
    ...over,
  }
}

describe('ResultsSummary', () => {
  it('opens on the paragraph, with a pick for each of the top rows under it', () => {
    const { container } = render(<ResultsSummary {...props()} />)
    expect(container.querySelector('p')?.textContent).toMatch(/^Goat Mountain scores highest at 100 from /)
    const picks = screen.getAllByRole('listitem')
    expect(picks).toHaveLength(2)
    expect(picks[1].textContent).toMatch(/^51Church Mountain.*Clear and dry with very strong wind\.$/)
    // The strip is a picture of hours the words already give.
    expect(picks[0].querySelectorAll('[aria-hidden="true"]')).toHaveLength(1)
  })

  it('opens a destination from its name in either place', () => {
    const onFocusResult = vi.fn()
    render(<ResultsSummary {...props({ onFocusResult })} />)
    const names = screen.getAllByRole('button', { name: 'Goat Mountain' })
    expect(names).toHaveLength(2)
    for (const name of names) fireEvent.click(name)
    expect(onFocusResult.mock.calls.map(([r]) => r)).toEqual([ROWS[0], ROWS[0]])
  })

  // What the map's ring and a marker's light find a place by (record 0434).
  it('carries each destination by its marker key, in the paragraph and in its pick', () => {
    const { container } = render(<ResultsSummary {...props()} />)
    const keys = [...container.querySelectorAll<HTMLElement>('[data-results-summary] [data-key]')].map((el) => el.dataset.key)
    const [goat, church] = ROWS.map((r) => geoKey(r.latitude, r.longitude))
    expect(keys.slice(-2)).toEqual([goat, church])
    expect(keys[0]).toBe(goat)
  })

  it('draws no strip over one hour', () => {
    const at = [TIMES[12]]
    const now = ROWS.map((r) => ({ ...r, series: series({ wind_mph: [5], temp_f: [60], precip_in: [0], aqi: [20], cloud_deck_ft: [40_000] }) }))
    const { container } = render(<ResultsSummary {...props({ results: scoreRows(now, at), times: at, over: 'current' })} />)
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
  })

  it('gives the table its reason where there is no row', () => {
    render(<ResultsSummary {...props({ results: [], emptyReason: 'No destinations found. Try a larger area.' })} />)
    expect(screen.getByText('No destinations found. Try a larger area.')).toBeTruthy()
  })
})
