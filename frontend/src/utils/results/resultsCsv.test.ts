import { describe, expect, it } from 'vitest'
import { buildResultsCsv, csvFilename, isoLocalMinute } from './resultsCsv'
import { PARTIAL_COVERAGE_NOTE } from '../model/modelCompare'
import { DATA_SOURCES } from '../dataSources'
import { COLUMNS, TERRAIN_HEIGHT_NOTE, displayedColumns, fileWithSource, withModelColumn } from '../tableColumns'
import type { AvalancheRating } from '../../hooks/useAvalancheRatings'
import type { AvalancheProps } from '../avalanche'
import { FireWarning } from '../fireProximity'
import { geoKey } from '../points'
import { DestinationResult } from '../../types'
import { closureWarning, resultRow } from '../../testSupport/fixtures'
import { normalizeWindow } from '../forecastWindow'
import { SNOW_DEPTH_CEILING_IN, isSnowDepthKey } from '../snowCeiling'

// The coordinates are spelled out because this suite asserts on them: the file
// must not carry a destination's position, and a fire warning is keyed by one.
function row(over: Partial<DestinationResult> = {}): DestinationResult {
  return resultRow({
    latitude: 46.8523,
    longitude: -121.7603,
    elevation_ft: 14411,
    osm_id: 'node/1',
    precip_total_in: 0.024,
    precip_avg_in_hr: 0.001,
    precip_max_in_hr: 0.0034,
    temp_min_f: 21.4,
    temp_max_f: 38.2,
    temp_avg_f: 29.8,
    wind_min_mph: 4.1,
    wind_max_mph: 22.7,
    wind_avg_mph: 12.3,
    aqi_avg: 31,
    aqi_min: 44,
    aqi_max: 44,
    cloud_deck_min_ft: 4200,
    cloud_deck_max_ft: 9800,
    cloud_deck_avg_ft: 6500,
    ...over,
  })
}

const NO_FIRES = new Map<string, FireWarning>()

/** The document as rows, with the BOM and the trailing terminator taken off. */
function lines(csv: string): string[] {
  return csv.replace(/^﻿/, '').replace(/\r\n$/, '').split('\r\n')
}

/** One row split on commas. Only safe for fixtures with no quoted cells. */
function cells(line: string): string[] {
  return line.split(',')
}

const WINDOW_COLUMNS = displayedColumns(false, 'precip_total_in')

describe('the file a spreadsheet opens', () => {
  it('leads with a byte-order mark so Excel reads the headers as UTF-8', () => {
    // Without it the degree sign and the separator in every header mojibake.
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES).charCodeAt(0)).toBe(0xfeff)
  })

  it('separates rows with CRLF and terminates the last one', () => {
    const csv = buildResultsCsv([row(), row({ name: 'Glacier Peak' })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv.endsWith('\r\n')).toBe(true)
    expect(csv).not.toMatch(/[^\r]\n/)
    // Header, two data rows, then the blank row and four credit lines.
    expect(lines(csv)).toHaveLength(8)
  })

  it('puts the headers in the first row, where a spreadsheet looks for them', () => {
    const header = cells(lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES))[0])
    expect(header[0]).toBe('Rank')
    expect(header[1]).toBe('Name')
    expect(header).toContain('Elevation (ft)')
  })

  // A file's heading is one phrase, the aggregate in lower case after the
  // metric (PR 1048, tasks 8 and 9).
  it('names a metric column in one phrase, its aggregate in lower case', () => {
    const header = cells(lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES))[0])
    expect(header).toEqual(expect.arrayContaining(['Cloud deck min (ft)', 'Precipitation total (in)', 'Precipitation avg (in/hr)', 'AQI max']))
    expect(header.some((h) => h.includes('·'))).toBe(false)
  })

  // A header row beginning with "#" is silently swallowed by every reader that
  // defaults to "#" as a comment character, taking the column names with it.
  it('never begins a line with a comment character', () => {
    const csv = buildResultsCsv([row({ name: '# not a comment' })], WINDOW_COLUMNS, NO_FIRES)
    for (const line of lines(csv)) expect(line.startsWith('#')).toBe(false)
  })
})

describe('what the file carries', () => {
  it('numbers the rows from one, in the order it was given', () => {
    const csv = buildResultsCsv(
      [row({ name: 'First' }), row({ name: 'Second' }), row({ name: 'Third' })],
      WINDOW_COLUMNS,
      NO_FIRES,
    )
    const body = lines(csv).slice(1, 4)
    expect(body.map((l) => cells(l)[0])).toEqual(['1', '2', '3'])
    expect(body.map((l) => cells(l)[1])).toEqual(['First', 'Second', 'Third'])
  })

  // The module is handed rows already in display order and must not have an
  // opinion of its own; App owns the sort so the file matches the screen.
  it('does not reorder the rows it is given', () => {
    const csv = buildResultsCsv(
      [row({ name: 'Zebra', precip_total_in: 9 }), row({ name: 'Alpha', precip_total_in: 0 })],
      WINDOW_COLUMNS,
      NO_FIRES,
    )
    expect(cells(lines(csv)[1])[1]).toBe('Zebra')
  })

  it('withholds the coordinates and the identifier the table never shows', () => {
    const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).not.toContain('46.8523')
    expect(csv).not.toContain('-121.7603')
    expect(csv).not.toContain('node/1')
  })

  // The table draws pending (un-analyzed) rows above the ranked ones with "—"
  // for a rank; the file mirrors that as leading rows with an EMPTY Rank cell,
  // so a spreadsheet reads "no value" instead of text in a numeric column.
  // Before the first analysis this is the whole file.
  it('carries pending rows first, with an empty rank and blank metrics', () => {
    const pendingRow = {
      name: 'Somewhere New',
      type: 'custom',
      elevation_ft: null,
      latitude: 47,
      longitude: -121,
    } as DestinationResult
    const csv = buildResultsCsv([row({ name: 'Ranked' })], WINDOW_COLUMNS, NO_FIRES, {
      pendingRows: [pendingRow],
    })
    const body = lines(csv).slice(1)
    expect(cells(body[0])[0]).toBe('')
    expect(cells(body[0])[1]).toBe('Somewhere New')
    expect(cells(body[0])).toHaveLength(WINDOW_COLUMNS.length + 5)
    expect(cells(body[1])[0]).toBe('1')
    expect(cells(body[1])[1]).toBe('Ranked')
  })

  // A point sample covers one hour, so its triplets collapse to one column per
  // metric. Header and body must collapse together or every cell shifts.
  it('follows a point sample down to one column per metric', () => {
    const point = displayedColumns(true, 'precip_total_in')
    const csv = buildResultsCsv([row()], point, NO_FIRES)
    const [header, body] = lines(csv)
    expect(cells(header)).toHaveLength(point.length + 5)
    expect(cells(body)).toHaveLength(point.length + 5)
    expect(cells(header).length).toBeLessThan(WINDOW_COLUMNS.length + 5)
  })
})

describe('values a spreadsheet can compute over', () => {
  // toLocaleString() would put a thousands separator inside a comma-separated
  // cell, which survives quoting but lands as text in a numeric column.
  it('writes elevation as a bare number, not the grouped one on screen', () => {
    const csv = buildResultsCsv([row({ elevation_ft: 14411 })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain('14411')
    expect(csv).not.toContain('14,411')
  })

  // Same case as elevation, and for the same reason: a freezing level is a
  // height in feet, grouped on screen and bare in the file.
  it('writes the freezing level as a bare number too', () => {
    const csv = buildResultsCsv(
      [row({ freeze_min_ft: 9843, freeze_max_ft: 10171, freeze_avg_ft: 10007 })],
      WINDOW_COLUMNS,
      NO_FIRES,
    )
    expect(csv).toContain('9843')
    expect(csv).not.toContain('10,171')
  })

  // The columns whose empty cell is not blank, and the same rule the wildfire
  // column's N/A follows: a blank asserts something. Everywhere else it
  // asserts "no value measured", which is true of a forecast that fell short;
  // here it would assert that the freezing level or the snow depth was
  // measured and came back empty, when the truth is that the chosen model
  // publishes no such variable and that the destination is outside the snow
  // grid. The file is read detached from the app, with nothing around it to
  // say which, so it carries the mark the screen shows.
  it('writes the screen mark for a value that was never available', () => {
    const csv = buildResultsCsv(
      [
        row({
          freeze_min_ft: null,
          freeze_max_ft: null,
          freeze_avg_ft: null,
          cloud_deck_min_ft: null,
          cloud_deck_max_ft: null,
          cloud_deck_avg_ft: null,
        }),
      ],
      WINDOW_COLUMNS,
      NO_FIRES,
      { closureWarnings: new Map() },
    )
    const marked = WINDOW_COLUMNS.filter((c) => c.csvNull)

    // The freezing level, snow depth and the cloud deck, three each (record 0350).
    expect(marked).toHaveLength(9)
    expect(cells(lines(csv)[1]).filter((c) => c === 'N/A')).toHaveLength(9)
  })

  // A row whose numbers ARE there writes numbers, so the mark above can only
  // ever mean the absence it names.
  it('writes no mark where every value was available', () => {
    const csv = buildResultsCsv(
      [
        row({
          freeze_min_ft: 9843,
          freeze_max_ft: 10171,
          freeze_avg_ft: 10007,
          snow_depth_avg_in: 55,
          snow_depth_min_in: 48,
          snow_depth_max_in: 62,
        }),
      ],
      WINDOW_COLUMNS,
      NO_FIRES,
      { closureWarnings: new Map() },
    )
    expect(csv).not.toContain('N/A')
  })

  // A missing snowfall is a gap in the forecast, as a missing rain total is,
  // so its cell is blank rather than the mark above (#678).
  it('writes snowfall like precipitation, and a blank for none', () => {
    const csv = buildResultsCsv([row({ snowfall_total_in: 2.5 })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain('2.500')
    const none = buildResultsCsv(
      [row({ snowfall_total_in: null, snowfall_avg_in_hr: null, snowfall_min_in_hr: null, snowfall_max_in_hr: null })],
      WINDOW_COLUMNS,
      NO_FIRES,
    )
    const header = cells(lines(none)[0])
    const data = cells(lines(none)[1])
    const at = header.indexOf('Snowfall total (in)')
    expect(at).toBeGreaterThan(0)
    // Total ends the family (record 0395), after the three rates.
    expect(data.slice(at - 3, at + 1)).toEqual(['', '', '', ''])
  })

  it('keeps the precision the table displays rather than the float behind it', () => {
    const csv = buildResultsCsv([row({ precip_total_in: 0.1 + 0.2 })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain('0.300')
    expect(csv).not.toContain('0.30000000000000004')
  })

  // The table draws a dash for a missing value. A dash in a numeric column is
  // text, and poisons every average computed over it.
  it('leaves a missing value empty rather than drawing the table dash', () => {
    const csv = buildResultsCsv(
      [row({ aqi_avg: null, aqi_max: null, elevation_ft: null })],
      WINDOW_COLUMNS,
      NO_FIRES,
    )
    expect(csv).not.toContain('—')
    expect(csv).not.toContain('NaN')
    expect(csv).not.toContain('null')
    expect(lines(csv)[1]).toMatch(/,,/)
  })
})

describe('quoting', () => {
  it('quotes a name containing the delimiter', () => {
    const csv = buildResultsCsv([row({ name: 'Camp Muir, WA' })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain('"Camp Muir, WA"')
  })

  it('doubles an embedded quote', () => {
    const csv = buildResultsCsv([row({ name: 'The "Tooth"' })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain('"The ""Tooth"""')
  })

  it('quotes a name carrying a line break rather than splitting the row', () => {
    const csv = buildResultsCsv([row({ name: 'Two\nLines' })], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain('"Two\nLines"')
    // Header and one data row; the trailer is the blank row and four credits.
    expect(lines(csv)).toHaveLength(7)
  })

  it('leaves a name needing no quotes unquoted', () => {
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES)).toContain('1,Mount Rainier,')
  })

  // A name is not always written by the person who opens the file: it can
  // arrive through a shared link or a public OSM edit, and a spreadsheet runs
  // a leading formula character on open. The apostrophe is the spreadsheet
  // convention for "this is text" (#254).
  describe('formula characters', () => {
    it.each([
      ['=', '=Ruth Mountain'],
      ['+', '+Lookout Point'],
      ['@', '@Camp Site'],
    ])('prefixes an apostrophe to a name leading with %s', (_lead, name) => {
      const csv = buildResultsCsv([row({ name })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain(`'${name}`)
      expect(csv).not.toContain(`,${name}`)
    })

    it('guards a leading tab, which spreadsheets also read as a formula lead', () => {
      const csv = buildResultsCsv([row({ name: '\tIndented' })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain("'\tIndented")
    })

    it('guards a leading carriage return and still quotes it as a line break', () => {
      const csv = buildResultsCsv([row({ name: '\rReturn' })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain('"\'\rReturn"')
    })

    // A destination with no name falls back to its coordinates, so every
    // southern-hemisphere coordinate row starts with "-". A prefix there would
    // corrupt the one field that identifies the row.
    it('leaves a leading minus untouched, because coordinate names carry one', () => {
      const csv = buildResultsCsv([row({ name: '-45.123, 170.456' })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain('"-45.123, 170.456"')
      expect(csv).not.toContain("'-45.123")
    })

    // Excel reads a typed or imported `-1+1` as the formula `=-1+1` (#623).
    it('prefixes an apostrophe to a name leading with a minus that is not a number', () => {
      const csv = buildResultsCsv([row({ name: '-1+1' })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain(",'-1+1,")
      expect(csv).not.toContain(',-1+1,')
    })

    it('leaves a negative number untouched', () => {
      const csv = buildResultsCsv([row({ temp_min_f: -3.2 })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain(',-3.2,')
      expect(csv).not.toContain("'-3.2")
    })

    // The fallback a pin restored from a link takes, five decimals each.
    it('leaves a coordinate name in either fallback spelling untouched', () => {
      const csv = buildResultsCsv([row({ name: '-45.12300, -170.45600' })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain('"-45.12300, -170.45600"')
      expect(csv).not.toContain("'-45.123")
    })

    it('leaves a formula character that is not in the lead alone', () => {
      const csv = buildResultsCsv([row({ name: 'Hidden Lake @ Dusk' })], WINDOW_COLUMNS, NO_FIRES)
      expect(csv).toContain(',Hidden Lake @ Dusk,')
      expect(csv).not.toContain("'Hidden")
    })
  })
})

describe('the wildfire column', () => {
  const near = new Map<string, FireWarning>([
    [geoKey(46.8523, -121.7603), { miles: 5.28, name: 'Sourdough Fire', latitude: 0, longitude: 0 }],
  ])

  it('reports the distance for a flagged row', () => {
    const csv = buildResultsCsv([row()], WINDOW_COLUMNS, near)
    expect(lines(csv)[1].endsWith(',5.3,N/A,,')).toBe(true)
  })

  // Presence in the map IS the threshold: useFireProximity only admits
  // warnings within FIRE_WARN_MILES, so this must not re-test it.
  it('leaves the cell empty for a row the check cleared', () => {
    const csv = buildResultsCsv([row({ latitude: 40, longitude: -120 })], WINDOW_COLUMNS, near)
    expect(lines(csv)[1].endsWith(',,N/A,,')).toBe(true)
  })

  // The third state of a fire cell (#256): outside the dataset's US-only
  // coverage a destination was never checked, and a blank there would assert
  // a clear check. The N/A per row keeps the covered rows' real answers
  // beside it, and matches the table's cell for the same state.
  it('writes N/A for a destination outside the fire coverage', () => {
    const robson = row({ name: 'Mount Robson', latitude: 53.1106, longitude: -119.2317 })
    const uncovered = new Set([geoKey(53.1106, -119.2317)])
    const csv = buildResultsCsv([row(), robson], WINDOW_COLUMNS, near, { fireUncovered: uncovered })
    const body = lines(csv).slice(1, 3)
    expect(body[0].endsWith(',5.3,N/A,,')).toBe(true)
    expect(body[1].endsWith(',N/A,N/A,,')).toBe(true)
  })

  // The approved header, the one the column carried on screen before the
  // Hazards column took its place there (#1155).
  it('keeps the column when the check ran and found nothing', () => {
    const header = cells(lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES))[0])
    expect(header[header.length - 4]).toBe('Wildfire (mi)')
  })

  // A check with no answer still has its column, so every file has one
  // header, and each ranked row reads N/A there: a blank would claim the row
  // was checked and cleared, which a file read away from the app cannot undo.
  describe('when the lookup produced no trustworthy answer', () => {
    it('keeps the column and writes N/A in every ranked row', () => {
      const csv = lines(buildResultsCsv([row()], WINDOW_COLUMNS, null))
      expect(cells(csv[0]).slice(-4, -2)).toEqual(['Wildfire (mi)', 'Closure'])
      expect(csv[1].endsWith(',N/A,N/A,,')).toBe(true)
    })

    it('changes nothing else about the file', () => {
      const csv = buildResultsCsv([row(), row({ name: 'Glacier Peak' })], WINDOW_COLUMNS, null)
      expect(csv.charCodeAt(0)).toBe(0xfeff)
      expect(cells(lines(csv)[0])[0]).toBe('Rank')
      // Header, two data rows, the blank row, and three credits: no NIFC
      // line, because a file with no wildfire data must not credit its
      // supplier.
      expect(lines(csv)).toHaveLength(7)
    })
  })
})

// The Closure column on the wildfire column's terms (#550): the bare order
// name, an empty cell for a cleared row, and N/A outside its coverage or
// when the check has no answer.
// #1129, record 0494: how each row got onto the report, every source by
// name, where the screen shows the first and a count.
describe('the Source column', () => {
  const columns = fileWithSource(WINDOW_COLUMNS)
  const sources = new Map([[geoKey(46.8523, -121.7603), ['The Bulger List', 'Area 1', 'Coordinates']]])

  it('stands after Type, with every source of a row between semicolons', () => {
    const csv = buildResultsCsv([row({ name: 'Listed' })], columns, NO_FIRES, { sources })
    const header = cells(lines(csv)[0])
    const at = header.indexOf('Source')
    expect(header[at - 1]).toBe('Type')
    expect(header[at - 2]).toBe('Name')
    expect(cells(lines(csv)[1])[at]).toBe('The Bulger List; Area 1; Coordinates')
  })

  it('is blank for a row no input names, and filled for a pending row', () => {
    const elsewhere = row({ name: 'Elsewhere', latitude: 40, longitude: -105 })
    const waiting = row({ name: 'Waiting' })
    const csv = buildResultsCsv([elsewhere], columns, NO_FIRES, { sources, pendingRows: [waiting] })
    const at = cells(lines(csv)[0]).indexOf('Source')
    expect(cells(lines(csv)[1])[at]).toBe('The Bulger List; Area 1; Coordinates')
    expect(cells(lines(csv)[2])[at]).toBe('')
    // A file handed no sources writes the column blank rather than failing.
    expect(cells(lines(buildResultsCsv([waiting], columns, NO_FIRES))[1])[at]).toBe('')
  })
})

// The two checks the table's Hazards column labels that the file had no
// column for (#1155, record 0499): the avalanche danger in effect, dated,
// while its layer is on, and the EPA's category for unhealthy air.
describe('the Avalanche danger and Air quality columns', () => {
  const NOW = Date.UTC(2026, 11, 24, 20)
  const ENDS = Date.UTC(2026, 11, 31, 2) // Dec 30, 6 PM in Los Angeles
  const zone = (over: Partial<AvalancheProps> = {}): AvalancheProps => ({
    zone: 'West Slopes Central',
    center: 'Northwest Avalanche Center',
    danger_level: 3,
    valid_from: NOW - 3_600_000,
    valid_until: ENDS,
    url: null,
    ...over,
  })
  const rated = (props: AvalancheProps) =>
    new Map<string, AvalancheRating>([[geoKey(46.8523, -121.7603), { level: null, zone: props }]])
  const tail = (csv: string, line = 1) => cells(lines(csv)[line]).slice(-2)
  const options = { nowMs: NOW, timeZone: 'America/Los_Angeles' }

  it('closes the header after Wildfire and Closure', () => {
    const header = cells(lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES))[0])
    expect(header.slice(-4)).toEqual(['Wildfire (mi)', 'Closure', 'Avalanche danger', 'Air quality'])
  })

  it('names the level in effect and the day its rating ends', () => {
    const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { ...options, avalancheRatings: rated(zone()) })
    // The date's own comma quotes the cell, which the plain split would cut.
    expect(lines(csv)[1]).toMatch(/,"Considerable until Dec 30, 2026",$/)
  })

  it('is empty where no rating holds, and N/A while the check has not answered', () => {
    const ended = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
      ...options,
      avalancheRatings: rated(zone({ valid_until: NOW - 1 })),
    })
    expect(tail(ended)[0]).toBe('')
    const none = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { ...options, avalancheRatings: rated(zone({ danger_level: null })) })
    expect(tail(none)[0]).toBe('')
    // The layer off: answered and empty, so every cell is.
    expect(tail(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, options))[0]).toBe('')
    expect(tail(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { ...options, avalancheRatings: null }))[0]).toBe('N/A')
  })

  it('names the EPA category over 150, and nothing at or under it', () => {
    const csv = buildResultsCsv(
      [row({ aqi_max: 162 }), row({ aqi_max: 250 }), row({ aqi_max: 320 }), row({ aqi_max: 150 }), row({ aqi_max: null })],
      WINDOW_COLUMNS,
      NO_FIRES,
      options,
    )
    expect([1, 2, 3, 4, 5].map((line) => tail(csv, line)[1])).toEqual(['Unhealthy', 'Very unhealthy', 'Hazardous', '', ''])
  })

  it('leaves both empty on a pending row', () => {
    const csv = buildResultsCsv([], WINDOW_COLUMNS, NO_FIRES, { pendingRows: [row({ aqi_max: 300 })] })
    expect(tail(csv)).toEqual(['', ''])
  })
})

describe('the Closure column', () => {
  const closed = new Map([[geoKey(46.8523, -121.7603), closureWarning()]])

  it('writes the bare order name after the wildfire column', () => {
    const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { closureWarnings: closed })
    const header = cells(lines(csv)[0])
    expect(header.slice(-4, -2)).toEqual(['Wildfire (mi)', 'Closure'])
    expect(lines(csv)[1].endsWith(',Probe Fire Closure,,')).toBe(true)
    expect(csv).not.toContain('⚠️')
  })

  it('leaves a cleared row empty and writes N/A for an uncovered one', () => {
    const robson = row({ name: 'Mount Robson', latitude: 53.1106, longitude: -119.2317 })
    const clear = row({ name: 'Clear', latitude: 45, longitude: -121 })
    const csv = buildResultsCsv([clear, robson], WINDOW_COLUMNS, null, {
      closureWarnings: closed,
      closureUncovered: new Set([geoKey(53.1106, -119.2317)]),
    })
    const body = lines(csv).slice(1, 3)
    expect(body[0].endsWith(',N/A,,,')).toBe(true)
    expect(body[1].endsWith(',N/A,N/A,,')).toBe(true)
  })

  it('keeps the column and writes N/A when the check has no answer', () => {
    const csv = lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES))
    expect(cells(csv[0])).toContain('Closure')
    expect(csv[1].endsWith(',N/A,,')).toBe(true)
  })

  it('credits the Forest Service exactly when the file carries its answers', () => {
    const usfs = DATA_SOURCES.find((d) => d.name === 'US Forest Service')!
    const csv = buildResultsCsv([row()], WINDOW_COLUMNS, null, { closureWarnings: closed })
    expect(csv).toContain(`Closure data by ${usfs.name},${usfs.href}`)
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, null)).not.toContain('Forest Service')
  })
})

// CC BY 4.0 wants the credit to travel with every copy of the material, and a
// ranked table of OSM places is an ODbL derived product; a file is a copy the
// on-screen credits do not follow (#258).
describe('the supplier credits', () => {
  const openMeteo = DATA_SOURCES.find((s) => s.name === 'Open-Meteo')!
  const osm = DATA_SOURCES.find((s) => s.name === 'OpenStreetMap')!
  const nifc = DATA_SOURCES.find((s) => s.name === 'NIFC')!

  it('follow the data behind exactly one blank row, so the table stays a table', () => {
    const all = lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES))
    expect(all[1]).toContain('Mount Rainier')
    expect(all[2]).toBe('')
    expect(all[3]).toContain('Open-Meteo')
    expect(all.filter((l) => l === '')).toHaveLength(1)
  })

  it('compose each line from DATA_SOURCES rather than a second literal copy', () => {
    const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES)
    expect(csv).toContain(
      `"Weather data by ${openMeteo.name}, ${openMeteo.license}",${openMeteo.licenseHref}`,
    )
    expect(csv).toContain(
      `"Destination data © ${osm.name} contributors, ${osm.license}",${osm.licenseHref}`,
    )
  })

  // The words and then the URI, which is the shape the forecast-window rows
  // above them wear. A URL alone in a cell is a link a spreadsheet makes
  // clickable; the same URL inside a sentence is text a reader has to retype.
  it('put the license URI in its own cell, with no parentheses', () => {
    const credits = lines(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES)).slice(3)
    expect(credits).toHaveLength(4)
    // The words are one quoted cell (their own comma forces the quotes) and
    // the URI is the whole of the next, which needs none.
    expect(credits[0]).toBe(
      `"Weather data by ${openMeteo.name}, ${openMeteo.license}",${openMeteo.licenseHref}`,
    )
    for (const [line, source] of [
      [credits[0], openMeteo],
      [credits[1], osm],
      [credits[3], nifc],
    ] as const) {
      expect(line).not.toContain('(http')
      expect(line.endsWith(`",${source.licenseHref}`)).toBe(true)
    }
  })

  it('credit the fire supplier exactly when the file carries the fire column', () => {
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES)).toContain(
      `"Wildfire data by ${nifc.name}, ${nifc.license}",${nifc.licenseHref}`,
    )
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, null)).not.toContain('NIFC')
  })

  // SNODAS is a federal work with no license, so its row wears the Forest
  // Service's shape: the words, then the source's own link where a license URI
  // would stand. It follows the snow depth column the way NIFC's follows the
  // wildfire column, because a file without the numbers has no supplier to
  // name. Snowfall is Open-Meteo's, which the first credit row already names.
  it('credit the snow depth supplier exactly when the file carries the snow depth column', () => {
    const nohrsc = DATA_SOURCES.find((s) => s.name === 'NOAA NOHRSC')!
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, null)).toContain(
      'Snow depth data by NOAA NOHRSC,https://www.nohrsc.noaa.gov/nsa/',
    )
    expect(buildResultsCsv([row()], WINDOW_COLUMNS, null)).toContain(
      `Snow depth data by ${nohrsc.name},${nohrsc.href}`,
    )
    const noSnow = WINDOW_COLUMNS.filter((c) => !isSnowDepthKey(c.key as string))
    expect(noSnow).toHaveLength(WINDOW_COLUMNS.length - 3)
    expect(buildResultsCsv([row()], noSnow, null)).not.toContain('NOHRSC')
  })

  // A depth at the source file's int16 ceiling is not a measurement, so the
  // file says "at least" rather than printing the number it was clipped to.
  it('writes the ceiling as at least, and a depth under it as its number', () => {
    const csv = buildResultsCsv([row({ snow_depth_max_in: SNOW_DEPTH_CEILING_IN })], WINDOW_COLUMNS, null)
    expect(csv).toContain('≥1290')
    expect(buildResultsCsv([row({ snow_depth_max_in: 62 })], WINDOW_COLUMNS, null)).not.toContain('≥')
  })

  // The order the columns they credit stand in: the snow depth column is a
  // metric among the others, and the wildfire and Closure columns close the row.
  it('credit the column suppliers in the order their columns stand', () => {
    const all = lines(
      buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { closureWarnings: new Map() }),
    )
    expect(all.slice(3).map((l) => l.replace(/^"/, '').split(' data')[0])).toEqual([
      'Weather',
      'Destination',
      'Snow depth',
      'Wildfire',
      'Closure',
    ])
  })

  it('stand even in a file with no data rows', () => {
    const all = lines(buildResultsCsv([], WINDOW_COLUMNS, null))
    expect(all[1]).toBe('')
    expect(all[2]).toContain('Open-Meteo')
    expect(all[3]).toContain('OpenStreetMap')
  })
})

describe('csvFilename', () => {
  it('stamps local wall-clock time, zero padded and sortable', () => {
    expect(csvFilename(new Date(2026, 6, 30, 14, 32))).toBe('bluebird-forecast-results-2026-07-30-1432.csv')
    expect(csvFilename(new Date(2026, 0, 5, 9, 4))).toBe('bluebird-forecast-results-2026-01-05-0904.csv')
  })
})

// House style for anything a user reads, and the headers are read in every
// spreadsheet this file is opened in. Checked against the built document
// rather than the source so a label reaching it through COLUMNS is covered too.
describe('house style', () => {
  it('uses no em or en dashes in any header', () => {
    const header = lines(buildResultsCsv([row()], COLUMNS, NO_FIRES))[0]
    expect(header).not.toMatch(/[—–]/)
  })
})

// The file is handed the same rows as the table — one per destination per
// model — so it has to say which model each row is, and it must not renumber
// one destination's rows as though they were several places.
describe('a comparison in the file', () => {
  const MODEL_COLUMNS = withModelColumn(WINDOW_COLUMNS, true)
  const modelRow = (label: string, rank: number, over: Partial<DestinationResult> = {}) =>
    ({ ...row(over), modelId: label, modelLabel: label, rank }) as DestinationResult

  it('writes the model each row came from', () => {
    const csv = buildResultsCsv(
      [modelRow('NOAA GFS', 1), modelRow('ECMWF IFS', 1)],
      MODEL_COLUMNS,
      NO_FIRES,
    )
    // Slice to the data rows: the file carries an attribution block below them.
    const rows = lines(csv).slice(1, 3).map(cells)
    const at = ['Rank', ...MODEL_COLUMNS.map((c) => c.label)].indexOf('Model')
    expect(at).toBeGreaterThan(0)
    expect(rows.map((r) => r[at])).toEqual(['NOAA GFS', 'ECMWF IFS'])
  })

  it('repeats a destination rank down its own rows rather than counting lines', () => {
    const csv = buildResultsCsv(
      [
        modelRow('NOAA GFS', 1),
        modelRow('ECMWF IFS', 1),
        modelRow('NOAA GFS', 2, { name: 'Glacier Peak' }),
      ],
      MODEL_COLUMNS,
      NO_FIRES,
    )
    expect(lines(csv).slice(1, 4).map((l) => cells(l)[0])).toEqual(['1', '1', '2'])
  })

  // The column is in the Columns picker, so a reader can show it on a report
  // with no comparison at all. Then every row came from the analysis model.
  it('falls back to the analysis model for rows no comparison tagged', () => {
    const csv = buildResultsCsv([row()], MODEL_COLUMNS, NO_FIRES, { modelLabel: 'NOAA GFS' })
    const at = ['Rank', ...MODEL_COLUMNS.map((c) => c.label)].indexOf('Model')
    expect(cells(lines(csv)[1])[at]).toBe('NOAA GFS')
  })

  // A pending row has no forecast at all, so no model answered it.
  it('leaves the model blank on a row awaiting its first analysis', () => {
    const csv = buildResultsCsv([], MODEL_COLUMNS, NO_FIRES, {
      pendingRows: [row({ name: 'Camp Muir' })],
      modelLabel: 'NOAA GFS',
    })
    const at = ['Rank', ...MODEL_COLUMNS.map((c) => c.label)].indexOf('Model')
    expect(cells(lines(csv)[1])[at]).toBe('')
  })
})

// The file is read detached from the app, where the filename carries the
// DOWNLOAD time and nothing else said which days the numbers describe (#444).
// It is a metadata block below the data rather than two columns, because a
// value that is the same on every row is something the file says about itself
// (TJ, 2026-09-17). Every zone here is injected, so the suite reads the same on
// any machine, and every date is a fixed past one: this module validates no
// horizon, so a date in it can never fall out of one.
describe('the forecast window in the file', () => {
  const LA = 'America/Los_Angeles'
  const NPT = 'Asia/Kathmandu'
  // 2026-09-18 00:00 to 2026-09-21 23:59 in Los Angeles, the window the screen
  // captions as "Fri, Sep 18 to Mon, Sep 21".
  const WHOLE_DAYS = {
    startMs: Date.UTC(2026, 8, 18, 7, 0),
    endMs: Date.UTC(2026, 8, 22, 6, 59),
  }
  const START_LINE = 'Forecast start,2026-09-18T00:00-07:00'
  const END_LINE = 'Forecast end,2026-09-21T23:59-07:00'

  describe('isoLocalMinute', () => {
    it('writes the local wall clock with its UTC offset, to the minute', () => {
      expect(isoLocalMinute(WHOLE_DAYS.startMs, LA)).toBe('2026-09-18T00:00-07:00')
      expect(isoLocalMinute(WHOLE_DAYS.endMs, LA)).toBe('2026-09-21T23:59-07:00')
    })

    // A spreadsheet reads a seconds field as precision the window does not
    // have: a window is chosen to the hour and a point sample is floored to
    // one, so the field could only ever read ":00".
    it('carries no seconds and no Z', () => {
      expect(isoLocalMinute(WHOLE_DAYS.startMs, LA)).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}[-+]\d{2}:\d{2}$/,
      )
      expect(isoLocalMinute(WHOLE_DAYS.startMs, LA)).not.toContain('Z')
    })

    it('writes a positive offset for a zone east of Greenwich', () => {
      expect(isoLocalMinute(Date.UTC(2026, 0, 5, 12, 0), 'Europe/Berlin')).toBe(
        '2026-01-05T13:00+01:00',
      )
    })

    // Three quarters of an hour east of UTC. An offset written in whole hours
    // would put every Nepali window 45 minutes out.
    it('writes an offset that is not a whole number of hours', () => {
      expect(isoLocalMinute(Date.UTC(2026, 0, 5, 0, 0), NPT)).toBe('2026-01-05T05:45+05:45')
    })

    it('writes UTC itself as +00:00', () => {
      expect(isoLocalMinute(Date.UTC(2026, 0, 5, 12, 0), 'UTC')).toBe('2026-01-05T12:00+00:00')
    })

    // The offset is measured from the zone's own clock for that instant rather
    // than read off a zone name, which is what lets one day carry two of them.
    it('follows a zone across its own daylight-saving change', () => {
      // 2026-11-01, the Sunday the United States moves back to standard time.
      expect(isoLocalMinute(Date.UTC(2026, 10, 1, 7, 0), LA)).toBe('2026-11-01T00:00-07:00')
      expect(isoLocalMinute(Date.UTC(2026, 10, 2, 7, 59), LA)).toBe('2026-11-01T23:59-08:00')
      // And the Sunday in March it moves forward: 02:00 does not exist there,
      // so the hour after 01:59 is 03:00.
      expect(isoLocalMinute(Date.UTC(2026, 2, 8, 9, 59), LA)).toBe('2026-03-08T01:59-08:00')
      expect(isoLocalMinute(Date.UTC(2026, 2, 8, 10, 0), LA)).toBe('2026-03-08T03:00-07:00')
    })

    it('writes midnight as hour 00, never hour 24', () => {
      expect(isoLocalMinute(Date.UTC(2026, 8, 18, 7, 0), LA)).toContain('T00:00')
    })
  })

  describe('the metadata rows', () => {
    it('stand below the data, behind one blank row', () => {
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: WHOLE_DAYS,
        timeZone: LA,
      })
      const all = lines(csv)
      expect(all[1]).toContain('Mount Rainier')
      expect(all[2]).toBe('')
      expect(all[3]).toBe(START_LINE)
      expect(all[4]).toBe(END_LINE)
    })

    it('stand above the supplier credits, behind their own blank row', () => {
      const all = lines(
        buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { window: WHOLE_DAYS, timeZone: LA }),
      )
      expect(all[5]).toBe('')
      expect(all[6]).toContain('Open-Meteo')
      expect(all[7]).toContain('OpenStreetMap')
      expect(all[8]).toContain('NOAA NOHRSC')
      expect(all[9]).toContain('NIFC')
      expect(all).toHaveLength(10)
    })

    // The whole point of the block: no column carries the window, so the row a
    // reader copies out of the file is the measurement and nothing else.
    it('put nothing in the header and nothing on a data row', () => {
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: WHOLE_DAYS,
        timeZone: LA,
      })
      const [header, data] = lines(csv)
      expect(cells(header)).not.toContain('Forecast start')
      expect(cells(header)).not.toContain('Forecast end')
      expect(cells(header)[cells(header).length - 1]).toBe('Air quality')
      expect(data).not.toContain('2026-09-18')
      expect(cells(data)).toHaveLength(WINDOW_COLUMNS.length + 5)
    })

    it('change nothing about the columns the file already had', () => {
      const withWindow = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: WHOLE_DAYS,
        timeZone: LA,
      })
      const without = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES)
      expect(lines(withWindow).slice(0, 2)).toEqual(lines(without).slice(0, 2))
    })

    it('carry a window narrowed to part of a day', () => {
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        // 06:00 to 18:00 in Los Angeles on 2026-09-18.
        window: { startMs: Date.UTC(2026, 8, 18, 13, 0), endMs: Date.UTC(2026, 8, 19, 1, 0) },
        timeZone: LA,
      })
      expect(lines(csv).slice(3, 5)).toEqual([
        'Forecast start,2026-09-18T06:00-07:00',
        'Forecast end,2026-09-18T18:00-07:00',
      ])
    })

    // A Current analysis is recorded as `start === end`, which describes no
    // span at all. App resolves it through normalizeWindow first, so the file
    // names the hour that was sampled rather than an empty or zero-width one.
    it('names the sampled hour for a Current analysis', () => {
      const sampled = Date.UTC(2026, 8, 18, 16, 37, 12)
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: normalizeWindow(sampled, sampled),
        timeZone: LA,
      })
      expect(lines(csv).slice(3, 5)).toEqual([
        'Forecast start,2026-09-18T09:00-07:00',
        'Forecast end,2026-09-18T09:01-07:00',
      ])
    })

    it('carries both ends of a day that changes its own offset', () => {
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: { startMs: Date.UTC(2026, 10, 1, 7, 0), endMs: Date.UTC(2026, 10, 2, 7, 59) },
        timeZone: LA,
      })
      expect(lines(csv).slice(3, 5)).toEqual([
        'Forecast start,2026-11-01T00:00-07:00',
        'Forecast end,2026-11-01T23:59-08:00',
      ])
    })

    // The block stands below a file of pending rows too: they are the rows the
    // NEXT analysis will fill, and the window is still the report's.
    it('stands below pending rows as well as ranked ones', () => {
      const csv = buildResultsCsv([row({ name: 'Ranked' })], WINDOW_COLUMNS, NO_FIRES, {
        window: WHOLE_DAYS,
        timeZone: LA,
        pendingRows: [row({ name: 'Camp Muir' })],
      })
      const all = lines(csv)
      expect(cells(all[1])[1]).toBe('Camp Muir')
      expect(cells(all[2])[1]).toBe('Ranked')
      expect(all.slice(4, 6)).toEqual([START_LINE, END_LINE])
    })

    // Before the first analysis no forecast covers anything in the file, so
    // there is no window to state: a label over an empty cell would be the
    // file asking a question rather than answering one.
    it('are absent with no analysis behind the file, leaving one blank row', () => {
      const all = lines(
        buildResultsCsv([], WINDOW_COLUMNS, null, { pendingRows: [row({ name: 'Camp Muir' })] }),
      )
      expect(all.join('\n')).not.toContain('Forecast start')
      expect(all.join('\n')).not.toContain('Forecast end')
      expect(all.filter((l) => l === '')).toHaveLength(1)
      expect(all[2]).toBe('')
      expect(all[3]).toContain('Open-Meteo')
    })

    // ISO 8601 is what a spreadsheet parses as a date, so the value must reach
    // it unquoted and with nothing prefixed.
    it('need no quoting and carry no formula guard', () => {
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: WHOLE_DAYS,
        timeZone: LA,
      })
      expect(csv).toContain(`${START_LINE}\r\n`)
      expect(csv).not.toContain('"2026-09-18')
      expect(csv).not.toContain("'2026-09-18")
    })

    // A compared model that ends inside the window (#493): one row each, after
    // the window's end, in the order given, with the numbers left plain.
    describe('a model that ends early', () => {
      // 02:00 in Los Angeles on 2026-09-20, inside WHOLE_DAYS.
      const HRRR_END = Date.UTC(2026, 8, 20, 9, 0)
      const IFS_END = Date.UTC(2026, 8, 21, 9, 0)

      it('writes its end after the window end', () => {
        const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
          window: WHOLE_DAYS,
          timeZone: LA,
          modelEnds: [{ label: 'NOAA HRRR', endMs: HRRR_END }],
        })
        const all = lines(csv)
        expect(all.slice(3, 6)).toEqual([
          START_LINE,
          END_LINE,
          'Forecast end (NOAA HRRR),2026-09-20T02:00-07:00',
        ])
        expect(all[6]).toBe('')
      })

      // Two models that end together are still two rows: a reader looks a
      // model up by its name.
      it('writes one row per model in the order given, equal ends included', () => {
        const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
          window: WHOLE_DAYS,
          timeZone: LA,
          modelEnds: [
            { label: 'NOAA HRRR', endMs: HRRR_END },
            { label: 'ECMWF IFS', endMs: IFS_END },
            { label: 'DWD ICON', endMs: HRRR_END },
          ],
        })
        expect(lines(csv).slice(5, 8)).toEqual([
          'Forecast end (NOAA HRRR),2026-09-20T02:00-07:00',
          'Forecast end (ECMWF IFS),2026-09-21T02:00-07:00',
          'Forecast end (DWD ICON),2026-09-20T02:00-07:00',
        ])
      })

      // The mark sits on the Model cell, once per row, as it does on screen
      // (#508). A mark inside a number would turn the column into text, so
      // no spreadsheet could sort or average it.
      describe('the mark and its footnote', () => {
        const MODEL_COLUMNS = withModelColumn(WINDOW_COLUMNS, true)
        const MODEL_AT = ['Rank', ...MODEL_COLUMNS.map((c) => c.label)].indexOf('Model')
        const PRECIP_AT = ['Rank', ...MODEL_COLUMNS.map((c) => c.label)].indexOf(
          MODEL_COLUMNS.find((c) => c.key === 'precip_total_in')!.label,
        )
        const full = { ...row({ precip_total_in: 0.25 }), modelId: 'gfs_seamless', modelLabel: 'NOAA GFS', rank: 1 }
        const short = { ...full, modelId: 'gfs_hrrr', modelLabel: 'NOAA HRRR', coverageEndMs: HRRR_END }
        const ENDS = [{ label: 'NOAA HRRR', endMs: HRRR_END }]
        const build = (rows: DestinationResult[], columns = MODEL_COLUMNS) =>
          buildResultsCsv(rows, columns, NO_FIRES, { window: WHOLE_DAYS, timeZone: LA, modelEnds: ENDS })

        it('marks the Model cell of a short row and leaves its numbers plain', () => {
          const [fullRow, shortRow] = lines(build([full, short])).slice(1, 3).map(cells)
          expect(shortRow[MODEL_AT]).toBe('NOAA HRRR*')
          expect(fullRow[MODEL_AT]).toBe('NOAA GFS')
          expect(shortRow[PRECIP_AT]).toBe(fullRow[PRECIP_AT])
          expect(shortRow.filter((c, i) => i !== MODEL_AT && c.includes('*'))).toEqual([])
        })

        it('writes the footnote after the model end rows', () => {
          const all = lines(build([full, short]))
          const end = all.indexOf('Forecast end (NOAA HRRR),2026-09-20T02:00-07:00')
          expect(end).toBeGreaterThan(0)
          expect(all[end + 1]).toBe('')
          expect(all[end + 2]).toBe(PARTIAL_COVERAGE_NOTE)
          expect(all[end + 3]).toBe('')
          expect(all.filter((l) => l === PARTIAL_COVERAGE_NOTE)).toHaveLength(1)
        })

        // No footnote, and no blank row left where it would have stood.
        it('writes no footnote when no row is short', () => {
          const all = lines(build([full]))
          expect(all).not.toContain(PARTIAL_COVERAGE_NOTE)
          const end = all.indexOf('Forecast end (NOAA HRRR),2026-09-20T02:00-07:00')
          expect(all[end + 1]).toBe('')
          expect(all[end + 2]).not.toBe('')
        })

        // The footnote explains the marks, and the marks ride the Model
        // column: a file without it has nothing for the note to explain.
        it('writes neither mark nor footnote without the Model column', () => {
          const csv = build([full, short], WINDOW_COLUMNS)
          expect(csv).not.toContain('*')
          expect(csv).toContain('Forecast end (NOAA HRRR)')
        })
      })

      it('writes no model row when no model ends early', () => {
        const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, { window: WHOLE_DAYS, timeZone: LA })
        expect(csv).not.toContain('Forecast end (')
      })
    })

    it('leave the BOM and the line endings alone', () => {
      const csv = buildResultsCsv([row()], WINDOW_COLUMNS, NO_FIRES, {
        window: WHOLE_DAYS,
        timeZone: LA,
      })
      expect(csv.charCodeAt(0)).toBe(0xfeff)
      expect(csv.endsWith('\r\n')).toBe(true)
      expect(csv).not.toMatch(/[^\r]\n/)
    })
  })
})

// A place with no recorded elevation (decision 0116): the height its numbers
// were read at goes in the Elevation column as a plain number, the dagger
// rides the Name cell as the model mark rides the Model cell, and the note
// follows the window rows behind its own blank row.
describe('a place with no recorded elevation', () => {
  const TZ = 'America/Los_Angeles'
  const WIN = { startMs: Date.UTC(2026, 8, 18, 7), endMs: Date.UTC(2026, 8, 22, 6, 59) }
  const NAME_AT = ['Rank', ...WINDOW_COLUMNS.map((c) => c.label)].indexOf('Name')
  const ELEVATION_AT = ['Rank', ...WINDOW_COLUMNS.map((c) => c.label)].indexOf('Elevation (ft)')
  const placed = row()
  const terrain = row({ name: 'Raven Ridge', latitude: 48.6, longitude: -120.9, elevation_ft: null, terrain_ft: 7119 })

  it('writes the terrain height plain and marks the name, leaving the placed row alone', () => {
    const [placedRow, terrainRow] = lines(buildResultsCsv([placed, terrain], WINDOW_COLUMNS, NO_FIRES, { window: WIN, timeZone: TZ }))
      .slice(1, 3)
      .map(cells)
    expect(terrainRow[NAME_AT]).toBe('Raven Ridge†')
    expect(terrainRow[ELEVATION_AT]).toBe('7119')
    expect(terrainRow.filter((c, i) => i !== NAME_AT && c.includes('†'))).toEqual([])
    expect(placedRow[NAME_AT]).toBe(placed.name)
    expect(placedRow[ELEVATION_AT]).toBe('14411')
  })

  it('writes the note behind its own blank row after the window rows', () => {
    const all = lines(buildResultsCsv([placed, terrain], WINDOW_COLUMNS, NO_FIRES, { window: WIN, timeZone: TZ }))
    const end = all.findIndex((l) => l.startsWith('Forecast end,'))
    expect(end).toBeGreaterThan(0)
    expect(all[end + 1]).toBe('')
    expect(all[end + 2]).toBe(TERRAIN_HEIGHT_NOTE)
    expect(all[end + 3]).toBe('')
    expect(all.filter((l) => l === TERRAIN_HEIGHT_NOTE)).toHaveLength(1)
  })

  it('writes neither mark nor note when every row has its elevation', () => {
    const all = lines(buildResultsCsv([placed], WINDOW_COLUMNS, NO_FIRES, { window: WIN, timeZone: TZ }))
    expect(all.some((l) => l.includes('†'))).toBe(false)
  })

  // The number lives in the Elevation column, so a file without it has
  // nothing to mark and nothing to explain.
  it('writes neither mark nor note without the Elevation column', () => {
    const without = WINDOW_COLUMNS.filter((c) => c.key !== 'elevation_ft')
    const all = lines(buildResultsCsv([placed, terrain], without, NO_FIRES, { window: WIN, timeZone: TZ }))
    expect(all.some((l) => l.includes('†'))).toBe(false)
    expect(cells(all[2])[NAME_AT]).toBe('Raven Ridge')
  })

  // Both notes, the model's first, each behind its own blank row.
  it('follows the model coverage note when a short model row shares the file', () => {
    const MODEL_COLUMNS = withModelColumn(WINDOW_COLUMNS, true)
    const hrrrEnd = Date.UTC(2026, 8, 20, 9)
    const short = { ...placed, modelId: 'gfs_hrrr', modelLabel: 'NOAA HRRR', rank: 1, coverageEndMs: hrrrEnd }
    const tagged = { ...terrain, modelId: 'gfs_seamless', modelLabel: 'NOAA GFS', rank: 2 }
    const all = lines(
      buildResultsCsv([short, tagged], MODEL_COLUMNS, NO_FIRES, {
        window: WIN,
        timeZone: TZ,
        modelEnds: [{ label: 'NOAA HRRR', endMs: hrrrEnd }],
      }),
    )
    const model = all.indexOf(PARTIAL_COVERAGE_NOTE)
    expect(model).toBeGreaterThan(0)
    expect(all[model + 1]).toBe('')
    expect(all[model + 2]).toBe(TERRAIN_HEIGHT_NOTE)
  })
})
