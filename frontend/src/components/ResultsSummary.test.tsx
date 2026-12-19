import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import ResultsSummary from './ResultsSummary'
import { render } from '../testSupport/render'
import { resultRow, series } from '../testSupport/fixtures'
import { HOUR_MS } from '../utils/forecastWindow'
import { geoKey } from '../utils/points'
import { scoreRows } from '../utils/score/windowScore'
import { MODEL_COL, displayedColumns } from '../utils/tableColumns'
import type { PointSection } from '../utils/pointReadout'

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

const COLUMNS = displayedColumns([], { pointSample: false })
/** How many cards draw a strip of hours, which is a picture and hidden from a screen reader. */
const strips = (root: HTMLElement) => root.querySelectorAll('[data-results-summary] li > span[aria-hidden="true"]').length

function props(over: Partial<ComponentProps<typeof ResultsSummary>> = {}): ComponentProps<typeof ResultsSummary> {
  return {
    results: ROWS,
    times: TIMES,
    sortBy: 'wind_avg_mph',
    sortDesc: true,
    byScore: true,
    over: 'window',
    emptyReason: null,
    fireWarnings: new Map(),
    closureWarnings: new Map(),
    avalancheRatings: new Map(),
    columns: COLUMNS,
    modelId: 'gfs_seamless',
    modelFallbackLabel: 'NOAA GFS',
    onRemove: () => {},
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
    expect(picks[1].textContent).toMatch(/^51Church Mountain.*Clear and dry with very strong wind\./)
    // The strip is a picture of hours the words already give.
    expect(strips(container)).toBe(2)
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
    expect(strips(container)).toBe(0)
  })

  it('gives the table its reason where there is no row', () => {
    render(<ResultsSummary {...props({ results: [], emptyReason: 'No destinations found. Try a larger area.' })} />)
    expect(screen.getByText('No destinations found. Try a larger area.')).toBeTruthy()
  })

  // Each card is its marker's (#956): the dangers, the score and the forecast.
  describe('a card', () => {
    const fold = (name: string) => screen.getAllByRole('button', { name })
    const open = (name: string) => fold(name).map((b) => b.getAttribute('aria-expanded'))

    it('opens on the score with the forecast folded, and folds a section on every card', () => {
      const { container } = render(<ResultsSummary {...props()} />)
      expect(open('Bluebird score')).toEqual(['true', 'true'])
      expect(open('Forecast')).toEqual(['false', 'false'])
      expect(container.textContent).toContain('NOAA GFS')
      fireEvent.click(fold('Forecast')[1])
      expect(open('Forecast')).toEqual(['true', 'true'])
      // The chevron pressed keeps the keyboard through the rewrite.
      expect(document.activeElement).toBe(fold('Forecast')[1])
      fireEvent.click(fold('Forecast')[0])
      expect(open('Forecast')).toEqual(['false', 'false'])
    })

    it('opens on the danger the table warns of, on that destination alone', () => {
      const section = (): PointSection => ({ kind: 'fire', layer: 'Active wildfire', title: '3.2 mi NW', warning: true, opens: true, rows: [], source: 'NIFC' })
      const church = geoKey(ROWS[1].latitude, ROWS[1].longitude)
      const near = { miles: 3.2, name: 'Bear Creek', latitude: 47, longitude: -121, section }
      render(<ResultsSummary {...props({ fireWarnings: new Map([[church, near]]) })} />)
      const [goat, other] = screen.getAllByRole('listitem')
      expect(goat.textContent).not.toContain('Active wildfire')
      expect(other.textContent).toContain('Active wildfire: 3.2 mi NW')
      expect(open('Active wildfire')).toEqual(['true'])
    })

    it('takes its destination out of the report', () => {
      const onRemove = vi.fn()
      render(<ResultsSummary {...props({ onRemove })} />)
      fireEvent.click(screen.getByRole('button', { name: 'Remove Church Mountain' }))
      expect(onRemove).toHaveBeenCalledWith(ROWS[1])
    })
  })

  // With more rows than cards, an arrow either side turns to the next five.
  describe('with more destinations than cards', () => {
    const TWELVE = scoreRows(
      Array.from({ length: 12 }, (_, i) => row(`Peak ${i + 1}`, 5 + i, -121 - i / 10)),
      TIMES,
    )
    const names = () => screen.getAllByRole('listitem').map((li) => li.querySelector('button')!.textContent)
    const arrow = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
    let shown: ReturnType<typeof render>
    beforeEach(() => {
      shown = render(<ResultsSummary {...props({ results: TWELVE })} />)
    })

    it('turns five at a time, ends on a full set, and stops at each end', () => {
      expect(names()).toEqual([1, 2, 3, 4, 5].map((n) => `Peak ${n}`))
      expect(arrow('Previous destinations').disabled).toBe(true)
      fireEvent.click(arrow('Next destinations'))
      expect(names()).toEqual([6, 7, 8, 9, 10].map((n) => `Peak ${n}`))
      fireEvent.click(arrow('Next destinations'))
      expect(names()).toEqual([8, 9, 10, 11, 12].map((n) => `Peak ${n}`))
      expect(arrow('Next destinations').disabled).toBe(true)
      // The paragraph is about every row, whichever are shown.
      expect(shown.container.querySelector('p')?.textContent).toContain('Peak 1')
    })

    it('keeps its place through a removal and starts over on a new ranking', () => {
      fireEvent.click(arrow('Next destinations'))
      shown.rerender(<ResultsSummary {...props({ results: TWELVE.filter((r) => r.name !== 'Peak 7') })} />)
      expect(names()).toEqual([6, 8, 9, 10, 11].map((n) => `Peak ${n}`))
      shown.rerender(<ResultsSummary {...props({ results: TWELVE, byScore: false })} />)
      expect(names()[0]).toBe('Peak 1')
    })
  })

  it('draws no arrow where every destination has a card', () => {
    render(<ResultsSummary {...props()} />)
    expect(screen.queryByRole('button', { name: 'Next destinations' })).toBeNull()
  })
})
