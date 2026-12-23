import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import ResultsSummary from './ResultsSummary'
import { render } from '../testSupport/render'
import { resultRow, series } from '../testSupport/fixtures'
import { SR_ONLY, SUMMARY } from '../styles'
import { HOUR_MS } from '../utils/forecastWindow'
import { geoKey } from '../utils/points'
import { scoreRows } from '../utils/score/windowScore'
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

/** Each card's bars, which are a picture and hidden from a screen reader. */
const strips = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('li > [data-pick-strip][aria-hidden="true"]')]

function props(over: Partial<ComponentProps<typeof ResultsSummary>> = {}): ComponentProps<typeof ResultsSummary> {
  return {
    results: ROWS,
    field: over.results ?? ROWS,
    times: TIMES,
    sortBy: 'wind_avg_mph',
    sortDesc: true,
    byScore: true,
    over: 'window',
    emptyReason: null,
    fireWarnings: new Map(),
    closureWarnings: new Map(),
    avalancheRatings: new Map(),
    onRemove: () => {},
    onFocusResult: () => {},
    phone: false,
    ...over,
  }
}

/** The room the results have, which jsdom never measures. */
const wide = (px: number) => vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(px)

describe('ResultsSummary', () => {
  beforeEach(() => {
    // A desk with room for five.
    wide(1500)
  })
  afterEach(() => vi.restoreAllMocks())

  it('opens on the paragraph, with a pick for each of the top rows under it', () => {
    const { container } = render(<ResultsSummary {...props()} />)
    expect(container.querySelector('p')?.textContent).toMatch(/^Goat Mountain scores highest at 100 from /)
    const picks = screen.getAllByRole('listitem')
    expect(picks).toHaveLength(2)
    expect(picks[1].textContent).toMatch(/^Church Mountain51Best window.* to .*Clear and dry with very strong wind\./)
    expect(strips(container)).toHaveLength(2)
    // The day under its bars.
    expect(strips(container)[0].textContent).toBe('Thu')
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

  // The hour it is now, then the ones after it (record 0480).
  it('says right now over the current hour, and draws the hours after it', () => {
    const at = [TIMES[12]]
    const next = TIMES.slice(12)
    const ahead = { times: next, series: series({ wind_mph: next.map(() => 5), temp_f: next.map(() => 60), precip_in: next.map(() => 0), aqi: next.map(() => 20) }) }
    const now = ROWS.map((r) => ({ ...r, ahead, series: series({ wind_mph: [5], temp_f: [60], precip_in: [0], aqi: [20], cloud_deck_ft: [40_000] }) }))
    const { container } = render(<ResultsSummary {...props({ results: scoreRows(now, at), times: at, over: 'current' })} />)
    expect(screen.getAllByText('Right now')).toHaveLength(2)
    expect(screen.queryByText('Best window')).toBeNull()
    const strip = strips(container)[0]
    expect(strip.querySelectorAll('span[class*="flex-1"]')).toHaveLength(12)
    expect(strip.textContent).toMatch(/^Now\d/)
  })

  it('gives the table its reason where there is no row', () => {
    render(<ResultsSummary {...props({ results: [], emptyReason: 'No destinations found. Try a larger area.' })} />)
    expect(screen.getByText('No destinations found. Try a larger area.')).toBeTruthy()
  })

  // What ranks the report is the number and the bars, and the rest of the card is the same in every ranking.
  describe('a card', () => {
    it('leads with what ranks it, over the best window, and lists no other number', () => {
      render(<ResultsSummary {...props({ byScore: false, results: ROWS.map((r, i) => ({ ...r, wind_avg_mph: 30 - i })) })} />)
      const [goat] = screen.getAllByRole('listitem')
      expect(goat.textContent).toMatch(/^Goat Mountain30\.0 mphBest window/)
      expect(screen.queryByRole('button', { name: 'Forecast' })).toBeNull()
      expect(goat.textContent).not.toContain('Bluebird score')
    })

    describe('with a warning', () => {
      const church = geoKey(ROWS[1].latitude, ROWS[1].longitude)
      const at = { latitude: 47, longitude: -121 }
      const fire = (): PointSection => ({ kind: 'fire', layer: 'Active wildfire', title: '3.2 mi NW', warning: true, rows: [{ label: 'Name', value: 'Bear Creek' }], source: 'NIFC' })
      const closed = (): PointSection => ({ kind: 'closure-area', layer: 'Area closure', title: 'Order 12', warning: true, rows: [], source: 'US Forest Service' })
      const fireWarnings = new Map([[church, { ...at, miles: 3.2, name: 'Bear Creek', section: fire }]])
      const closureWarnings = new Map([[church, { ...at, name: 'Order 12', url: null, section: closed }]])
      const label = (name: RegExp) => screen.getByRole('button', { name })

      it('stands a label under the name, and adds nothing to the others', () => {
        render(<ResultsSummary {...props({ fireWarnings })} />)
        const [goat, other] = screen.getAllByRole('listitem')
        expect(goat.querySelector('[data-pick-warnings]')).toBeNull()
        expect(other.children[0].contains(label(/^Wildfire 3\.2 mi NW$/))).toBe(true)
        // Its header takes the warning's colour, and its neighbour's the plain one.
        expect(other.children[0].className).toContain(SUMMARY.warning)
        expect(goat.children[0].className).toContain(SUMMARY.plain)
        expect(other.querySelector('p')?.querySelector('button')).toBeNull()
      })

      it('gives each of several a label, which opens that one and closes again', () => {
        render(<ResultsSummary {...props({ fireWarnings, closureWarnings })} />)
        const button = label(/^Wildfire 3\.2 mi NW$/)
        // Heard and not seen, so two fit on a line.
        expect(screen.getByText('3.2 mi NW').className).toBe(SR_ONLY)
        expect(button.nextElementSibling).toBe(label(/^Closure$/))
        expect(document.body.textContent).not.toContain('Bear Creek')
        fireEvent.click(button)
        expect(button.getAttribute('aria-expanded')).toBe('true')
        expect(document.body.textContent).toContain('Active wildfire: 3.2 mi NW')
        expect(document.body.textContent).toContain('Bear Creek')
        expect(document.body.textContent).not.toContain('Order 12')
        fireEvent.keyDown(document, { key: 'Escape' })
        expect(button.getAttribute('aria-expanded')).toBe('false')
        fireEvent.click(label(/^Closure$/))
        expect(document.body.textContent).toContain('Area closure: Order 12')
        // The popup is headed by the warning and has a × of its own (record 0485).
        fireEvent.click(screen.getByRole('button', { name: 'Close' }))
        expect(label(/^Closure$/).getAttribute('aria-expanded')).toBe('false')
      })

      // Unhealthy air, read off the forecast the row already holds (#1134,
      // record 0489): the worst hour's AQI over 150.
      describe('of unhealthy air', () => {
        const withAir = (aqi_max: number | null) => ROWS.map((r, i) => (i === 1 ? { ...r, aqi_max } : r))

        it('labels it with its number, after the others, on the amber edge', () => {
          render(<ResultsSummary {...props({ results: withAir(162), fireWarnings })} />)
          const [goat, other] = screen.getAllByRole('listitem')
          const air = label(/^AQI 162$/)
          expect(label(/^Wildfire 3\.2 mi NW$/).nextElementSibling).toBe(air)
          expect(air.querySelector('svg')).not.toBeNull()
          expect(other.children[0].className).toContain(SUMMARY.warning)
          expect(other.children[0].className).not.toContain(SUMMARY.grave)
          expect(goat.querySelector('[data-pick-warnings]')).toBeNull()
        })

        it('keeps the amber edge at every level', () => {
          render(<ResultsSummary {...props({ results: withAir(480) })} />)
          const [, other] = screen.getAllByRole('listitem')
          expect(label(/^AQI 480$/)).toBeTruthy()
          expect(other.children[0].className).toContain(SUMMARY.warning)
          expect(other.children[0].className).not.toContain(SUMMARY.grave)
        })

        it("opens a popup headed by the metric and that number, over the EPA's category", () => {
          render(<ResultsSummary {...props({ results: withAir(162) })} />)
          expect(document.body.textContent).not.toContain('Unhealthy')
          fireEvent.click(label(/^AQI 162$/))
          expect(document.body.textContent).toContain('AQI: 162')
          expect(screen.getByText('Unhealthy')).toBeTruthy()
          fireEvent.click(screen.getByRole('button', { name: 'Close' }))
          expect(label(/^AQI 162$/).getAttribute('aria-expanded')).toBe('false')
        })

        it("opens as a section of a phone's sheet", () => {
          render(<ResultsSummary {...props({ results: withAir(250), phone: true })} />)
          fireEvent.click(label(/^AQI 250$/))
          const sheet = screen.getByRole('dialog', { name: 'Church Mountain' })
          expect(sheet.textContent).toContain('AQI: 250')
          expect(sheet.textContent).toContain('Very unhealthy')
        })

        it('labels nothing at 150, and nothing where there is no AQI', () => {
          for (const aqi of [150, null]) {
            const { unmount } = render(<ResultsSummary {...props({ results: withAir(aqi) })} />)
            expect(document.querySelector('[data-pick-warnings]'), String(aqi)).toBeNull()
            unmount()
          }
        })
      })

      it("opens a phone's sheet, headed by the destination", () => {
        render(<ResultsSummary {...props({ fireWarnings, phone: true })} />)
        fireEvent.click(label(/^Wildfire/))
        const sheet = screen.getByRole('dialog', { name: 'Church Mountain' })
        expect(sheet.textContent).toContain('Active wildfire: 3.2 mi NW')
      })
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
      Array.from({ length: 12 }, (_, i) => row(`Peak ${i + 1}`, 5 + 2 * i, -121 - i / 10)),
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

    // A press on the line makes that destination the first card on show (record 0483).
    it('makes a destination pressed on the line the first card, and names the last dot the mouse was on', () => {
      const line = shown.container.querySelector<HTMLElement>('[data-summary-spread] > div')!
      vi.spyOn(line, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 0, width: 1000 }))
      const dot = (name: string) => 10 * (100 - TWELVE.find((r) => r.name === name)!.score!)
      const spread = shown.container.querySelector<HTMLElement>('[data-summary-spread]')!
      // One ring, on the first card on show, named, and no number anywhere on the line.
      const ringed = () => line.querySelectorAll(`[class="${SUMMARY.spreadMarked}"]`).length
      expect(spread.getAttribute('aria-hidden')).toBe('true')
      expect(spread.textContent).toBe('100Peak 10')
      expect(ringed()).toBe(1)
      // The mouse names the dot it is on, and keeps it named between dots.
      fireEvent.pointerMove(spread, { pointerType: 'mouse', clientX: dot('Peak 9') + 5 })
      expect(spread.textContent).toBe('100Peak 90')
      fireEvent.pointerMove(spread, { pointerType: 'mouse', clientX: 2000 })
      expect(spread.textContent).toBe('100Peak 90')
      expect(ringed()).toBe(1)
      fireEvent.pointerDown(spread, { pointerType: 'mouse' })
      fireEvent.click(spread, { clientX: dot('Peak 7') + 5 })
      expect(names()).toEqual([7, 8, 9, 10, 11].map((n) => `Peak ${n}`))
      // A press on a card already on show makes it the first.
      fireEvent.click(spread, { clientX: dot('Peak 8') + 5 })
      expect(names()).toEqual([8, 9, 10, 11, 12].map((n) => `Peak ${n}`))
      // Near the end of the ranking a full set stands as near the front as it can.
      fireEvent.click(spread, { clientX: dot('Peak 11') + 5 })
      expect(names()).toEqual([8, 9, 10, 11, 12].map((n) => `Peak ${n}`))
      // Off the line, the ring and the name are the first card's on show; too
      // far from any dot for a mouse, so nothing turns.
      fireEvent.pointerLeave(spread)
      expect(spread.textContent).toBe('100Peak 80')
      fireEvent.click(spread, { clientX: 2000 })
      expect(names()[0]).toBe('Peak 8')
      // A touch takes the nearest wherever it lands, here past the left end, where the best stands.
      fireEvent.pointerDown(spread, { pointerType: 'touch' })
      fireEvent.click(spread, { clientX: -500 })
      expect(names()[0]).toBe('Peak 1')
    })

    it('keeps its place through a removal and starts over on a new ranking', () => {
      fireEvent.click(arrow('Next destinations'))
      shown.rerender(<ResultsSummary {...props({ results: TWELVE.filter((r) => r.name !== 'Peak 7') })} />)
      expect(names()).toEqual([6, 8, 9, 10, 11].map((n) => `Peak ${n}`))
      shown.rerender(<ResultsSummary {...props({ results: TWELVE, byScore: false })} />)
      expect(names()[0]).toBe('Peak 1')
    })
  })

  // As many cards as there is room for (the maintainer, 2026-12-18: "an ultrawide monitor should show many").
  describe('on a wide screen', () => {
    beforeEach(() => {
      wide(2000)
    })

    it('fills the width, and turns by as many as it shows', () => {
      const many = scoreRows(Array.from({ length: 12 }, (_, i) => row(`Peak ${i + 1}`, 5 + 2 * i, -121 - i / 10)), TIMES)
      render(<ResultsSummary {...props({ results: many })} />)
      const names = () => screen.getAllByRole('listitem').map((li) => li.querySelector('button')!.textContent)
      expect(names()).toHaveLength(6)
      fireEvent.click(screen.getByRole('button', { name: 'Next destinations' }))
      expect(names()).toEqual([7, 8, 9, 10, 11, 12].map((n) => `Peak ${n}`))
    })
  })

  // One at a time, turned by a finger or an arrow (record 0482).
  describe('on a phone', () => {
    const THREE = scoreRows([1, 2, 3].map((n) => row(`Peak ${n}`, 5 + 2 * n, -121 - n / 10)), TIMES)
    const shown = () => screen.getAllByRole('listitem').map((li) => li.querySelector('button')!.textContent)
    const swipe = (toX: number, toY = 300, type = 'pointerup') => {
      const at = (x: number, y: number) => ({ pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })
      fireEvent.pointerDown(screen.getAllByRole('listitem')[0], at(200, 300))
      fireEvent.pointerMove(document, at((200 + toX) / 2, (300 + toY) / 2))
      fireEvent.pointerMove(document, at(toX, toY))
      const drawn = document.querySelectorAll('li').length
      fireEvent(document, new PointerEvent(type, { ...at(toX, toY), bubbles: true }))
      return drawn
    }
    beforeEach(() => {
      wide(390)
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(390)
    })

    it('shows one card, says which it is, and turns it by the arrows', () => {
      render(<ResultsSummary {...props({ results: THREE, phone: true })} />)
      expect(shown()).toEqual(['Peak 1'])
      expect(screen.getByText('1 of 3')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Next destination' }))
      expect(shown()).toEqual(['Peak 2'])
      expect(screen.getByText('2 of 3')).toBeTruthy()
    })

    it('turns by a swipe, with the next card drawn beside it on the way, and stops at each end', () => {
      render(<ResultsSummary {...props({ results: THREE, phone: true })} />)
      expect(swipe(380)).toBe(2)
      expect(shown()).toEqual(['Peak 1'])
      swipe(40)
      expect(shown()).toEqual(['Peak 2'])
      expect(swipe(40)).toBe(3)
      expect(shown()).toEqual(['Peak 3'])
      swipe(360)
      expect(shown()).toEqual(['Peak 2'])
      // The cards beside it go with the finger.
      expect(document.querySelectorAll('li')).toHaveLength(1)
    })

    it('leaves a scroll alone, and a swipe the browser takes away', () => {
      render(<ResultsSummary {...props({ results: THREE, phone: true })} />)
      expect(swipe(150, 100)).toBe(1)
      expect(shown()).toEqual(['Peak 1'])
      swipe(40, 300, 'pointercancel')
      expect(shown()).toEqual(['Peak 1'])
    })

    it('says no place for the only destination', () => {
      render(<ResultsSummary {...props({ results: THREE.slice(0, 1), phone: true })} />)
      expect(screen.queryByText('1 of 1')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Next destination' })).toBeNull()
    })
  })

  it('draws no arrow where every destination has a card', () => {
    render(<ResultsSummary {...props()} />)
    expect(screen.queryByRole('button', { name: 'Next destinations' })).toBeNull()
  })
})
