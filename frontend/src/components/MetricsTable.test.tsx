import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import MetricsTable from './MetricsTable'
import { AGGREGATE, DEFAULT_FAMILY_KEY, FAMILY_KEYS, NOUN, RANKED_FAMILIES, windowAggregate } from '../metrics'
import { NO_CONSTRAINTS } from '../utils/analysis/clientAnalyze'
import { DEFAULT_LIMIT } from '../utils/url/urlState'
import { render } from '../testSupport/render'

// The ranking and the bounds in one table: the direction, the results cap and
// the elevation's bounds, a line, then one row per metric with its radio, its aggregate dropdown and its two
// boxes, and Clear filters under them. Every control here reports to App and
// nothing needs an Analyze.

type Props = ComponentProps<typeof MetricsTable>

function props(over: Partial<Props> = {}): Props {
  const noop = () => {}
  return {
    sortBy: DEFAULT_FAMILY_KEY.precip,
    setSortBy: noop,
    sortDesc: false,
    byScore: false,
    onRankByScore: noop,
    tripHours: 8,
    setTripHours: noop,
    setSortDesc: noop,
    rowKeys: { ...DEFAULT_FAMILY_KEY },
    over: 'window',
    constraints: NO_CONSTRAINTS,
    setConstraints: noop,
    onClearFilters: noop,
    limit: DEFAULT_LIMIT,
    setLimit: noop,
    maxLimit: 1500,
    ...over,
  }
}

const results = () => screen.getByRole('spinbutton', { name: /results$/ })
const clear = () => screen.getByRole('button', { name: 'Clear filters' }) as HTMLButtonElement

describe('MetricsTable', () => {
  it('sets the direction from the pressed half', async () => {
    const setSortDesc = vi.fn()
    const { user } = render(<MetricsTable {...props({ setSortDesc })} />)
    expect(screen.getByRole('button', { name: 'Lowest' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Highest' }))
    expect(setSortDesc).toHaveBeenCalledWith(true)
  })

  it('ranks by a row through its own aggregate choice', async () => {
    const setSortBy = vi.fn()
    const { user } = render(<MetricsTable {...props({ setSortBy })} />)
    await user.click(screen.getByRole('radio', { name: NOUN.wind }))
    expect(setSortBy).toHaveBeenCalledWith(DEFAULT_FAMILY_KEY.wind)
  })

  it('draws one row per ranked metric, in order', () => {
    render(<MetricsTable {...props()} />)
    // By identity per index: toEqual compares DOM nodes structurally, and the
    // radios are alike, so it would pass a reversed list.
    // The score's radio leads them (record 0359).
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(RANKED_FAMILIES.length + 1)
    expect(radios[0]).toBe(screen.getByRole('radio', { name: 'Bluebird score' }))
    RANKED_FAMILIES.forEach((f, i) => expect(radios[i + 1]).toBe(screen.getByRole('radio', { name: NOUN[f] })))
  })

  // One number for the whole day out (record 0359): its radio is the checked
  // one while it ranks, no metric's is, its own direction is lit (record
  // 0440), and a press on it asks for the score.
  it('checks the score alone while it ranks, and asks for it on a press', () => {
    const onRankByScore = vi.fn()
    const setSortDesc = vi.fn()
    const { rerender } = render(
      <MetricsTable {...props({ byScore: true, sortDesc: true, setSortDesc, onRankByScore })} />,
    )
    expect((screen.getByRole('radio', { name: 'Bluebird score' }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Lowest' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Highest' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Lowest' }))
    expect(setSortDesc).toHaveBeenLastCalledWith(false)
    rerender(<MetricsTable {...props({ byScore: false, onRankByScore })} />)
    expect((screen.getByRole('radio', { name: 'Bluebird score' }) as HTMLInputElement).checked).toBe(false)
    fireEvent.click(screen.getByRole('radio', { name: 'Bluebird score' }))
    expect(onRankByScore).toHaveBeenCalledTimes(1)
  })

  // A desk picks the aggregate from the one menu's card (record 0201), and a
  // phone from the same menu's sheet (record 0252). Both name the choice alike.
  // The score's (i) stands beside the score's name at both widths (records
  // 0386 and 0414), outside the radio's label.
  it("opens the score's rule from the (i) beside the score's name at a desk", async () => {
    const { user } = render(<MetricsTable {...props()} />)
    const info = screen.getByRole('button', { name: 'About the Bluebird score' })
    const name = screen.getByRole('radio', { name: 'Bluebird score' }).closest('label')!
    expect(name.nextElementSibling).toBe(info)
    expect(name.contains(info)).toBe(false)
    await user.click(info)
    expect(screen.getByRole('link', { name: 'Scoring page' })).toBeTruthy()
  })

  it("stands the score's (i) beside its name on a phone too", () => {
    render(<MetricsTable {...props({ phone: true })} />)
    const info = screen.getByRole('button', { name: 'About the Bluebird score' })
    const name = screen.getByRole('radio', { name: 'Bluebird score' }).closest('label')!
    expect(name.nextElementSibling).toBe(info)
    expect(screen.getAllByRole('button', { name: 'About the Bluebird score' })).toHaveLength(1)
  })

  it('ranks by a new aggregate from the menu', async () => {
    const setSortBy = vi.fn()
    const { user } = render(<MetricsTable {...props({ setSortBy })} />)
    const other = FAMILY_KEYS.temp.find((k) => k !== DEFAULT_FAMILY_KEY.temp)!
    expect(screen.queryAllByRole('combobox')).toEqual([])
    const field = screen.getByRole('button', { name: new RegExp(`^${NOUN.temp} aggregate `) })
    await user.click(field)
    await user.click(screen.getByRole('option', { name: windowAggregate(other) }))
    expect(setSortBy).toHaveBeenCalledWith(other)
    expect(document.activeElement).toBe(field)
  })

  it('ranks by a new aggregate from a sheet on a phone', async () => {
    const setSortBy = vi.fn()
    const { user } = render(<MetricsTable {...props({ setSortBy, phone: true })} />)
    const other = FAMILY_KEYS.temp.find((k) => k !== DEFAULT_FAMILY_KEY.temp)!
    expect(screen.queryAllByRole('combobox')).toEqual([])
    const field = screen.getByRole('button', { name: new RegExp(`^${NOUN.temp} aggregate `) })
    expect(field.getAttribute('aria-haspopup')).toBe('dialog')
    await user.click(field)
    const sheet = screen.getByRole('dialog', { name: `${NOUN.temp} aggregate` })
    await user.click(within(sheet).getByRole('option', { name: windowAggregate(other) }))
    expect(setSortBy).toHaveBeenCalledWith(other)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('hides every aggregate choice for a single-hour window', () => {
    render(<MetricsTable {...props({ over: 'current' })} />)
    expect(screen.queryAllByRole('button', { name: / aggregate / })).toEqual([])
    render(<MetricsTable {...props({ over: 'current', phone: true })} />)
    expect(screen.queryAllByRole('button', { name: / aggregate / })).toEqual([])
  })

  it('sets a bound from its box and clears it from an empty one', () => {
    const setConstraints = vi.fn()
    const { rerender } = render(<MetricsTable {...props({ setConstraints })} />)
    const ceiling = screen.getByRole('spinbutton', { name: new RegExp(`^${NOUN.wind} ${AGGREGATE.maximum}\\.`) })
    fireEvent.change(ceiling, { target: { value: '20' } })
    expect(setConstraints).toHaveBeenLastCalledWith({ ...NO_CONSTRAINTS, maxWindMph: 20 })
    rerender(<MetricsTable {...props({ setConstraints, constraints: { ...NO_CONSTRAINTS, maxWindMph: 20 } })} />)
    fireEvent.change(ceiling, { target: { value: '' } })
    expect(setConstraints).toHaveBeenLastCalledWith({ ...NO_CONSTRAINTS, maxWindMph: null })
  })

  // The wind's ceiling reads the windiest sustained hour (#584): the app holds
  // no gust (record 0124), so the hint names what the box compares.
  it('names the windiest hour in the wind ceiling and the calmest in its floor', () => {
    render(<MetricsTable {...props()} />)
    expect(
      screen.getByRole('spinbutton', {
        name: `${NOUN.wind} ${AGGREGATE.maximum}. The windiest hour must be at most this.`,
      }),
    ).toBeTruthy()
    expect(
      screen.getByRole('spinbutton', {
        name: `${NOUN.wind} ${AGGREGATE.minimum}. The calmest hour must be at least this.`,
      }),
    ).toBeTruthy()
  })

  it('clamps the results cap to the published ceiling, and reads empty as the default', () => {
    const setLimit = vi.fn()
    const { rerender } = render(<MetricsTable {...props({ setLimit })} />)
    expect((results() as HTMLInputElement).value).toBe('')
    fireEvent.change(results(), { target: { value: '99999' } })
    expect(setLimit).toHaveBeenLastCalledWith(1500)
    rerender(<MetricsTable {...props({ setLimit, limit: 300 })} />)
    fireEvent.change(results(), { target: { value: '' } })
    expect(setLimit).toHaveBeenLastCalledWith(DEFAULT_LIMIT)
  })

  describe('Clear filters', () => {
    it('is drawn and disabled with nothing to clear', () => {
      render(<MetricsTable {...props()} />)
      expect(clear().disabled).toBe(true)
    })

    it.each([
      ['a bound', { constraints: { ...NO_CONSTRAINTS, minTempF: 10 } }],
      ['the results cap', { limit: DEFAULT_LIMIT + 1 }],
    ] as [string, Partial<Props>][])('clears %s', async (_case, over) => {
      const onClearFilters = vi.fn()
      const { user } = render(<MetricsTable {...props({ ...over, onClearFilters })} />)
      expect(clear().disabled).toBe(false)
      await user.click(clear())
      expect(onClearFilters).toHaveBeenCalledOnce()
    })
  })

  // --- #803, W6 and W7 (record 0236): a metric the window or the models
  // cannot answer greys its row, the way a Layers row greys outside its
  // coverage, and a floor above its ceiling is marked invalid.
  describe('a metric the window cannot answer', () => {
    const ARCHIVE = new Map([
      ['cloud_deck', 'archive'],
      ['freeze', 'archive'],
    ] as const)
    const box = (family: 'cloud_deck' | 'temp', aggregate: string) =>
      screen.getByRole('spinbutton', { name: new RegExp(`^${NOUN[family]} ${aggregate}\\.`) }) as HTMLInputElement

    it('greys its radio, its aggregate and both boxes, and leaves the rest live', () => {
      render(<MetricsTable {...props({ unanswered: ARCHIVE })} />)
      for (const family of ['cloud_deck', 'freeze'] as const) {
        expect((screen.getByRole('radio', { name: NOUN[family] }) as HTMLInputElement).disabled).toBe(true)
        expect(
          (screen.getByRole('button', { name: new RegExp(`^${NOUN[family]} aggregate `) }) as HTMLButtonElement).disabled,
        ).toBe(true)
      }
      expect(box('cloud_deck', AGGREGATE.minimum).disabled).toBe(true)
      expect(box('cloud_deck', AGGREGATE.maximum).disabled).toBe(true)
      expect((screen.getByRole('radio', { name: NOUN.temp }) as HTMLInputElement).disabled).toBe(false)
      expect(box('temp', AGGREGATE.minimum).disabled).toBe(false)
    })

    it('cannot be picked, from its radio or its aggregate', async () => {
      const setSortBy = vi.fn()
      const { user } = render(<MetricsTable {...props({ setSortBy, unanswered: ARCHIVE })} />)
      await user.click(screen.getByRole('radio', { name: NOUN.cloud_deck }))
      await user.click(screen.getByRole('button', { name: new RegExp(`^${NOUN.cloud_deck} aggregate `) }))
      expect(setSortBy).not.toHaveBeenCalled()
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('greys the aggregate on a phone too', () => {
      render(<MetricsTable {...props({ unanswered: ARCHIVE, phone: true })} />)
      expect(
        (screen.getByRole('button', { name: new RegExp(`^${NOUN.cloud_deck} aggregate `) }) as HTMLButtonElement).disabled,
      ).toBe(true)
    })

    // The ranking the reader set before the window moved stays checked; the
    // Analyze button's line says why it is held.
    it('keeps a ranking already on it checked', () => {
      render(<MetricsTable {...props({ sortBy: DEFAULT_FAMILY_KEY.cloud_deck, unanswered: ARCHIVE })} />)
      const radio = screen.getByRole('radio', { name: NOUN.cloud_deck }) as HTMLInputElement
      expect(radio.checked).toBe(true)
      expect(radio.disabled).toBe(true)
    })

    // A greyed box keeps its value, and Clear filters is the way to empty it.
    it('keeps the value an inert box holds, which Clear filters still clears', () => {
      const constraints = { ...NO_CONSTRAINTS, minCloudDeckFt: 3000 }
      render(<MetricsTable {...props({ constraints, unanswered: ARCHIVE })} />)
      expect(box('cloud_deck', AGGREGATE.minimum).value).toBe('3000')
      expect(clear().disabled).toBe(false)
    })

    // The grey row is the whole message: the air-quality row's note goes too.
    it('carries no note on a greyed row', () => {
      const { container } = render(<MetricsTable {...props({ unanswered: new Map([['aqi', 'horizon']]) })} />)
      expect(container.querySelector('#air-quality-lower')?.getAttribute('title')).toBeNull()
      const live = render(<MetricsTable {...props()} />)
      expect(live.container.querySelector('#air-quality-lower')?.getAttribute('title')).toBeTruthy()
    })
  })

  describe('a floor above its ceiling', () => {
    it('marks both of its boxes invalid, and no other', () => {
      const constraints = { ...NO_CONSTRAINTS, minTempF: 50, maxTempF: 20 }
      render(<MetricsTable {...props({ constraints })} />)
      const temp = (aggregate: string) =>
        screen.getByRole('spinbutton', { name: new RegExp(`^${NOUN.temp} ${aggregate}\\.`) })
      expect(temp(AGGREGATE.minimum).getAttribute('aria-invalid')).toBe('true')
      expect(temp(AGGREGATE.maximum).getAttribute('aria-invalid')).toBe('true')
      expect(document.querySelectorAll('[aria-invalid]')).toHaveLength(2)
    })

    it('marks nothing on an inert row', () => {
      const constraints = { ...NO_CONSTRAINTS, minCloudDeckFt: 9000, maxCloudDeckFt: 3000 }
      render(<MetricsTable {...props({ constraints, unanswered: new Map([['cloud_deck', 'archive']]) })} />)
      expect(document.querySelectorAll('[aria-invalid]')).toHaveLength(0)
    })
  })
  // --- end #803 W6 and W7

  // Charts are added and taken away in the results chart alone (record 0461),
  // so no Metrics row carries a chart button, and a name wraps rather than
  // ending in an ellipsis.
  it('draws no chart button, and lets a long name wrap', () => {
    render(<MetricsTable {...props()} />)
    expect(screen.queryByRole('button', { name: /on the chart$/ })).toBeNull()
    for (const family of RANKED_FAMILIES) {
      expect(screen.getByText(NOUN[family]).className).not.toMatch(/\btruncate\b/)
    }
    expect(screen.getByText('Bluebird score').className).not.toMatch(/\btruncate\b/)
  })

  // The score's row (record 0365): where a metric has its aggregate, the
  // score has the trip length, and it takes a floor and a ceiling like any
  // row.
  describe("the score's row", () => {
    const box = (aggregate: string) =>
      screen.getByRole('spinbutton', { name: new RegExp(`^Bluebird score ${aggregate}\\.`) }) as HTMLInputElement

    it('picks the trip length from the menu', async () => {
      const setTripHours = vi.fn()
      const { user } = render(<MetricsTable {...props({ setTripHours })} />)
      await user.click(screen.getByRole('button', { name: /^Trip length / }))
      expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['4 hr', '8 hr', '12 hr', '16 hr'])
      await user.click(screen.getByRole('option', { name: '12 hr' }))
      expect(setTripHours).toHaveBeenCalledWith(12)
    })

    it('hides the trip length for a single-hour window', () => {
      render(<MetricsTable {...props({ over: 'current' })} />)
      expect(screen.queryByRole('button', { name: /^Trip length / })).toBeNull()
    })

    it('bounds the score at both ends', () => {
      const setConstraints = vi.fn()
      render(<MetricsTable {...props({ setConstraints })} />)
      fireEvent.change(box(AGGREGATE.minimum), { target: { value: '60' } })
      expect(setConstraints).toHaveBeenLastCalledWith({ ...NO_CONSTRAINTS, minScore: 60 })
      fireEvent.change(box(AGGREGATE.maximum), { target: { value: '95' } })
      expect(setConstraints).toHaveBeenLastCalledWith({ ...NO_CONSTRAINTS, maxScore: 95 })
    })

    it('marks a floor above its ceiling invalid', () => {
      render(<MetricsTable {...props({ constraints: { ...NO_CONSTRAINTS, minScore: 80, maxScore: 60 } })} />)
      expect(box(AGGREGATE.minimum).getAttribute('aria-invalid')).toBe('true')
      expect(box(AGGREGATE.maximum).getAttribute('aria-invalid')).toBe('true')
    })

    it('counts a score bound for Clear filters', () => {
      render(<MetricsTable {...props({ constraints: { ...NO_CONSTRAINTS, minScore: 60 } })} />)
      expect(clear().disabled).toBe(false)
    })
  })
  // The elevation filters and never ranks (#1095, record 0470), so its row
  // stands under Limit by with Max results, with no radio.
  describe("the elevation's row", () => {
    const box = (aggregate: string) =>
      screen.getByRole('spinbutton', { name: new RegExp(`^Elevation ${aggregate}\\.`) }) as HTMLInputElement

    it('sets and clears a floor and a ceiling', () => {
      const setConstraints = vi.fn()
      const { rerender } = render(<MetricsTable {...props({ setConstraints })} />)
      expect(box(AGGREGATE.minimum).placeholder).toBe('ft')
      fireEvent.change(box(AGGREGATE.minimum), { target: { value: '8000' } })
      expect(setConstraints).toHaveBeenLastCalledWith({ ...NO_CONSTRAINTS, minElevationFt: 8000 })
      fireEvent.change(box(AGGREGATE.maximum), { target: { value: '12000' } })
      expect(setConstraints).toHaveBeenLastCalledWith({ ...NO_CONSTRAINTS, maxElevationFt: 12000 })
      rerender(<MetricsTable {...props({ setConstraints, constraints: { ...NO_CONSTRAINTS, minElevationFt: 8000 } })} />)
      expect(box(AGGREGATE.minimum).value).toBe('8000')
      fireEvent.change(box(AGGREGATE.minimum), { target: { value: '' } })
      expect(setConstraints).toHaveBeenLastCalledWith(NO_CONSTRAINTS)
    })

    it('says what each box does, and offers no radio', () => {
      render(<MetricsTable {...props()} />)
      expect(box(AGGREGATE.minimum).getAttribute('aria-label')).toBe('Elevation Min. The elevation must be at least this.')
      expect(box(AGGREGATE.maximum).getAttribute('aria-label')).toBe('Elevation Max. The elevation must be at most this.')
      expect(screen.queryByRole('radio', { name: 'Elevation' })).toBeNull()
    })

    it('leads Limit by, over Max results, and Rank by heads the metrics', () => {
      render(<MetricsTable {...props()} />)
      const heading = (name: string) => screen.getByRole('heading', { level: 3, name })
      const order = [
        heading('Limit by'),
        box(AGGREGATE.minimum),
        box(AGGREGATE.maximum),
        results(),
        heading('Rank by'),
        screen.getByRole('button', { name: 'Lowest' }),
        screen.getByRole('radio', { name: 'Bluebird score' }),
      ]
      for (const [i, el] of order.slice(1).entries()) {
        expect(order[i].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      }
    })

    it('marks a floor above its ceiling invalid', () => {
      render(<MetricsTable {...props({ constraints: { ...NO_CONSTRAINTS, minElevationFt: 9000, maxElevationFt: 5000 } })} />)
      expect(box(AGGREGATE.minimum).getAttribute('aria-invalid')).toBe('true')
      expect(box(AGGREGATE.maximum).getAttribute('aria-invalid')).toBe('true')
    })

    it('counts for Clear filters', () => {
      render(<MetricsTable {...props({ constraints: { ...NO_CONSTRAINTS, maxElevationFt: 9000 } })} />)
      expect(clear().disabled).toBe(false)
    })
  })
})
