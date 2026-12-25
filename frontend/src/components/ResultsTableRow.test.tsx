import type { ComponentProps, ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import ResultsTableRow, { FireClock, PendingRow } from './ResultsTableRow'
import type { ChartBox } from '../hooks/useChartBox'
import { displayedColumns, HAZARDS_COL, MODEL_COL, SOURCE_COL, TYPE_COL, type ColDef } from '../utils/tableColumns'
import { FIRE_UNCOVERED_NOTE, fireLoadingFrame } from '../utils/fireProximity'
import { CLOSURE_UNAVAILABLE_NOTE } from '../utils/closureProximity'
import type { PointSection } from '../utils/pointReadout'
import { FREEZE_UNAVAILABLE_NOTE } from '../utils/freezingLevel'
import { pendingChartRow } from '../utils/results/resultsCells'
import { CHOICE_INPUT, SR_ONLY, TABLE } from '../styles'
import { formatPrecipTotal } from '../metrics'
import { avalancheZone, closureWarning, fakeResponse, fireWarning, pendingDestination, resultRow } from '../testSupport/fixtures'
import outlines from '../utils/usStateOutlines.json'
import { render } from '../testSupport/render'
import { NO_VALUE_MARK } from '../utils/unavailableCell'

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
  HAZARDS_COL,
]
const NO_WIDTHS = {}
const NO_EDGES = new Map()
const GROUP = new Set([SORT_BY])
const ROW = resultRow({ name: 'Mount Adams', latitude: 46.2, longitude: -121.49, elevation_ft: 12281 })
// The two checks' warnings as their cards say them (#956), which is what the
// Hazards cell labels.
const FIRE_SECTION = (): PointSection => ({
  kind: 'fire',
  layer: 'Active wildfire',
  title: '3.2 mi NW',
  warning: true,
  rows: [{ label: 'Name', value: 'Probe Fire' }],
  source: 'NIFC',
})
const CLOSED_SECTION = (): PointSection => ({ kind: 'closure-area', layer: 'Area closure', title: 'Order 12', warning: true, rows: [], source: 'US Forest Service' })
const WARNING = fireWarning({ section: FIRE_SECTION })
const CLOSED = closureWarning({ section: CLOSED_SECTION })
// Inside the fixture zone's rating, which runs a day from 6 PM UTC on 18 December 2026.
const NOW = Date.UTC(2026, 11, 18, 20)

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
    nowMs: NOW,
    phone: false,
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
  // elevation and a metric against the name, the Hazards labels and the type.
  it('stands its number cells at their end, and sets its words in the sans', () => {
    const { container } = inTable(<ResultsTableRow {...props({ columns: [...COLUMNS, TYPE_COL] })} />)
    // After the rank: name, elevation, precipitation, hazards, type.
    const cells = [...container.querySelectorAll('td')].slice(1, 6)
    expect(cells.map((td) => td.classList.contains(TABLE.number))).toEqual([false, true, true, false, false])
    expect(cells.map((td) => td.classList.contains('tabular-nums'))).toEqual([false, true, true, false, false])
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

// One column for every hazard (#1155, record 0499): the row's Summary
// labels, each opening the same card.
describe('the Hazards cell', () => {
  const only = (over: Partial<Props> = {}) => inTable(<ResultsTableRow {...props({ columns: [HAZARDS_COL], ...over })} />)
  const cell = () => within(screen.getByRole('row')).getAllByRole('cell')[1]
  const label = (name: RegExp) => within(cell()).getByRole('button', { name })

  it('labels each warning by its kind alone, in the card\'s order, the air last', () => {
    only({ fireWarning: WARNING, closureWarning: CLOSED, row: { ...ROW, aqi_max: 162 } })
    const fire = label(/^Wildfire 3\.2 mi NW$/)
    expect(fire.nextElementSibling).toBe(label(/^Closure$/))
    expect(label(/^Closure$/).nextElementSibling).toBe(label(/^AQI 162$/))
    expect(within(cell()).getAllByRole('button')).toHaveLength(3)
    // The fire's distance is heard and not seen, so three fit one line.
    expect(screen.getByText('3.2 mi NW').className).toBe(SR_ONLY)
    expect(fire.parentElement!.className).toBe(TABLE.hazards)
  })

  it('opens the warning\'s card from its label, and closes it again', () => {
    only({ fireWarning: WARNING })
    const button = label(/^Wildfire/)
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(document.body.textContent).toContain('Active wildfire: 3.2 mi NW')
    expect(document.body.textContent).toContain('Probe Fire')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })

  it("opens a phone's sheet, headed by the destination", () => {
    only({ fireWarning: WARNING, phone: true })
    fireEvent.click(label(/^Wildfire/))
    expect(screen.getByRole('dialog', { name: 'Mount Adams' }).textContent).toContain('Active wildfire: 3.2 mi NW')
  })

  // Avalanche danger is in the cell only while its layer is on, which is when
  // the row is handed a rating at all (record 0469).
  it('labels avalanche danger from Considerable up while a rating holds', () => {
    only({ avalancheRating: { level: 3, zone: avalancheZone() } })
    // The level is the number on its triangle, which a screen reader hears.
    expect(label(/^Avalanche Considerable$/)).toBeTruthy()
  })

  it('labels no avalanche danger under Considerable', () => {
    only({ avalancheRating: { level: 2, zone: avalancheZone({ danger_level: 2 }) } })
    expect(cell().textContent).toBe(NO_VALUE_MARK)
  })

  it('labels no avalanche danger once the rating has ended', () => {
    only({ avalancheRating: { level: 3, zone: avalancheZone() }, nowMs: Date.UTC(2026, 11, 20) })
    expect(cell().textContent).toBe(NO_VALUE_MARK)
  })

  it('reads the dash for a row warned of nothing', () => {
    only({ row: { ...ROW, aqi_max: 150 } })
    expect(cell().textContent).toBe(NO_VALUE_MARK)
  })

  it('reads N/A with its cause\'s note where a check could not answer', () => {
    only({ fireUncovered: true })
    const value = within(cell()).getByText('N/A')
    expect(value.getAttribute('title')).toBe(FIRE_UNCOVERED_NOTE)
    expect(describedBy(value)).toBe(FIRE_UNCOVERED_NOTE)
  })

  it('reads N/A with the closure check\'s note when it failed', () => {
    only({ closureStatus: 'unavailable' })
    const value = within(cell()).getByText('N/A')
    expect(value.getAttribute('title')).toBe(CLOSURE_UNAVAILABLE_NOTE)
    expect(describedBy(value)).toBe(CLOSURE_UNAVAILABLE_NOTE)
  })

  it('keeps its labels over an N/A, which says only that nothing else is known', () => {
    only({ fireUncovered: true, row: { ...ROW, aqi_max: 200 } })
    expect(label(/^AQI 200$/)).toBeTruthy()
    expect(within(cell()).queryByText('N/A')).toBeNull()
  })

  it('ticks the shared dots while any check runs, rather than labels a late answer adds to', () => {
    inTable(
      <FireClock running>
        <ResultsTableRow {...props({ columns: [HAZARDS_COL], closureStatus: 'loading', fireWarning: WARNING })} />
      </FireClock>,
    )
    expect(cell().textContent).toBe(fireLoadingFrame(0))
    expect(within(cell()).queryByRole('button')).toBeNull()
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

// Unhealthy air is flagged on a Summary card's label alone (record 0489): a
// cell's colour already says how bad its number is, so the table draws no
// triangle beside one, whichever aggregate is over the line.
describe('unhealthy air', () => {
  const AQI = displayedColumns(false, SORT_BY).filter((c) => c.key.toString().startsWith('aqi_'))

  it('draws no mark in an AQI cell and says no category after it', () => {
    const { container } = inTable(
      <ResultsTableRow {...props({ columns: AQI, row: resultRow({ name: 'Mount Adams', aqi_avg: 160, aqi_min: 155, aqi_max: 301 }) })} />,
    )
    const cells = [...container.querySelectorAll('td')].filter((td) => ['160', '155', '301'].includes(td.textContent!))
    expect(cells).toHaveLength(3)
    for (const td of cells) expect(td.querySelector('svg'), td.textContent!).toBeNull()
    expect(container.textContent).not.toContain('Unhealthy')
    expect(container.textContent).not.toContain('Hazardous')
  })
})
