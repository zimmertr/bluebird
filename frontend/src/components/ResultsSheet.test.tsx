import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import ResultsSheet from './ResultsSheet'
import { render } from '../testSupport/render'
import { DEFAULT_FAMILY_KEY, resultsHeading } from '../metrics'
import { LAYOUT_HOLD } from '../styles'

// The panels and the bar have suites of their own. What this one is about is
// what the sheet hands them, so both are replaced by stand-ins that keep what
// they were given.
// The panels' stand-in draws a table of the rows `seen.tableKeys` names, in
// that order, as the table marks them.
const seen = vi.hoisted(() => ({ panels: [] as Record<string, unknown>[], tableKeys: [] as string[] }))
vi.mock('./ResultsPanels', () => ({
  default: (props: Record<string, unknown>) => {
    seen.panels.push(props)
    return (
      <div data-testid="panels">
        <table data-results-table>
          <tbody>
            {seen.tableKeys.map((key) => (
              <tr key={key} data-key={key}>
                <td>
                  <button data-row-name="">{`Center map on ${key}`}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  },
}))
vi.mock('./ResultsBar', () => ({
  default: (props: {
    onToggleColumns: () => void
    columnsButtonRef: React.RefObject<HTMLButtonElement | null>
    onToggleRemoved: () => void
    removedButtonRef: React.RefObject<HTMLButtonElement | null>
  }) => (
    <>
      <button data-testid="bar" ref={props.columnsButtonRef} onClick={props.onToggleColumns}>
        Columns
      </button>
      <button ref={props.removedButtonRef} onClick={props.onToggleRemoved}>
        Removed
      </button>
    </>
  ),
}))
vi.mock('./ColumnsPicker', () => ({
  default: (props: { open: boolean; sheet?: boolean }) => (
    <div data-testid="columns" data-sheet={String(props.sheet)}>
      {props.open ? 'open' : 'closed'}
    </div>
  ),
}))
vi.mock('./ModelsPicker', () => ({ default: (props: { sheet?: boolean }) => <div data-testid="models" data-sheet={String(props.sheet)} /> }))
vi.mock('./RemovedPicker', () => ({
  default: (props: {
    sheet?: boolean
    open: boolean
    entries: [string, unknown][]
    onRestore: (key: string) => void
    onRestoreAll: () => void
  }) => (
    <div data-testid="removed" data-sheet={String(props.sheet)} data-open={String(props.open)}>
      {props.entries.map(([key]) => (
        <button key={key} onClick={() => props.onRestore(key)}>{`Restore ${key}`}</button>
      ))}
      {props.entries.length > 0 && <button onClick={props.onRestoreAll}>Restore all</button>}
    </div>
  ),
}))

type Props = ComponentProps<typeof ResultsSheet>
const NOOP = () => {}
const LAYOUT = { sheetRef: { current: null }, resultsCollapsed: false, toggleCollapsed: NOOP }
const CHARTS = {
  selectedModelRows: [],
  hiddenModels: new Set(),
  toggleHiddenModel: NOOP,
  showAllModels: NOOP,
  compareWait: null,
  compareNotes: [],
}
const TABLE_VIEW = {
  allColumns: [],
  pickerVisibleKeys: [],
  columnsAtDefault: true,
  resetColumns: NOOP,
  handleVisibilityChange: NOOP,
  handleColumnMove: NOOP,
  handleAggregateMove: NOOP,
}
const REPORT = { results: [], windowTitle: null, pending: [], rowCount: 0 }
const REMOVALS = { removed: new Map(), removeResult: NOOP, restoreRemoved: NOOP, restoreAllRemoved: NOOP }
const onRemovePending = () => {}
const onFocusResult = () => {}
const onFocusPending = () => {}

function props(
  over: {
    showTable?: boolean
    resultsCollapsed?: boolean
    analysisSeq?: number
    rowCount?: string
    sortDesc?: boolean
    removed?: number
    isDesktop?: boolean
    layoutMotion?: 'opening' | 'closing' | 'panes' | null
  } = {},
): Props {
  return {
    resultsView: {
      showTable: over.showTable ?? true,
      layout: { ...LAYOUT, resultsCollapsed: over.resultsCollapsed ?? false },
      charts: CHARTS,
      tableView: TABLE_VIEW,
      onRemovePending,
      onFocusResult,
      onFocusPending,
    },
    showResults: true,
    isDesktop: over.isDesktop ?? true,
    sortDesc: over.sortDesc ?? false,
    byScore: false,
    report: over.rowCount === undefined ? REPORT : { ...REPORT, rowCount: over.rowCount },
    analysisSeq: over.analysisSeq ?? 0,
    removals: { ...REMOVALS, removed: new Map(Array.from({ length: over.removed ?? 0 }, (_, i) => [`r${i}`, {}])) },
    sortBy: DEFAULT_FAMILY_KEY.temp,
    pointSample: false,
    forecastTimes: [],
    playbackIndex: null,
    timelineAxes: [],
    movePlayheadTo: NOOP,
    fire: { status: 'ready', warnings: new Map(), uncovered: new Set() },
    closure: { status: 'ready', warnings: new Map(), uncovered: new Set() },
    modelId: 'gfs_seamless',
    layoutMotion: over.layoutMotion ?? null,
  } as unknown as Props
}

describe('ResultsSheet', () => {
  it('draws nothing but the closed popovers while the table is not shown', () => {
    render(<ResultsSheet {...props({ showTable: false })} />)
    expect(screen.queryByTestId('bar')).toBeNull()
    expect(screen.queryByTestId('panels')).toBeNull()
    expect(screen.getByTestId('columns').textContent).toBe('closed')
  })

  // A phone's three bar menus are bottom sheets (#696; record 0136); a desk's
  // stand under their own buttons (record 0201).
  it('hands the bar\'s three menus a sheet on a phone only', () => {
    const sheets = () => ['columns', 'models', 'removed'].map((id) => screen.getByTestId(id).dataset.sheet)
    const { rerender } = render(<ResultsSheet {...props({ removed: 1 })} />)
    expect(sheets()).toEqual(['false', 'false', 'false'])
    rerender(<ResultsSheet {...props({ removed: 1, isDesktop: false })} />)
    expect(sheets()).toEqual(['true', 'true', 'true'])
  })

  // A desk keeps the panels, collapsed, so their frames can shut at the
  // panel's speed (record 0202); a phone's sheet drops them.
  it('folds the panels away and keeps the bar', () => {
    seen.panels.length = 0
    const { rerender } = render(<ResultsSheet {...props({ resultsCollapsed: true })} />)
    expect(screen.getByTestId('bar')).toBeTruthy()
    expect(seen.panels[seen.panels.length - 1].collapsed).toBe(true)
    rerender(<ResultsSheet {...props({ resultsCollapsed: true, isDesktop: false })} />)
    expect(screen.getByTestId('bar')).toBeTruthy()
    expect(screen.queryByTestId('panels')).toBeNull()
  })

  // The sheet takes the results view as one object and hands its members on
  // as they are: the table and the chart under the panels are memoized.
  // The desk's results stand on a layer of their own while the panel moves
  // (record 0216), and only then.
  it('gives a desk\'s results a layer of their own while the panel moves', () => {
    const results = () => document.querySelector('[data-tour="results"]') as HTMLElement
    const { rerender } = render(<ResultsSheet {...props()} />)
    expect(results().className).not.toContain(LAYOUT_HOLD.layer)
    rerender(<ResultsSheet {...props({ layoutMotion: 'closing' })} />)
    expect(results().className).toContain(LAYOUT_HOLD.layer)
    rerender(<ResultsSheet {...props({ layoutMotion: 'opening' })} />)
    expect(results().className).toContain(LAYOUT_HOLD.layer)
    rerender(<ResultsSheet {...props({ layoutMotion: 'panes' })} />)
    expect(results().className).not.toContain(LAYOUT_HOLD.layer)
  })

  it('hands the panels each member of the results view by identity', () => {
    seen.panels.length = 0
    const given = props()
    render(<ResultsSheet {...given} />)
    const got = seen.panels[seen.panels.length - 1]
    expect(got.layout).toBe(given.resultsView.layout)
    expect(got.charts).toBe(given.resultsView.charts)
    expect(got.tableView).toBe(given.resultsView.tableView)
    expect(got.onRemovePending).toBe(onRemovePending)
    expect(got.onFocusResult).toBe(onFocusResult)
    expect(got.onFocusPending).toBe(onFocusPending)
    expect(got.removeResult).toBe(REMOVALS.removeResult)
  })

  // A committed report says the bar's own title to a screen reader, once: a
  // live knob that retitles the bar afterwards announces nothing (#576).
  it('announces the bar title when a report commits, and not on a live change', () => {
    const { rerender } = render(<ResultsSheet {...props()} />)
    const region = screen.getByRole('status')
    expect(region.textContent).toBe('')
    rerender(<ResultsSheet {...props({ analysisSeq: 1, rowCount: '5 of 5' })} />)
    const said = resultsHeading(DEFAULT_FAMILY_KEY.temp, false, false, '5 of 5', 0)
    expect(region.textContent).toBe(said)
    rerender(<ResultsSheet {...props({ analysisSeq: 1, rowCount: '5 of 5', sortDesc: true })} />)
    expect(region.textContent).toBe(said)
    rerender(<ResultsSheet {...props({ analysisSeq: 2, rowCount: '4 of 5', sortDesc: true })} />)
    expect(region.textContent).toBe(resultsHeading(DEFAULT_FAMILY_KEY.temp, true, false, '4 of 5', 0))
  })

  // The last restore takes its own button, the menu and Removed (greyed at
  // zero) away under the keyboard, and the row it brought back takes the
  // focus (record 0224, #576). The removals are App's, so each case restores
  // through the menu and then hands the sheet the count that follows.
  describe('the last restore', () => {
    afterEach(() => {
      seen.tableKeys = []
    })

    it('closes the Removed menu', () => {
      const { rerender } = render(<ResultsSheet {...props({ removed: 1 })} />)
      fireEvent.click(screen.getByRole('button', { name: 'Removed' }))
      expect(screen.getByTestId('removed').dataset.open).toBe('true')
      rerender(<ResultsSheet {...props({ removed: 0 })} />)
      expect(screen.getByTestId('removed').dataset.open).toBe('false')
    })

    it('hands the keyboard to the restored row\'s name', () => {
      seen.tableKeys = ['r1', 'r0']
      const { rerender } = render(<ResultsSheet {...props({ removed: 1 })} />)
      const restore = screen.getByRole('button', { name: 'Restore r0' })
      restore.focus()
      fireEvent.click(restore)
      rerender(<ResultsSheet {...props({ removed: 0 })} />)
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Center map on r0' }))
    })

    it('hands it to the first restored row in the table after Restore all', () => {
      seen.tableKeys = ['x', 'r1', 'r0']
      const { rerender } = render(<ResultsSheet {...props({ removed: 2 })} />)
      const restoreAll = screen.getByRole('button', { name: 'Restore all' })
      restoreAll.focus()
      fireEvent.click(restoreAll)
      rerender(<ResultsSheet {...props({ removed: 0 })} />)
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Center map on r1' }))
    })

    it('hands it to Columns when the table does not show the row', () => {
      seen.tableKeys = ['x']
      const { rerender } = render(<ResultsSheet {...props({ removed: 1 })} />)
      const restore = screen.getByRole('button', { name: 'Restore r0' })
      restore.focus()
      fireEvent.click(restore)
      rerender(<ResultsSheet {...props({ removed: 0 })} />)
      expect(document.activeElement).toBe(screen.getByTestId('bar'))
    })
  })

  it('opens the Columns popover from the bar', () => {
    render(<ResultsSheet {...props()} />)
    fireEvent.click(screen.getByTestId('bar'))
    expect(screen.getByTestId('columns').textContent).toBe('open')
  })
})
