import { describe, expect, it } from 'vitest'
import { DestinationResult } from '../types'
import { geoKey } from './points'
import { Constraints, NO_CONSTRAINTS } from './analysis/clientAnalyze'
import {
  AnalyzedSnapshot,
  CommitChanges,
  PresentationKnobs,
  commitNeeded,
  discoveryChanges,
  discoveryKeys,
  fieldHasValue,
  panelCommitCues,
  type PanelState,
  presentResults,
  reportView,
} from './present'
import { analyzedSnapshot, resultRow } from '../testSupport/fixtures'

// Rows differing only in the fields under test, so an assertion on names reads
// as an assertion on ordering and membership.
function row(
  name: string,
  over: Partial<DestinationResult> = {},
): DestinationResult {
  return resultRow({ name, latitude: 0, longitude: 0, series: null, ...over })
}

// Distinct coordinates, since removals are keyed by coordinate.
function at(name: string, lat: number, over: Partial<DestinationResult> = {}): DestinationResult {
  return row(name, { latitude: lat, longitude: -121.9, ...over })
}

const KNOBS: PresentationKnobs = {
  sortBy: 'precip_total_in',
  sortDesc: false,
  limit: 10,
  constraints: NO_CONSTRAINTS,
}

// What an analysis records about itself: the knobs it ran under, nothing more.
const ANALYZED: AnalyzedSnapshot = { ...KNOBS }

// The change flags, defaulting to "nothing moved" so a test names only the
// flag it is about.
const changed = (over: Partial<CommitChanges> = {}): CommitChanges => ({
  window: false,
  model: false,
  polygon: false,
  types: false,
  destinationAdded: false,
  ...over,
})

const NONE = new Set<string>()

// ── commitNeeded ───────────────────────────────────────────────────────────

describe('commitNeeded', () => {
  it('is silent before the first analysis', () => {
    expect(commitNeeded(null, changed())).toEqual([])
  })

  // A model change is a commit for a stronger reason than a window change: the
  // held field is not missing rows, every number in it came from a model the
  // panel no longer names.
  it('asks for an Analyze when the model changes', () => {
    expect(commitNeeded({ ...ANALYZED }, changed({ model: true }))).toEqual(['model-changed'])
  })

  // A user who changed both is owed both sentences (TJ, 2026-08-22), model
  // first: a model change can clamp the window as a side effect, and leading
  // with the model keeps the clamp attributed to its cause.
  it('reports the model and the window together, model first', () => {
    expect(commitNeeded({ ...ANALYZED }, changed({ window: true, model: true }))).toEqual([
      'model-changed',
      'window-changed',
    ])
  })

  // The forecast window is a data knob, so this one is not a comparison of held
  // knobs at all: the caller decides, and the answer is always "commit". Worth a
  // cue since the calendar made changing days a click rather than two typed
  // datetimes (#166).
  it('still names the window when only the window moved', () => {
    expect(commitNeeded({ ...ANALYZED }, changed({ window: true }))).toEqual(['window-changed'])
  })

  it('says nothing about a window before the first analysis', () => {
    expect(commitNeeded(null, changed({ window: true }))).toEqual([])
  })

  // The caller's predicate is `pendingDestinations` — the set behind the
  // map's pending dots — so the cue and the dots cannot disagree.
  it('asks for an Analyze when a destination was added since the analysis', () => {
    expect(commitNeeded({ ...ANALYZED }, changed({ destinationAdded: true }))).toEqual([
      'destination-added',
    ])
  })

  it('reports an added destination after the stale-report reasons', () => {
    expect(commitNeeded({ ...ANALYZED }, changed({ window: true, model: true, destinationAdded: true }))).toEqual([
      'model-changed',
      'window-changed',
      'destination-added',
    ])
  })

  it('says nothing about an added destination before the first analysis', () => {
    // Everything is pending before the first run; the map's neutral dots and
    // the un-forecasted rows already say so, and there is no report to be
    // out of date with.
    expect(commitNeeded(null, changed({ destinationAdded: true }))).toEqual([])
  })

  it('asks for an Analyze when the search area or the types changed', () => {
    expect(commitNeeded({ ...ANALYZED }, changed({ polygon: true }))).toEqual([
      'polygon-changed',
    ])
    expect(commitNeeded({ ...ANALYZED }, changed({ types: true }))).toEqual([
      'types-changed',
    ])
  })

  it('reports every reason at once, in the fixed order', () => {
    const analyzed = { ...ANALYZED }
    expect(
      commitNeeded(
        analyzed,
        changed({
          window: true,
          model: true,
          polygon: true,
          types: true,
          destinationAdded: true,
        }),
      ),
    ).toEqual([
      'model-changed',
      'window-changed',
      'polygon-changed',
      'types-changed',
      'destination-added',
    ])
  })
})

// ── panelCommitCues ────────────────────────────────────────────────────────

describe('panelCommitCues', () => {
  const RING = { coordinates: [[[-121.9, 47.4], [-121.7, 47.4], [-121.7, 47.55], [-121.9, 47.4]]] }
  const WINDOW = { startMs: Date.UTC(2026, 6, 20, 6), endMs: Date.UTC(2026, 6, 20, 18) }
  // A report of peaks inside RING, and a panel that still says exactly that.
  const report = analyzedSnapshot({ window: WINDOW, ...discoveryKeys([RING], ['peak'], false) })
  const panel = (over: Partial<PanelState> = {}): PanelState => ({
    settled: true,
    selectionKind: 'days',
    windowMs: WINDOW,
    forecastModel: report.forecastModel,
    comparedModels: [],
    areas: [RING],
    destinationTypes: ['peak'],
    includeUnnamedPeaks: false,
    pendingCount: 0,
    sortBy: 'precip_total_in',
    constraints: NO_CONSTRAINTS,
    ...over,
  })

  it('is silent when the panel matches the report, mid-run, and before any report', () => {
    expect(panelCommitCues(report, panel())).toEqual([])
    expect(panelCommitCues(report, panel({ settled: false, forecastModel: 'ecmwf_ifs025' }))).toEqual([])
    expect(panelCommitCues(null, panel({ forecastModel: 'ecmwf_ifs025' }))).toEqual([])
  })

  it('feeds each panel input to its own cue, in commitNeeded order', () => {
    const all = panel({
      windowMs: { ...WINDOW, endMs: WINDOW.endMs + 3_600_000 },
      forecastModel: 'ecmwf_ifs025',
      areas: [{ coordinates: [[[-122, 47], [-121, 47], [-121, 48], [-122, 47]]] }],
      destinationTypes: ['peak', 'lake'],
      pendingCount: 1,
      sortBy: 'cloud_deck_max_ft',
    })
    expect(panelCommitCues(report, all)).toEqual([
      'model-changed',
      'window-changed',
      'polygon-changed',
      'types-changed',
      'destination-added',
    ])
  })

  // The current hour moves with the clock, so its window alone never cues;
  // switching arms does.
  it('exempts the current hour from the window cue, but not a switch of arms', () => {
    const now = analyzedSnapshot({ ...report, kind: 'now' })
    expect(panelCommitCues(now, panel({ selectionKind: 'now', windowMs: { startMs: 1, endMs: 1 } }))).toEqual([])
    expect(panelCommitCues(report, panel({ selectionKind: 'now' }))).toEqual(['window-changed'])
  })

  // Ticking a model the report never bought is a model change; unticking one
  // is drawn from numbers already held.
  it('cues a newly ticked comparison and not an unticked one', () => {
    expect(panelCommitCues(report, panel({ comparedModels: ['icon_seamless'] }))).toEqual(['model-changed'])
    const compared = analyzedSnapshot({ ...report, compareModels: ['icon_seamless'] })
    expect(panelCommitCues(compared, panel())).toEqual([])
  })

  // A ranking re-presents the field already held; the panel carries no
  // direction or limit, so the sort is the one ranking knob it can say. An AQI
  // ranking is no different, because the eager AQI fetch already covered it.
  it('is silent for a ranking change over a held field', () => {
    expect(panelCommitCues(report, panel({ sortBy: 'temp_avg_f' }))).toEqual([])
    expect(panelCommitCues(report, panel({ sortBy: 'aqi_max' }))).toEqual([])
  })

  // A bound can only re-read rows the browser already has, so loosening one is
  // as live as tightening it and neither is ever a reason to commit.
  it('is silent for a forecast bound over a held field', () => {
    expect(panelCommitCues(report, panel({ constraints: { ...NO_CONSTRAINTS, maxPrecipTotalIn: 0.1 } }))).toEqual([])
  })

  it('reads the unnamed-peaks switch as a change of types', () => {
    expect(panelCommitCues(report, panel({ includeUnnamedPeaks: true }))).toEqual(['types-changed'])
  })
})

// ── discoveryKeys ──────────────────────────────────────────────────────────

describe('discoveryKeys', () => {
  const ring = { coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }

  it('is order-independent over the type set, like the cache key upstream', () => {
    expect(discoveryKeys([ring], ['peak', 'lake'], false).typesKey).toBe(
      discoveryKeys([ring], ['lake', 'peak'], false).typesKey,
    )
  })

  it('treats the unnamed-peaks toggle as a type change', () => {
    // The toggle widens what discovery finds the same way checking another
    // type does, so it must move the same key.
    expect(discoveryKeys([ring], ['peak'], true).typesKey).not.toBe(
      discoveryKeys([ring], ['peak'], false).typesKey,
    )
  })

  it('ignores the unnamed-peaks toggle while peaks are not among the kinds (#803, M9)', () => {
    // Unticking Peaks hides the toggle and keeps its value, so a lakes search
    // with it left on is the same search as one with it off.
    expect(discoveryKeys([ring], ['lake'], true).typesKey).toBe(discoveryKeys([ring], ['lake'], false).typesKey)
    expect(discoveryKeys([ring], [], true).typesKey).toBe(discoveryKeys([ring], [], false).typesKey)
  })

  it('tells two rings apart, and a ring from none', () => {
    const other = { coordinates: [[[0, 0], [2, 0], [2, 2], [0, 0]]] }
    expect(discoveryKeys([ring], [], false).polygonKey).not.toBe(
      discoveryKeys([other], [], false).polygonKey,
    )
    expect(discoveryKeys([ring], [], false).polygonKey).not.toBe(
      discoveryKeys([], [], false).polygonKey,
    )
  })

  // Record 0355: a second area is a different search, and so is an area
  // taken away.
  it('tells one area from two', () => {
    const other = { coordinates: [[[0, 0], [2, 0], [2, 2], [0, 0]]] }
    expect(discoveryKeys([ring, other], [], false).polygonKey).not.toBe(discoveryKeys([ring], [], false).polygonKey)
  })

  it('spells the no-discovery case identically for both sides', () => {
    // The custom-only request omits polygon and types; the panel derives from
    // null and an unchecked set. The two must land on one spelling or every
    // custom-only report would cue.
    expect(discoveryKeys(undefined, undefined, undefined)).toEqual(
      discoveryKeys([], [], false),
    )
  })
})

// ── discoveryChanges ───────────────────────────────────────────────────────

describe('discoveryChanges', () => {
  const ANALYZED_KEYS = discoveryKeys(
    [{ coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }],
    ['lake'],
    false,
  )
  const REDRAWN = { coordinates: [[[0, 0], [2, 0], [2, 2], [0, 0]]] }

  it('reports both when the ring and the types both moved', () => {
    // The bug this function exists to pin: suppressing the types cue under a
    // changed ring silently dropped the knob the user had just clicked.
    expect(
      discoveryChanges(ANALYZED_KEYS, discoveryKeys([REDRAWN], ['lake', 'peak'], false), true),
    ).toEqual({ polygon: true, types: true })
  })

  it('reports each alone when only one moved', () => {
    const ring = { coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }
    expect(discoveryChanges(ANALYZED_KEYS, discoveryKeys([REDRAWN], ['lake'], false), true)).toEqual({
      polygon: true,
      types: false,
    })
    expect(
      discoveryChanges(ANALYZED_KEYS, discoveryKeys([ring], ['lake', 'peak'], false), true),
    ).toEqual({ polygon: false, types: true })
  })

  it('stays silent when neither moved', () => {
    const same = { coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }
    expect(discoveryChanges(ANALYZED_KEYS, discoveryKeys([same], ['lake'], false), true)).toEqual({
      polygon: false,
      types: false,
    })
  })

  it('stays silent without a complete ring, whatever the keys say', () => {
    // Mid-draw the polygon blocker is already speaking; a cleared ring leaves
    // nothing to re-search; types with no ring discover nothing.
    expect(
      discoveryChanges(ANALYZED_KEYS, discoveryKeys([REDRAWN], ['peak'], true), false),
    ).toEqual({ polygon: false, types: false })
  })

  it('stays silent before the first analysis', () => {
    expect(discoveryChanges(null, discoveryKeys([REDRAWN], ['peak'], false), true)).toEqual({
      polygon: false,
      types: false,
    })
  })
})

// ── presentResults ─────────────────────────────────────────────────────────

describe('presentResults', () => {
  const universe = [
    at('Wet', 1, { precip_total_in: 0.9, elevation_ft: 9000 }),
    at('Dry', 2, { precip_total_in: 0.1, elevation_ft: 7000 }),
    at('Mid', 3, { precip_total_in: 0.5, elevation_ft: 11000 }),
    at('Untagged', 4, { precip_total_in: 0.3, elevation_ft: null }),
  ]

  it('ranks the whole field, not the rows a previous cut left', () => {
    const { rows } = presentResults(universe, KNOBS, NONE)
    expect(rows.map((r) => r.name)).toEqual(['Dry', 'Untagged', 'Mid', 'Wet'])
  })

  // A row with no score sorts last in either direction (records 0359 and
  // 0440).
  it('ranks by the score, in either direction, when the score ranks the field', () => {
    const scored = universe.map((r, i) => ({ ...r, score: [40, 90, null, 65][i] }))
    const order = (sortDesc: boolean) =>
      presentResults(scored, { ...KNOBS, byScore: true, sortDesc }, NONE).rows.map((r) => r.name)
    expect(order(true)).toEqual(['Dry', 'Untagged', 'Wet', 'Mid'])
    expect(order(false)).toEqual(['Wet', 'Untagged', 'Dry', 'Mid'])
    expect(presentResults(scored, { ...KNOBS, byScore: false }, NONE).rows.map((r) => r.name)).toEqual([
      'Dry',
      'Untagged',
      'Mid',
      'Wet',
    ])
  })

  it('re-ranks by a different metric without refetching anything', () => {
    const { rows } = presentResults(universe, { ...KNOBS, sortBy: 'temp_avg_f' }, NONE)
    // All temps are equal here, so this asserts the comparator was applied at
    // all (stable order) rather than the precip ranking leaking through.
    expect(rows.map((r) => r.name)).toEqual(['Wet', 'Dry', 'Mid', 'Untagged'])
  })

  it('honors sortDesc', () => {
    const { rows } = presentResults(universe, { ...KNOBS, sortDesc: true }, NONE)
    expect(rows.map((r) => r.name)).toEqual(['Wet', 'Mid', 'Untagged', 'Dry'])
  })

  it('cuts to limit after ranking, so the cut is of the whole field', () => {
    const { rows } = presentResults(universe, { ...KNOBS, limit: 2 }, NONE)
    expect(rows.map((r) => r.name)).toEqual(['Dry', 'Untagged'])
  })

  // The one derivation every surface reads, so snowfall ranks and bounds
  // through it like any other family (#678): the bounds and the comparator
  // already carry it, and this is what proves the derivation does not have to
  // learn anything.
  it('ranks and bounds snowfall with no new logic', () => {
    const field = [
      at('Dry', 5, { snowfall_total_in: 0 }),
      at('Dump', 6, { snowfall_total_in: 14 }),
      at('Blank', 7, { snowfall_total_in: null }),
      at('Dusting', 8, { snowfall_total_in: 0.4 }),
    ]
    const knobs: PresentationKnobs = { ...KNOBS, sortBy: 'snowfall_total_in', sortDesc: true }
    // Nulls rank last in either direction, as they do on every nullable key.
    expect(presentResults(field, knobs, NONE).rows.map((r) => r.name)).toEqual([
      'Dump',
      'Dusting',
      'Dry',
      'Blank',
    ])
    const bounded: Constraints = { ...NO_CONSTRAINTS, minSnowfallTotalIn: 6 }
    const out = presentResults(field, { ...knobs, constraints: bounded }, NONE)
    // The row with no total passes the bound, so it survives the cut and is
    // ranked last rather than dropped.
    expect(out.rows.map((r) => r.name)).toEqual(['Dump', 'Blank'])
    expect(out.eligible).toBe(2)
  })

  it('drops removed destinations and promotes the next row into the cut', () => {
    const removed = new Set([geoKey(2, -121.9)])
    const { rows } = presentResults(universe, { ...KNOBS, limit: 2 }, removed)
    // 'Dry' removed, so the cut is the next two rather than one row and a gap.
    expect(rows.map((r) => r.name)).toEqual(['Untagged', 'Mid'])
  })

  it('never resurrects a removed destination when limit rises', () => {
    const removed = new Set([geoKey(2, -121.9)])
    const { rows } = presentResults(universe, { ...KNOBS, limit: 100 }, removed)
    expect(rows.map((r) => r.name)).not.toContain('Dry')
  })

  it('counts eligible before the cut and before removals', () => {
    const removed = new Set([geoKey(2, -121.9)])
    const cut = { ...KNOBS, limit: 1, constraints: { ...NO_CONSTRAINTS, maxPrecipTotalIn: 0.5 } }
    expect(presentResults(universe, cut, removed).eligible).toBe(3)
  })


  describe('forecast bounds', () => {
    const bounded = (over: Partial<Constraints>) => ({
      ...KNOBS,
      constraints: { ...NO_CONSTRAINTS, ...over },
    })

    it('narrows the field live, with no second Analyze', () => {
      const { rows } = presentResults(universe, bounded({ maxPrecipTotalIn: 0.4 }), NONE)
      expect(rows.map((r) => r.name)).toEqual(['Dry', 'Untagged'])
    })

    it('runs before the limit cut, so the cut is of the matching field', () => {
      // Filtering after the cut would answer with one row: the two driest are
      // 'Dry' (0.1) and 'Untagged' (0.3), and the bound then rejects 'Dry'.
      // "The two driest with at least 0.3 in" has to answer with two.
      const knobs = { ...bounded({ minPrecipTotalIn: 0.3 }), limit: 2 }
      const { rows } = presentResults(universe, knobs, NONE)
      expect(rows.map((r) => r.name)).toEqual(['Untagged', 'Mid'])
    })

    it('reports the kept and the rejected counts separately', () => {
      // The field holds four; the bound rejects Wet and Mid, and `excluded`
      // says so rather than folding them into `eligible`.
      const { rows, eligible, excluded } = presentResults(
        universe,
        bounded({ maxPrecipTotalIn: 0.4 }),
        NONE,
      )
      expect(rows.map((r) => r.name)).toEqual(['Dry', 'Untagged'])
      expect(eligible).toBe(2)
      expect(excluded).toBe(2)
    })

    it('counts nothing excluded when nothing is bounded', () => {
      const { eligible, excluded } = presentResults(universe, KNOBS, NONE)
      expect(eligible).toBe(4)
      expect(excluded).toBe(0)
    })

    it('can empty the table while the field behind it is untouched', () => {
      // The state the empty-state copy exists for: destinations were analyzed,
      // and the bounds admitted none of them.
      const { rows, eligible, excluded } = presentResults(universe, bounded({ maxPrecipTotalIn: 0 }),
        NONE,
      )
      expect(rows).toEqual([])
      expect(eligible).toBe(0)
      expect(excluded).toBe(4)
    })

    it('excludes before removals, so the two counts stay independent', () => {
      const removed = new Set([geoKey(2, -121.9)]) // 'Dry'
      const { rows, eligible, excluded } = presentResults(universe, bounded({ maxPrecipTotalIn: 0.4 }),
        removed,
      )
      expect(rows.map((r) => r.name)).toEqual(['Untagged'])
      // Still 2 of 4: a row the user struck out was still one the bounds
      // admitted, exactly as `eligible` has always ignored removals.
      expect(eligible).toBe(2)
      expect(excluded).toBe(2)
    })
  })

  it('is empty before the first analysis', () => {
    // A null universe now means only "nothing committed yet": #240 removed
    // the server SSE fallback, the one path that displayed rows it did not
    // hold.
    expect(presentResults(null, KNOBS, NONE)).toEqual({
      rows: [],
      ranked: [],
      eligible: 0,
      excluded: 0,
    })
  })

  it('does not mutate the held field', () => {
    const before = universe.map((r) => r.name)
    presentResults(universe, { ...KNOBS, sortDesc: true }, NONE)
    expect(universe.map((r) => r.name)).toEqual(before)
  })
})

describe('fieldHasValue', () => {
  // The case it exists for: five of the eight models publish no freezing
  // level, so a report can rank by it with every row empty. The map's colour
  // key is then bands over a field with no colours in it.
  it('is false when every displayed row is empty for the ranked key', () => {
    const rows = [row('A'), row('B')]
    expect(fieldHasValue(rows, 'freeze_min_ft')).toBe(false)
  })

  it('is true as soon as one row carries a number', () => {
    const rows = [row('A'), row('B', { freeze_min_ft: 9000 })]
    expect(fieldHasValue(rows, 'freeze_min_ft')).toBe(true)
  })

  // Nothing metric-specific about it: a report emptied by a live bound has no
  // colours either, whatever it ranks on.
  it('is false for an empty table on any metric', () => {
    expect(fieldHasValue([], 'precip_total_in')).toBe(false)
    expect(fieldHasValue([row('A')], 'precip_total_in')).toBe(true)
  })

  // A zero is a number. Read as falsy it would hide the key on exactly the
  // report the app is built to find: a dry window.
  it('counts a zero as a value', () => {
    expect(fieldHasValue([row('A', { precip_total_in: 0 })], 'precip_total_in')).toBe(true)
  })
})

describe('reportView', () => {
  const PANEL_WINDOW = { startMs: Date.UTC(2026, 6, 21, 0), endMs: Date.UTC(2026, 6, 23, 0) }

  // With a field held the panel's ranking is the one displayed, and the
  // window stays the snapshot's: it is a data knob.
  it('ranks by the panel and keeps the window of the held field', () => {
    const held = analyzedSnapshot({ sortBy: 'precip_total_in', kind: 'days' })
    const { view, pointSample } = reportView(held, 'temp_avg_f', true, 'now', PANEL_WINDOW)
    expect(view).toEqual({ sortBy: 'temp_avg_f', sortDesc: true, kind: 'days', window: held.window })
    expect(pointSample).toBe(false)
  })

  it('reads the panel before the first analysis', () => {
    const { view } = reportView(null, 'temp_avg_f', false, 'days', PANEL_WINDOW)
    expect(view).toEqual({ sortBy: 'temp_avg_f', sortDesc: false, kind: 'days', window: PANEL_WINDOW })
  })

  // Counted off the window, so a day narrowed to one hour is a point sample
  // whatever its kind says (#166).
  it('calls a one-hour window a point sample', () => {
    const hour = Date.UTC(2026, 6, 20, 6)
    const held = analyzedSnapshot({ kind: 'days', window: { startMs: hour, endMs: hour } })
    expect(reportView(held, 'temp_avg_f', false, 'days', PANEL_WINDOW).pointSample).toBe(true)
    expect(reportView(null, 'temp_avg_f', false, 'now', { startMs: hour, endMs: hour }).pointSample).toBe(true)
  })
})
