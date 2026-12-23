import type { ComponentProps } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import ResultsTableHeader from './ResultsTableHeader'
import { RANK_KEY, displayedColumns } from '../utils/tableColumns'
import { DRAG_THRESHOLD_PX } from '../utils/columnDrag'
import { placeAt, render } from '../testSupport/render'
import { TABLE } from '../styles'
import { resultRow } from '../testSupport/fixtures'

type Props = ComponentProps<typeof ResultsTableHeader>

const SORT_BY = 'precip_total_in'

// Two identity columns and one metric, so a header is easy to find and a drag
// has somewhere to land on either side.
const COLUMNS = displayedColumns(false, SORT_BY).filter((c) =>
  ['name', 'elevation_ft', 'precip_total_in'].includes(c.key as string),
)

// Stable empties, because the header is memoized and a fresh value per render
// is exactly what the table must never hand it.
const NO_ROWS: never[] = []
const TABLE_REF = { current: null }

function props(over: Partial<Props> = {}): Props {
  return {
    columns: COLUMNS,
    detailSortKey: 'name',
    detailSortDir: 'asc',
    onDetailSort: () => {},
    tableRef: TABLE_REF,
    showChartCol: false,
    chartableRows: NO_ROWS,
    headState: 'none',
    ...over,
  }
}

// A header row is only valid inside a table.
function renderHeader(p: Props) {
  return render(
    <table>
      <ResultsTableHeader {...p} />
    </table>,
  )
}

const header = (label: RegExp) => screen.getByRole('columnheader', { name: label })
// The # header, whose name is its text in every sort.
const rankHeader = () => header(/^#/)
// A header's sort mark: drawn on the sorted header alone (#1130).
const sortMark = (th: Element) => th.querySelector('[data-sort-mark]')
// A header's resize handle: the cell's own hidden child, where the sort mark
// is hidden too but hangs inside the label.
const gripOf = (th: Element) => th.querySelector(':scope > [aria-hidden="true"]')!
// Every sortable header, and the key each sorts by, in the order they are drawn.
const SORTABLE = [/^#/, /^Name/, /^Elevation/, /^Precip/]
const SORTABLE_KEYS = [RANK_KEY, 'name', 'elevation_ft', SORT_BY] as const

describe('alignment', () => {
  // A number column's label ends on the edge its digits do (record 0222), so
  // its sort mark stands before the label, and after it on every other header.
  it('stands a number header at its end with the mark before its label', () => {
    const { rerender } = renderHeader(props({ detailSortKey: 'elevation_ft' }))
    const elevation = header(/^Elevation/)
    expect(elevation.className).toContain(TABLE.headNumber)
    expect(sortMark(elevation)!.className).toContain(TABLE.sortMark.before)
    expect(sortMark(elevation)!.className).not.toContain(TABLE.sortMark.after)
    rerender(
      <table>
        <ResultsTableHeader {...props({ detailSortKey: 'name' })} />
      </table>,
    )
    expect(header(/^Name/).className).toContain(TABLE.head)
    expect(sortMark(header(/^Name/))!.className).toContain(TABLE.sortMark.after)
  })
})

describe('sorting', () => {
  it('sorts a new column ascending on a header click', async () => {
    const onDetailSort = vi.fn()
    const { user } = renderHeader(props({ onDetailSort }))
    await user.click(header(/^Elevation/))
    expect(onDetailSort).toHaveBeenLastCalledWith('elevation_ft', 'asc')
  })

  it('flips the direction of the column it already sorts', async () => {
    const onDetailSort = vi.fn()
    const { user } = renderHeader(props({ onDetailSort }))
    await user.click(header(/^Name/))
    expect(onDetailSort).toHaveBeenLastCalledWith('name', 'desc')
  })

  it('marks the sorted column for assistive tech', () => {
    renderHeader(props({ detailSortKey: 'elevation_ft', detailSortDir: 'desc' }))
    expect(header(/^Elevation/).getAttribute('aria-sort')).toBe('descending')
    expect(header(/^Name/).getAttribute('aria-sort')).toBe('none')
    expect(rankHeader().getAttribute('aria-sort')).toBe('none')
  })
})

// A column must not move when the sort does (the maintainer, 2026-10-13): every
// sortable header holds its arrow's slot whether it is sorted or not, hidden
// and out of the name where it is not. jsdom lays nothing out, so this pins
// the slot rather than a width; the widths were measured in Chromium on #704.
// The rule the old arrow slot held, kept without the slot (#1130, record
// 0488): a column must not move when the sort does (the maintainer,
// 2026-10-13), and none is wider for a mark it does not show.
describe('the sort mark', () => {
  const rendered = (key: (typeof SORTABLE_KEYS)[number], dir: 'asc' | 'desc' = 'asc') => (
    <table>
      <ResultsTableHeader {...props({ detailSortKey: key, detailSortDir: dir })} />
    </table>
  )

  it('is drawn on the sorted header alone, in every sort', () => {
    const { rerender } = renderHeader(props())
    SORTABLE_KEYS.forEach((key, k) => {
      rerender(rendered(key))
      SORTABLE.forEach((label, i) => {
        expect(sortMark(header(label)) !== null, `${label} under ${key}`).toBe(i === k)
      })
    })
  })

  // What a header holds in the flow is its label and nothing else, sorted or
  // not: the mark hangs off the label out of the flow, so the sort landing on
  // a header or leaving it changes no width.
  it('takes no room in any header, so no header changes with the sort', () => {
    const { rerender } = renderHeader(props())
    const texts = () => SORTABLE.map((label) => header(label).textContent)
    const unsorted = texts()
    SORTABLE_KEYS.forEach((key) => {
      rerender(rendered(key))
      expect(texts(), `under ${key}`).toEqual(unsorted)
      const mark = SORTABLE.map((label) => sortMark(header(label))).find((m) => m !== null)!
      for (const part of TABLE.sortMark.base.split(' ')) expect(mark.className.split(' ')).toContain(part)
      expect(mark.parentElement!.className).toBe(TABLE.sortLabel)
    })
  })

  it('points up for ascending and down for descending', () => {
    const { rerender } = renderHeader(props({ detailSortKey: 'name', detailSortDir: 'asc' }))
    const points = () => sortMark(header(/^Name/))!.querySelector('polyline')!.getAttribute('points')
    const up = points()
    rerender(rendered('name', 'desc'))
    expect(points()).not.toBe(up)
    rerender(rendered('name', 'asc'))
    expect(points()).toBe(up)
  })

  // `aria-sort` says the direction, so the mark stays out of every name.
  it('is hidden from a screen reader, and every header keeps its name', () => {
    SORTABLE_KEYS.forEach((key) => {
      const { unmount } = render(rendered(key))
      expect(screen.getByRole('columnheader', { name: '#' })).toBe(rankHeader())
      expect(screen.getByRole('columnheader', { name: /^Elevation \(ft\)$/ })).toBe(header(/^Elevation/))
      const mark = SORTABLE.map((label) => sortMark(header(label))).find((m) => m !== null)!
      expect(mark.getAttribute('aria-hidden')).toBe('true')
      unmount()
    })
  })
})

// The # header is a sort of its own (#698), wired like every column header but
// outside the drag and the resize.
describe('sorting by the # header', () => {
  it('sorts by rank ascending on a click, though the ranked column already holds the order', async () => {
    const onDetailSort = vi.fn()
    const { user } = renderHeader(props({ detailSortKey: SORT_BY, onDetailSort }))
    await user.click(rankHeader())
    expect(onDetailSort).toHaveBeenLastCalledWith(RANK_KEY, 'asc')
  })

  it('flips the direction once it is the sorted header', async () => {
    const onDetailSort = vi.fn()
    const { user } = renderHeader(props({ detailSortKey: RANK_KEY, onDetailSort }))
    await user.click(rankHeader())
    expect(onDetailSort).toHaveBeenLastCalledWith(RANK_KEY, 'desc')
  })

  it('sorts on Enter and on Space, once for a held key', () => {
    const onDetailSort = vi.fn()
    renderHeader(props({ onDetailSort }))
    fireEvent.keyDown(rankHeader(), { key: 'Enter' })
    fireEvent.keyDown(rankHeader(), { key: 'Enter', repeat: true })
    expect(onDetailSort).toHaveBeenCalledTimes(1)
    expect(onDetailSort).toHaveBeenLastCalledWith(RANK_KEY, 'asc')
    // fireEvent answers false when a handler prevented the default.
    expect(fireEvent.keyDown(rankHeader(), { key: ' ' })).toBe(false)
    fireEvent.keyDown(rankHeader(), { key: ' ', repeat: true })
    expect(onDetailSort).toHaveBeenCalledTimes(2)
  })

  it('shows the mark and aria-sort only while it is the sorted header', () => {
    const { rerender } = renderHeader(props({ detailSortKey: SORT_BY }))
    expect(screen.getByRole('columnheader', { name: '#' })).toBe(rankHeader())
    expect(sortMark(rankHeader())).toBeNull()
    expect(rankHeader().getAttribute('aria-sort')).toBe('none')
    expect(sortMark(header(/^Precip/))).not.toBeNull()
    rerender(
      <table>
        <ResultsTableHeader {...props({ detailSortKey: RANK_KEY, detailSortDir: 'desc' })} />
      </table>,
    )
    expect(rankHeader().textContent).toBe('#')
    expect(sortMark(rankHeader())).not.toBeNull()
    expect(rankHeader().getAttribute('aria-sort')).toBe('descending')
    expect(sortMark(header(/^Precip/))).toBeNull()
  })

  it('is neither a drag source nor a column to resize', () => {
    renderHeader(props({ onColumnMove: vi.fn(), onColumnWidthsChange: vi.fn(), columnWidths: {} }))
    expect(rankHeader().hasAttribute('data-col')).toBe(false)
    expect(rankHeader().querySelector('.cursor-col-resize')).toBeNull()
    expect(rankHeader().className).not.toContain('touch-none')
  })

  it('leaves a drag across it to move the column it lands on', () => {
    const onColumnMove = vi.fn()
    const onDetailSort = vi.fn()
    renderHeader(props({ onColumnMove, onDetailSort }))
    placeAt(rankHeader(), { left: 0, top: 0, width: 30, height: 24 })
    COLUMNS.forEach((col, i) => {
      placeAt(document.querySelector(`th[data-col="${col.key as string}"]`)!, { left: 30 + i * 100, top: 0, width: 100, height: 24 })
    })
    // From Precipitation, across Elevation and Name, and released over the #
    // header, which is no place to land: the column takes the nearest one.
    const from = header(/^Precip/)
    fireEvent.pointerDown(from, { clientX: 280, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 10, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerUp(document)
    fireEvent.click(from)
    expect(onColumnMove).toHaveBeenCalledWith('precip_total_in', 'name')
    expect(onDetailSort).not.toHaveBeenCalled()
  })
})

describe('sorting from the keyboard', () => {
  it('reaches every sortable header with Tab, in the order the table draws them', async () => {
    const { user } = renderHeader(props())
    for (const label of [/^#/, /^Name/, /^Elevation/, /^Precip/]) {
      await user.tab()
      expect(document.activeElement).toBe(header(label))
    }
  })

  it('sorts on Enter and flips on Space, as a click would', async () => {
    const onDetailSort = vi.fn()
    const { user } = renderHeader(props({ onDetailSort }))
    await user.tab()
    await user.tab()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(onDetailSort).toHaveBeenLastCalledWith('elevation_ft', 'asc')
    await user.tab({ shift: true })
    await user.keyboard(' ')
    expect(onDetailSort).toHaveBeenLastCalledWith('name', 'desc')
    expect(onDetailSort).toHaveBeenCalledTimes(2)
  })

  it('keeps Space from scrolling the sheet', () => {
    renderHeader(props())
    // fireEvent answers false when a handler prevented the default.
    expect(fireEvent.keyDown(header(/^Name/), { key: ' ' })).toBe(false)
  })

  it('sorts once for a held key and ignores every other key', () => {
    const onDetailSort = vi.fn()
    renderHeader(props({ onDetailSort }))
    fireEvent.keyDown(header(/^Name/), { key: 'Enter' })
    fireEvent.keyDown(header(/^Name/), { key: 'Enter', repeat: true })
    fireEvent.keyDown(header(/^Name/), { key: 'a' })
    fireEvent.keyDown(header(/^Name/), { key: 'ArrowRight' })
    expect(onDetailSort).toHaveBeenCalledTimes(1)
  })

  it('never starts a column move', () => {
    const onColumnMove = vi.fn()
    const onDetailSort = vi.fn()
    renderHeader(props({ onColumnMove, onDetailSort }))
    COLUMNS.forEach((col, i) => {
      placeAt(document.querySelector(`th[data-col="${col.key as string}"]`)!, { left: i * 100, top: 0, width: 100, height: 24 })
    })
    fireEvent.keyDown(header(/^Name/), { key: 'Enter' })
    // A pointer that then travels and lifts, with no press on a header, must
    // find no gesture to continue.
    fireEvent.pointerMove(document, { clientX: 250, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerUp(document)
    expect(onColumnMove).not.toHaveBeenCalled()
    expect(onDetailSort).toHaveBeenCalledTimes(1)
  })

  it('sorts even while the tail of a drag is still being swallowed', () => {
    const onDetailSort = vi.fn()
    renderHeader(props({ onColumnMove: vi.fn(), onDetailSort }))
    COLUMNS.forEach((col, i) => {
      placeAt(document.querySelector(`th[data-col="${col.key as string}"]`)!, { left: i * 100, top: 0, width: 100, height: 24 })
    })
    fireEvent.pointerDown(header(/^Name/), { clientX: 50, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 250, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerUp(document)
    // The click guard is still set here; a key is not a click and passes it.
    fireEvent.keyDown(header(/^Elevation/), { key: 'Enter' })
    expect(onDetailSort).toHaveBeenCalledWith('elevation_ft', 'asc')
  })

  it('describes every sortable header with the one key hint', () => {
    renderHeader(props())
    // The description a reader hears is the text of the element named.
    const description = (el: Element) =>
      (el.getAttribute('aria-describedby') ?? '')
        .split(' ')
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim())
        .join(' ')
    for (const label of [/^#/, /^Name/, /^Elevation/, /^Precip/]) {
      expect(description(header(label))).toBe('Press Enter or Space to sort.')
    }
    // One copy of the sentence, however many headers point at it.
    expect(screen.getAllByText('Press Enter or Space to sort.', { ignore: false })).toHaveLength(1)
  })
})

describe('moving a column', () => {
  // Three headers side by side, 100px each, in the order the table draws them.
  function lay() {
    COLUMNS.forEach((col, i) => {
      const th = document.querySelector(`th[data-col="${col.key as string}"]`) as Element
      placeAt(th, { left: i * 100, top: 0, width: 100, height: 24 })
    })
  }

  it('moves a column to the header a drag is released over, and does not sort', () => {
    const onColumnMove = vi.fn()
    const onDetailSort = vi.fn()
    renderHeader(props({ onColumnMove, onDetailSort }))
    lay()
    const from = header(/^Name/)
    fireEvent.pointerDown(from, { clientX: 50, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 250, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerUp(document)
    // A browser ends the gesture with a click on the header it began on.
    fireEvent.click(from)
    expect(onColumnMove).toHaveBeenCalledWith('name', 'precip_total_in')
    expect(onDetailSort).not.toHaveBeenCalled()
  })

  it('sorts rather than moves when the press stays under the threshold', () => {
    const onColumnMove = vi.fn()
    const onDetailSort = vi.fn()
    renderHeader(props({ onColumnMove, onDetailSort }))
    lay()
    const from = header(/^Name/)
    fireEvent.pointerDown(from, { clientX: 50, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 50 + DRAG_THRESHOLD_PX - 1, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerUp(document)
    fireEvent.click(from)
    expect(onColumnMove).not.toHaveBeenCalled()
    expect(onDetailSort).toHaveBeenCalledWith('name', 'desc')
  })
})

describe('a drag that ends away from its header', () => {
  it('lets the next real click sort', async () => {
    const onDetailSort = vi.fn()
    renderHeader(props({ onColumnMove: vi.fn(), onDetailSort }))
    COLUMNS.forEach((col, i) => {
      placeAt(document.querySelector(`th[data-col="${col.key as string}"]`)!, { left: i * 100, top: 0, width: 100, height: 24 })
    })
    fireEvent.pointerDown(header(/^Name/), { clientX: 50, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 250, clientY: 12, pointerType: 'mouse' })
    // Released over another header: a browser fires no click for it.
    fireEvent.pointerUp(document)
    await new Promise((r) => setTimeout(r, 0))
    fireEvent.click(header(/^Elevation/))
    expect(onDetailSort).toHaveBeenCalledWith('elevation_ft', 'asc')
  })
})

describe('the resize handle', () => {
  it('neither sorts nor starts a column move', () => {
    const onDetailSort = vi.fn()
    const onColumnMove = vi.fn()
    const onColumnWidthsChange = vi.fn()
    renderHeader(props({ onDetailSort, onColumnMove, onColumnWidthsChange, columnWidths: { name: 100 } }))
    const grip = gripOf(header(/^Name/))
    fireEvent.pointerDown(grip, { clientX: 100, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 300, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerUp(document)
    fireEvent.click(grip)
    expect(onColumnWidthsChange).toHaveBeenCalled()
    expect(onColumnMove).not.toHaveBeenCalled()
    expect(onDetailSort).not.toHaveBeenCalled()
  })

  it('fits the column on a double-click, without sorting', () => {
    const onDetailSort = vi.fn()
    const onColumnWidthsChange = vi.fn()
    const tableRef = { current: null as HTMLTableElement | null }
    const { container } = renderHeader(props({ onDetailSort, onColumnWidthsChange, columnWidths: {}, tableRef }))
    tableRef.current = container.querySelector('table')
    const grip = gripOf(header(/^Name/))
    fireEvent.doubleClick(grip)
    expect(onColumnWidthsChange).toHaveBeenCalledWith({ name: expect.any(Number) })
    expect(onDetailSort).not.toHaveBeenCalled()
  })
})

describe('the chart-all box', () => {
  const ROWS = [resultRow({ name: 'A' }), resultRow({ name: 'B', latitude: 47 })]

  it('reads some as a dash and selects every row', async () => {
    const onChartRange = vi.fn()
    const { user } = renderHeader(props({ showChartCol: true, chartableRows: ROWS, headState: 'some', onChartRange }))
    const box = screen.getByRole('checkbox', { name: 'Chart all destinations' }) as HTMLInputElement
    expect(box.indeterminate).toBe(true)
    await user.click(box)
    expect(onChartRange).toHaveBeenCalledWith(ROWS, true)
  })

  it('clears every row when all are charted', async () => {
    const onChartRange = vi.fn()
    const { user } = renderHeader(props({ showChartCol: true, chartableRows: ROWS, headState: 'all', onChartRange }))
    await user.click(screen.getByRole('checkbox', { name: 'Chart all destinations' }))
    expect(onChartRange).toHaveBeenCalledWith(ROWS, false)
  })

  it('is absent while there is nothing to chart', () => {
    renderHeader(props({ showChartCol: true, onChartRange: vi.fn() }))
    expect(screen.queryByRole('checkbox')).toBeNull()
  })
})

// A metric's columns under one heading (PR 1048, task 8): the heading names
// the metric and its unit and carries the metric in a drag, and each column
// under it sorts as any header does, named in full for a screen reader.
describe('a metric heading', () => {
  const GROUPED = displayedColumns(false, 'wind_avg_mph').filter((c) =>
    ['name', 'elevation_ft', 'wind_min_mph', 'wind_max_mph', 'wind_avg_mph'].includes(c.key as string),
  )

  it('spans its columns, which stand under it in a second row', () => {
    renderHeader(props({ columns: GROUPED }))
    const heading = screen.getByRole('columnheader', { name: 'Wind (mph)' })
    expect(heading.getAttribute('scope')).toBe('colgroup')
    expect(heading.getAttribute('colspan')).toBe('3')
    expect(heading.className).toContain(TABLE.headGroup)
    const max = screen.getByRole('columnheader', { name: /^Wind max \(mph\)/ })
    expect(max.textContent).toMatch(/^Max/)
    expect(max.parentElement).not.toBe(heading.parentElement)
    // A column that stands alone spans both rows.
    expect(header(/^Name/).getAttribute('rowspan')).toBe('2')
  })

  // The unit on the heading's line, and the run's edges drawn down its first
  // and last column (record 0388).
  it('keeps its unit on its own line and draws the run\'s edges', () => {
    renderHeader(props({ columns: GROUPED }))
    const heading = screen.getByRole('columnheader', { name: 'Wind (mph)' })
    expect(heading.querySelector('span')!.className).toBe(TABLE.headUnit)
    expect(heading.className).toContain(TABLE.groupEdge.start)
    expect(heading.className).toContain(TABLE.groupEdge.end)
    const under = GROUPED.filter((c) => c.key.toString().startsWith('wind_'))
    const named = (label: string) => screen.getByRole('columnheader', { name: label })
    const first = named(under[0].label)
    const last = named(under[under.length - 1].label)
    expect(first.className).toContain(TABLE.groupEdge.start)
    expect(last.className).toContain(TABLE.groupEdge.end)
  })

  // Precipitation's rates and its total differ in unit, so the heading names
  // the hourly one once and the total alone names its own (#1130).
  it('names a mixed metric\'s hourly unit once, and the total\'s under it', () => {
    const PRECIP = displayedColumns(false, 'wind_avg_mph').filter((c) => c.key.toString().startsWith('precip_'))
    renderHeader(props({ columns: PRECIP }))
    expect(screen.getByRole('columnheader', { name: 'Precipitation (in/hr)' }).getAttribute('colspan')).toBe('4')
    const under = (name: string) => screen.getByRole('columnheader', { name }).textContent
    expect(under('Precipitation avg (in/hr)')).toBe('Avg')
    expect(under('Precipitation min (in/hr)')).toBe('Min')
    expect(under('Precipitation max (in/hr)')).toBe('Max')
    expect(under('Precipitation total (in)')).toBe('Total (in)')
  })

  it('says where each column\'s cells stand in a body row', () => {
    renderHeader(props({ columns: GROUPED, showChartCol: true }))
    // The chart's box, then the rank, then the columns in order.
    expect(header(/^Name/).getAttribute('data-at')).toBe('2')
    expect(header(/^Wind avg/).getAttribute('data-at')).toBe(String(2 + GROUPED.findIndex((c) => c.key === 'wind_avg_mph')))
  })

  it('sorts from a column under it', async () => {
    const onDetailSort = vi.fn()
    const { user } = renderHeader(props({ columns: GROUPED, onDetailSort }))
    await user.click(header(/^Wind max/))
    expect(onDetailSort).toHaveBeenCalledWith('wind_max_mph', 'asc')
  })

  it('carries every column under it in a drag, and is the only header in its metric that moves', () => {
    const onColumnMove = vi.fn()
    renderHeader(props({ columns: GROUPED, onColumnMove }))
    const heading = screen.getByRole('columnheader', { name: 'Wind (mph)' })
    expect(header(/^Wind max/).hasAttribute('data-col')).toBe(false)
    placeAt(header(/^Name/), { left: 0, top: 0, width: 100, height: 48 })
    placeAt(header(/^Elevation/), { left: 100, top: 0, width: 100, height: 48 })
    placeAt(heading, { left: 200, top: 0, width: 300, height: 24 })
    // The heading sets its unit apart, so the whole phrase as one text is the
    // ghost's alone.
    expect(screen.queryByText('Wind (mph)')).toBeNull()
    fireEvent.pointerDown(heading, { clientX: 300, clientY: 12, pointerType: 'mouse' })
    fireEvent.pointerMove(document, { clientX: 20, clientY: 12, pointerType: 'mouse' })
    expect(screen.getByText('Wind (mph)')).toBeTruthy()
    fireEvent.pointerUp(document)
    expect(onColumnMove).toHaveBeenCalledWith(heading.getAttribute('data-col'), 'name')
  })
})
