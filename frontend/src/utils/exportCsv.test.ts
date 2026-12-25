import { describe, expect, it } from 'vitest'
import { type ReportCsvInputs, reportCsv } from './exportCsv'
import { closureWarning, fireWarning, pendingDestination, resultRow } from '../testSupport/fixtures'
import { normalizeWindow } from './forecastWindow'
import { geoKey } from './points'
import { UNAVAILABLE } from './unavailableCell'
import { bestWindowLabel } from './score/bestWindow'
import {
  BEST_WINDOW_COL,
  MODEL_COL,
  SCORE_COL,
  displayedColumns,
} from './tableColumns'

const ROW = resultRow({ name: 'Near' })
const COLUMNS = displayedColumns(false, 'precip_total_in')
const WARNINGS = new Map([[geoKey(ROW.latitude, ROW.longitude), fireWarning({ miles: 2 })]])
const CLOSURES = new Map([[geoKey(ROW.latitude, ROW.longitude), closureWarning()]])
const ROWS = [ROW]
const NO_UNCOVERED: ReadonlySet<string> = new Set()
const NO_PENDING: ReportCsvInputs['pending'] = []
const NO_SOURCES: ReportCsvInputs['sources'] = new Map()
const NO_ENDS: ReportCsvInputs['modelEnds'] = []
const NO_RATINGS: ReportCsvInputs['avalancheRatings'] = new Map()

function inputs(over: Partial<ReportCsvInputs> = {}): ReportCsvInputs {
  return {
    rows: ROWS,
    columns: COLUMNS,
    fireStatus: 'ready',
    fireWarnings: WARNINGS,
    fireUncovered: NO_UNCOVERED,
    closureStatus: 'ready',
    closureWarnings: CLOSURES,
    closureUncovered: NO_UNCOVERED,
    avalancheStatus: 'ready',
    avalancheRatings: NO_RATINGS,
    nowMs: Date.UTC(2026, 11, 24, 20),
    window: null,
    pending: NO_PENDING,
    modelLabel: null,
    modelEnds: NO_ENDS,
    sources: NO_SOURCES,
    ...over,
  }
}

// The file opens with a byte-order mark, which the slice drops.
const header = (csv: string) => csv.split('\r\n')[0].slice(1).split(',')

describe('reportCsv', () => {
  // Every file has one header: every metric, Model, and the four check columns,
  // whatever the table shows or the checks have answered.
  it('writes every column whatever the checks and the table say', () => {
    const full = header(reportCsv(inputs()))
    expect(full).toEqual(
      expect.arrayContaining(['Wildfire (mi)', 'Closure', 'Avalanche danger', 'Air quality', MODEL_COL.label, SCORE_COL.label, BEST_WINDOW_COL.label]),
    )
    expect(header(reportCsv(inputs({ fireStatus: 'loading', closureStatus: 'unavailable', avalancheStatus: 'loading' })))).toEqual(full)
  })

  // The two stand after the name, as on screen (TJ, 2026-12-15), and the best
  // window carries its date, which a file read a month later needs.
  it('writes the score and its best window after the name', () => {
    const start = Date.UTC(2026, 6, 4, 15)
    const end = Date.UTC(2026, 6, 4, 23)
    const scored = resultRow({ name: 'Near', score: 83.4, best_start_ms: start, best_end_ms: end })
    const csv = reportCsv(inputs({ rows: [scored] }))
    const head = header(csv)
    const at = head.indexOf('Name')
    expect(head.slice(at + 1, at + 3)).toEqual([SCORE_COL.label, BEST_WINDOW_COL.label])
    // Quoted, because the date holds commas.
    expect(csv.split('\r\n')[1]).toContain(`Near,83,"${bestWindowLabel(start, end)}"`)
    // A row with no score leaves both blank.
    expect(reportCsv(inputs()).split('\r\n')[1]).toMatch(/Near,,,/)
  })

  // #1129: the file keeps its own order whatever the screen's, Type after the
  // name's own columns and Source beside it, and a list's row is typed from
  // the manifest before any forecast as after one.
  it('writes Source after Type, and a pending list row as a peak with its list', () => {
    const listed = pendingDestination({ name: 'Listed', latitude: 46.2, longitude: -121.49, source: 'csv', kind: 'peak', list: 'wa-bulger-list' })
    const sources = new Map([[geoKey(46.2, -121.49), ['The Bulger List', 'Coordinates']]])
    const csv = reportCsv(inputs({ rows: [], pending: [listed], sources }))
    const head = header(csv)
    const at = head.indexOf('Type')
    expect(head[at + 1]).toBe('Source')
    expect(head[at + 2]).toBe('Elevation (ft)')
    const cells = csv.split('\r\n')[1].split(',')
    expect(cells[at]).toBe('peak')
    expect(cells[at + 1]).toBe('The Bulger List; Coordinates')
  })

  // A check that has not answered writes N/A, never a blank that reads as clear.
  it('writes N/A in a check column whose check has not answered', () => {
    const rows = reportCsv(inputs({ fireStatus: 'loading', closureStatus: 'unavailable', avalancheStatus: 'unavailable' }))
      .split('\r\n')
      .slice(1, 1 + ROWS.length)
    for (const row of rows) expect(row.endsWith(`,${UNAVAILABLE},${UNAVAILABLE},${UNAVAILABLE},`)).toBe(true)
  })

  // Before the first analysis the file is the pending rows alone.
  it('carries pending destinations as rows', () => {
    const csv = reportCsv(inputs({ rows: [], pending: [pendingDestination({ name: 'Probe Peak' })] }))
    expect(csv).toContain('Probe Peak')
  })

  // A Current analysis records start === end; the file writes the sampled
  // hour. How the window line reads is buildResultsCsv's, and its own test's.
  it('names the analyzed window, resolved as a fetch resolves it', () => {
    const at = Date.UTC(2026, 6, 20, 6, 34)
    const point = reportCsv(inputs({ window: { startMs: at, endMs: at } }))
    expect(point).toBe(reportCsv(inputs({ window: normalizeWindow(at, at) })))
    expect(point).not.toBe(reportCsv(inputs()))
  })
})
