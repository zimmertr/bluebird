import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import MetricsTable from './MetricsTable'
import { AGGREGATE, DEFAULT_FAMILY_KEY, FAMILY_KEYS, NOUN, RANKED_FAMILIES, windowAggregate } from '../metrics'
import { NO_CONSTRAINTS } from '../utils/analysis/clientAnalyze'
import { DEFAULT_LIMIT } from '../utils/urlState'
import { render } from '../testSupport/render'

// The ranking and the bounds in one table: the direction, the results cap,
// one row per metric with its radio, its aggregate dropdown and its two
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
    pointSample: false,
    constraints: NO_CONSTRAINTS,
    setConstraints: noop,
    onClearFilters: noop,
    limit: DEFAULT_LIMIT,
    setLimit: noop,
    maxLimit: 1500,
    charted: ['precip'],
    onChart: noop,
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
  // one while it ranks, no metric's is, neither direction is lit, and a press
  // on it asks for the score.
  it('checks the score alone while it ranks, and asks for it on a press', () => {
    const onRankByScore = vi.fn()
    const { rerender } = render(<MetricsTable {...props({ byScore: true, onRankByScore })} />)
    expect((screen.getByRole('radio', { name: 'Bluebird score' }) as HTMLInputElement).checked).toBe(true)
    expect(screen.getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Lowest' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Highest' }).getAttribute('aria-pressed')).toBe('false')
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
    render(<MetricsTable {...props({ pointSample: true })} />)
    expect(screen.queryAllByRole('button', { name: / aggregate / })).toEqual([])
    render(<MetricsTable {...props({ pointSample: true, phone: true })} />)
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

  // Each row draws its metric as a panel of the results chart (record 0290).
  describe('the chart toggles', () => {
    const toggle = (family: keyof typeof NOUN) =>
      screen.getByRole('button', { name: `Show ${NOUN[family]} on the chart` }) as HTMLButtonElement
    const scoreToggle = () => screen.getByRole('button', { name: 'Show Bluebird score on the chart' }) as HTMLButtonElement

    it('gives every row one, pressed while its metric is drawn', () => {
      render(<MetricsTable {...props({ charted: ['precip', 'wind'] })} />)
      for (const family of RANKED_FAMILIES) {
        expect(toggle(family).getAttribute('aria-pressed')).toBe(String(family === 'precip' || family === 'wind'))
      }
    })

    // The ranked row's panel is held while it ranks (record 0400); any other
    // is taken away by its toggle.
    it("holds the ranked row's panel and takes any other away", async () => {
      const onChart = vi.fn()
      const { user } = render(<MetricsTable {...props({ charted: ['precip', 'wind'], onChart })} />)
      expect(toggle('precip').getAttribute('aria-disabled')).toBe('true')
      await user.click(toggle('precip'))
      expect(onChart).not.toHaveBeenCalled()
      expect(toggle('wind').hasAttribute('aria-disabled')).toBe(false)
      await user.click(toggle('wind'))
      expect(onChart).toHaveBeenLastCalledWith(['wind'], false)
    })

    // Under the score it is the score's row that is held.
    it("holds the score's panel while the score ranks", () => {
      render(<MetricsTable {...props({ charted: ['score', 'precip'], byScore: true })} />)
      expect(scoreToggle().getAttribute('aria-disabled')).toBe('true')
      expect(toggle('precip').hasAttribute('aria-disabled')).toBe(false)
    })

    // A chart always has one (record 0390): the last row charted stays lit
    // and takes no press.
    it('holds the last panel drawn', async () => {
      const onChart = vi.fn()
      const { user } = render(<MetricsTable {...props({ charted: ['wind'], onChart })} />)
      expect(toggle('wind').getAttribute('aria-pressed')).toBe('true')
      expect(toggle('wind').getAttribute('aria-disabled')).toBe('true')
      await user.click(toggle('wind'))
      expect(onChart).not.toHaveBeenCalled()
    })

    // The score's row charts like the rows under it.
    it("draws the score's panel and takes it away", async () => {
      const onChart = vi.fn()
      const { user, rerender } = render(<MetricsTable {...props({ charted: [], onChart })} />)
      expect(scoreToggle().getAttribute('aria-pressed')).toBe('false')
      await user.click(scoreToggle())
      expect(onChart).toHaveBeenLastCalledWith(['score'], true)
      rerender(<MetricsTable {...props({ charted: ['score', 'wind'], onChart })} />)
      expect(scoreToggle().getAttribute('aria-pressed')).toBe('true')
      await user.click(scoreToggle())
      expect(onChart).toHaveBeenLastCalledWith(['score'], false)
    })

    it("reaches from the score's row into the metrics' with Shift", () => {
      const onChart = vi.fn()
      render(<MetricsTable {...props({ charted: [], onChart })} />)
      fireEvent.click(scoreToggle())
      fireEvent.click(toggle(RANKED_FAMILIES[1]), { shiftKey: true })
      expect(onChart).toHaveBeenLastCalledWith(['score', RANKED_FAMILIES[0], RANKED_FAMILIES[1]], true)
    })

    it('draws an undrawn metric and takes a drawn one away', async () => {
      const onChart = vi.fn()
      const { user } = render(<MetricsTable {...props({ charted: ['precip', 'wind'], onChart })} />)
      await user.click(toggle('temp'))
      expect(onChart).toHaveBeenLastCalledWith(['temp'], true)
      await user.click(toggle('wind'))
      expect(onChart).toHaveBeenLastCalledWith(['wind'], false)
    })

    it('greys the undrawn toggles once the chart holds four panels', () => {
      render(<MetricsTable {...props({ charted: ['precip', 'wind', 'temp', 'aqi'] })} />)
      expect(toggle('snowfall').disabled).toBe(true)
      expect(toggle('wind').disabled).toBe(false)
    })

    it('greys the toggle of a metric the window cannot answer', () => {
      render(<MetricsTable {...props({ unanswered: new Map([['cloud_deck', 'archive']]) })} />)
      expect(toggle('cloud_deck').disabled).toBe(true)
    })

    // Every group of toggles takes a Shift range (record 0209). The range is
    // the rows between the two presses, both included, less a greyed one,
    // all set to the state the second press takes.
    it('sets every row a Shift press reaches, past a greyed row', () => {
      const onChart = vi.fn()
      render(
        <MetricsTable
          {...props({ sortBy: DEFAULT_FAMILY_KEY.freeze, charted: ['freeze'], onChart, unanswered: new Map([['cloud_deck', 'archive']]) })}
        />,
      )
      fireEvent.click(toggle('aqi'))
      fireEvent.click(toggle('snowfall'), { shiftKey: true })
      const from = RANKED_FAMILIES.indexOf('aqi')
      const to = RANKED_FAMILIES.indexOf('snowfall')
      const reached = RANKED_FAMILIES.slice(from, to + 1).filter((f) => f !== 'cloud_deck')
      expect(onChart).toHaveBeenLastCalledWith(reached, true)
    })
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
      render(<MetricsTable {...props({ pointSample: true })} />)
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
})
