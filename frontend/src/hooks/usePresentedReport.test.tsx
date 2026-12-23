import { describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { type PresentedReportInputs, usePresentedReport } from './usePresentedReport'
import { analyzedSnapshot, discovered, place, resultRow, series } from '../testSupport/fixtures'
import { NO_IDENTITY } from '../utils/elevationLookup'
import type { AnalyzeResponse, DestinationResult, DiscoveredDestination } from '../types'
import { NO_CONSTRAINTS } from '../utils/constraints'
import { geoKey } from '../utils/points'
import type { PresentationKnobs } from '../utils/present'
import { RANK_KEY } from '../utils/tableColumns'

const PEAK = resultRow({ name: 'Mount Rainier', osm_id: 'node/1', precip_total_in: 0.1 })
const ECHO = resultRow({
  name: 'Mount Baker',
  type: 'custom',
  latitude: 48.7768,
  longitude: -121.8144,
  precip_total_in: 0.2,
})
const WET = resultRow({ name: 'Mount Adams', latitude: 46.2, longitude: -121.49, precip_total_in: 0.9 })
const FIELD = [PEAK, ECHO, WET]
const RESPONSE: AnalyzeResponse = { results: FIELD, total_queried: 3, total_matched: 3 }
const KNOBS: PresentationKnobs = { sortBy: 'precip_total_in', sortDesc: false, limit: 200, constraints: NO_CONSTRAINTS }
const VIEW = { sortBy: KNOBS.sortBy, sortDesc: KNOBS.sortDesc }
const SNAPSHOT = analyzedSnapshot()
const NONE: ReadonlySet<string> = new Set()
const NO_PLACES: PresentedReportInputs['places'] = []
const NO_ROWS: PresentedReportInputs['csvRows'] = []

function inputs(over: Partial<PresentedReportInputs> = {}): PresentedReportInputs {
  return {
    universe: FIELD,
    response: RESPONSE,
    analyzed: SNAPSHOT,
    identity: NO_IDENTITY,
    coverage: SNAPSHOT,
    analysisSeq: 1,
    arriving: false,
    liveKnobs: KNOBS,
    view: VIEW,
    pointSample: false,
    removedKeys: NONE,
    activeRemovedKeys: NONE,
    places: NO_PLACES,
    csvRows: NO_ROWS,
    found: null,
    restoredTableSort: null,
    ...over,
  }
}

const names = (rows: DestinationResult[]) => rows.map((r) => r.name)

describe('usePresentedReport', () => {
  it('ranks the held field and counts what it shows', () => {
    const { result } = renderHook(() => usePresentedReport(inputs()))
    expect(names(result.current.results)).toEqual(['Mount Rainier', 'Mount Baker', 'Mount Adams'])
    expect(result.current.rowCount).toBe('3 of 3')
    expect(result.current.emptyReason).toBeNull()
    expect(result.current.windowTitle).not.toBeNull()
  })

  // Every row is scored before the derivation ranks it (record 0359), so the
  // table, the markers and the cards read one scored field.
  describe('the score', () => {
    const H = 3_600_000
    const times = Array.from({ length: 24 }, (_, i) => Date.UTC(2026, 6, 10, 12) + i * H)
    const hourly = (windMph: number) =>
      series({
        temp_f: times.map(() => 50),
        wind_mph: times.map(() => windMph),
        precip_in: times.map(() => 0),
        aqi: times.map(() => 20),
      })
    // The wetter row is the calm one, so a precipitation ranking and a score
    // ranking order the pair opposite ways.
    const calm = resultRow({ name: 'Calm', latitude: 46.8, longitude: -121.7, precip_total_in: 0.5, series: hourly(5) })
    const windy = resultRow({ name: 'Windy', latitude: 46.9, longitude: -121.8, precip_total_in: 0.1, series: hourly(38) })
    const scoredInputs = (over: Partial<PresentedReportInputs> = {}) =>
      inputs({ universe: [windy, calm], response: { ...RESPONSE, results: [windy, calm], times }, ...over })

    it('lays a score on every row, whatever ranks the field', () => {
      const { result } = renderHook(() => usePresentedReport(scoredInputs()))
      expect(names(result.current.results)).toEqual(['Windy', 'Calm'])
      for (const row of result.current.results) expect(row.score).toEqual(expect.any(Number))
      const [first, second] = result.current.results
      expect(second.score!).toBeGreaterThan(first.score!)
    })

    it('ranks on it, in the direction the knobs carry, while the score ranks', () => {
      const ranked = (sortDesc: boolean) =>
        renderHook(() =>
          usePresentedReport(
            scoredInputs({ liveKnobs: { ...KNOBS, byScore: true, sortDesc }, view: { ...VIEW, sortDesc } }),
          ),
        ).result.current
      expect(names(ranked(true).results)).toEqual(['Calm', 'Windy'])
      expect(ranked(true).detailSort).toEqual({ key: 'score', dir: 'desc' })
      expect(names(ranked(false).results)).toEqual(['Windy', 'Calm'])
      expect(ranked(false).detailSort).toEqual({ key: 'score', dir: 'asc' })
    })

    // The trip length is a knob like the ranking (record 0361): the best
    // stretch is as long as the knobs say, and eight hours with none.
    it('scores the best stretch at the trip length the knobs carry', () => {
      const stretch = (knobs: typeof KNOBS & { tripHours?: number }) => {
        const { result } = renderHook(() => usePresentedReport(scoredInputs({ liveKnobs: knobs })))
        const [row] = result.current.results
        return (row.best_end_ms! - row.best_start_ms!) / H
      }
      expect(stretch(KNOBS)).toBe(8)
      expect(stretch({ ...KNOBS, tripHours: 4 })).toBe(4)
      expect(stretch({ ...KNOBS, tripHours: 12 })).toBe(12)
    })

    // A row arrives with everything its score reads (record 0362), so it is
    // scored as it lands, and once: the next batch hands back the same
    // scored row rather than working it out again.
    it('scores a run\'s arriving rows, each once', () => {
      const { result, rerender } = renderHook((p: PresentedReportInputs) => usePresentedReport(p), {
        initialProps: scoredInputs({ arriving: true }),
      })
      for (const row of result.current.results) expect(row.score).toEqual(expect.any(Number))
      const before = new Map(result.current.results.map((r) => [r.name, r]))
      // The next batch: the same drawn rows and one more.
      const more = resultRow({ name: 'More', latitude: 47, longitude: -121.9, series: hourly(10) })
      rerender(scoredInputs({ arriving: true, universe: [windy, calm, more] }))
      const after = new Map(result.current.results.map((r) => [r.name, r]))
      expect(after.get('Calm')).toBe(before.get('Calm'))
      expect(after.get('Windy')).toBe(before.get('Windy'))
      expect(after.get('More')?.score).toEqual(expect.any(Number))
    })

    // The tutorial's demonstration arrives scored by `demoReport` (PR 1048),
    // so the hook passes its rows as they are, ranks them by its score and
    // shows the score's arrow on the header.
    it('passes the tutorial\'s demonstration as it arrives and ranks it by its score', () => {
      const field = [resultRow({ name: 'Low', latitude: 46.1, score: 20 }), resultRow({ name: 'High', latitude: 46.3, score: 80 })]
      const { result } = renderHook(() =>
        usePresentedReport(scoredInputs({ universe: field, demoKnobs: { ...KNOBS, byScore: true, sortDesc: true } })),
      )
      expect(names(result.current.results)).toEqual(['High', 'Low'])
      expect(result.current.results.find((r) => r.name === 'High')?.score_hours).toBeUndefined()
      expect(result.current.detailSort).toEqual({ key: 'score', dir: 'desc' })
    })
  })

  it('marks the count while the field is still arriving', () => {
    const { result } = renderHook(() => usePresentedReport(inputs({ arriving: true })))
    expect(result.current.rowCount).toBe('3 of 3 so far')
  })

  // A refresh echo comes back as `custom` with no OSM id; a searched place's
  // geocoded kind is what puts the badge back. The identity is remembered
  // after a render, so it reaches the next report rather than the one on
  // screen, which is when an echo arrives.
  it('restores a searched place identity onto its echoed row', () => {
    const places = [place({ osmId: 'node/2' })]
    let universe = FIELD
    const { result, rerender } = renderHook(() => usePresentedReport(inputs({ places, universe })))
    universe = [...FIELD]
    rerender()
    const baker = result.current.results.find((r) => r.name === 'Mount Baker')
    expect(baker).toMatchObject({ type: 'peak', osm_id: 'node/2' })
  })

  it('says the rows were removed when a × emptied the table', () => {
    const removedKeys = new Set(FIELD.map((r) => geoKey(r.latitude, r.longitude)))
    const { result } = renderHook(() => usePresentedReport(inputs({ removedKeys })))
    expect(result.current.results).toEqual([])
    expect(result.current.emptyReason).toBe(
      'All rows have been removed from this analysis. Use Removed above to restore them.',
    )
  })

  it('drops a detail sort when a new report lands', () => {
    let seq = 1
    const { result, rerender } = renderHook(() => usePresentedReport(inputs({ analysisSeq: seq })))
    act(() => result.current.sortDetail('name', 'desc'))
    expect(result.current.detailSort).toEqual({ key: 'name', dir: 'desc' })
    seq = 2
    rerender()
    expect(result.current.detailSort).toEqual({ key: 'precip_total_in', dir: 'asc' })
  })

  // The tutorial's demonstration ranks by its own knobs (#850), whatever the
  // reader set, and the reader's header sort waits under it for the tour's end.
  it("ranks the demonstration by its own knobs and keeps the reader's header sort", () => {
    let demoKnobs: PresentationKnobs | null = null
    const tight: PresentationKnobs = { ...KNOBS, limit: 1 }
    const { result, rerender } = renderHook(() => usePresentedReport(inputs({ liveKnobs: tight, demoKnobs })))
    act(() => result.current.sortDetail('name', 'desc'))
    expect(result.current.tableSort).toEqual({ key: 'name', desc: true })
    demoKnobs = { sortBy: 'precip_total_in', sortDesc: true, limit: 200, constraints: NO_CONSTRAINTS }
    rerender()
    expect(names(result.current.results)).toEqual(['Mount Adams', 'Mount Baker', 'Mount Rainier'])
    expect(result.current.rowCount).toBe('3 of 3')
    expect(result.current.detailSort).toEqual({ key: 'precip_total_in', dir: 'desc' })
    expect(result.current.tableSort).toEqual({ key: 'name', desc: true })
    demoKnobs = null
    rerender()
    expect(names(result.current.results)).toEqual(['Mount Rainier'])
    expect(result.current.detailSort).toEqual({ key: 'name', dir: 'desc' })
  })

  it('lists a named place as pending until an analysis covers it', () => {
    const places = [place()]
    const before = renderHook(() => usePresentedReport(inputs({ places, analyzed: null, coverage: null })))
    expect(before.result.current.pending).toHaveLength(1)
    const covered = analyzedSnapshot({ customKeys: new Set([geoKey(places[0].lat, places[0].lon)]) })
    const after = renderHook(() => usePresentedReport(inputs({ places, analyzed: covered, coverage: covered })))
    expect(after.result.current.pending).toHaveLength(0)
  })

  // The tutorial's demonstration stands in for the report but covers none of
  // the reader's destinations; what is pending is still the real analysis's
  // answer, or the demonstration would raise the commit cue.
  it('measures pending against the real analysis while a demonstration is shown', () => {
    const places = [place()]
    const covered = analyzedSnapshot({ customKeys: new Set([geoKey(places[0].lat, places[0].lon)]) })
    const demo = analyzedSnapshot()
    const { result } = renderHook(() => usePresentedReport(inputs({ places, analyzed: demo, coverage: covered })))
    expect(result.current.pending).toHaveLength(0)
  })

  // The reader's own unanalyzed rows stood over the demonstration's twenty,
  // so a step about the results showed rows with no numbers (TJ, 2026-12-15).
  it('hands out no pending row under the demonstration, and counts them for the commit cue all the same', () => {
    const places = [place()]
    let demoKnobs: PresentationKnobs | null = KNOBS
    const { result, rerender } = renderHook(() =>
      usePresentedReport(inputs({ places, coverage: null, demoKnobs })),
    )
    expect(result.current.pending).toEqual([])
    expect(result.current.customPendingCount).toBe(1)
    demoKnobs = null
    rerender()
    expect(result.current.pending).toHaveLength(1)
  })

  // #782: a ring's found destinations are pending until their forecasts land,
  // after the reader's own rows and in the order discovery gave.
  describe('a ring\'s found field', () => {
    const NORTH = discovered({ name: 'North Tarn', type: 'lake', latitude: 47.9, longitude: -121.1, osm_id: 'way/7' })
    const SOUTH = discovered({ name: 'South Spire', latitude: 46.9, longitude: -121.3, osm_id: 'node/8' })
    // Mount Rainier's coordinate, which the universe already ranks.
    const RANKED = discovered({ name: 'Mount Rainier', latitude: PEAK.latitude, longitude: PEAK.longitude })

    it('follows the reader\'s own pending rows, in discovery order, as polygon rows', () => {
      const { result } = renderHook(() =>
        usePresentedReport(inputs({ places: [place()], found: [SOUTH, NORTH] })),
      )
      expect(result.current.pending.map((d) => [d.name, d.source])).toEqual([
        ['Mount Baker', 'search'],
        ['South Spire', 'polygon'],
        ['North Tarn', 'polygon'],
      ])
      expect(result.current.pending[2]).toMatchObject({ kind: 'lake', osmId: 'way/7' })
    })

    it('leaves out a row the universe holds, which is its forecast landing', () => {
      let universe: DestinationResult[] = [WET]
      const { result, rerender } = renderHook(() => usePresentedReport(inputs({ universe, found: [RANKED, NORTH] })))
      expect(result.current.pending.map((d) => d.name)).toEqual(['Mount Rainier', 'North Tarn'])
      universe = FIELD
      rerender()
      expect(result.current.pending.map((d) => d.name)).toEqual(['North Tarn'])
    })

    it('leaves out a removed row, and one the reader named too', () => {
      const activeRemovedKeys = new Set([geoKey(NORTH.latitude, NORTH.longitude)])
      const named = discovered({ name: 'Baker again', latitude: 48.7768, longitude: -121.8144 })
      const { result } = renderHook(() =>
        usePresentedReport(inputs({ places: [place()], activeRemovedKeys, found: [named, NORTH, SOUTH] })),
      )
      expect(result.current.pending.map((d) => d.name)).toEqual(['Mount Baker', 'South Spire'])
    })

    it('counts the reader\'s own rows alone for the commit cue', () => {
      const { result } = renderHook(() =>
        usePresentedReport(inputs({ places: [place()], found: [SOUTH, NORTH] })),
      )
      expect(result.current.pending).toHaveLength(3)
      expect(result.current.customPendingCount).toBe(1)
    })

    // Record 0496: a pasted row the field made one with a found row of its
    // name reads, while it waits, as it will once its forecast lands.
    it("shows a pasted row with the kind and elevation of the found row it was made one with", () => {
      const csvRows = [{ name: 'Mount Si', latitude: 47.488, longitude: -121.723 }]
      const merged = discovered({ ...csvRows[0], type: 'peak', elevation_ft: 4167, osm_id: 'node/3' })
      const { result, rerender } = renderHook(({ found }) => usePresentedReport(inputs({ csvRows, found })), {
        initialProps: { found: null as DiscoveredDestination[] | null },
      })
      expect(result.current.pending).toMatchObject([{ name: 'Mount Si', source: 'csv' }])
      expect(result.current.pending[0].kind).toBeUndefined()
      rerender({ found: [merged, NORTH] })
      expect(result.current.pending.map((d) => [d.name, d.source, d.kind, d.elevation_ft])).toEqual([
        ['Mount Si', 'csv', 'peak', 4167],
        ['North Tarn', 'polygon', 'lake', 5000],
      ])
      // A pasted row nothing was found for stays as the reader wrote it.
      rerender({ found: [discovered({ ...csvRows[0], type: 'custom', elevation_ft: null, osm_id: null })] })
      expect(result.current.pending[0].kind).toBeUndefined()
    })

    it('hands back the reader\'s own list unchanged when nothing new was found', () => {
      const places = [place()]
      const { result, rerender } = renderHook(({ found }) => usePresentedReport(inputs({ places, found })), {
        initialProps: { found: null as DiscoveredDestination[] | null },
      })
      const own = result.current.pending
      rerender({ found: [RANKED] })
      expect(result.current.pending).toBe(own)
    })
  })

  // A discovered row carries its OSM id; the refresh that echoes it through
  // the custom path does not, and gets it back by coordinate.
  it('restores a discovered row identity onto the refresh echo', () => {
    let universe = FIELD
    const { result, rerender } = renderHook(() => usePresentedReport(inputs({ universe })))
    universe = [{ ...PEAK, type: 'custom', osm_id: null }, ECHO, WET]
    rerender()
    const rainier = result.current.results.find((r) => r.name === 'Mount Rainier')
    expect(rainier).toMatchObject({ type: 'peak', osm_id: 'node/1' })
  })

  it('counts what a bound hides, and what a top-N cut left out', () => {
    const bound = { ...KNOBS, constraints: { ...NO_CONSTRAINTS, maxPrecipTotalIn: 0.5 } }
    const hidden = renderHook(() => usePresentedReport(inputs({ liveKnobs: bound })))
    expect(hidden.result.current.rowCount).toBe('2 of 2 matching, 3 analyzed')
    const cut = { ...RESPONSE, truncated: true, total_found: 2340 }
    const top = renderHook(() => usePresentedReport(inputs({ response: cut })))
    expect(top.result.current.rowCount).toBe('3 of 3, 2,340 found')
  })

  // #803, W4: destinations were found and forecast, and every one came back
  // with no forecast hour, so the area is not what to change.
  it('says the window had no forecast when every found row was dropped', () => {
    const empty = { ...RESPONSE, results: [], total_queried: 3, total_matched: 3 }
    const { result } = renderHook(() => usePresentedReport(inputs({ universe: [], response: empty })))
    expect(result.current.emptyReason).toBe('No forecast data for this window.')
    // Nothing found at all is still the area's to fix, and a field still
    // arriving has rows yet to land.
    const none = { ...empty, total_queried: 0, total_matched: 0 }
    expect(renderHook(() => usePresentedReport(inputs({ universe: [], response: none }))).result.current.emptyReason).toBe(
      'No destinations found. Try a larger area.',
    )
    const arriving = renderHook(() => usePresentedReport(inputs({ universe: [], response: empty, arriving: true })))
    expect(arriving.result.current.emptyReason).toBe('No destinations found. Try a larger area.')
  })

  it('says the filters admit nothing when a bound empties the table', () => {
    const bound = { ...KNOBS, constraints: { ...NO_CONSTRAINTS, maxPrecipTotalIn: 0.05 } }
    const { result } = renderHook(() => usePresentedReport(inputs({ liveKnobs: bound })))
    expect(result.current.emptyReason).toBe('No destinations match these filters. 3 were analyzed.')
    // One is said as one.
    const one = renderHook(() => usePresentedReport(inputs({ liveKnobs: bound, universe: inputs().universe!.slice(0, 1) })))
    expect(one.result.current.emptyReason).toBe('No destinations match these filters. 1 was analyzed.')
  })

  // Snowfall is reduced over the window like every other family (#678), so
  // its caption is the window's, where snow depth captioned its grid's date.
  it('captions a snowfall ranking with the window, as any other ranking', () => {
    const snowfall = renderHook(() =>
      usePresentedReport(inputs({ view: { sortBy: 'snowfall_total_in', sortDesc: true } })),
    )
    const precip = renderHook(() =>
      usePresentedReport(inputs({ view: { sortBy: 'precip_total_in', sortDesc: true } })),
    )
    expect(snowfall.result.current.windowTitle).toBe(precip.result.current.windowTitle)
  })
})

// A link's header sort is for the report the link reopens (#292).
describe('a header sort a link carried', () => {
  const LINKED = { key: 'name' as const, desc: true }

  it('holds through the first report, and follows the ranking after', () => {
    let seq = 0
    const { result, rerender } = renderHook(() =>
      usePresentedReport(inputs({ analysisSeq: seq, restoredTableSort: LINKED })),
    )
    expect(result.current.detailSort).toEqual({ key: 'name', dir: 'desc' })
    seq = 1
    rerender()
    expect(result.current.detailSort).toEqual({ key: 'name', dir: 'desc' })
    expect(result.current.tableSort).toEqual(LINKED)
    seq = 2
    rerender()
    expect(result.current.detailSort).toEqual({ key: 'precip_total_in', dir: 'asc' })
    expect(result.current.tableSort).toBeNull()
  })

  it('drops on a Rank-by change, like any header sort', () => {
    let view = VIEW
    const { result, rerender } = renderHook(() =>
      usePresentedReport(inputs({ analysisSeq: 0, view, restoredTableSort: LINKED })),
    )
    view = { sortBy: 'wind_avg_mph', sortDesc: false }
    rerender()
    expect(result.current.detailSort).toEqual({ key: 'wind_avg_mph', dir: 'asc' })
    expect(result.current.tableSort).toBeNull()
  })

  it('writes nothing while the table follows the ranking', () => {
    const { result } = renderHook(() => usePresentedReport(inputs()))
    expect(result.current.tableSort).toBeNull()
    act(() => result.current.sortDetail('elevation_ft', 'asc'))
    expect(result.current.tableSort).toEqual({ key: 'elevation_ft', desc: false })
  })
})

// The # header is a sort of its own (#698): the maintainer settled on
// 2026-10-08 that the table sorts by the ranked metric's column until a reader
// clicks #, even though # ascending puts the rows in the same order.
describe('the # header sort', () => {
  it('opens on the ranked column and writes no header sort', () => {
    const { result } = renderHook(() => usePresentedReport(inputs()))
    expect(result.current.detailSort).toEqual({ key: 'precip_total_in', dir: 'asc' })
    expect(result.current.tableSort).toBeNull()
  })

  it('writes # in either direction, though ascending matches the ranking', () => {
    const { result } = renderHook(() => usePresentedReport(inputs()))
    act(() => result.current.sortDetail(RANK_KEY, 'asc'))
    expect(result.current.detailSort).toEqual({ key: RANK_KEY, dir: 'asc' })
    expect(result.current.tableSort).toEqual({ key: RANK_KEY, desc: false })
    act(() => result.current.sortDetail(RANK_KEY, 'desc'))
    expect(result.current.tableSort).toEqual({ key: RANK_KEY, desc: true })
  })

  it('reopens a link sorted by # with # as the sorted header', () => {
    for (const linked of [
      { key: RANK_KEY, desc: false },
      { key: RANK_KEY, desc: true },
    ] as const) {
      const { result } = renderHook(() =>
        usePresentedReport(inputs({ analysisSeq: 0, restoredTableSort: linked })),
      )
      expect(result.current.detailSort).toEqual({ key: RANK_KEY, dir: linked.desc ? 'desc' : 'asc' })
      expect(result.current.tableSort).toEqual(linked)
    }
  })

  it('drops # descending on a new report and on a ranking change', () => {
    let seq = 1
    let view = VIEW
    const { result, rerender } = renderHook(() => usePresentedReport(inputs({ analysisSeq: seq, view })))
    act(() => result.current.sortDetail(RANK_KEY, 'desc'))
    seq = 2
    rerender()
    expect(result.current.detailSort).toEqual({ key: 'precip_total_in', dir: 'asc' })
    act(() => result.current.sortDetail(RANK_KEY, 'desc'))
    view = { sortBy: 'wind_avg_mph', sortDesc: true }
    rerender()
    expect(result.current.detailSort).toEqual({ key: 'wind_avg_mph', dir: 'desc' })
    expect(result.current.tableSort).toBeNull()
  })
})
