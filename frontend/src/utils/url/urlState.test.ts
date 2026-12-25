import { describe, it, expect } from 'vitest'
import {
  DEFAULT_LIMIT,
  DEFAULT_SORT,
  encodeState,
  decodeState as decodeWithLimits,
  type DecodeLimits,
  classifyAqiCoverage,
  clampLimit,
  decodeAutoAnalyze,
  decodeLink,
  ShareableState,
} from './urlState'
import {
  AQI_LIMIT_DAYS,
  type BandLimits,
  FUTURE_LIMIT_DAYS,
  ForecastSelection,
  bandEnd,
  classifyWindow,
} from '../calendar/calendar'
import { GeoPolygon } from '../../types'
import { DEFAULT_FAMILY_KEY, RANKED_FAMILIES, RANKING_KEYS } from '../../metrics'
import { MAX_ANALYZE_DESTINATIONS, NO_CONSTRAINTS } from '../analysis/clientAnalyze'
import { urlNeedsSync } from './urlSync'
import { MAX_CUSTOMZ_CHARS, URL_PARAMS, escapeQueryText, unescapeQueryText } from './urlParams'
import { compressToEncodedURIComponent } from 'lz-string'
import { place } from '../../testSupport/fixtures'
import { DEFAULT_CHART } from '../chart/chartData'
import { MAX_POLYGON_POINTS } from '../drawGeometry'

// The candidate cap as the app hands it over at mount, which is the hook's
// fallback until /api/capabilities answers. Tests that are about the cap pass
// a small one of their own.
const LIMITS: DecodeLimits = {
  maxDestinations: MAX_ANALYZE_DESTINATIONS,
  maxPolygonPoints: MAX_POLYGON_POINTS,
}
const decodeState = (search: string, limits: DecodeLimits = LIMITS) => decodeWithLimits(search, limits)

const polygon: GeoPolygon = {
  type: 'Polygon',
  coordinates: [
    [
      [-121.76041, 46.85289],
      [-121.49094, 46.20241],
      [-121.11391, 48.11223],
      [-121.76041, 46.85289], // closing vertex
    ],
  ],
}

// A four-day range off the calendar, whole days. `days` is the shape every
// selection but the When toggle's Current arm takes.
const DAYS: ForecastSelection = {
  kind: 'days',
  startDate: '2026-07-04',
  endDate: '2026-07-07',
}

// The deployment default, which encodeState needs so it can tell a chosen
// model from an inherited one. Any id would do; these tests are not about which.
const DEFAULT_MODEL = 'ecmwf_ifs025'

// A reach long enough that the API's hard date edge binds first, so the horizon
// assertions below test that edge rather than a model's. The near edge and the
// air-quality horizon are published values (#123, #393), here at the fallbacks
// the hook compiles.
const ARCHIVE_DAYS = 365
const LONG: BandLimits = {
  forecastHours: 384,
  pastDays: ARCHIVE_DAYS,
  aqiDays: AQI_LIMIT_DAYS,
}

const base: ShareableState = {
  areas: [polygon],
  destinationTypes: ['peak'],
  selection: DAYS,
  forecastModel: DEFAULT_MODEL,
  compareModels: [],
  sortBy: DEFAULT_SORT,
  sortDesc: false,
  rowKeys: { ...DEFAULT_FAMILY_KEY },
  constraints: NO_CONSTRAINTS,
  limit: 10,
  customCsv: '',
  presetLists: [],
  showWildfires: false,
  showAreaClosures: false,
  showTrailClosures: false,
  showRadar: false,
  showSmoke: false,
  showAvalanche: false,
  showSnow: false,
  showCloud: false,
  showGrid: false,
  showContours: false,
  showRelief: false,
  showSlope: false,
  showSatellite: false,
  showTerrain: false,
  showFireActivity: false,
  gridStyle: 'blocks' as const,
  gridReachFrac: 0.5,
  includeUnnamedPeaks: false,
  pins: [],
  removed: [],
  tableSort: null,
  chart: DEFAULT_CHART,
  view: null,
}

// A truly untouched session: no polygon, no custom CSV, all controls at their
// App defaults — including the When toggle's Current arm, which is the one
// selection carrying no dates to write.
const pristine: ShareableState = {
  areas: [],
  // Nothing checked is the default now, so a pristine session asks the
  // polygon to find nothing.
  destinationTypes: [],
  selection: { kind: 'now' },
  forecastModel: DEFAULT_MODEL,
  compareModels: [],
  sortBy: DEFAULT_SORT,
  sortDesc: false,
  rowKeys: { ...DEFAULT_FAMILY_KEY },
  constraints: NO_CONSTRAINTS,
  limit: 200,
  customCsv: '',
  presetLists: [],
  showWildfires: false,
  showAreaClosures: false,
  showTrailClosures: false,
  showRadar: false,
  showSmoke: false,
  showAvalanche: false,
  showSnow: false,
  showCloud: false,
  showGrid: false,
  showContours: false,
  showRelief: false,
  showSlope: false,
  showSatellite: false,
  showTerrain: false,
  showFireActivity: false,
  gridStyle: 'blocks' as const,
  gridReachFrac: 0.5,
  includeUnnamedPeaks: false,
  pins: [],
  removed: [],
  tableSort: null,
  chart: DEFAULT_CHART,
  view: null,
}

// Round-trip helper: encode, then decode the resulting query string.
function roundTrip(state: ShareableState) {
  return decodeState(encodeState(state, DEFAULT_MODEL))
}

describe('encodeState / decodeState round-trip', () => {
  it('restores a peak analysis with a polygon', () => {
    const out = roundTrip(base)
    expect(out).not.toBeNull()
    expect(out!.destinationTypes).toEqual(['peak'])
    expect(out!.selection).toEqual(DAYS)
    // The default ranking writes no `sort`, and the panel reads an absent one
    // as the default.
    expect(out!.sortBy).toBeUndefined()
    expect(out!.limit).toBe(10)
    // Polygon ring is rebuilt closed with the same vertices.
    const ring = out!.areas![0].coordinates[0]
    expect(ring).toHaveLength(4)
    expect(ring[0]).toEqual(ring[ring.length - 1])
  })

  // Record 0355: every area, in the order it was drawn, joined by `_`.
  it('restores several areas in order', () => {
    const second: GeoPolygon = {
      type: 'Polygon',
      coordinates: [[[-120.5, 47.1], [-120.2, 47.1], [-120.2, 47.4], [-120.5, 47.1]]],
    }
    const qs = encodeState({ ...base, areas: [polygon, second] }, DEFAULT_MODEL)
    expect(new URLSearchParams(qs).get('poly')).toContain('_')
    const out = decodeState(qs)
    expect(out!.areas).toHaveLength(2)
    expect(out!.areas![1].coordinates[0][0]).toEqual([-120.5, 47.1])
  })

  // One area a link garbled is said as a lost ring, and the others open.
  it('keeps the areas it can read beside one it cannot', () => {
    const qs = encodeState(base, DEFAULT_MODEL)
    const poly = new URLSearchParams(qs).get('poly')!
    const out = decodeLink(`type=peak&poly=${poly}_notcoords`, LIMITS)
    expect(out.state?.areas).toHaveLength(1)
    expect(out.dropped).toEqual(['ring'])
  })

  // Each area's name rides beside its ring (record 0384), readable, an
  // unnamed one an empty field, and a link that names none writes no field.
  it("restores the areas' names beside their rings", () => {
    const second: GeoPolygon = {
      type: 'Polygon',
      coordinates: [[[-120.5, 47.1], [-120.2, 47.1], [-120.2, 47.4], [-120.5, 47.1]]],
    }
    const qs = encodeState({ ...base, areas: [polygon, second], areaNames: ['', 'Snoqualmie Ridge, north'] }, DEFAULT_MODEL)
    expect(qs).toContain('polyname=,Snoqualmie+Ridge%2C+north')
    expect(decodeState(qs)!.areaNames).toEqual(['', 'Snoqualmie Ridge, north'])
    expect(encodeState({ ...base, areas: [polygon, second], areaNames: ['', ' '] }, DEFAULT_MODEL)).not.toContain('polyname')
    expect(decodeState(encodeState({ ...base, areas: [polygon] }, DEFAULT_MODEL))!.areaNames).toBeUndefined()
  })

  // A ring the link garbled takes its name with it, so no name lands on
  // another area.
  it("drops a lost ring's name with it", () => {
    const qs = encodeState(base, DEFAULT_MODEL)
    const poly = new URLSearchParams(qs).get('poly')!
    const out = decodeLink(`type=peak&polyname=Gone,Kept&poly=notcoords_${poly}`, LIMITS)
    expect(out.state?.areas).toHaveLength(1)
    expect(out.state?.areaNames).toEqual(['Kept'])
    expect(decodeLink(`type=peak&polyname=Gone,&poly=notcoords_${poly}`, LIMITS).state?.areaNames).toBeUndefined()
  })

  it('restores crags beside the other types', () => {
    const out = roundTrip({ ...base, destinationTypes: ['peak', 'crag'] })
    expect(out!.destinationTypes).toEqual(['peak', 'crag'])
    expect(decodeState('type=crag')?.destinationTypes).toEqual(['crag'])
  })

  it('restores a non-default sort and limit', () => {
    const out = roundTrip({ ...base, sortBy: 'wind_avg_mph', limit: 25 })
    expect(out!.sortBy).toBe('wind_avg_mph')
    expect(out!.limit).toBe(25)
  })

  // The band that chose what was fetched left the panel in #341, so a link
  // written before that carries two keys nothing reads. It must parse as an
  // ordinary link, and must not set the elevation bound of #1095, whose keys
  // are its own.
  it('ignores the retired elevation band parameters', () => {
    const params = new URLSearchParams(encodeState(base, DEFAULT_MODEL))
    params.set('minel', '8000')
    params.set('maxel', '12000')
    const out = decodeState(params.toString())
    expect(out).not.toBeNull()
    expect(out!.constraints).toBeUndefined()
    expect(out!.destinationTypes).toEqual(base.destinationTypes)
  })

  // The cloud deck replaced the cloud base and cloud cover (#670), so a link
  // written before carries bound keys, aggregate params and a sort nothing
  // reads. It parses as an ordinary link and bounds nothing.
  it('ignores the retired cloud base and cloud cover parameters', () => {
    const params = new URLSearchParams(encodeState(base, DEFAULT_MODEL))
    params.set('mincloudbase', '3000')
    params.set('maxcloudbase', '15000')
    params.set('mincloudcover', '5')
    params.set('maxcloudcover', '60')
    params.set('cloud_base', 'max')
    params.set('cloud_cover', 'min')
    const out = decodeState(params.toString())
    expect(out).not.toBeNull()
    // No bound the link names survives, so the decoded state sets none.
    expect(out!.constraints).toBeUndefined()
    expect(Object.keys(out!.rowKeys ?? {})).not.toContain('cloud_base')
    expect(Object.keys(out!.rowKeys ?? {})).not.toContain('cloud_cover')
    expect(out!.destinationTypes).toEqual(base.destinationTypes)
    expect(decodeState('type=peak&sort=cloud_cover_avg_pct')?.sortBy).toBeUndefined()
  })

  // Read off RANKING_KEYS rather than a list here, so a new ranking key cannot
  // be offered in the picker and refused by the address bar.
  it('restores every sortable metric', () => {
    for (const key of RANKING_KEYS) {
      expect(roundTrip({ ...base, sortBy: key })!.sortBy ?? DEFAULT_SORT, key).toBe(key)
    }
  })

  it('round-trips the sort direction', () => {
    const out = roundTrip({ ...base, sortBy: 'temp_avg_f', sortDesc: true })
    expect(out!.sortBy).toBe('temp_avg_f')
    expect(out!.sortDesc).toBe(true)
    // Ascending is the default and stays out of the URL entirely.
    expect(encodeState(base, DEFAULT_MODEL)).not.toContain('desc')
    expect(roundTrip(base)!.sortDesc).toBeUndefined()
  })

  it('round-trips the wildfire overlay toggle', () => {
    const out = roundTrip({ ...base, showWildfires: true })
    expect(out!.showWildfires).toBe(true)
    // Off is the default and stays out of the URL entirely.
    expect(encodeState(base, DEFAULT_MODEL)).not.toContain('wildfires')
    expect(roundTrip(base)!.showWildfires).toBeUndefined()
  })

  it('round-trips the radar, smoke, snow and grid overlays independently', () => {
    // Five layers, five params, and none of them implies another: a link
    // sharing a smoke picture must not switch radar on as a side effect.
    const both = roundTrip({ ...base, showRadar: true, showSmoke: true })
    expect(both!.showRadar).toBe(true)
    expect(both!.showSmoke).toBe(true)
    const radarOnly = roundTrip({ ...base, showRadar: true })
    expect(radarOnly!.showRadar).toBe(true)
    expect(radarOnly!.showSmoke).toBeUndefined()
    expect(radarOnly!.showGrid).toBeUndefined()
    const gridOnly = roundTrip({ ...base, showGrid: true })
    expect(gridOnly!.showGrid).toBe(true)
    expect(gridOnly!.showRadar).toBeUndefined()
    const snowOnly = roundTrip({ ...base, showSnow: true })
    expect(snowOnly!.showSnow).toBe(true)
    expect(snowOnly!.showRadar).toBeUndefined()
    expect(snowOnly!.showSmoke).toBeUndefined()
    const closuresOnly = roundTrip({ ...base, showTrailClosures: true })
    expect(closuresOnly!.showTrailClosures).toBe(true)
    expect(closuresOnly!.showAreaClosures).toBeUndefined()
    // Off is the default for all seven and stays out of the URL entirely.
    const clean = encodeState(base, DEFAULT_MODEL)
    expect(clean).not.toContain('closed')
    expect(clean).not.toContain('radar')
    expect(clean).not.toContain('smoke')
    expect(clean).not.toContain('snow')
    expect(clean).not.toContain('grid')
  })

  // The terrain and imagery layers and the 3D switch (#799): four flags, each
  // written as `1` while on, none implying another, and off for all four
  // leaves the link as it was before they existed.
  it('round-trips the terrain, imagery and 3D switches independently', () => {
    const fields = ['showContours', 'showRelief', 'showSatellite', 'showTerrain'] as const
    for (const field of fields) {
      const out = roundTrip({ ...base, [field]: true })
      expect(out![field]).toBe(true)
      for (const other of fields) if (other !== field) expect(out![other]).toBeUndefined()
    }
    const clean = encodeState(base, DEFAULT_MODEL)
    for (const key of ['topo', 'relief', 'satellite', 'terrain']) {
      expect(new URLSearchParams(clean).get(key)).toBeNull()
    }
  })

  // The fire detections (#799): one flag, written as `1` while on.
  it('round-trips the fire activity switch', () => {
    const out = roundTrip({ ...base, showFireActivity: true })
    expect(out!.showFireActivity).toBe(true)
    expect(new URLSearchParams(encodeState(base, DEFAULT_MODEL)).get('fireactivity')).toBeNull()
    expect(decodeState('?wildfires=1')).toEqual({ showWildfires: true })
  })

  // The slope angle shading (#799): one flag, written as `1` while on, beside
  // the relief's and implying nothing about it.
  it('round-trips the slope angle switch', () => {
    const out = roundTrip({ ...base, showSlope: true })
    expect(out!.showSlope).toBe(true)
    expect(out!.showRelief).toBeUndefined()
    expect(encodeState({ ...pristine, showSlope: true }, DEFAULT_MODEL)).toContain('slope=1')
    expect(new URLSearchParams(encodeState(base, DEFAULT_MODEL)).get('slope')).toBeNull()
    expect(decodeState('?slope=1')).toEqual({ showSlope: true })
    expect(decodeState('?slope=true')).toBeNull()
  })

  it('opens a link written before the terrain layers with all four off', () => {
    const out = decodeState('?wildfires=1&radar=1&snowdepth=1')
    expect(out).toEqual({ showWildfires: true, showRadar: true, showSnow: true })
  })

  it('carries the grid style in the same param as the toggle', () => {
    // One control, one param. Two would let a link say the layer is off while
    // still carrying a style for it, which is a state the panel cannot be in.
    expect(encodeState({ ...base, showGrid: true, gridStyle: 'smooth' }, DEFAULT_MODEL)).toContain(
      'grid=smooth',
    )
    expect(roundTrip({ ...base, showGrid: true, gridStyle: 'smooth' })!.gridStyle).toBe('smooth')
    expect(roundTrip({ ...base, showGrid: true, gridStyle: 'blocks' })!.gridStyle).toBe('blocks')
    // A style with the layer off writes nothing at all: there is no drawing to
    // describe, and a link should not reopen with a picker set for a layer the
    // reader has to switch on first.
    expect(encodeState({ ...base, gridStyle: 'smooth' }, DEFAULT_MODEL)).not.toContain('grid')
  })

  it('names the style in the param, and accepts nothing else', () => {
    expect(decodeState('?grid=blocks')).toEqual({ showGrid: true, gridStyle: 'blocks' })
    // An unrecognised value is no grid at all rather than a silent default: the
    // param carries the whole of the control's state, so a value it cannot read
    // is a link it cannot honour.
    expect(decodeState('?grid=fancy')).toBeNull()
    expect(decodeState('?grid=1')).toBeNull()
  })

  it('carries the coverage position only while the layer is on and the value moved', () => {
    // The slider's committed BAR POSITION as a percent — the kilometres
    // derive from the model's pitch, so the position is the only spelling a
    // link can carry that means the same thing under any model. The default
    // writes nothing — a link stays as short as what it changed — and a
    // layer that is off has no coverage to describe, same rule as the style
    // above.
    expect(
      encodeState({ ...base, showGrid: true, gridReachFrac: 0.75 }, DEFAULT_MODEL),
    ).toContain('reach=75')
    expect(encodeState({ ...base, showGrid: true }, DEFAULT_MODEL)).not.toContain('reach')
    expect(encodeState({ ...base, gridReachFrac: 0.75 }, DEFAULT_MODEL)).not.toContain('reach')
    expect(roundTrip({ ...base, showGrid: true, gridReachFrac: 0.75 })!.gridReachFrac).toBe(0.75)
    // Zero is a legal committed position — the bar's left end — and must
    // survive the trip rather than reading as an absent param.
    expect(roundTrip({ ...base, showGrid: true, gridReachFrac: 0 })!.gridReachFrac).toBe(0)
  })

  it('clamps a hand-edited position to the bar, and drops one it cannot read', () => {
    // The param is hand-editable, and a position outside the bar would draw
    // a control that cannot show the value it is applying.
    expect(decodeState('?grid=blocks&reach=999')!.gridReachFrac).toBe(1)
    expect(decodeState('?grid=blocks&reach=-3')!.gridReachFrac).toBe(0)
    expect(decodeState('?grid=blocks&reach=junk')!.gridReachFrac).toBeUndefined()
    // A position with the layer off is a state the popover cannot be in.
    expect(decodeState('?reach=50')).toBeNull()
  })

  it('gives an overlay-only session a URL of its own', () => {
    // The overlays are the one kind of state with no analysis behind it, so a
    // pristine session that has only switched a layer on still deserves a link.
    expect(encodeState({ ...pristine, showSmoke: true }, DEFAULT_MODEL)).toContain('smoke=1')
    expect(encodeState({ ...pristine, showRadar: true }, DEFAULT_MODEL)).toContain('radar=1')
    expect(encodeState({ ...pristine, showSnow: true }, DEFAULT_MODEL)).toContain('snowdepth=1')
    expect(encodeState({ ...pristine, showAreaClosures: true }, DEFAULT_MODEL)).toContain('closedareas=1')
    expect(encodeState({ ...pristine, showTrailClosures: true }, DEFAULT_MODEL)).toContain('closedtrails=1')
    expect(encodeState({ ...pristine, showContours: true }, DEFAULT_MODEL)).toContain('topo=1')
    expect(encodeState({ ...pristine, showRelief: true }, DEFAULT_MODEL)).toContain('relief=1')
    expect(encodeState({ ...pristine, showSatellite: true }, DEFAULT_MODEL)).toContain('satellite=1')
    expect(encodeState({ ...pristine, showTerrain: true }, DEFAULT_MODEL)).toContain('terrain=1')
    expect(encodeState({ ...pristine, showFireActivity: true }, DEFAULT_MODEL)).toContain('fireactivity=1')
    // The grid needs an analysis before it draws anything, so a grid-only link
    // reopens on an empty map with the layer armed — which is still the state
    // that was shared, and dropping it would lose the one thing it said.
    expect(encodeState({ ...pristine, showGrid: true }, DEFAULT_MODEL)).toContain('grid=blocks')
  })

  it('keeps every overlay param hand-editable', () => {
    // Same convention as `wildfires`: a flag anyone can flip in the address bar,
    // never an opaque blob (#210).
    expect(decodeState('?radar=1&smoke=1&snowdepth=1&grid=smooth')).toEqual({
      showRadar: true,
      showSmoke: true,
      showSnow: true,
      showGrid: true,
      gridStyle: 'smooth',
    })
    expect(decodeState('?radar=0&smoke=yes&snowdepth=true&grid=on')).toBeNull()
    expect(decodeState('?closedareas=1&closedtrails=1')).toEqual({
      showAreaClosures: true,
      showTrailClosures: true,
    })
    expect(decodeState('?closedareas=true&closedtrails=0')).toBeNull()
    expect(decodeState('?topo=1&relief=1&satellite=1&terrain=1')).toEqual({
      showContours: true,
      showRelief: true,
      showSatellite: true,
      showTerrain: true,
    })
    expect(decodeState('?topo=true&relief=0&satellite=yes&terrain=on')).toBeNull()
    expect(decodeState('?fireactivity=1')).toEqual({ showFireActivity: true })
    expect(decodeState('?fireactivity=true')).toBeNull()
  })

  it('restores a CSV-only analysis without a polygon', () => {
    const csv = '46.8529,-121.7604\n46.2024,-121.4909'
    const out = roundTrip({
      ...base,
      areas: [],
      customCsv: csv,
    })
    expect(out!.customCsv).toBe(csv)
    expect(out!.areas).toBeUndefined()
  })

  it('restores a CSV alongside a polygon — the union analysis', () => {
    const csv = '46.8529,-121.7604,Mount Rainier'
    const out = roundTrip({ ...base, customCsv: csv })
    expect(out!.customCsv).toBe(csv)
    expect(out!.destinationTypes).toEqual(['peak'])
    expect(out!.areas![0].coordinates[0]).toHaveLength(4)
  })

  it('round-trips a large multi-line custom CSV through compression', () => {
    // Comments, commas inside names, unicode, and 100 rows — the fields that must
    // survive the compress → percent-encode → decode chain intact.
    const csv =
      '# The Bulger List — Washington peaks (commas, 14,406 ft, unicode —)\n' +
      Array.from(
        { length: 100 },
        (_, i) => `4${i % 9}.${i}00000, -12${i % 3}.${i}00000, ${i + 1}. Peak #${i + 1} (${i}00 ft)`,
      ).join('\n')
    const out = roundTrip({ ...base, areas: [], customCsv: csv })
    expect(out!.customCsv).toBe(csv)
  })

  it('writes the CSV compressed under `customz`, well below its raw length', () => {
    const csv = Array.from({ length: 100 }, (_, i) => `47.${i}, -121.${i}, Peak ${i}`).join('\n')
    const qs = encodeState({ ...base, areas: [], customCsv: csv }, DEFAULT_MODEL)
    const params = new URLSearchParams(qs)
    const customz = params.get('customz')!
    expect(customz).toBeTruthy()
    expect(customz.length).toBeLessThan(csv.length * 0.6)
  })
})

// The ranking opens on the FIRST row of the Metrics table, so the selected
// radio is the one a reader's eye lands on rather than one four rows down
// (TJ, 2026-09-14). The table is alphabetical, so this is derived rather than
// asserted as a literal: reordering the rows moves the default with them, or
// fails here instead of leaving the selection stranded mid-table.
describe('the default ranking', () => {
  it('opens on the first row of the Metrics table', () => {
    expect(DEFAULT_SORT).toBe(DEFAULT_FAMILY_KEY[RANKED_FAMILIES[0]])
  })

  it('is one of the keys the URL accepts', () => {
    expect(RANKING_KEYS).toContain(DEFAULT_SORT)
  })
})

describe('encodeState gate — what triggers a URL update', () => {
  it('returns "" for a pristine session (nothing the user set)', () => {
    expect(encodeState(pristine, DEFAULT_MODEL)).toBe('')
  })

  // The gate got simpler with the calendar rather than harder. The old window
  // was two timestamps pre-filled to "now", so a filled window could not be read
  // as intent — treating it as one would have written dates into the address bar
  // before the user did anything. A day, by contrast, is only ever there because
  // someone clicked it.
  it('syncs for a day selection alone — clicking a day is intent', () => {
    expect(encodeState({ ...pristine, selection: DAYS }, DEFAULT_MODEL)).not.toBe('')
    expect(
      encodeState({
        ...pristine,
        selection: { kind: 'days', startDate: '2026-07-04', endDate: '2026-07-04' },
      }, DEFAULT_MODEL),
    ).not.toBe('')
  })

  it('syncs when a non-default sort, direction, limit, or type is chosen', () => {
    expect(encodeState({ ...pristine, sortBy: 'wind_avg_mph' }, DEFAULT_MODEL)).not.toBe('')
    expect(encodeState({ ...pristine, sortDesc: true }, DEFAULT_MODEL)).not.toBe('')
    expect(encodeState({ ...pristine, limit: 25 }, DEFAULT_MODEL)).not.toBe('')
    expect(encodeState({ ...pristine, destinationTypes: ['trailhead'] }, DEFAULT_MODEL)).not.toBe('')
  })

  it('syncs on a CSV alone — no polygon or selection required', () => {
    const qs = encodeState({ ...pristine, customCsv: '46.8529,-121.7604' }, DEFAULT_MODEL)
    expect(qs).not.toBe('')
    expect(new URLSearchParams(qs).get('customz')).toBeTruthy()
  })

  it('syncs when the wildfire overlay is enabled', () => {
    expect(encodeState({ ...pristine, showWildfires: true }, DEFAULT_MODEL)).not.toBe('')
    expect(new URLSearchParams(encodeState({ ...pristine, showWildfires: true }, DEFAULT_MODEL)).get('wildfires')).toBe(
      '1',
    )
  })
})

describe('encodeState', () => {

  it('omits every forecast bound when unset', () => {
    // Read off the codec table, so a bound added there is covered on arrival:
    // two ends on each of the eight families and on the score.
    const bounds = URL_PARAMS.map((r) => r.key).filter((k) => /^(min|max)/.test(k))
    expect(bounds).toHaveLength(20)
    const params = new URLSearchParams(encodeState(base, DEFAULT_MODEL))
    for (const k of bounds) expect(params.has(k), k).toBe(false)
  })

  it('round-trips every forecast bound, readably', () => {
    const constraints = {
      minPrecipTotalIn: 0.05,
      maxPrecipTotalIn: 0.1,
      minTempF: 20,
      maxTempF: 80,
      minWindMph: 1,
      maxWindMph: 20,
      minFreezeFt: 6000,
      maxFreezeFt: 12000,
      minSnowfallTotalIn: 2,
      maxSnowfallTotalIn: 60,
      minSnowDepthIn: 12,
      maxSnowDepthIn: 120,
      minAqi: 10,
      maxAqi: 100,
      minCloudDeckFt: 5000,
      maxCloudDeckFt: 14000,
      minScore: 60,
      maxScore: 95,
      minElevationFt: 5000,
      maxElevationFt: 11000,
    }
    const qs = encodeState({ ...base, constraints }, DEFAULT_MODEL)
    // Plain numbers under names you can guess, which is the whole convention:
    // a bound should be as editable in the address bar as it is in the panel.
    expect(new URLSearchParams(qs).get('maxaqi')).toBe('100')
    expect(new URLSearchParams(qs).get('minfreeze')).toBe('6000')
    expect(new URLSearchParams(qs).get('maxprecip')).toBe('0.1')
    expect(new URLSearchParams(qs).get('minsnowfall')).toBe('2')
    expect(new URLSearchParams(qs).get('minsnow')).toBe('12')
    // The score's two (PR 1048).
    expect(new URLSearchParams(qs).get('minscore')).toBe('60')
    expect(new URLSearchParams(qs).get('maxscore')).toBe('95')
    // The elevation's two (#1095).
    expect(new URLSearchParams(qs).get('minelevation')).toBe('5000')
    expect(new URLSearchParams(qs).get('maxelevation')).toBe('11000')
    expect(new URLSearchParams(qs).get('minclouddeck')).toBe('5000')
    expect(new URLSearchParams(qs).get('maxclouddeck')).toBe('14000')
    expect(decodeState(`?${qs}`)?.constraints).toEqual(constraints)
  })

  // Snowfall's row has a dropdown like precipitation's (#678), so a choice
  // off its default rides the link under the family's own name, which is
  // not the snow depth overlay's `snowdepth`.
  it('writes the snowfall row\'s aggregate under its own name', () => {
    const rowKeys = { ...DEFAULT_FAMILY_KEY, snowfall: 'snowfall_max_in_hr' as const }
    const qs = encodeState({ ...base, sortBy: 'precip_total_in', rowKeys }, DEFAULT_MODEL)
    expect(new URLSearchParams(qs).get('snowfall')).toBe('max')
    expect(new URLSearchParams(qs).get('snowdepth')).toBeNull()
    expect(decodeState(`?${qs}`)?.rowKeys?.snowfall).toBe('snowfall_max_in_hr')
  })

  // The cloud deck's aggregate rides `clouddeck`, spelled like its bounds
  // `minclouddeck` and `maxclouddeck` (#864). The family keeps its name.
  it('writes the cloud deck row\'s aggregate with no underscore', () => {
    const rowKeys = { ...DEFAULT_FAMILY_KEY, cloud_deck: 'cloud_deck_max_ft' as const }
    const qs = encodeState({ ...base, sortBy: 'precip_total_in', rowKeys }, DEFAULT_MODEL)
    expect(new URLSearchParams(qs).get('clouddeck')).toBe('max')
    expect(qs).not.toContain('cloud_deck')
    expect(decodeState(`?${qs}`)?.rowKeys?.cloud_deck).toBe('cloud_deck_max_ft')
  })

  it('leaves a bound out of the decode when the link carries none', () => {
    // Undefined rather than an all-null object, so App keeps its own state
    // instead of being handed a value that says the same thing.
    expect(decodeState('?sort=precip_total_in')?.constraints).toBeUndefined()
  })

  it('earns a URL for a state whose only change is a bound', () => {
    // A filtered view is a shareable view, exactly as an elevation band is.
    expect(
      encodeState({ ...pristine, constraints: { ...NO_CONSTRAINTS, maxAqi: 100 } }, DEFAULT_MODEL),
    ).not.toBe('')
  })

  it('drops a bound that is not a number rather than taking NaN', () => {
    expect(decodeState('?maxaqi=smoky')?.constraints).toBeUndefined()
  })

  it('persists the CSV even when a polygon is present — inputs are additive', () => {
    const params = new URLSearchParams(encodeState({ ...base, customCsv: '46.8,-121.7' }, DEFAULT_MODEL))
    expect(params.get('customz')).toBeTruthy()
    expect(params.get('poly')).toBeTruthy()
    expect(params.get('type')).toBe('peak')
  })

  it('rounds polygon coordinates to ~5 decimals', () => {
    const qs = encodeState({
      ...base,
      areas: [{
        type: 'Polygon',
        coordinates: [
          [
            [-121.760419999, 46.852891234],
            [-121.49094, 46.20241],
            [-121.11391, 48.11223],
            [-121.760419999, 46.852891234],
          ],
        ],
      }],
    }, DEFAULT_MODEL)
    const poly = new URLSearchParams(qs).get('poly')!
    expect(poly.startsWith('-121.76042,46.85289')).toBe(true)
  })

  it('drops the closing vertex from the encoded polygon', () => {
    const poly = new URLSearchParams(encodeState(base, DEFAULT_MODEL)).get('poly')!
    // 3 unique vertices → 3 encoded pairs, not 4.
    expect(poly.split(';')).toHaveLength(3)
  })
})

describe('pins in the URL', () => {
  const whitney = place({
    label: 'Mount Whitney',
    description: '',
    lat: 36.57849,
    lon: -118.29194,
    elevationFt: 14505,
    osmId: 'node/944865772',
  })
  const coord = place({ label: '36.10000, -118.20000', description: '', kind: 'coordinates', lat: 36.1, lon: -118.2 })

  it('round-trips a peak pin with elevation and osm identity', () => {
    const out = roundTrip({ ...base, pins: [whitney] })
    expect(out?.pins).toEqual([whitney])
  })

  it('round-trips a bare coordinate pin (no elevation, no osmId)', () => {
    const out = roundTrip({ ...base, pins: [coord] })
    expect(out?.pins).toEqual([coord])
    // Absent fields stay absent, not undefined-valued.
    expect(out?.pins?.[0]).not.toHaveProperty('elevationFt')
    expect(out?.pins?.[0]).not.toHaveProperty('osmId')
  })

  it('survives a label containing the delimiters (comma and semicolon)', () => {
    const tricky = { ...coord, label: 'Cabin, mile 3; near creek' }
    const out = roundTrip({ ...base, pins: [tricky] })
    expect(out?.pins).toEqual([tricky])
  })

  it('round-trips multiple pins in order', () => {
    const out = roundTrip({ ...base, pins: [whitney, coord] })
    expect(out?.pins).toEqual([whitney, coord])
  })

  it('a lone pin is worth persisting (encodeState not empty)', () => {
    const qs = encodeState({ ...pristine, pins: [coord] }, DEFAULT_MODEL)
    expect(qs).not.toBe('')
    expect(new URLSearchParams(qs).get('pins')).toBeTruthy()
  })

  it('drops malformed pin entries but keeps the valid ones', () => {
    // A valid pin, then an entry with a non-numeric coordinate.
    const decoded = decodeState('pins=-118.2,36.1,coordinates,,,A;notanum,36.1,,,,B')
    expect(decoded?.pins).toHaveLength(1)
    expect(decoded?.pins?.[0].label).toBe('A')
  })
})

describe('pins encoded once', () => {
  // A link carries no description, so the pin is built without one.
  const tiger = place({
    label: 'East Tiger Mountain',
    description: '',
    lat: 47.48844,
    lon: -121.94734,
    elevationFt: 2995,
    osmId: 'node/349018340',
  })
  const pinned = (pins: ShareableState['pins']): ShareableState => ({
    ...pristine,
    forecastModel: 'gfs_seamless',
    pins,
  })

  // The issue's own example: the label and the OSM id read as themselves.
  it('writes a pin the address bar shows as it is', () => {
    expect(encodeState(pinned([tiger]), 'gfs_seamless')).toBe(
      'model=gfs_seamless&mode=now&pins=-121.94734,47.48844,peak,2995,node/349018340,East+Tiger+Mountain',
    )
  })

  it.each([
    'Cabin, mile 3; near creek',
    'A+B',
    '100% & more = #1',
    'Mont Blanc, Aiguille du Goûter',
    '日本の山',
    "St. Helen's (south)!",
    'a%2Cb%3B',
    '  spaced  ',
  ])('round-trips the label %j', (label) => {
    const pin = { ...tiger, label }
    const qs = encodeState(pinned([pin, tiger]), 'gfs_seamless')
    expect(decodeState(qs)?.pins).toEqual([pin, tiger])
    // And through the parser a browser uses for location.search.
    expect(decodeState(new URL(`https://bluebirdforecast.com/?${qs}`).search)?.pins).toEqual([pin, tiger])
  })

  // An id is held to the shape the app writes (#621), so the delimiters ride
  // in the label here and the id's own escaping is the label's.
  it('round-trips a pin whose id stands beside a label holding the delimiters', () => {
    const pin = { ...tiger, osmId: 'way/123', label: 'way/1,2;3&x=%' }
    expect(decodeState(encodeState(pinned([pin]), 'gfs_seamless'))?.pins).toEqual([pin])
  })

  // A mail or chat client can re-encode the delimiters. Every other param
  // restores from such a link, so the pins must too.
  it('reads a pin list whose delimiters arrive encoded', () => {
    const second = place({ label: 'Cabin', description: '', lat: 47.5, lon: -121.5, osmId: 'way/7' })
    const written = encodeState(pinned([tiger, second]), 'gfs_seamless')
    const reencoded = written.replace(/pins=.*$/, (pins) => pins.replace(/,/g, '%2C').replace(/;/g, '%3B'))
    expect(reencoded).toContain('%2CEast+Tiger+Mountain%3B')
    expect(() => decodeState(reencoded)).not.toThrow()
    expect(decodeState(reencoded)?.pins).toEqual([tiger, second])
  })

  // A label's comma that reached the link unescaped is the label's, never a
  // field of its own: a dropped spot came back named `48.56248` (TJ,
  // 2026-11-04).
  it('keeps a label whole whose comma arrived unescaped', () => {
    const pins = decodeState('pins=-121.23742,48.56248,coordinates,,,48.56248,+-121.23742')?.pins
    expect(pins).toHaveLength(1)
    expect(pins?.[0]).toMatchObject({ lat: 48.56248, lon: -121.23742, kind: 'coordinates', label: '48.56248, -121.23742' })
  })

  // Links from before carried each field encoded twice. They need not restore
  // exactly (decision 1), but they must not throw, and the fallback above
  // still finds the pin at its coordinates.
  it('reads a pin link from before without throwing', () => {
    const old =
      'pins=-121.94734%2C47.48844%2Cpeak%2C2995%2Cnode%252F349018340%2CEast%2520Tiger%2520Mountain'
    expect(() => decodeState(old)).not.toThrow()
    const pins = decodeState(old)?.pins
    expect(pins).toHaveLength(1)
    expect(pins?.[0]).toMatchObject({ lat: 47.48844, lon: -121.94734, kind: 'peak', elevationFt: 2995 })
  })

  it('never throws on a garbled pin list', () => {
    for (const q of ['pins=%2C%3B%2C', 'pins=%E0%A4%A%2C1', 'pins=;;;,,,', 'pins=%2', 'pins=1%2C2%2Cp%2C%2C%2C%E0']) {
      expect(() => decodeState(q)).not.toThrow()
    }
  })

  it('drops a pin with a malformed escape and keeps the rest', () => {
    const out = decodeState('pins=1,2,peak,,,Bad%E0%A4%A;3,4,peak,,,Good')
    expect(out?.pins?.map((p) => p.label)).toEqual(['Good'])
  })
})

// A pin's id becomes the path of the popup's OpenStreetMap link, and its kind
// becomes the row's type, so a link may carry only what the app itself writes
// there (#621). The pin keeps its place either way.
describe('a pin carries only an OSM id and a place kind', () => {
  const pin = (kind: string, osmId: string) =>
    `pins=-121.5,47.5,${escapeQueryText(kind)},,${escapeQueryText(osmId)},Probe`

  it('drops an id carrying a quote mark and markup, and keeps the pin', () => {
    const pins = decodeState(pin('city', 'x"><b>probe</b><i x="'))?.pins
    expect(pins).toHaveLength(1)
    expect(pins?.[0].label).toBe('Probe')
    expect(pins?.[0].osmId).toBeUndefined()
  })

  it.each(['node/349018340', 'way/7', 'relation/1234'])('keeps the id %s', (osmId) => {
    expect(decodeState(pin('city', osmId))?.pins?.[0].osmId).toBe(osmId)
  })

  it.each(['node/12a', 'area/7', 'node/', '/node/7', 'node/7/x'])('drops the id %j', (osmId) => {
    expect(decodeState(pin('city', osmId))?.pins?.[0].osmId).toBeUndefined()
  })

  it.each(['peak', 'mountain pass', 'coordinates', ''])('keeps the kind %j', (kind) => {
    expect(decodeState(pin(kind, ''))?.pins?.[0].kind).toBe(kind)
  })

  it('reads a kind carrying markup as no kind', () => {
    expect(decodeState(pin('city"><b>probe</b>', ''))?.pins?.[0].kind).toBe('')
  })
})

// MapLibre refuses a latitude past a pole by throwing, and the throw lands in
// the map's load handler, so one such vertex left the map with no markers, no
// drawing and no overlays (#622). The same bounds `view` and `removed` hold.
describe('a link coordinate off the globe', () => {
  it('drops a ring with a vertex past a pole', () => {
    expect(decodeState('type=peak&poly=0,100;1,100;1,101')?.areas).toBeUndefined()
  })

  it('drops a ring with a vertex past the antimeridian', () => {
    expect(decodeState('type=peak&poly=-181,46.8;-121.4,46.2;-121.1,48.1')?.areas).toBeUndefined()
  })

  it('keeps a ring that reaches the poles and the antimeridian exactly', () => {
    expect(decodeState('poly=-180,-90;180,90;0,0')?.areas).toBeDefined()
  })

  it('drops a pin past a pole or the antimeridian and keeps the rest', () => {
    const out = decodeState('pins=0,100,peak,,,North;200,10,peak,,,East;-121.5,47.5,peak,,,Kept')
    expect(out?.pins?.map((p) => p.label)).toEqual(['Kept'])
  })
})

describe('sort and limit at their defaults', () => {
  it('writes neither key at the default ranking and results cap', () => {
    const params = new URLSearchParams(encodeState({ ...base, limit: DEFAULT_LIMIT }, DEFAULT_MODEL))
    expect(params.has('sort')).toBe(false)
    expect(params.has('limit')).toBe(false)
  })

  it('writes each key once it is off its default', () => {
    const sorted = new URLSearchParams(
      encodeState({ ...base, sortBy: 'wind_avg_mph', limit: DEFAULT_LIMIT }, DEFAULT_MODEL),
    )
    expect(sorted.get('sort')).toBe('wind_avg_mph')
    expect(sorted.has('limit')).toBe(false)
    const capped = new URLSearchParams(encodeState({ ...base, limit: 50 }, DEFAULT_MODEL))
    expect(capped.has('sort')).toBe(false)
    expect(capped.get('limit')).toBe('50')
  })

  it('reads an absent key as no answer, which the panel fills with the default', () => {
    const out = decodeState(encodeState({ ...base, limit: DEFAULT_LIMIT }, DEFAULT_MODEL))
    expect(out).not.toBeNull()
    expect(out!.sortBy).toBeUndefined()
    expect(out!.limit).toBeUndefined()
  })

  // With no `sort`, the default ranking is the active one, so its own
  // family's param cannot move the active row off it.
  it('holds the default ranking\'s row when a link carries no sort', () => {
    expect(decodeState('aqi=max&wind=max')!.rowKeys).toEqual({
      ...DEFAULT_FAMILY_KEY,
      wind: 'wind_max_mph',
    })
  })
})

describe('the query text', () => {
  it('leaves the readable delimiters as they are', () => {
    const qs = encodeState(
      {
        ...base,
        destinationTypes: ['peak', 'lake'],
        selection: { ...DAYS, hours: { start: '06:00', end: '18:30' } },
      },
      DEFAULT_MODEL,
    )
    expect(qs).toContain('type=peak,lake')
    expect(qs).toContain('h1=06:00&h2=18:30')
    expect(qs).toContain('poly=-121.76041,46.85289;-121.49094,46.20241;-121.11391,48.11223')
    expect(qs).not.toMatch(/%2C|%3B|%3A|%2F/i)
  })

  it.each([
    ['a b', 'a+b'],
    ['a+b', 'a%2Bb'],
    ['a&b=c#d%e', 'a%26b%3Dc%23d%25e'],
    [',;:/', ',;:/'],
    ["it's (x)!*", 'it%27s+%28x%29%21%2A'],
    ['é', '%C3%A9'],
    ['-._~', '-._~'],
  ])('escapes %j as %j and reads it back', (text, escaped) => {
    expect(escapeQueryText(text)).toBe(escaped)
    expect(unescapeQueryText(escaped)).toBe(text)
    expect(new URLSearchParams(`k=${escaped}`).get('k')).toBe(text)
  })

  it('writes half a surrogate pair as U+FFFD rather than throwing', () => {
    expect(escapeQueryText('a\uD800b')).toBe('a%EF%BF%BDb')
  })

  it('answers null for a malformed escape rather than throwing', () => {
    expect(unescapeQueryText('%E0%A4%A')).toBeNull()
  })

  // The WHATWG URL parser is what a browser runs on replaceState. If it
  // rewrote the query, the address bar would never match the written link and
  // every render would queue another write.
  it('is kept as written by the URL parser, so the address bar reads current', () => {
    const qs = encodeState(
      {
        ...base,
        destinationTypes: ['peak', 'lake'],
        customCsv: Array.from({ length: 100 }, (_, i) => `47.${i}, -121.${i}, Peak ${i}`).join('\n'),
        pins: [place({ label: "O'Neil, Peak; 100% (east)", osmId: 'node/1' })],
      },
      DEFAULT_MODEL,
    )
    const search = new URL(`https://bluebirdforecast.com/?${qs}`).search
    expect(search).toBe(`?${qs}`)
    expect(urlNeedsSync(qs, '/', search)).toBe(false)
  })
})

describe('the compressed list', () => {
  const csv = Array.from({ length: 100 }, (_, i) => `4${i % 9}.${i}1234, -12${i % 3}.${i}5678, Peak ${i}`).join('\n')

  it('writes lz-string\'s own output, + included, and reads it back', () => {
    const qs = encodeState({ ...base, areas: [], customCsv: csv }, DEFAULT_MODEL)
    const written = qs.split('&').find((part) => part.startsWith('customz='))!.slice('customz='.length)
    expect(written).toBe(compressToEncodedURIComponent(csv))
    // This list's compression carries a `+`, so the test is not vacuous.
    expect(written).toContain('+')
    expect(decodeState(qs)!.customCsv).toBe(csv)
    expect(decodeState(new URL(`https://bluebirdforecast.com/?${qs}`).search)!.customCsv).toBe(csv)
  })

  it('reads a list written with its + escaped', () => {
    const escaped = compressToEncodedURIComponent(csv).replace(/\+/g, '%2B')
    expect(decodeState(`customz=${escaped}`)!.customCsv).toBe(csv)
  })
})

// lz-string inflates with no output limit, and a run of one character is the
// input it inflates most: a few thousand codes become tens of millions of
// characters, every row of which became a pending marker (#622). So the value
// is bounded on the way in, then the text it inflated to, then its rows.
describe('the compressed list is bounded', () => {
  const customz = (text: string) => `customz=${compressToEncodedURIComponent(text)}`
  const rows = (n: number) => Array.from({ length: n }, (_, i) => `47.${i},-121.${i},Peak ${i}`).join('\n')

  it('drops a value longer than a link can carry', () => {
    // Digits that do not repeat, so the value is long without being large.
    let seed = 7
    const digits = () => String((seed = (seed * 48271) % 2147483647)).padStart(10, '0')
    const text = Array.from({ length: 900 }, () => `4${digits()},-12${digits()},${digits()}`).join('\n')
    const value = customz(text)
    expect(value.length).toBeGreaterThan(MAX_CUSTOMZ_CHARS + 'customz='.length)
    expect(decodeState(value)?.customCsv).toBeUndefined()
  })

  it('drops a short value that inflates past what the cap of rows could fill', () => {
    // Comment text, so no row bound is involved: only the inflated length.
    const value = customz(`#${'a'.repeat(1_000_000)}`)
    expect(value.length).toBeLessThan(MAX_CUSTOMZ_CHARS)
    expect(decodeState(value, { ...LIMITS, maxDestinations: 3 })?.customCsv).toBeUndefined()
  })

  it('drops a list with more rows than the published candidate cap', () => {
    expect(decodeState(customz(rows(4)), { ...LIMITS, maxDestinations: 3 })?.customCsv).toBeUndefined()
  })

  it('keeps a list at the cap exactly', () => {
    expect(decodeState(customz(rows(3)), { ...LIMITS, maxDestinations: 3 })?.customCsv).toBe(rows(3))
  })
})

describe('decodeState tolerance', () => {
  it('returns null for empty input', () => {
    expect(decodeState('')).toBeNull()
    expect(decodeState('?')).toBeNull()
  })

  it('never throws on garbage and returns null when nothing usable', () => {
    expect(() => decodeState('%%%not a=valid&&&')).not.toThrow()
    expect(decodeState('foo=bar&baz=qux')).toBeNull()
  })

  it('drops an invalid polygon but keeps valid fields', () => {
    const out = decodeState('type=peak&poly=notcoords')
    expect(out!.areas).toBeUndefined()
    expect(out!.destinationTypes).toEqual(['peak'])
  })

  it('drops a polygon with fewer than 3 vertices', () => {
    expect(decodeState('poly=-121.5,46.8;-121.4,46.2')).toBeNull()
  })

  // A link carries the ring without its closing point, which decoding adds
  // back, so `n` pairs make a ring of `n + 1` positions: the count the server
  // caps (#619).
  const polyOf = (pairs: number) =>
    'type=peak&poly=' +
    Array.from({ length: pairs }, (_, i) => `${-121 - i / 1e4},${46 + (i % 2) / 1e4}`).join(';')

  it('drops a ring one point over the cap and keeps the rest of the link', () => {
    const out = decodeState(polyOf(MAX_POLYGON_POINTS))
    expect(out!.areas).toBeUndefined()
    expect(out!.destinationTypes).toEqual(['peak'])
  })

  it('keeps a ring exactly at the cap', () => {
    expect(decodeState(polyOf(MAX_POLYGON_POINTS - 1))!.areas![0].coordinates[0]).toHaveLength(
      MAX_POLYGON_POINTS,
    )
  })

  it('drops a ring over the cap the deployment published', () => {
    expect(decodeState(polyOf(5), { ...LIMITS, maxPolygonPoints: 5 })!.areas).toBeUndefined()
    expect(decodeState(polyOf(4), { ...LIMITS, maxPolygonPoints: 5 })!.areas![0].coordinates[0]).toHaveLength(5)
  })

  it('rejects an unknown destination type but keeps valid neighbors', () => {
    const out = decodeState('type=volcano&limit=50&sort=precip_total_in')
    expect(out!.destinationTypes).toBeUndefined()
    expect(out!.limit).toBe(50)
    expect(out!.sortBy).toBe('precip_total_in')
  })

  it('keeps a limit above any ceiling rather than dropping it (#191)', () => {
    // The ceiling belongs to /api/capabilities, not to this parser. Dropping
    // the value here is what made a shared link open at the default instead of
    // at the maximum; the caller clamps with clampLimit.
    expect(decodeState('limit=9999')!.limit).toBe(9999)
    expect(decodeState('limit=1501')!.limit).toBe(1501)
  })

  it('still drops a limit that is not a whole number of rows', () => {
    expect(decodeState('limit=0')).toBeNull()
    expect(decodeState('limit=-5')).toBeNull()
    expect(decodeState('limit=1.5')).toBeNull()
    expect(decodeState('limit=abc')).toBeNull()
    // A dropped limit must not take its valid neighbors with it.
    expect(decodeState('limit=0&sort=wind_avg_mph')!.limit).toBeUndefined()
  })

  it('restores the aggregate sort keys as themselves', () => {
    // These spent a while folded into their metric's representative key by a
    // legacy map; since #291 every aggregate is rankable again, so an old link
    // now restores as exactly the ranking it named.
    expect(decodeState('sort=precip_max_in_hr')!.sortBy).toBe('precip_max_in_hr')
    expect(decodeState('sort=wind_max_mph')!.sortBy).toBe('wind_max_mph')
    expect(decodeState('sort=temp_min_f')!.sortBy).toBe('temp_min_f')
    expect(decodeState('sort=temp_max_f')!.sortBy).toBe('temp_max_f')
    expect(decodeState('sort=aqi_max')!.sortBy).toBe('aqi_max')
    expect(decodeState('sort=not_a_metric')).toBeNull()
  })

  it('only honors desc=1 for the sort direction', () => {
    expect(decodeState('sort=temp_avg_f&desc=1')!.sortDesc).toBe(true)
    expect(decodeState('sort=temp_avg_f&desc=0')!.sortDesc).toBeUndefined()
  })

  // The aggregate dropdowns (#291): one param per metric family, written only
  // off the default, with the active family riding `sort` instead.
  describe('aggregate row params', () => {
    it('round-trips inactive rows set off their defaults', () => {
      const out = roundTrip({
        ...base,
        sortBy: 'precip_total_in',
        rowKeys: {
          ...DEFAULT_FAMILY_KEY,
          wind: 'wind_max_mph',
          temp: 'temp_min_f',
          cloud_deck: 'cloud_deck_max_ft',
        },
      })
      expect(out!.rowKeys).toEqual({
        precip: 'precip_total_in',
        wind: 'wind_max_mph',
        temp: 'temp_min_f',
        freeze: 'freeze_min_ft',
        snowfall: 'snowfall_total_in',
        snow_depth: 'snow_depth_max_in',
        aqi: 'aqi_avg',
        cloud_deck: 'cloud_deck_max_ft',
      })
      expect(out!.sortBy).toBe('precip_total_in')
    })

    it('writes no family param at its default, and none for the active family', () => {
      const qs = encodeState(
        {
          ...base,
          sortBy: 'wind_max_mph',
          rowKeys: { ...DEFAULT_FAMILY_KEY, wind: 'wind_max_mph' },
        },
        DEFAULT_MODEL,
      )
      const params = new URLSearchParams(qs)
      // The active row's whole key is in `sort`; a second spelling could only
      // disagree with it.
      expect(params.get('sort')).toBe('wind_max_mph')
      expect(params.get('wind')).toBeNull()
      expect(params.get('precip')).toBeNull()
      expect(params.get('temp')).toBeNull()
      expect(params.get('freeze')).toBeNull()
      expect(params.get('aqi')).toBeNull()
    })

    // The fifth family rides the same machinery and needs no reader of its
    // own; what is worth pinning is the param NAME, which is the family key
    // and therefore also a link people hand-edit (#295).
    it('names the freezing-level row param after its family', () => {
      const qs = encodeState(
        {
          ...base,
          sortBy: 'precip_total_in',
          rowKeys: { ...DEFAULT_FAMILY_KEY, freeze: 'freeze_max_ft' },
        },
        DEFAULT_MODEL,
      )
      expect(new URLSearchParams(qs).get('freeze')).toBe('max')
      expect(decodeState('freeze=max')!.rowKeys!.freeze).toBe('freeze_max_ft')
      expect(decodeState('sort=freeze_min_ft')!.sortBy).toBe('freeze_min_ft')
    })

    it('restores the active row from sort alone', () => {
      const out = decodeState('sort=aqi_max')
      expect(out!.rowKeys).toEqual({ ...DEFAULT_FAMILY_KEY, aqi: 'aqi_max' })
    })

    it('lets sort win over its own family param in a hand-edited link', () => {
      const out = decodeState('sort=wind_max_mph&wind=min')
      expect(out!.sortBy).toBe('wind_max_mph')
      expect(out!.rowKeys!.wind).toBe('wind_max_mph')
    })

    it('drops an unknown aggregate token without losing its neighbors', () => {
      const out = decodeState('sort=temp_avg_f&wind=median&aqi=max')
      expect(out!.rowKeys!.wind).toBe('wind_avg_mph')
      expect(out!.rowKeys!.aqi).toBe('aqi_max')
    })

    it('drops a token a family has no key for', () => {
      // Only precipitation carries a total.
      expect(decodeState('aqi=total')).toBeNull()
      expect(decodeState('wind=total')).toBeNull()
      expect(decodeState('temp=total')).toBeNull()
    })
  })

  it('restores the CSV from a legacy type=custom&customz= link', () => {
    const csv = '46.8529,-121.7604,Mount Rainier'
    const qs = encodeState({ ...base, areas: [], customCsv: csv }, DEFAULT_MODEL)
    const customz = new URLSearchParams(qs).get('customz')!
    const out = decodeState(`type=custom&customz=${customz}`)
    expect(out!.customCsv).toBe(csv)
    expect(out!.destinationTypes).toBeUndefined()
  })
})

describe('classifyWindow', () => {
  const now = new Date('2026-07-04T12:00')
  const iso = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  const shift = (days: number) => iso(new Date(now.getTime() + days * 86_400_000))

  it('is ok for a near-future window', () => {
    expect(classifyWindow(shift(1), shift(4), now, LONG)).toBe('ok')
  })

  it('is ok for a recent-past window still within the history horizon', () => {
    expect(classifyWindow(shift(-10), shift(-8), now, LONG)).toBe('ok')
  })

  it('is past when the window ends before the history horizon', () => {
    expect(
      classifyWindow(
        shift(-(ARCHIVE_DAYS + 5)),
        shift(-(ARCHIVE_DAYS + 2)),
        now,
        LONG,
      ),
    ).toBe('past')
  })

  it('is past when the window merely starts before the history horizon', () => {
    // Open-Meteo rejects out-of-range start dates, so a partial overhang fails too.
    expect(classifyWindow(shift(-(ARCHIVE_DAYS + 5)), shift(-10), now, LONG)).toBe(
      'past',
    )
  })

  // The regression this pair exists for: the band offers whole days, so a window
  // ending at 23:59 on the last of them is exactly what the calendar produces.
  // Measuring the horizon as an instant `now + 15 days` refused it — Analyze went
  // dead on the last clickable column — so the bounds are day-granular now.
  it('accepts a window ending at the last minute of the last servable day', () => {
    // Read from the calendar's own far edge rather than computed here, so this
    // pins the two agreeing: whatever the grid offers, the guard must accept.
    expect(classifyWindow(iso(now), `${bandEnd(now, LONG)}T23:59`, now, LONG)).toBe('ok')
  })

  it('refuses a window reaching the day after the last servable one', () => {
    expect(classifyWindow(iso(now), shift(FUTURE_LIMIT_DAYS + 1), now, LONG)).toBe('future')
  })

  it('is future when the window starts beyond the forecast horizon', () => {
    expect(classifyWindow(shift(FUTURE_LIMIT_DAYS + 2), shift(FUTURE_LIMIT_DAYS + 5), now, LONG)).toBe(
      'future',
    )
  })

  it('is future when the window merely ends beyond the forecast horizon', () => {
    // Starts within the horizon but ends past it — Open-Meteo would 400 the
    // request, so this must warn rather than pass as ok.
    expect(classifyWindow(shift(FUTURE_LIMIT_DAYS - 1), shift(FUTURE_LIMIT_DAYS + 5), now, LONG)).toBe(
      'future',
    )
  })

  it('is future for an absurdly long window (start now, end next year)', () => {
    expect(classifyWindow(shift(0), shift(365), now, LONG)).toBe('future')
  })

  it('is ok when the window is incomplete', () => {
    expect(classifyWindow('', '', now, LONG)).toBe('ok')
  })

  it('is order when the end is before the start', () => {
    expect(classifyWindow(shift(3), shift(1), now, LONG)).toBe('order')
  })

  // Equal ends used to be a status of their own, pointing the user at one of the
  // two point-in-time pickers. Under the calendar, equal narrowed hours ARE how
  // you ask for a single hour, so flagging them would refuse the thing the
  // control exists for.
  it('accepts an equal start and end — a single hour is a legitimate window', () => {
    expect(classifyWindow(shift(1), shift(1), now, LONG)).toBe('ok')
  })

  it('still flags an equal window that falls outside the horizon', () => {
    expect(classifyWindow(shift(FUTURE_LIMIT_DAYS + 5), shift(FUTURE_LIMIT_DAYS + 5), now, LONG)).toBe(
      'future',
    )
  })

  // The archive (#123). Both of these windows sit inside the band the calendar
  // draws, and neither is a warning: the archive answers the first, and both
  // endpoints answer the second, split at the boundary.
  it('is ok for a window wholly inside the archive range', () => {
    expect(classifyWindow(shift(-200), shift(-199), now, LONG)).toBe('ok')
  })

  it('is ok for a window that crosses the archive boundary', () => {
    expect(classifyWindow(shift(-70), shift(-40), now, LONG)).toBe('ok')
  })

  it('still flags a window reaching past the archive itself', () => {
    expect(classifyWindow(shift(-(ARCHIVE_DAYS + 5)), shift(-40), now, LONG)).toBe('past')
  })

  it('prefers the order warning over a horizon warning when both apply', () => {
    // End far in the future but before the start — ordering is the actionable
    // problem, so it wins over the "future" classification.
    expect(classifyWindow(shift(FUTURE_LIMIT_DAYS + 10), shift(FUTURE_LIMIT_DAYS + 5), now, LONG)).toBe(
      'order',
    )
  })
})

describe('classifyAqiCoverage', () => {
  const now = new Date('2026-07-04T12:00')
  const iso = (d: Date) => {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  const shift = (days: number) => iso(new Date(now.getTime() + days * 86_400_000))

  it('is full when the window ends inside the AQI horizon', () => {
    expect(classifyAqiCoverage(shift(1), shift(AQI_LIMIT_DAYS - 1), now, AQI_LIMIT_DAYS)).toBe('full')
  })

  it('is partial when only the start of the window is covered', () => {
    expect(classifyAqiCoverage(shift(2), shift(AQI_LIMIT_DAYS + 3), now, AQI_LIMIT_DAYS)).toBe('partial')
  })

  it('is none when the window starts beyond the horizon', () => {
    expect(classifyAqiCoverage(shift(AQI_LIMIT_DAYS + 1), shift(AQI_LIMIT_DAYS + 3), now, AQI_LIMIT_DAYS)).toBe(
      'none',
    )
  })

  // Day-granular for the same reason, and for one more: the backend clamps its own
  // request to min(end.date(), today + aqi_forecast_days), so coverage runs to the
  // end of the horizon day. An instant-based bound called that evening 'partial'
  // while the calendar drew the day as fully covered.
  it('is full through the last minute of the horizon day', () => {
    const h = new Date(now.getTime() + AQI_LIMIT_DAYS * 86_400_000)
    const pad = (n: number) => String(n).padStart(2, '0')
    const day = `${h.getFullYear()}-${pad(h.getMonth() + 1)}-${pad(h.getDate())}`

    expect(classifyAqiCoverage(iso(now), `${day}T23:59`, now, AQI_LIMIT_DAYS)).toBe('full')
    expect(classifyAqiCoverage(iso(now), `${day}T23:59`, now, AQI_LIMIT_DAYS)).not.toBe('partial')
  })

  it('is full for past windows (the AQI archive covers them)', () => {
    expect(classifyAqiCoverage(shift(-10), shift(-8), now, AQI_LIMIT_DAYS)).toBe('full')
  })

  it('is full when the window is incomplete', () => {
    expect(classifyAqiCoverage('', '', now, AQI_LIMIT_DAYS)).toBe('full')
  })

  // The horizon is published (#393). The warning and the calendar's dimming
  // read the same number, so a deployment with a shorter one has to move both.
  it('reads the horizon it is given rather than a compiled one', () => {
    const window: [string, string] = [shift(1), shift(AQI_LIMIT_DAYS - 1)]
    expect(classifyAqiCoverage(...window, now, AQI_LIMIT_DAYS)).toBe('full')
    expect(classifyAqiCoverage(...window, now, AQI_LIMIT_DAYS - 3)).toBe('partial')
  })
})

describe('the Current arm (mode=now)', () => {
  it('encodes mode=now and no days at all', () => {
    const params = new URLSearchParams(encodeState({ ...base, selection: { kind: 'now' } }, DEFAULT_MODEL))
    expect(params.get('mode')).toBe('now')
    // A shared "now" link re-samples at open time, so it must carry no dates.
    expect(params.get('d1')).toBeNull()
    expect(params.get('d2')).toBeNull()
    expect(params.get('h1')).toBeNull()
  })

  it('decodes mode=now', () => {
    expect(decodeState('mode=now')!.selection).toEqual({ kind: 'now' })
  })

  it('ignores unknown mode values', () => {
    expect(decodeState('mode=warp')?.selection).toBeUndefined()
  })

  it('round-trips', () => {
    expect(roundTrip({ ...base, selection: { kind: 'now' } })!.selection).toEqual({ kind: 'now' })
  })
})

describe('a day selection (mode=days)', () => {
  it('spells the mode out even though d1 would imply it', () => {
    const params = new URLSearchParams(encodeState(base, DEFAULT_MODEL))
    expect(params.get('mode')).toBe('days')
    expect(params.get('d1')).toBe('2026-07-04')
    expect(params.get('d2')).toBe('2026-07-07')
  })

  it('omits d2 for a single day, keeping the common link short', () => {
    const params = new URLSearchParams(
      encodeState({
        ...base,
        selection: { kind: 'days', startDate: '2026-07-04', endDate: '2026-07-04' },
      }, DEFAULT_MODEL),
    )
    expect(params.get('d1')).toBe('2026-07-04')
    expect(params.get('d2')).toBeNull()
    expect(decodeState(params.toString())!.selection).toEqual({
      kind: 'days',
      startDate: '2026-07-04',
      endDate: '2026-07-04',
    })
  })

  it('writes the narrowed hours whenever the control is open, defaults included', () => {
    const narrowed: ForecastSelection = {
      ...DAYS,
      hours: { start: '06:00', end: '18:00' },
    }
    const params = new URLSearchParams(encodeState({ ...base, selection: narrowed }, DEFAULT_MODEL))
    expect(params.get('h1')).toBe('06:00')
    expect(params.get('h2')).toBe('18:00')
    expect(roundTrip({ ...base, selection: narrowed })!.selection).toEqual(narrowed)

    // The whole-day pair is the control's state, not only its effect: dropping it
    // would reopen the link with the disclosure closed.
    const wide: ForecastSelection = { ...DAYS, hours: { start: '00:00', end: '23:59' } }
    expect(roundTrip({ ...base, selection: wide })!.selection).toEqual(wide)
  })

  it('round-trips a whole-day range with no hours', () => {
    expect(roundTrip(base)!.selection).toEqual(DAYS)
  })

  it('orders the days however the link carries them', () => {
    expect(decodeState('mode=days&d1=2026-07-07&d2=2026-07-04')!.selection).toEqual(DAYS)
  })

  // The arm survives, the broken day does not: the link reopens on the empty
  // calendar instead of inventing a date or falling back to Current.
  it('drops an impossible day but keeps the Dates arm', () => {
    const pending = { kind: 'days', startDate: null, endDate: null }
    expect(decodeState('mode=days&d1=2026-02-30')?.selection).toEqual(pending)
    expect(decodeState('mode=days&d1=tomorrow')?.selection).toEqual(pending)
  })

  it('reopens a dateless Dates link on the empty calendar, hours kept', () => {
    expect(decodeState('mode=days')?.selection).toEqual({
      kind: 'days',
      startDate: null,
      endDate: null,
    })
    expect(decodeState('mode=days&h1=06:00&h2=18:00')?.selection).toEqual({
      kind: 'days',
      startDate: null,
      endDate: null,
      hours: { start: '06:00', end: '18:00' },
    })
  })

  it('falls back to a single day when d2 is unusable', () => {
    expect(decodeState('mode=days&d1=2026-07-04&d2=nonsense')!.selection).toEqual({
      kind: 'days',
      startDate: '2026-07-04',
      endDate: '2026-07-04',
    })
  })

  // Both or neither: one hour without the other describes no window, and
  // inventing the missing end from a default would invent a span.
  it('needs both hours to narrow, and rejects malformed ones', () => {
    expect(decodeState('mode=days&d1=2026-07-04&h1=06:00')!.selection).toEqual({
      kind: 'days',
      startDate: '2026-07-04',
      endDate: '2026-07-04',
    })
    expect(decodeState('mode=days&d1=2026-07-04&h1=06:00&h2=25:00')!.selection).toEqual({
      kind: 'days',
      startDate: '2026-07-04',
      endDate: '2026-07-04',
    })
  })
})

// Links from before 1.0 need no compatibility (#292, decision 1): the raw
// `custom` list and the pre-calendar `at`, `start` and `end` keys have no
// reader. A link that carries only those keys restores nothing, and never
// throws.
describe('retired keys', () => {
  it.each([
    'custom=46.8529%2C-121.7604',
    'mode=at&at=2026-07-06T15:00',
    'mode=window&start=2026-07-04T00:00&end=2026-07-07T23:59',
    'start=2026-07-04T06:00&end=2026-07-07T18:00',
    'start=yesterday',
    'end=2026-07-07T18:00&custom=raw',
  ])('restores nothing from "%s"', (q) => {
    expect(() => decodeState(q)).not.toThrow()
    expect(decodeState(q)).toBeNull()
  })

  it('infers no selection from a link with no calendar keys', () => {
    expect(decodeState('type=peak&limit=10')?.selection).toBeUndefined()
    expect(decodeState('type=peak&end=teatime')?.selection).toBeUndefined()
  })

  it('restores the rest of a link that carries a retired key beside it', () => {
    const out = decodeState('type=peak&start=2026-07-04T00:00&end=2026-07-07T23:59&custom=raw')
    expect(out).toEqual({ destinationTypes: ['peak'] })
  })

  // An explicit mode still wins: a "now" link that happens to carry stray dates
  // (hand-edited, or a truncated paste) must stay a "now" link.
  it('lets an explicit mode=now override any dates riding along', () => {
    expect(decodeState('mode=now&d1=2026-07-04')!.selection).toEqual({ kind: 'now' })
  })
})

describe('clampLimit', () => {
  it('passes an in-range row count through untouched', () => {
    expect(clampLimit(50, 1500)).toBe(50)
    expect(clampLimit(1500, 1500)).toBe(1500)
  })

  it('lowers a row count to the ceiling instead of discarding it', () => {
    expect(clampLimit(9999, 1500)).toBe(1500)
    expect(clampLimit(1501, 1500)).toBe(1500)
  })

  it('honors a lower ceiling than the compiled fallback', () => {
    // A self-hosted deployment publishing a smaller cap wins over the value
    // baked into the bundle, which is the point of reading it from the API.
    expect(clampLimit(9999, 500)).toBe(500)
  })

  it('raises a nonsensical row count to one row', () => {
    expect(clampLimit(0, 1500)).toBe(1)
    expect(clampLimit(-5, 1500)).toBe(1)
  })
})

describe('several destination types in one link', () => {
  it('round-trips a set, comma-joined and readable', () => {
    const qs = encodeState({ ...base, destinationTypes: ['peak', 'lake'] }, DEFAULT_MODEL)
    expect(qs).toContain('type=peak,lake')
    expect(decodeState(qs)!.destinationTypes).toEqual(['peak', 'lake'])
  })

  it('drops the param entirely when nothing is checked', () => {
    expect(encodeState({ ...base, destinationTypes: [] }, DEFAULT_MODEL)).not.toContain('type=')
  })

  it('keeps the types it recognizes and ignores the rest', () => {
    expect(decodeState('type=peak,volcano,lake')!.destinationTypes).toEqual(['peak', 'lake'])
  })

  it('collapses duplicates, since a set has no repeats', () => {
    expect(decodeState('type=lake,lake,peak')!.destinationTypes).toEqual(['lake', 'peak'])
  })

  it('leaves the field unset when no name is recognized, rather than guessing', () => {
    expect(decodeState('type=custom&limit=50')!.destinationTypes).toBeUndefined()
  })
})

describe('unnamed peaks in a link', () => {
  it('is absent by default, so it never makes a pristine session worth sharing', () => {
    expect(encodeState(pristine, DEFAULT_MODEL)).toBe('')
    expect(encodeState(base, DEFAULT_MODEL)).not.toContain('unnamed=')
  })

  it('round-trips when switched on', () => {
    const qs = encodeState({ ...base, includeUnnamedPeaks: true }, DEFAULT_MODEL)
    expect(qs).toContain('unnamed=1')
    expect(decodeState(qs)!.includeUnnamedPeaks).toBe(true)
  })

  it('alone is enough to make a session worth persisting', () => {
    expect(encodeState({ ...pristine, includeUnnamedPeaks: true }, DEFAULT_MODEL)).not.toBe('')
  })
})

describe('the compared models in a link', () => {
  it('round-trips the comparison in the order it was ticked', () => {
    const restored = roundTrip({ ...base, compareModels: ['gfs_hrrr', 'ecmwf_ifs025'] })
    expect(restored?.compareModels).toEqual(['gfs_hrrr', 'ecmwf_ifs025'])
  })

  // The order is the order the chips read, so it is not a set: reversing the
  // ticks has to reopen reversed.
  it('keeps the order rather than sorting it', () => {
    expect(
      encodeState({ ...base, compareModels: ['ecmwf_ifs025', 'gfs_hrrr'] }, DEFAULT_MODEL),
    ).toContain('compare=ecmwf_ifs025,gfs_hrrr')
  })

  // Unlike `model`, absent is the ordinary case: most links are of a chart
  // nobody is comparing on.
  it('writes no parameter for an empty comparison', () => {
    expect(encodeState(base, DEFAULT_MODEL)).not.toContain('compare=')
    expect(decodeState('?model=gfs_hrrr')?.compareModels).toBeUndefined()
  })

  // Shape only, exactly as for `model` above: the accepted set is the
  // deployment's, from /api/capabilities, and this module cannot see it. A
  // garbled entry is dropped and the rest of the list survives it.
  it('drops an entry that could not be a model id', () => {
    expect(decodeState('?compare=gfs_hrrr,not a model')?.compareModels).toEqual(['gfs_hrrr'])
    expect(decodeState('?compare=not a model')?.compareModels).toBeUndefined()
  })

  // A hand-edited link must not put one model on the chart twice: it would
  // take two colours and two chips for one line.
  it('drops a repeated id', () => {
    expect(decodeState('?compare=gfs_hrrr,gfs_hrrr')?.compareModels).toEqual(['gfs_hrrr'])
  })

  // Ticking a box is a real edit, like choosing the model beside it.
  it('gives an otherwise pristine session a URL once a model is compared', () => {
    expect(encodeState(pristine, DEFAULT_MODEL)).toBe('')
    expect(
      encodeState({ ...pristine, compareModels: ['gfs_hrrr'] }, DEFAULT_MODEL),
    ).toContain('compare=gfs_hrrr')
  })
})

describe('the forecast model in a link', () => {
  it('round-trips a chosen model', () => {
    const restored = roundTrip({ ...base, forecastModel: 'gfs_hrrr' })
    expect(restored?.forecastModel).toBe('gfs_hrrr')
  })

  // Written even at the default, like `mode` and `sort`. A link that left the
  // model to the reader's default would show different numbers the moment that
  // default moved, and the numbers are what was shared.
  it('writes the model even when it is the default', () => {
    expect(encodeState(base, DEFAULT_MODEL)).toContain(`model=${DEFAULT_MODEL}`)
  })

  // Every link shared before the picker existed carries no `model=`. Leaving
  // the field absent is what lets the caller apply its own default rather than
  // this module inventing one.
  it('leaves the model absent when a link does not name one', () => {
    expect(decodeState('?sort=precip_total_in&limit=10')?.forecastModel).toBeUndefined()
  })

  // Choosing a model is a real edit, so it alone deserves a URL. Without this
  // the one state that differs from the default would share as the default.
  it('gives an otherwise pristine session a URL once the model is chosen', () => {
    expect(encodeState(pristine, DEFAULT_MODEL)).toBe('')
    expect(encodeState({ ...pristine, forecastModel: 'gfs_hrrr' }, DEFAULT_MODEL)).toContain(
      'model=gfs_hrrr',
    )
  })

  // Shape only: the accepted set is the deployment's, from /api/capabilities,
  // and this module cannot see it. A garbled value is dropped so the caller
  // falls back rather than requesting nonsense.
  it('drops a value that could not be a model id', () => {
    expect(decodeState('?model=not a model')?.forecastModel).toBeUndefined()
    expect(decodeState('?model=gfs_hrrr')?.forecastModel).toBe('gfs_hrrr')
  })

  // The band the warnings read is the model's, so the same window is fine
  // under a global model and beyond the horizon under HRRR. If these two
  // disagreed, the calendar would draw a day as unpickable while the warning
  // called the window servable.
  it('classifies the same window against the model actually chosen', () => {
    const now = new Date(2026, 6, 15, 12, 0)
    const start = '2026-07-20T00:00'
    const end = '2026-07-20T23:59'
    expect(classifyWindow(start, end, now, LONG)).toBe('ok')
    expect(classifyWindow(start, end, now, { ...LONG, forecastHours: 42 })).toBe('future')
  })
})

// `analyze=1` is a request a hand-made link carries (#511), not state: the
// writer must never emit it, or a reader who copies the address bar after an
// edit would pass on a link that spends on open.
describe('the run-on-open param', () => {
  it('is read only from analyze=1', () => {
    expect(decodeAutoAnalyze('?analyze=1')).toBe(true)
    expect(decodeAutoAnalyze('analyze=1&type=peak')).toBe(true)
    expect(decodeAutoAnalyze('?type=peak&analyze=1')).toBe(true)
    expect(decodeAutoAnalyze('?analyze=0')).toBe(false)
    expect(decodeAutoAnalyze('?analyze=true')).toBe(false)
    expect(decodeAutoAnalyze('?analyze')).toBe(false)
    expect(decodeAutoAnalyze('')).toBe(false)
  })

  it('is never written by encodeState', () => {
    for (const state of [base, pristine, { ...base, sortDesc: true, limit: 25 }]) {
      const qs = encodeState(state, DEFAULT_MODEL)
      expect(new URLSearchParams(qs).has('analyze')).toBe(false)
      expect(decodeAutoAnalyze(qs)).toBe(false)
    }
  })

  it('leaves the rest of the link restoring as it would without it', () => {
    const qs = encodeState(base, DEFAULT_MODEL)
    expect(decodeState(`?${qs}&analyze=1`)).toEqual(decodeState(`?${qs}`))
    expect(decodeAutoAnalyze(`?${qs}&analyze=1`)).toBe(true)
    // The flag alone restores nothing, which is why it is not on ShareableState.
    expect(decodeState('?analyze=1')).toBeNull()
  })

  it('round-trips a flagged link as the same state, without the flag', () => {
    const qs = encodeState(base, DEFAULT_MODEL)
    const flagged = decodeState(`?analyze=1&${qs}`)
    expect(flagged).toEqual(roundTrip(base))
    expect(encodeState({ ...base, ...flagged! }, DEFAULT_MODEL)).toBe(qs)
  })

  // The strip rests on this: while the address bar carries the flag, the URL
  // sync can never call it current, so a write without the flag is always
  // done or queued, and App flushes a queued one when the run fires.
  it('always leaves a flagged address bar needing a write', () => {
    for (const state of [base, pristine]) {
      const qs = encodeState(state, DEFAULT_MODEL)
      const flagged = qs ? `?${qs}&analyze=1` : '?analyze=1'
      expect(urlNeedsSync(qs, '/', flagged)).toBe(true)
      expect(urlNeedsSync(qs, '/', qs ? `?${qs}` : '')).toBe(false)
    }
  })
})

// Decision 4 of #292: the link carries the camera, the removed rows and the
// table's header sort.
describe('the camera, the removals and the table order in a link', () => {
  const view = { lng: -121.7601, lat: 46.8529, zoom: 10.5, bearing: 0, pitch: 0 }

  it('round-trips all three', () => {
    const state: ShareableState = {
      ...base,
      removed: ['46.85289,-121.76041', '47.10000,-121.50000'],
      tableSort: { key: 'name', desc: true },
      view,
    }
    const qs = encodeState(state, DEFAULT_MODEL)
    expect(qs).toContain('&removed=-121.76041,46.85289;-121.5,47.1&tsort=name&tdesc=1&view=-121.7601,46.8529,10.5')
    const out = decodeState(qs)!
    expect(out.removed).toEqual(state.removed)
    expect(out.tableSort).toEqual(state.tableSort)
    expect(out.view).toEqual(view)
  })

  it('writes an ascending header sort as its key alone', () => {
    const qs = encodeState({ ...base, tableSort: { key: 'elevation_ft', desc: false } }, DEFAULT_MODEL)
    expect(new URLSearchParams(qs).get('tsort')).toBe('elevation_ft')
    expect(new URLSearchParams(qs).has('tdesc')).toBe(false)
    expect(decodeState(qs)!.tableSort).toEqual({ key: 'elevation_ft', desc: false })
  })

  // The # header is a sort of its own (#698): its link names it, in either
  // direction, and a link in the default sort names no header at all.
  it('round-trips the # header sort as tsort=rank', () => {
    const params = (tableSort: ShareableState['tableSort']) =>
      new URLSearchParams(encodeState({ ...base, tableSort }, DEFAULT_MODEL))
    expect(params(null).has('tsort')).toBe(false)
    expect(params(null).has('tdesc')).toBe(false)
    expect(params({ key: 'rank', desc: false }).get('tsort')).toBe('rank')
    expect(params({ key: 'rank', desc: false }).has('tdesc')).toBe(false)
    expect(params({ key: 'rank', desc: true }).get('tsort')).toBe('rank')
    expect(params({ key: 'rank', desc: true }).get('tdesc')).toBe('1')
    for (const tableSort of [null, { key: 'rank' as const, desc: false }, { key: 'rank' as const, desc: true }]) {
      expect(decodeState(encodeState({ ...base, tableSort }, DEFAULT_MODEL))!.tableSort ?? null).toEqual(tableSort)
    }
  })

  // A removal or a header sort is an edit of the report, like a bound.
  it('makes a link for a removal alone, and for a header sort alone', () => {
    expect(encodeState({ ...pristine, removed: ['46.85289,-121.76041'] }, DEFAULT_MODEL)).toBe(
      'model=ecmwf_ifs025&mode=now&removed=-121.76041,46.85289',
    )
    expect(encodeState({ ...pristine, tableSort: { key: 'name', desc: false } }, DEFAULT_MODEL)).toBe(
      'model=ecmwf_ifs025&mode=now&tsort=name',
    )
  })

  // TJ's rule: a pan or a zoom alone makes a link, and only the reader's own.
  it('makes a link for a camera alone only when the reader moved it', () => {
    expect(encodeState({ ...pristine, view }, DEFAULT_MODEL)).toBe('')
    expect(encodeState({ ...pristine, view }, DEFAULT_MODEL, { cameraMoved: true })).toBe(
      'model=ecmwf_ifs025&mode=now&view=-121.7601,46.8529,10.5',
    )
  })

  it('carries the current camera in a link that exists for another reason', () => {
    const qs = encodeState({ ...base, view }, DEFAULT_MODEL)
    expect(new URLSearchParams(qs).get('view')).toBe('-121.7601,46.8529,10.5')
  })

  // The angle a view was shared at (#864): a rotated or tilted map writes
  // both angles after the zoom, and a link opens on them.
  it('round-trips a rotated, tilted camera', () => {
    const turned = { ...view, bearing: -32, pitch: 45 }
    const qs = encodeState({ ...base, view: turned }, DEFAULT_MODEL)
    expect(new URLSearchParams(qs).get('view')).toBe('-121.7601,46.8529,10.5,-32,45')
    expect(decodeState(qs)!.view).toEqual(turned)
  })

  it('drops what it cannot read, and keeps the rest', () => {
    expect(decodeState('removed=1,2,3;x,4;-121.5,47.1;-121.5,47.1;500,1')!.removed).toEqual(['47.10000,-121.50000'])
    expect(decodeState('tsort=not_a_column&tdesc=1')).toBeNull()
    expect(decodeState('tdesc=1')).toBeNull()
    expect(decodeState('view=1,2&type=peak')).toEqual({ destinationTypes: ['peak'] })
    // A sort on a column the Hazards column replaced opens on Hazards (#1155).
    expect(decodeState('tsort=wildfire_mi')!.tableSort).toEqual({ key: 'hazards', desc: false })
    expect(decodeState('tsort=avalanche')!.tableSort).toEqual({ key: 'hazards', desc: false })
  })
})
