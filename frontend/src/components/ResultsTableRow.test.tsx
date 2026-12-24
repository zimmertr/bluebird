import type { ComponentProps, ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import ResultsTableRow, { FireClock, PendingRow } from './ResultsTableRow'
import { DANGER_BADGE } from '../iconPaths'
import type { ChartBox } from '../hooks/useChartBox'
import { AVALANCHE_COL, CLOSURE_COL, displayedColumns, MODEL_COL, SOURCE_COL, TYPE_COL, WILDFIRE_COL, type ColDef } from '../utils/tableColumns'
import { FIRE_UNCOVERED_NOTE, fireLoadingFrame } from '../utils/fireProximity'
import {
  CLOSURE_UNAVAILABLE_NOTE,
  CLOSURE_UNCOVERED_NOTE,
  closureWarningText,
} from '../utils/closureProximity'
import { FREEZE_UNAVAILABLE_NOTE } from '../utils/freezingLevel'
import { pendingChartRow } from '../utils/results/resultsCells'
import { CHOICE_INPUT, SR_ONLY, SWATCH_LEVELS, TABLE } from '../styles'
import { formatPrecipTotal } from '../metrics'
import { avalancheZone, closureWarning, fakeResponse, fireWarning, pendingDestination, resultRow } from '../testSupport/fixtures'
import outlines from '../utils/usStateOutlines.json'
import { render } from '../testSupport/render'

type Props = ComponentProps<typeof ResultsTableRow>

/** The text an element's `aria-describedby` points at. */
const describedBy = (el: Element) =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ')

const SORT_BY = 'precip_total_in'
const COLUMNS = [
  ...displayedColumns(false, SORT_BY).filter((c) =>
    ['name', 'elevation_ft', 'precip_total_in'].includes(c.key as string),
  ),
  WILDFIRE_COL,
]
const NO_WIDTHS = {}
const NO_EDGES = new Map()
const GROUP = new Set([SORT_BY])
const ROW = resultRow({ name: 'Mount Adams', latitude: 46.2, longitude: -121.49, elevation_ft: 12281 })
const WARNING = fireWarning()

const inTable = (ui: ReactElement) =>
  render(
    <table>
      <tbody>{ui}</tbody>
    </table>,
  )

function props(over: Partial<Props> = {}): Props {
  return {
    row: ROW,
    rank: '2',
    columns: COLUMNS,
    edges: NO_EDGES,
    widths: NO_WIDTHS,
    coloredGroup: GROUP,
    pointSample: false,
    fireStatus: 'ready',
    fireUncovered: false,
    closureStatus: 'ready',
    closureUncovered: false,
    avalancheStatus: 'ready',
    sourceMore: 0,
    heightPending: false,
    charted: false,
    ...over,
  }
}

describe('a ranked row', () => {
  it('trades its rank for a remove button that names the row', async () => {
    const onRemove = vi.fn()
    const { user } = inTable(<ResultsTableRow {...props({ onRemove })} />)
    expect(screen.getByText('2')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Remove Mount Adams' }))
    expect(onRemove).toHaveBeenCalledWith(ROW)
  })

  it('centres the map on the row from its name', async () => {
    const onFocusResult = vi.fn()
    const { user } = inTable(<ResultsTableRow {...props({ onFocusResult })} />)
    await user.click(screen.getByRole('button', { name: 'Center map on Mount Adams' }))
    expect(onFocusResult).toHaveBeenCalledWith(ROW)
  })

  // A press on the row's ground opens its marker's popup (record 0143); a
  // press on any control in it is that control's alone.
  it('opens its popup from a press on the row, and not from its controls', async () => {
    const onFocusResult = vi.fn()
    const onRemove = vi.fn()
    const box: ChartBox = { onShift: vi.fn(), onToggle: vi.fn() }
    const { user, container } = inTable(<ResultsTableRow {...props({ onFocusResult, onRemove, chartBox: box })} />)
    const row = container.querySelector('tr')!
    expect(row.className).toContain(TABLE.rowOpens)
    await user.click(screen.getByText('12,281'))
    expect(onFocusResult).toHaveBeenCalledTimes(1)
    expect(onFocusResult).toHaveBeenCalledWith(ROW)
    await user.click(screen.getByRole('checkbox', { name: 'Chart Mount Adams' }))
    await user.click(screen.getByRole('button', { name: 'Remove Mount Adams' }))
    await user.click(screen.getByRole('link', { name: /Open Mount Adams in an external map/ }))
    expect(onFocusResult).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledOnce()
    expect(box.onToggle).toHaveBeenCalledOnce()
  })

  // The outlines are fetched when the first crag row draws, and the link it
  // drew before them gains the crag's state when they land.
  it("names a crag's state in its Mountain Project search once the outlines arrive", async () => {
    const fetchMock = vi.fn(async () => fakeResponse(outlines))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const crag = resultRow({ name: 'Family Wall', type: 'crag', latitude: 47.48886, longitude: -121.75024 })
      inTable(<ResultsTableRow {...props({ row: crag })} />)
      const link = screen.getByRole('link', { name: /Open Family Wall in an external map/ })
      expect(link.getAttribute('href')).toBe('https://www.mountainproject.com/search?q=Family%20Wall')
      await waitFor(() =>
        expect(link.getAttribute('href')).toBe('https://www.mountainproject.com/search?q=Family%20Wall%20Washington'),
      )
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  // The Name cell stands still while the table scrolls sideways (record 0142).
  it('keeps its name cell stuck to the left edge', () => {
    inTable(<ResultsTableRow {...props()} />)
    const cell = screen.getByRole('button', { name: 'Center map on Mount Adams' }).closest('td')!
    expect(cell.className).toContain(TABLE.stickyNameCell)
  })

  // Numbers end on one edge and words keep the sans (record 0222): the
  // elevation, a metric and the wildfire distance against the name and type.
  it('stands its number cells at their end, and sets its words in the sans', () => {
    const { container } = inTable(<ResultsTableRow {...props({ columns: [...COLUMNS, TYPE_COL] })} />)
    // After the rank: name, elevation, precipitation, wildfire, type.
    const cells = [...container.querySelectorAll('td')].slice(1, 6)
    expect(cells.map((td) => td.classList.contains(TABLE.number))).toEqual([false, true, true, true, false])
    expect(cells.map((td) => td.classList.contains('tabular-nums'))).toEqual([false, true, true, true, false])
  })

  // A phone's stuck Name column stops at 30% of the sheet until the reader
  // sizes it (records 0142 and 0443), the name on one line inside that and the
  // link out left to the card.
  it('caps its unsized name on a phone, and leaves a sized one alone', () => {
    const { rerender } = inTable(<ResultsTableRow {...props()} />)
    const line = () => screen.getByRole('button', { name: 'Center map on Mount Adams' }).parentElement!
    expect(line().className).toContain(TABLE.nameCap)
    expect(screen.getByRole('button', { name: 'Center map on Mount Adams' }).className).toContain('truncate')
    expect(screen.getByRole('link', { name: /^Open Mount Adams in an external map/ }).className).toBe(TABLE.nameLink)
    rerender(
      <table>
        <tbody>
          <ResultsTableRow {...props({ widths: { name: 120 } })} />
        </tbody>
      </table>,
    )
    expect(line().className).not.toContain(TABLE.nameCap)
  })

  it('reports the shift state, then the toggle, from its chart box', async () => {
    const box: ChartBox = { onShift: vi.fn(), onToggle: vi.fn() }
    const { user } = inTable(<ResultsTableRow {...props({ chartBox: box })} />)
    await user.click(screen.getByRole('checkbox', { name: 'Chart Mount Adams' }))
    expect(box.onShift).toHaveBeenCalledWith(false)
    expect(box.onToggle).toHaveBeenCalledWith(ROW)
  })

  it('draws no chart box when the table has no chart column', () => {
    inTable(<ResultsTableRow {...props()} />)
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('ticks the shared frame in the wildfire cell while the check runs', () => {
    inTable(
      <FireClock running>
        <ResultsTableRow {...props({ fireStatus: 'loading', fireWarning: WARNING })} />
      </FireClock>,
    )
    expect(screen.getByText(fireLoadingFrame(0))).toBeTruthy()
    expect(screen.queryByRole('link', { name: /NIFC/ })).toBeNull()
  })

  it('links a warned wildfire cell to the fire', () => {
    inTable(<ResultsTableRow {...props({ fireWarning: WARNING })} />)
    const link = screen.getByRole('link', { name: 'Open Probe Fire on the NIFC map. Opens in a new tab.' })
    expect(link.getAttribute('target')).toBe('_blank')
  })

  it('explains an uncovered wildfire cell on hover', () => {
    inTable(<ResultsTableRow {...props({ fireUncovered: true })} />)
    const note = screen.getByText('N/A')
    expect(note.getAttribute('title')).toBe(FIRE_UNCOVERED_NOTE)
    expect(describedBy(note)).toBe(FIRE_UNCOVERED_NOTE)
  })

  it('reads the analysis model in the Model column for a row no comparison tagged', () => {
    inTable(<ResultsTableRow {...props({ columns: [MODEL_COL], modelFallbackLabel: 'NOAA GFS' })} />)
    expect(within(screen.getByRole('row')).getByText('NOAA GFS')).toBeTruthy()
  })

  it('explains a freezing level the model does not publish on hover', () => {
    const freeze = displayedColumns(false, 'freeze_min_ft').find((c) => c.key === 'freeze_min_ft') as ColDef
    inTable(<ResultsTableRow {...props({ columns: [freeze], row: { ...ROW, freeze_min_ft: null } })} />)
    const cell = within(screen.getByRole('row')).getByText('N/A')
    expect(cell.getAttribute('title')).toBe(FREEZE_UNAVAILABLE_NOTE)
  })

  // The reason was an aria-label on a span with no role, which a screen reader
  // does not read, so it reached a pointer and nobody else (#576). Now it is
  // hidden text in the cell itself, read after the value.
  it('gives an N/A reason to a screen reader as well as to the pointer', () => {
    const freeze = displayedColumns(false, 'freeze_min_ft').find((c) => c.key === 'freeze_min_ft') as ColDef
    inTable(<ResultsTableRow {...props({ columns: [freeze], row: { ...ROW, freeze_min_ft: null } })} />)
    const value = within(screen.getByRole('row')).getByText('N/A')
    expect(value.getAttribute('aria-label')).toBeNull()
    expect(describedBy(value)).toBe(FREEZE_UNAVAILABLE_NOTE)
    expect(value.closest('td')!.textContent).toBe(`N/A${FREEZE_UNAVAILABLE_NOTE}`)
  })

  // The link's name is the value it shows (#575). A label over it replaced the
  // value in every metric cell, so a screen reader heard "Open Mount Adams on
  // Windy" in place of every number, and voice control could not match one.
  // The sentence rides as the description instead.
  it('names a metric cell link by its value and describes where it goes', () => {
    inTable(<ResultsTableRow {...props({ row: { ...ROW, precip_total_in: 0.42 } })} />)
    const shown = formatPrecipTotal(0.42)
    const value = within(screen.getByRole('row')).getByText(shown)
    // Found by the name a reader hears, computed the way a browser does it.
    const link = screen.getByRole('link', {
      name: shown,
      description: 'Open Mount Adams on Windy. Opens in a new tab.',
    })
    expect(link).toBe(value)
    expect(link.getAttribute('aria-label')).toBeNull()
  })

  // One sentence per row, in the filler cell, rather than one per metric
  // cell: the cells stay one value each when a screen reader reads the table.
  it('keeps one copy of the Windy sentence per row, out of the cells', () => {
    inTable(<ResultsTableRow {...props()} />)
    const copies = screen.getAllByText('Open Mount Adams on Windy. Opens in a new tab.')
    expect(copies).toHaveLength(1)
    expect(copies[0].closest('td')!.getAttribute('aria-hidden')).toBe('true')
  })

  // Hidden with `invisible`, the remove button could not take focus, so Tab
  // skipped it in every row (#576). It idles transparent instead.
  it('puts the remove button in the Tab order', async () => {
    const { user } = inTable(<ResultsTableRow {...props({ onRemove: vi.fn() })} />)
    const remove = screen.getByRole('button', { name: 'Remove Mount Adams' })
    expect(remove.className).not.toMatch(/(^|\s)invisible(\s|$)/)
    await user.tab()
    expect(document.activeElement).toBe(remove)
  })
})

// #673: a row whose elevation lookup is still out has a forecast, but its
// elevation and the numbers read at that elevation tick until it answers.
describe('a row still waiting on its elevation', () => {
  const WIND = displayedColumns(false, 'wind_max_mph').find((c) => c.key === 'wind_max_mph')!
  it('ticks the elevation and the height-read cells, and prints the rest', () => {
    inTable(
      <FireClock running>
        <ResultsTableRow {...props({ columns: [...COLUMNS, WIND], heightPending: true })} />
      </FireClock>,
    )
    const cells = within(screen.getByRole('row')).getAllByRole('cell')
    // rank, name, elevation, precip, wildfire, wind
    expect(cells[2].textContent).toBe(fireLoadingFrame(0))
    expect(cells[3].textContent).not.toBe(fireLoadingFrame(0))
    expect(cells[4].textContent).toBe('—')
    expect(cells[5].textContent).toBe(fireLoadingFrame(0))
  })

  it('prints its elevation once the lookup has answered', () => {
    inTable(
      <FireClock running>
        <ResultsTableRow {...props({ heightPending: false })} />
      </FireClock>,
    )
    expect(screen.queryByText(fireLoadingFrame(0))).toBeNull()
    expect(screen.getByText('12,281')).toBeTruthy()
  })
})

describe('the Avalanche danger cell', () => {
  const only = (over: Partial<Props> = {}) =>
    inTable(<ResultsTableRow {...props({ columns: [AVALANCHE_COL], avalancheStatus: 'ready', ...over })} />)
  const cell = () => within(screen.getByRole('row')).getAllByRole('cell')[1]

  // The hop to the full forecast (#1062): the rating is a link to the zone's
  // own page at its center, and says so to a screen reader.
  it('links the level to the zone\'s forecast at its center', () => {
    only({ avalancheRating: { level: 3, zone: avalancheZone() } })
    const link = screen.getByRole('link', {
      name: 'Considerable. Open the avalanche forecast from Northwest Avalanche Center, Stevens Pass. Opens in a new tab.',
    })
    // The number is the badge's, for the eye alone.
    expect(link.textContent).toBe('3Considerable')
    expect(within(link).getByText('3').closest('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(link.getAttribute('href')).toBe('https://avalanche.org/avalanche-forecast/#/stevens-pass')
    expect(link.getAttribute('target')).toBe('_blank')
  })

  // One badge a rating: the shape is the warning, with no second sign beside it.
  it('draws a square up to Moderate and a triangle from Considerable', () => {
    for (const [level, shape] of [[1, 'square'], [2, 'square'], [3, 'triangle'], [4, 'triangle'], [5, 'triangle']] as const) {
      const { container, unmount } = only({ avalancheRating: { level, zone: avalancheZone() } })
      const badge = container.querySelector('svg:has(text)')!
      expect([badge.querySelector('text')!.textContent, badge.querySelector('path')!.getAttribute('d')]).toEqual([
        String(level),
        DANGER_BADGE[shape].d,
      ])
      expect(cell().querySelectorAll('path')).toHaveLength(1)
      unmount()
    }
  })

  it('prints a rating with no page as text', () => {
    only({ avalancheRating: { level: 1, zone: avalancheZone({ url: null }) } })
    expect(screen.queryByRole('link')).toBeNull()
    expect(cell().textContent).toBe('1Low')
  })

  it('says a zone has no rating, and still links its center', () => {
    only({ avalancheRating: { level: null, zone: avalancheZone() } })
    expect(screen.getByRole('link', { name: /^No rating\. Open the avalanche forecast/ }).textContent).toBe('No rating')
  })

  // Outside the rating's link, because the mark is a link of its own in a table.
  it('marks a rating that ends inside the window, beside its link', () => {
    only({ avalancheRating: { level: 2, zone: avalancheZone(), outsideWindow: true } })
    expect(cell().textContent).toBe('2Moderate‡')
    expect(screen.getByRole('link', { name: /^Moderate\./ }).textContent).toBe('2Moderate')
  })

  it('reads N/A, marked and linked, where the window misses the rating in effect', () => {
    only({ avalancheRating: { level: null, zone: avalancheZone(), outsideWindow: true } })
    expect(cell().textContent).toBe('N/A§')
    expect(screen.getByRole('link', { name: /^N\/A\. Open the avalanche forecast/ })).toBeTruthy()
  })

  it('says a place in no zone has no coverage, and N/A where the check failed', () => {
    const { unmount } = only()
    expect(cell().textContent).toBe('No coverage')
    unmount()
    only({ avalancheStatus: 'unavailable' })
    expect(cell().textContent).toBe('N/A')
  })
})

describe('the Closure cell', () => {
  const only = (over: Partial<Props> = {}) =>
    inTable(<ResultsTableRow {...props({ columns: [CLOSURE_COL], ...over })} />)
  const cell = () => within(screen.getByRole('row')).getAllByRole('cell')[1]

  it('links a warned cell to the order by its name', () => {
    only({ closureWarning: closureWarning() })
    const link = screen.getByRole('link', {
      name: 'Open Probe Fire Closure on the US Forest Service site. Opens in a new tab.',
    })
    expect(link.textContent).toBe('Probe Fire Closure')
    // The avalanche badge's triangle, in its box (#1120).
    const mark = link.querySelector('svg')!
    expect([mark.getAttribute('aria-hidden'), mark.getAttribute('viewBox')]).toEqual(['true', DANGER_BADGE.viewBox])
    expect(mark.querySelector('path')!.getAttribute('d')).toBe(DANGER_BADGE.triangle.d)
    expect(mark.parentElement!.className).toContain(SWATCH_LEVELS.badge)
    expect(link.getAttribute('href')).toBe('https://www.fs.usda.gov/r06/alerts/probe')
    expect(link.getAttribute('target')).toBe('_blank')
  })

  // A forest order's title runs to a hundred characters (#551), so a named
  // order is capped and clipped until the reader sizes the column; the whole
  // title stays on the link's hover.
  it('clips a long order title while the column is unsized', () => {
    const warning = closureWarning({ name: 'Upper & Lower Tonto Creek Campground Temporary Closure Order' })
    only({ closureWarning: warning })
    const link = screen.getByRole('link')
    expect(link.getAttribute('title')).toBe(warning.name)
    expect(link.parentElement!.className).toBe(TABLE.clip)
  })

  it('leaves a sized column to the width the reader chose', () => {
    only({ closureWarning: closureWarning(), widths: { closure: 120 } })
    const link = screen.getByRole('link')
    expect(link.parentElement!.className).not.toContain('max-w')
    expect(link.parentElement!.style.width).toBe('120px')
  })

  it('keeps the hover sentence on a warned order with no page', () => {
    const warning = closureWarning({ url: null })
    only({ closureWarning: warning })
    expect(screen.queryByRole('link')).toBeNull()
    expect(cell().querySelector('[title]')!.getAttribute('title')).toBe(closureWarningText(warning))
  })

  it('reads the dash for a cleared row', () => {
    only()
    expect(cell().textContent).toBe('—')
  })

  it('explains an uncovered row on hover', () => {
    only({ closureUncovered: true })
    expect(cell().querySelector('[title]')!.getAttribute('title')).toBe(CLOSURE_UNCOVERED_NOTE)
  })

  it('reads N/A with the unavailable note when the check failed', () => {
    only({ closureStatus: 'unavailable' })
    const value = within(cell()).getByText('N/A')
    expect(value.getAttribute('title')).toBe(CLOSURE_UNAVAILABLE_NOTE)
    expect(describedBy(value)).toBe(CLOSURE_UNAVAILABLE_NOTE)
  })

  // One clock for both flag columns: a check that answered stays still while
  // the other one ticks.
  it('ticks only while its own check runs', () => {
    inTable(
      <FireClock running>
        <ResultsTableRow
          {...props({
            columns: [WILDFIRE_COL, CLOSURE_COL],
            fireStatus: 'ready',
            closureStatus: 'loading',
          })}
        />
      </FireClock>,
    )
    const cells = within(screen.getByRole('row')).getAllByRole('cell')
    expect(cells[1].textContent).toBe('—')
    expect(cells[2].textContent).toBe(fireLoadingFrame(0))
  })
})

// A row's cells a reader meets, without the spare one that closes the row.
const shownCells = () =>
  [...screen.getByRole('row').querySelectorAll('td')].filter((cell) => cell.getAttribute('aria-hidden') !== 'true')

// #1129, record 0494: how the row got onto the report, the first source and
// a count of the rest.
describe('the Source cell', () => {
  const SOURCED = [...COLUMNS, SOURCE_COL]
  // Source is the row's last column; the cell after it is the row's spare one.
  const sourceCell = () => shownCells().slice(-1)[0]

  it('names the one source of a row', () => {
    inTable(<ResultsTableRow {...props({ columns: SOURCED, sourceLead: 'Search' })} />)
    expect(sourceCell().textContent).toBe('Search')
  })

  // The name takes the cap and the ellipsis; the count beside it is its own
  // box, which never shrinks, so a long list's name cannot push it out.
  it('counts the other sources beside the first, outside the box that is cut', () => {
    inTable(<ResultsTableRow {...props({ columns: SOURCED, sourceLead: 'The Bulger List', sourceMore: 1 })} />)
    const cell = sourceCell()
    expect(cell.textContent).toBe('The Bulger List +1')
    const box = cell.querySelector(`.${TABLE.source.cell.split(' ')[0]}`)!
    const [lead, more] = [...box.children]
    expect([lead.textContent, lead.className]).toEqual(['The Bulger List', TABLE.source.lead])
    expect([more.textContent, more.className]).toEqual(['+1', TABLE.source.more])
  })

  // A width the reader set is theirs: the cell is one line clipped to it,
  // with no cap of its own inside.
  it('gives way to a width the reader set', () => {
    inTable(
      <ResultsTableRow
        {...props({ columns: SOURCED, sourceLead: 'The Bulger List', sourceMore: 2, widths: { [SOURCE_COL.key]: 90 } })}
      />,
    )
    const cell = sourceCell()
    expect(cell.textContent).toBe('The Bulger List +2')
    expect(cell.querySelector('span')).toBeNull()
  })

  it('reads a dash for a row no input names', () => {
    inTable(<ResultsTableRow {...props({ columns: SOURCED })} />)
    expect(sourceCell().textContent).toBe('—')
  })
})

describe('a pending row', () => {
  const PENDING = pendingDestination()
  const pendingProps = (over: Partial<ComponentProps<typeof PendingRow>> = {}) => ({
    destination: PENDING,
    columns: COLUMNS,
    edges: NO_EDGES,
    widths: NO_WIDTHS,
    charted: false,
    sourceMore: 0,
    ...over,
  })

  it('reads a dash for its rank and every metric, and its own elevation', () => {
    inTable(<PendingRow {...pendingProps()} />)
    const cells = within(screen.getByRole('row')).getAllByRole('cell').map((c) => c.textContent)
    expect(cells[0]).toBe('—')
    expect(cells).toContain((6000).toLocaleString())
    expect(cells.filter((t) => t === '—').length).toBe(3)
  })

  // #1129: what a row is and how it got here are known before any forecast,
  // as its elevation is, so a list just added reads `Peak` under its name.
  it('reads its type and its source before its forecast', () => {
    const listed = pendingDestination({ source: 'csv', kind: 'peak', list: 'wa-bulger-list' })
    const columns = [...COLUMNS.slice(0, -1), TYPE_COL, SOURCE_COL]
    inTable(<PendingRow {...pendingProps({ destination: listed, columns, sourceLead: 'The Bulger List', sourceMore: 1 })} />)
    expect(shownCells().slice(-2).map((c) => c.textContent)).toEqual(['Peak', 'The Bulger List +1'])
  })

  it('reads a row from the coordinates box as Custom under Coordinates', () => {
    const columns = [...COLUMNS.slice(0, -1), TYPE_COL, SOURCE_COL]
    inTable(<PendingRow {...pendingProps({ destination: pendingDestination({ source: 'csv' }), columns, sourceLead: 'Coordinates' })} />)
    expect(shownCells().slice(-2).map((c) => c.textContent)).toEqual(['Custom', 'Coordinates'])
  })

  it('removes a searched place, and centres the map on its coordinate', async () => {
    const onRemovePending = vi.fn()
    const onFocusPending = vi.fn()
    const { user } = inTable(<PendingRow {...pendingProps({ onRemovePending, onFocusPending })} />)
    await user.click(screen.getByRole('button', { name: 'Remove Probe Peak' }))
    expect(onRemovePending).toHaveBeenCalledWith(PENDING)
    await user.click(screen.getByRole('button', { name: 'Center map on Probe Peak' }))
    expect(onFocusPending).toHaveBeenCalledWith({ latitude: 47.1, longitude: -121.2 })
  })

  it('pre-selects a charted pending row in its line colour, and toggles it by coordinate', async () => {
    const box: ChartBox = { onShift: vi.fn(), onToggle: vi.fn() }
    const { user } = inTable(<PendingRow {...pendingProps({ chartBox: box, charted: true, chartColor: 'rgb(1, 2, 3)' })} />)
    const check = screen.getByRole('checkbox', { name: 'Chart Probe Peak' }) as HTMLInputElement
    expect(check.checked).toBe(true)
    expect(check.style.accentColor).toBe('rgb(1, 2, 3)')
    await user.click(check)
    expect(box.onToggle).toHaveBeenCalledWith(pendingChartRow(PENDING))
  })

  // Every pending row carries the ×, whatever named it (#832, TJ 2026-11-03):
  // a pasted line or a found place leaves as a removal the Removed list can
  // restore, as a ranked row does.
  it('offers the remove on a pasted row and a found one too', async () => {
    for (const d of [
      pendingDestination({ source: 'csv' }),
      pendingDestination({ source: 'polygon', kind: 'peak', osmId: 'node/9' }),
    ]) {
      const onRemovePending = vi.fn()
      const { user, unmount } = inTable(<PendingRow {...pendingProps({ destination: d, onRemovePending })} />)
      await user.click(screen.getByRole('button', { name: 'Remove Probe Peak' }))
      expect(onRemovePending).toHaveBeenCalledWith(d)
      unmount()
    }
  })

  it('fills its ticked box as a ranked row does', () => {
    const box: ChartBox = { onShift: vi.fn(), onToggle: vi.fn() }
    inTable(<PendingRow {...pendingProps({ chartBox: box, charted: true, chartColor: 'rgb(210, 86, 69)' })} />)
    const check = screen.getByRole('checkbox', { name: 'Chart Probe Peak' }) as HTMLInputElement
    expect(check.className).toBe(CHOICE_INPUT)
    expect(check.style.accentColor).toBe('rgb(210, 86, 69)')
  })
})

// A ticked chart box is filled with its line's colour, which stands 3:1 off
// the panel by itself in either theme (#801), so it wears no rim. Unticked
// boxes are the browser's own.
describe('the chart box', () => {
  const BOX: ChartBox = { onShift: vi.fn(), onToggle: vi.fn() }
  const check = () => screen.getByRole('checkbox', { name: 'Chart Mount Adams' }) as HTMLInputElement

  it('fills a ticked box with the line colour', () => {
    inTable(<ResultsTableRow {...props({ chartBox: BOX, charted: true, chartColor: 'rgb(210, 86, 69)' })} />)
    expect(check().className).toBe(CHOICE_INPUT)
    expect(check().style.accentColor).toBe('rgb(210, 86, 69)')
  })

  it('leaves an unticked box the browser\'s own', () => {
    inTable(<ResultsTableRow {...props({ chartBox: BOX, charted: false })} />)
    expect(check().className).toBe(CHOICE_INPUT)
    expect(check().style.accentColor).toBe('')
  })
})

// Unhealthy air wears the flag columns' triangle before the worst hour's
// number (#1134, record 0489), and nothing else in the row changes.
describe('the air warning', () => {
  const AQI = displayedColumns(false, SORT_BY).filter((c) => c.key.toString().startsWith('aqi_'))
  // Every aggregate differs, so a cell is found by its own number.
  const air = (aqi_max: number | null, over: Partial<Props> = {}) =>
    inTable(
      <ResultsTableRow
        {...props({ columns: AQI, row: resultRow({ name: 'Mount Adams', aqi_avg: 120, aqi_min: 80, aqi_max }), ...over })}
      />,
    ).container
  const cell = (container: HTMLElement, number: string) =>
    [...container.querySelectorAll('td')].find((td) => td.textContent!.startsWith(number))!

  it('draws the triangle before Max over 150, with the category said after it', () => {
    const container = air(151)
    const max = cell(container, '151')
    expect(max.querySelector('svg')).not.toBeNull()
    expect(max.textContent).toBe('151 Unhealthy')
    const said = max.querySelector(`.${SR_ONLY}`)!
    expect(said.textContent).toBe(' Unhealthy')
    // The link's name stays the value: the hidden word follows the link.
    expect(max.querySelector('a')!.textContent).toBe('151')
    expect(max.querySelector('a')!.contains(said)).toBe(false)
    // No other AQI column takes it.
    for (const number of ['120', '80']) {
      expect(cell(container, number).querySelector('svg'), number).toBeNull()
      expect(cell(container, number).textContent, number).toBe(number)
    }
  })

  it('draws none at 150, and none where there is no AQI', () => {
    for (const aqi of [150, null]) {
      const container = air(aqi)
      expect(container.querySelector('td svg'), String(aqi)).toBeNull()
      expect(container.textContent, String(aqi)).not.toContain('Unhealthy')
    }
  })

  it('draws none once Max is hidden', () => {
    const container = air(190, { columns: AQI.filter((c) => c.key !== 'aqi_max') })
    expect(container.querySelector('td svg')).toBeNull()
    expect(container.textContent).not.toContain('Unhealthy')
  })

  // One hour has one AQI column, the average's key under the metric's name.
  it("draws it on the one AQI column of a single hour's report", () => {
    const point = displayedColumns(true, SORT_BY).filter((c) => c.key.toString().startsWith('aqi_'))
    expect(point.map((c) => c.key)).toEqual(['aqi_avg'])
    const row = resultRow({ name: 'Mount Adams', aqi_avg: 301, aqi_min: 301, aqi_max: 301 })
    const container = air(301, { columns: point, pointSample: true, row })
    const one = cell(container, '301')
    expect(one.querySelector('svg')).not.toBeNull()
    expect(one.textContent).toBe('301 Hazardous')
  })
})
