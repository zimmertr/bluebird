import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import ResultsPanels from './ResultsPanels'
import { render } from '../testSupport/render'
import { chartMetricsOf, resultRow } from '../testSupport/fixtures'
import { DEFAULT_FAMILY_KEY } from '../metrics'
import { MOTION, RESULTS_PANE } from '../styles'

// The table and the chart are memoized and have suites of their own. What
// this one is about is what the panels hand them, so both are replaced by
// stand-ins that keep the props of every render.
const seen = vi.hoisted(() => ({ table: [] as Record<string, unknown>[], chart: [] as Record<string, unknown>[] }))
vi.mock('./ResultsTable', () => ({
  default: (props: Record<string, unknown>) => {
    seen.table.push(props)
    return <div data-testid="table" />
  },
}))
vi.mock('./TimeSeriesChart', () => ({
  default: (props: Record<string, unknown>) => {
    seen.chart.push(props)
    return <div data-testid="chart" />
  },
}))
vi.mock('./ResultsSummary', () => ({ default: () => <div data-testid="summary" /> }))
vi.mock('./ResizeGrip', () => ({ default: () => <div data-testid="grip" /> }))
vi.mock('./ModelCompare', () => ({ default: () => <div data-testid="compare" /> }))

type Props = ComponentProps<typeof ResultsPanels>
const NOOP = () => {}
const GRIP = { onReset: NOOP, onDragStart: NOOP, onDrag: NOOP, onDragEnd: NOOP }
const ROW = resultRow()
const SHOWN = [{ id: 'icon_seamless', label: 'DWD ICON' }]
const CHART = {
  selectedRows: [ROW],
  colorFor: NOOP,
  toggle: NOOP,
  isSelected: () => true,
  setRange: NOOP,
}
const QUIET = { active: false, shown: [], paceRemainingS: null, paceReason: 'quota' as const, lines: [], endLines: [] }
const COMPARING = { active: true, shown: SHOWN, paceRemainingS: null, paceReason: 'quota' as const, lines: [], endLines: [] }
const TABLE_VIEW = {
  tableRows: [ROW],
  tableColumns: [],
  tableColWidths: {},
  setTableColWidths: NOOP,
  analysisModelLabel: 'NOAA GFS',
  partialNote: null,
  legend: [],
  handleColumnMove: NOOP,
  handleAggregateMove: NOOP,
}
const REPORT = { results: [ROW], detailSort: { key: 'name', dir: 'asc' }, sortDetail: NOOP, emptyReason: null }
const FIRE = { status: 'ready', warnings: new Map(), uncovered: new Set() }
const AVALANCHE = { on: true, status: 'loading', ratings: new Map() }
const CLOSURE = { status: 'ready', warnings: new Map(), uncovered: new Set() }
const TIMES = [0, 3_600_000]
const onRemovePending = () => {}
const onFocusResult = () => {}
const onFocusPending = () => {}
const removeResult = () => {}

function layout(resultsMode: 'table' | 'chart' | 'both' | 'summary') {
  return { resultsMode, chartGrip: GRIP, chartPanelPx: 200, chartPaneRef: { current: null }, legendRef: { current: null }, tableGrip: GRIP, tableBodyPx: 300, panesStill: false, raiseChart: () => {} }
}
const BOTH = layout('both')
const NO_SHARED: ReadonlySet<string> = new Set()
const CHART_PAIR = chartMetricsOf()
const CHARTS_QUIET = { chart: CHART, chartMetrics: CHART_PAIR, compare: QUIET, rowChartColor: NOOP, shared: NO_SHARED }
const CHARTS_COMPARING = { chart: CHART, chartMetrics: CHART_PAIR, compare: COMPARING, rowChartColor: NOOP, shared: NO_SHARED }

function props(
  over: {
    layout?: unknown
    charts?: unknown
    tableView?: unknown
    panesMove?: boolean
    collapsed?: boolean
    sortDesc?: boolean
  } = {},
): Props {
  return {
    panesMove: over.panesMove ?? false,
    collapsed: over.collapsed ?? false,
    layout: over.layout ?? BOTH,
    charts: over.charts ?? CHARTS_QUIET,
    tableView: over.tableView ?? TABLE_VIEW,
    report: REPORT,
    pending: [],
    removeResult,
    sortBy: DEFAULT_FAMILY_KEY.temp,
    sortDesc: over.sortDesc ?? false,
    chartPhone: false,
    pointSample: false,
    over: 'window',
    forecastTimes: TIMES,
    playbackIndex: null,
    timelineAxes: [],
    movePlayheadTo: NOOP,
    fire: FIRE,
    closure: CLOSURE,
    avalanche: AVALANCHE,
    modelId: 'gfs_seamless',
    onRemovePending,
    onFocusResult,
    onFocusPending,
  } as unknown as Props
}

const last = (list: Record<string, unknown>[]) => list[list.length - 1]

describe('ResultsPanels', () => {
  it('draws each panel behind its own grip, by mode', async () => {
    const { rerender } = render(<ResultsPanels {...props()} />)
    await screen.findByTestId('chart')
    expect(screen.getByTestId('table')).toBeTruthy()
    expect(screen.getAllByTestId('grip')).toHaveLength(2)
    rerender(<ResultsPanels {...props({ layout: layout('table') })} />)
    expect(screen.queryByTestId('chart')).toBeNull()
    expect(screen.getAllByTestId('grip')).toHaveLength(1)
    rerender(<ResultsPanels {...props({ layout: layout('chart') })} />)
    await screen.findByTestId('chart')
    expect(screen.queryByTestId('table')).toBeNull()
    expect(screen.getAllByTestId('grip')).toHaveLength(1)
  })

  // The Open-Meteo credit is the map's (#687): no results mode draws one.
  // A chart whose module has loaded draws in the render that mounts its
  // pane, with no empty fallback first (#786): React holds a boundary's
  // reveal 300 ms behind a fallback it showed, which stood the tutorial's
  // Chart card empty after its chunk had arrived. Each half on a fresh copy
  // of the module, whose lazy has never resolved.
  it('draws a loaded chart in the render that mounts it, and waits for one that is not', async () => {
    vi.resetModules()
    const cold = await import('./ResultsPanels')
    const first = render(<cold.default {...props({ layout: layout('chart') })} />)
    expect(screen.queryByTestId('chart')).toBeNull()
    await screen.findByTestId('chart')
    first.unmount()

    vi.resetModules()
    const chunk = await import('./timeSeriesChartChunk')
    await chunk.loadTimeSeriesChart()
    const warm = await import('./ResultsPanels')
    render(<warm.default {...props({ layout: layout('chart') })} />)
    expect(screen.getByTestId('chart')).toBeTruthy()
  })

  it('draws no Open-Meteo credit in any mode', async () => {
    for (const mode of ['table', 'chart', 'both', 'summary'] as const) {
      const { unmount } = render(<ResultsPanels {...props({ layout: layout(mode) })} />)
      if (mode === 'chart' || mode === 'both') await screen.findByTestId('chart')
      expect(screen.queryByRole('link', { name: 'Open-Meteo.com' }), mode).toBeNull()
      unmount()
    }
  })

  // Summary stands over the table in the table's pane (#956, record 0474):
  // one grip, and the table drawn behind it, out of reach and at its scroll.
  it('stands the summary over the table, which waits behind it', async () => {
    const { rerender } = render(<ResultsPanels {...props({ layout: layout('table') })} />)
    const table = screen.getByTestId('table')
    const scroller = table.parentElement!
    expect(scroller.hasAttribute('inert')).toBe(false)
    scroller.scrollTop = 300
    rerender(<ResultsPanels {...props({ layout: layout('summary') })} />)
    const box = (await screen.findByTestId('summary')).parentElement!
    expect(screen.queryByTestId('chart')).toBeNull()
    expect(screen.getAllByTestId('grip')).toHaveLength(1)
    expect(box.className.split(' ')).toEqual(expect.arrayContaining(RESULTS_PANE.over.split(' ')))
    expect(scroller.parentElement!.style.height).toBe('300px')
    expect(scroller.hasAttribute('inert')).toBe(true)
    expect(scroller.className).toContain(RESULTS_PANE.behind)
    // The press back builds nothing: the same table, where it was left.
    rerender(<ResultsPanels {...props({ layout: layout('table') })} />)
    expect(screen.queryByTestId('summary')).toBeNull()
    expect(screen.getByTestId('table')).toBe(table)
    expect(scroller.hasAttribute('inert')).toBe(false)
    expect(scroller.className).not.toContain(RESULTS_PANE.behind)
    expect(scroller.scrollTop).toBe(300)
  })

  // A report that opens on a saved Summary has its table ready for the press.
  it('draws the table behind a summary it opened on, and keeps it up to date there', async () => {
    const { rerender } = render(<ResultsPanels {...props({ layout: layout('summary') })} />)
    await screen.findByTestId('summary')
    const table = screen.getByTestId('table')
    const tableView = { ...TABLE_VIEW, tableRows: [resultRow({ name: 'Added' })] }
    rerender(<ResultsPanels {...props({ layout: layout('summary'), tableView })} />)
    expect(screen.getByTestId('table')).toBe(table)
    expect(last(seen.table).results).toBe(tableView.tableRows)
  })

  // The rows' screen-reader notes are positioned absolutely, so the box that
  // scrolls the table has to be their containing block, or every row past the
  // fold stands in the app root's coordinates and makes the whole page
  // scrollable (2026-10-06).
  it('scrolls the table inside a positioned box', () => {
    render(<ResultsPanels {...props({ layout: layout('table') })} />)
    const scroller = screen.getByTestId('table').parentElement!
    expect(scroller.className.split(' ')).toEqual(expect.arrayContaining(['relative', 'overflow-auto']))
  })

  // The line that names the shared best window says something about the
  // whole report, so it stands over the scroller, inside the pane's height,
  // and never scrolls with the columns or the rows (record 0418).
  it('names the shared best window over the scroller, inside the pane', () => {
    const at = (hour: number) => new Date(2026, 11, 12, hour).getTime()
    const place = (n: number) => resultRow({ name: `Peak ${n}`, latitude: 46 + n, best_start_ms: at(8), best_end_ms: at(16) })
    const tableView = { ...TABLE_VIEW, tableRows: [place(1), place(2)] }
    render(<ResultsPanels {...props({ layout: layout('table'), tableView })} />)
    const line = screen.getByText('Best windows mostly:').parentElement!
    const scroller = screen.getByTestId('table').parentElement!
    expect(line.closest('.overflow-auto')).toBeNull()
    expect(line.nextElementSibling).toBe(scroller)
    // The pane's height is the line's and the scroller's together.
    expect(line.parentElement!.style.height).not.toBe('')
    expect(scroller.style.height).toBe('')
    expect(scroller.className.split(' ')).toEqual(expect.arrayContaining(['flex-1', 'min-h-0']))
  })

  it('hands the table the members it is given', () => {
    seen.table.length = 0
    render(<ResultsPanels {...props({ layout: layout('table') })} />)
    const got = last(seen.table)
    expect(got.results).toBe(TABLE_VIEW.tableRows)
    expect(got.columns).toBe(TABLE_VIEW.tableColumns)
    expect(got.fireWarnings).toBe(FIRE.warnings)
    expect(got.closureWarnings).toBe(CLOSURE.warnings)
    expect(got.closureUncovered).toBe(CLOSURE.uncovered)
    expect(got.closureStatus).toBe('ready')
    expect(got.avalancheRatings).toBe(AVALANCHE.ratings)
    expect(got.avalancheStatus).toBe('loading')
    expect(got.onRemove).toBe(removeResult)
    expect(got.onRemovePending).toBe(onRemovePending)
    expect(got.onFocusResult).toBe(onFocusResult)
    expect(got.onFocusPending).toBe(onFocusPending)
    expect(got.onToggleChart).toBe(CHART.toggle)
    expect(got.times).toBe(TIMES)
  })

  // While a comparison is up the chart draws the composed pairs, not rows.
  it('hands the chart its rows, or none while a comparison is up', async () => {
    seen.chart.length = 0
    const { rerender } = render(<ResultsPanels {...props()} />)
    await screen.findByTestId('chart')
    expect(last(seen.chart).rows).toBe(CHART.selectedRows)
    expect(last(seen.chart).controls).toBeUndefined()
    rerender(<ResultsPanels {...props({ charts: CHARTS_COMPARING })} />)
    expect(last(seen.chart).rows).toEqual([])
    expect(last(seen.chart).controls).toBeTruthy()
  })

  // Both children are memoized, so a second render from the same inputs must
  // hand each of them the same value for every prop, the comparison's
  // controls element included.
  it('hands the table and the chart the same props across renders', async () => {
    seen.chart.length = 0
    seen.table.length = 0
    const given = props({ charts: CHARTS_COMPARING })
    const { rerender } = render(<ResultsPanels {...given} />)
    await screen.findByTestId('chart')
    const chartBefore = last(seen.chart)
    const tableBefore = last(seen.table)
    rerender(<ResultsPanels {...given} />)
    const chartAfter = last(seen.chart)
    const tableAfter = last(seen.table)
    expect(chartAfter).not.toBe(chartBefore)
    for (const key of Object.keys(chartBefore)) {
      expect(Object.is(chartAfter[key], chartBefore[key]), `chart ${key}`).toBe(true)
    }
    for (const key of Object.keys(tableBefore)) {
      expect(Object.is(tableAfter[key], tableBefore[key]), `table ${key}`).toBe(true)
    }
  })
})

// Over the tutorial's demonstration (#850) the chart draws the tour's own
// list in place of the reader's, in the count's own layout, one identity
// across the cards, and the reader's own list and layout back after.
describe("the tutorial's chart cards", () => {
  const ONE = ['temp'] as const
  const FOUR = ['temp', 'freeze', 'snowfall', 'precip'] as const
  const ranked = (metrics: Parameters<typeof chartMetricsOf>[0]) => ({
    ...CHARTS_QUIET,
    chartMetrics: chartMetricsOf(metrics, { layout: 'row' }),
  })

  it("draws the tour's panels in place of the reader's, and the reader's back after", async () => {
    seen.chart.length = 0
    const charts = ranked(['aqi', 'wind'])
    const { rerender } = render(<ResultsPanels {...props({ charts })} chartTour={{ metrics: ONE, layoutOpen: false, pins: [] }} />)
    await screen.findByTestId('chart')
    expect(last(seen.chart).metrics).toBe(ONE)
    expect(last(seen.chart).layout).toBeNull()
    rerender(<ResultsPanels {...props({ charts })} chartTour={{ metrics: FOUR, layoutOpen: false, pins: [] }} />)
    expect(last(seen.chart).metrics).toBe(FOUR)
    // The next card hands the memoized chart the same list.
    rerender(<ResultsPanels {...props({ charts })} chartTour={{ metrics: FOUR, layoutOpen: true, pins: [] }} />)
    expect(last(seen.chart).metrics).toBe(FOUR)
    expect(last(seen.chart).layoutMenuOpen).toBe(true)
    // And the tour gone, the reader's own list and layout.
    rerender(<ResultsPanels {...props({ charts })} />)
    expect(last(seen.chart).metrics).toBe(charts.chartMetrics.metrics)
    expect(last(seen.chart).layout).toBe('row')
  })
})

// The frame a pane's body stands in: the body's box, then the frame.
const frameOf = (body: HTMLElement) => body.closest('[class*="grid-rows-"]') as HTMLElement

// At a desk a Table, Chart or Split press opens and closes the panes at the
// panel's speed, the same both ways (#714; record 0202), around bodies that
// stay mounted once drawn (#786; record 0216).
describe('the panes at a desk', () => {
  it('moves the panes at a desk and nowhere else', async () => {
    const { unmount } = render(<ResultsPanels {...props({ panesMove: true })} />)
    for (const id of ['chart', 'table']) {
      const frame = frameOf(await screen.findByTestId(id))
      expect(frame.className).toContain(MOTION.pane)
      expect(frame.className).toContain(RESULTS_PANE.open)
    }
    unmount()
    render(<ResultsPanels {...props({ panesMove: false })} />)
    expect(frameOf(await screen.findByTestId('chart')).className).not.toContain(MOTION.pane)
  })

  // A press shows its view whole, at once (record 0479).
  it('stands the panes still for a press', async () => {
    render(<ResultsPanels {...props({ panesMove: true, layout: { ...BOTH, panesStill: true } })} />)
    for (const id of ['chart', 'table']) {
      const frame = frameOf(await screen.findByTestId(id))
      expect(frame.className).not.toContain(MOTION.pane)
      expect(frame.className).toContain(RESULTS_PANE.open)
    }
  })

  it('keeps a shut chart mounted, inert, at the height it had, after its frame has shut', async () => {
    const { rerender } = render(<ResultsPanels {...props({ panesMove: true })} />)
    const chart = await screen.findByTestId('chart')
    rerender(<ResultsPanels {...props({ panesMove: true, layout: { ...layout('table'), chartPanelPx: 0 } })} />)
    const frame = frameOf(chart)
    expect(frame.className).toContain(RESULTS_PANE.shut)
    fireEvent.transitionEnd(frame)
    expect(screen.getByTestId('chart')).toBe(chart)
    expect(frame.querySelector<HTMLElement>('[style]')!.style.height).toBe('200px')
    // Out of the reader's way: no focus, nothing a screen reader reads.
    expect(frame.firstElementChild!.hasAttribute('inert')).toBe(true)
    expect(frameOf(screen.getByTestId('table')).firstElementChild!.hasAttribute('inert')).toBe(false)
  })

  // A shut body draws nothing new until its pane opens, and then once.
  it('draws a shut pane\'s body again only when it opens', async () => {
    const tableView = (rows: unknown[]) => ({ ...TABLE_VIEW, tableRows: rows })
    const { rerender } = render(<ResultsPanels {...props({ panesMove: true })} />)
    await screen.findByTestId('chart')
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('chart') })} />)
    const tableDraws = seen.table.length
    // A sort, a cut or a removal while the table is shut.
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('chart'), tableView: tableView([]) })} />)
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('chart'), tableView: tableView([ROW, ROW]) })} />)
    expect(seen.table.length).toBe(tableDraws)
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('both'), tableView: tableView([ROW, ROW]) })} />)
    expect(seen.table.length).toBe(tableDraws + 1)
    expect(last(seen.table).results).toEqual([ROW, ROW])

    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('table'), tableView: tableView([ROW, ROW]) })} />)
    const chartDraws = seen.chart.length
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('table'), sortDesc: true })} />)
    expect(seen.chart.length).toBe(chartDraws)
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('both'), sortDesc: true })} />)
    expect(seen.chart.length).toBe(chartDraws + 1)
    expect(last(seen.chart).sortDesc).toBe(true)
  })

  // TJ on 2026-10-21: "I think the data should be there as it extends up."
  // An opening pane mounts its body at the press, at the height the mode
  // pressed gives it, and the frame uncovers it as it opens.
  it('mounts an opening pane\'s body at the press, at its end height', async () => {
    const { rerender } = render(<ResultsPanels {...props({ panesMove: true, layout: layout('table') })} />)
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('both')})} />)
    const chart = await screen.findByTestId('chart')
    const frame = frameOf(chart)
    expect(frame.className).toContain(RESULTS_PANE.open)
    expect(frame.querySelector<HTMLElement>('[style]')!.style.height).toBe('200px')
  })

  it('shuts both panes on the collapse chevron, keeping their bodies, and opens them again with them', async () => {
    const { rerender } = render(<ResultsPanels {...props({ panesMove: true })} />)
    const chart = await screen.findByTestId('chart')
    const table = screen.getByTestId('table')
    rerender(<ResultsPanels {...props({ panesMove: true, collapsed: true})} />)
    // Each body stays drawn while its frame shuts.
    expect(screen.getByTestId('chart')).toBe(chart)
    expect(screen.getByTestId('table')).toBe(table)
    expect(frameOf(chart).className).toContain(RESULTS_PANE.shut)
    expect(frameOf(table).className).toContain(RESULTS_PANE.shut)
    fireEvent.transitionEnd(frameOf(chart))
    fireEvent.transitionEnd(frameOf(table))
    rerender(<ResultsPanels {...props({ panesMove: true, collapsed: true })} />)
    // Kept, and inert, behind the shut frames.
    expect(screen.getByTestId('chart')).toBe(chart)
    expect(screen.getByTestId('table')).toBe(table)
    expect(frameOf(chart).firstElementChild!.hasAttribute('inert')).toBe(true)
    expect(frameOf(table).firstElementChild!.hasAttribute('inert')).toBe(true)
    // Expanded, both open again around the bodies they kept.
    rerender(<ResultsPanels {...props({ panesMove: true})} />)
    expect(screen.getAllByTestId('grip')).toHaveLength(2)
    expect(screen.getByTestId('chart')).toBe(chart)
    expect(screen.getByTestId('table')).toBe(table)
    expect(frameOf(chart).firstElementChild!.hasAttribute('inert')).toBe(false)
  })

  // The chart-only legend is a pane of its own at a desk, under the chart and
  // held to the foot like the table (#795), so the chart's box holds the plot
  // alone in every mode and no press draws the chart again. Chart to Split
  // shuts the legend's frame around the strip it keeps, as the table opens.
  it('opens the legend in a pane of its own at a desk, and keeps it shut and inert in Split', async () => {
    const legend = { ...TABLE_VIEW, legend: [{ key: 'a', row: ROW, suffix: '' }] }
    const chip = () => screen.getByRole('button', { name: `Hide ${ROW.name} on the chart`, hidden: true })
    const { rerender } = render(
      <ResultsPanels {...props({ panesMove: true, layout: layout('chart'), tableView: legend })} />,
    )
    const chart = await screen.findByTestId('chart')
    const strip = chip()
    const pane = frameOf(strip)
    expect(frameOf(chart).contains(strip)).toBe(false)
    expect(pane.className).toContain(RESULTS_PANE.open)
    expect(pane.className).toContain(MOTION.pane)
    expect(pane.firstElementChild!.className).toContain(RESULTS_PANE.foot)
    expect(pane.firstElementChild!.hasAttribute('inert')).toBe(false)
    // Between the chart's frame and the table's, which Chart keeps shut.
    expect(frameOf(chart).nextElementSibling).toBe(pane)
    expect(pane.nextElementSibling!.className).toContain(RESULTS_PANE.shut)

    rerender(<ResultsPanels {...props({ panesMove: true, layout: BOTH, tableView: legend})} />)
    expect(pane.className).toContain(RESULTS_PANE.shut)
    expect(pane.firstElementChild!.hasAttribute('inert')).toBe(true)
    expect(chip()).toBe(strip)
    expect(pane.nextElementSibling).toBe(frameOf(screen.getByTestId('table')))
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('chart'), tableView: legend})} />)
    expect(pane.className).toContain(RESULTS_PANE.open)
    expect(chip()).toBe(strip)
    // The chevron shuts it with the chart.
    rerender(<ResultsPanels {...props({ panesMove: true, layout: layout('chart'), tableView: legend, collapsed: true })} />)
    expect(pane.className).toContain(RESULTS_PANE.shut)
  })

  it('shuts the legend\'s pane when there are no rows to list', async () => {
    render(<ResultsPanels {...props({ panesMove: true, layout: layout('chart') })} />)
    const chart = await screen.findByTestId('chart')
    const pane = frameOf(chart).nextElementSibling as HTMLElement
    expect(pane.className).toContain(RESULTS_PANE.shut)
    expect(pane.firstElementChild!.childElementCount).toBe(0)
  })

  it('holds the chart to the bar and the table to the foot', async () => {
    render(<ResultsPanels {...props({ panesMove: true })} />)
    expect(frameOf(await screen.findByTestId('chart')).firstElementChild!.className).toContain(RESULTS_PANE.top)
    expect(frameOf(screen.getByTestId('table')).firstElementChild!.className).toContain(RESULTS_PANE.foot)
  })
})

// A legend dot is its line's colour alone, which stands 3:1 off the panel by
// itself in either theme (#801).
describe('the chart legend', () => {
  const legend = { ...TABLE_VIEW, legend: [{ key: 'a', row: ROW, suffix: '' }] }
  const charts = { ...CHARTS_QUIET, rowChartColor: () => '#d25645' }
  const dot = () => screen.getByRole('button', { name: `Hide ${ROW.name} on the chart` }).firstElementChild as HTMLElement

  // A phone's panes change at once and its Chart fills the sheet, so the
  // legend stands in the chart's own box there, in Chart alone (#795).
  it('stands in the chart\'s box on a phone, in Chart alone', async () => {
    const { rerender } = render(<ResultsPanels {...props({ layout: layout('chart'), tableView: legend })} />)
    const chart = await screen.findByTestId('chart')
    const chip = screen.getByRole('button', { name: `Hide ${ROW.name} on the chart` })
    expect(chart.closest('[style*="height"]')!.contains(chip)).toBe(true)
    rerender(<ResultsPanels {...props({ layout: BOTH, tableView: legend })} />)
    expect(screen.queryByRole('button', { name: `Hide ${ROW.name} on the chart`, hidden: true })).toBeNull()
  })

  it('paints a dot in its line colour, with no outline', async () => {
    render(<ResultsPanels {...props({ layout: layout('chart'), tableView: legend, charts })} />)
    await screen.findByTestId('chart')
    expect(dot().className).not.toMatch(/(^|\s)outline/)
    expect(dot().style.backgroundColor).toBe('rgb(210, 86, 69)')
  })
})
