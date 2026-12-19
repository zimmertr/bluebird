import { describe, it, expect } from 'vitest'
import type { DestinationResult } from '../types'
import type { BasemapPoi } from './basemapPoi'
import { FEET_PER_METER } from './basemapPoi'
import type { PendingDestination } from './customList'
import {
  type CardFact,
  type CardModel,
  type CardModelSection,
  type CardView,
  FORECAST_HEADING,
  FORECAST_SECTION,
  SCORE_INFO_LABEL,
  SCORE_PART_LABEL,
  SCORE_SECTION,
  SPOT_GROUND_CH,
  cardAction,
  cardModel,
  pickSections,
  sectionOpen,
  spotPlace,
  placeSubject,
  subjectPlace,
  subjectPoint,
  subjectType,
} from './destinationCard'
import type { PointSection } from './pointReadout'
import { updatedAt } from './popup/cardDates'
import type { PopupGridCell } from './popup/popupRows'
import { cellTint } from './results/resultsCells'
import type { ModelRow } from './model/modelCompare'
import { FAMILY_KEYS, NOUN } from '../metrics'
import { bestWindowLabel } from './score/bestWindow'
import { SLOPE_BANDS } from './slopeAngle'
import { MODEL_COL, displayedColumns } from './tableColumns'
import { UNAVAILABLE } from './unavailableCell'
import { resultRow, series } from '../testSupport/fixtures'
import outlines from './usStateOutlines.json'
import { decodeUsStates, type UsStateOutlines } from './usStates'

// What every card on the map says, as the plain data it is drawn from. How it
// looks is `components/MapCard.test.tsx`'s.

// Each subject's card, spelled the way a test reads it.
const ranked = ({ rank, row, ...view }: { rank: number | string; row: DestinationResult } & CardView) =>
  cardModel({ kind: 'ranked', row, rank }, view)
const pendingCard = ({ pending, ...view }: { pending: PendingDestination } & CardView) =>
  cardModel({ kind: 'pending', pending }, view)
const label = (poi: BasemapPoi, added = false, view: CardView = {}) => cardModel({ kind: 'label', poi }, { ...view, added })
const spot = (view: CardView = {}) => cardModel({ kind: 'spot', lat: 48.79012, lon: -121.83211 }, view)

const factWords = (fact: CardFact): string => {
  switch (fact.kind) {
    case 'word':
    case 'number':
      return fact.text
    case 'slope':
      return [fact.angle, fact.toward].filter(Boolean).join(' ')
    case 'pending':
      return '...'
  }
}
/** The facts under a card's name as a reader sees them. */
const facts = (card: CardModel) => card.facts.map(factWords).join(' ')

type Forecast = Extract<CardModelSection, { kind: 'forecast' }>
type Score = Extract<CardModelSection, { kind: 'score' }>
const section = (card: CardModel, key: string) => card.sections.find((s) => s.key === key)
const forecast = (card: CardModel) => section(card, FORECAST_SECTION) as Forecast
const score = (card: CardModel) => section(card, SCORE_SECTION) as Score
/** A family's numbers across the grid, in its columns' order. */
const cells = (card: CardModel, family: string): (PopupGridCell | null)[] => {
  const line = forecast(card).grid.rows.find((r) => r.label === family)!
  return line.kind === 'value' ? [line.cell] : line.cells
}
const texts = (card: CardModel, family: string) => cells(card, family).map((c) => c?.text ?? null)
const allCells = (card: CardModel) => forecast(card).grid.rows.flatMap((r) => (r.kind === 'value' ? [r.cell] : r.cells)).filter((c) => c !== null)
const hrefs = (card: CardModel) => allCells(card).flatMap((c) => c.href ?? [])

// Every aggregate is a different number so a test can tell which column a
// value came from.
const row = resultRow({
  latitude: 46.851731,
  longitude: -121.760395,
  elevation_ft: 14406,
  precip_total_in: 0.123,
  precip_avg_in_hr: 0.0041,
  precip_min_in_hr: 0.0,
  precip_max_in_hr: 0.0092,
  temp_min_f: 21.4,
  temp_max_f: 38.9,
  temp_avg_f: 30.1,
  wind_min_mph: 3.2,
  wind_max_mph: 41.8,
  wind_avg_mph: 5.4,
  freeze_min_ft: 9843,
  freeze_max_ft: 12100,
  freeze_avg_ft: 10800,
  aqi_avg: 24,
  aqi_min: 11,
  aqi_max: 31,
})

// A date-range report with every column on, which is the app's own default.
const WINDOW_COLS = displayedColumns(false, 'precip_total_in')
// A Current lookup, where the table collapses each family to one column.
const POINT_COLS = displayedColumns(true, 'precip_total_in')

const base = { rank: 1, row, columns: WINDOW_COLS }

// What three layers say at a point (#832), as the readers hand them over.
const FIRE: PointSection = {
  kind: 'fire',
  layer: 'Active wildfire',
  warning: true,
  opens: true,
  title: 'Bolt Creek',
  source: 'NIFC',
  rows: [{ label: 'Distance', value: '3.2 mi NW' }],
  when: 'Jul 17, 2026, 5:00 AM',
}
const CLOSURE: PointSection = {
  kind: 'closure-area',
  layer: 'Area closure',
  warning: true,
  title: 'Probe Fire Closure',
  source: 'US Forest Service',
  rows: [{ label: 'Forest', value: 'Columbia River Gorge NSA' }],
}
const RADAR: PointSection = {
  kind: 'radar',
  layer: 'Rain radar',
  title: 'Light precipitation',
  source: 'NEXRAD radar',
  rows: [{ label: 'Rate', value: '~0.02 in/h' }],
  when: '10 min ago',
}

describe('a ranked card: its name', () => {
  const crag = resultRow({ name: 'Family Wall', type: 'crag', latitude: 47.48886, longitude: -121.75024 })

  it("names a crag's state in its search when the outlines are held, and the name alone before", () => {
    const states = decodeUsStates(outlines as UsStateOutlines)
    expect(ranked({ ...base, row: crag, usStates: states }).link.href).toBe('https://www.mountainproject.com/search?q=Family%20Wall%20Washington')
    expect(ranked({ ...base, row: crag }).link.href).toBe('https://www.mountainproject.com/search?q=Family%20Wall')
  })

  it('leads with its rank, and drops it for an unranked (searched) destination', () => {
    expect(ranked({ ...base, rank: 3 }).title).toBe('#3 Mount Rainier')
    expect(ranked({ ...base, rank: '' }).title).toBe('Mount Rainier')
  })
})

// A finger removes a row through the card its row tap opens (#696).
describe("a card's action", () => {
  it('is none on a ranked card unless asked, and its remove when it is', () => {
    expect(ranked(base).action).toBeNull()
    expect(ranked({ ...base, removable: true }).action).toBe('remove')
  })

  // Every pending row's × leaves the analysis, whatever named it (TJ,
  // 2026-11-03), and the card says so as its button.
  it('is the remove on every pending destination, as its table row has', () => {
    for (const source of ['search', 'csv', 'polygon'] as const) {
      expect(pendingCard({ pending: { ...MUIR, source } }).action).toBe('remove')
    }
  })

  it('is the add on a label or a spot, and once added the remove', () => {
    expect([label(RAINIER), label(RAINIER, true), spot(), spot({ added: true })].map((card) => card.action)).toEqual([
      'add',
      'remove',
      'add',
      'remove',
    ])
  })
})

// #370: the card shows what the results table shows, in the table's order. It
// used to hold six hard-coded rows, so a Current lookup printed "total",
// "avg", "min" and "max" over four copies of one number and a date-range
// report showed six of the sixteen values the table had.
describe('a ranked card: mirrors the table', () => {
  it('shows every aggregate the table shows over a date range', () => {
    // Avg first by default (record 0257).
    expect(forecast(ranked(base)).grid.columns).toEqual(['Avg', 'Min', 'Max', 'Total'])
    expect(texts(ranked(base), `${NOUN.temp} (°F)`)).toEqual(['30.1', '21.4', '38.9', null])
    expect(texts(ranked(base), NOUN.aqi)).toEqual(['24', '11', '31', null])
    // One line for each of the eight families.
    expect(forecast(ranked(base)).grid.rows).toHaveLength(8)
  })

  // The table drops the aggregate word because every aggregate is the same
  // hour, and the card follows it: a label and a value, with no columns to head.
  it('collapses a Current lookup to one value per family', () => {
    const { columns, rows } = forecast(ranked({ ...base, columns: POINT_COLS })).grid
    expect(columns).toEqual([])
    expect(rows).toHaveLength(8)
    for (const r of rows) {
      expect(r.kind).toBe('value')
      expect(r.label).not.toContain('·')
    }
    expect(rows.map((r) => r.label)).toContain(`${NOUN.temp} (°F)`)
  })

  // A to Z whatever the ranking (TJ, 2026-10-08).
  it('lists the families alphabetically, whatever the ranking', () => {
    for (const sortBy of ['aqi_max', 'wind_max_mph', 'precip_total_in'] as const) {
      const labels = forecast(ranked({ ...base, columns: displayedColumns(false, sortBy) })).grid.rows.map((r) => r.label)
      expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })))
      expect(labels[0]).toBe(NOUN.aqi)
    }
  })

  // Precipitation and snowfall (#678) are the families whose columns do not
  // share a unit. Each is one line labelled with its rate, and its window
  // total stands last under the Total head with no unit of its own (TJ,
  // 2026-10-08).
  it('gives a mixed family one line with its total last', () => {
    const card = ranked(base)
    expect(texts(card, `${NOUN.precip} (in/hr)`)).toEqual(['0.004', '0.000', '0.009', '0.123'])
    expect(forecast(card).grid.rows.map((r) => r.label)).toContain(`${NOUN.snowfall} (in/hr)`)
  })

  // #457: the headings are the bare noun and unit, the words the table's
  // headers use, for the reason tableColumns.test.ts records.
  it('carries no datum in any heading', () => {
    for (const { label: heading } of forecast(ranked(base)).grid.rows) expect(heading).not.toMatch(/\bat (elevation|\d+ meters)\b/)
  })
})

// The type, the elevation and the slope identify the point rather than measure
// it, so they stand on the head band (TJ, 2026-09-14).
describe('a ranked card: its facts', () => {
  it('says the type and the elevation, and leaves off one it has not', () => {
    expect(facts(ranked(base))).toBe('Peak 14,406 ft')
    expect(facts(ranked({ ...base, row: { ...row, elevation_ft: null } }))).toBe('Peak')
  })

  // The slope at the marker's point, after its elevation (#832).
  it('says the slope and the way the ground falls after the elevation', () => {
    const ground = { kind: 'read', reading: { elevationM: 4391, degrees: 12.3, aspect: 90 } } as const
    expect(facts(ranked({ ...base, ground }))).toBe('Peak 14,406 ft 12° E')
  })

  // The pair links to CalTopo centred on the point, one level above the map's
  // zoom (#712), and with no map under the card, without a zoom.
  it('opens its coordinates in CalTopo at the view the map is showing', () => {
    expect(ranked({ ...base, mapZoom: 13 }).coordsHref).toBe('https://caltopo.com/map.html#ll=46.85173,-121.76040&z=14')
    expect(ranked(base).coordsHref).toBe('https://caltopo.com/map.html#ll=46.85173,-121.76040')
  })
})

// The card marks the number the report ranks by, and the ranked family wears
// the table's colours (#740), each number on its own column's scale.
describe('a ranked card: the ranked number', () => {
  it('marks the ranked number alone and colours its family as the table does', () => {
    const card = ranked({ ...base, columns: displayedColumns(false, 'wind_max_mph'), rankedBy: 'wind_max_mph' })
    expect(allCells(card).filter((c) => c.ranked).map((c) => c.text)).toEqual(['41.8'])
    const group = new Set<string>(FAMILY_KEYS.wind)
    const token = { Min: 'min', Max: 'max', Avg: 'avg' } as Record<string, string>
    const wind = cells(card, `${NOUN.wind} (mph)`)
    forecast(card).grid.columns.forEach((column, i) => {
      const at = wind[i]
      if (!at) return
      const key = `wind_${token[column]}_mph` as 'wind_min_mph'
      expect(at.tint).toEqual(cellTint(key, row[key], group, false))
    })
    expect(allCells(card).filter((c) => c.tint)).toHaveLength(3)
  })

  it('marks and colours nothing without a ranking', () => {
    expect(allCells(ranked(base)).some((c) => c.ranked || c.tint)).toBe(false)
  })

  it('hands on the compact insets and the widths a reader dragged', () => {
    expect(forecast(ranked(base))).toMatchObject({ compact: false, widths: {} })
    expect(forecast(ranked({ ...base, compact: true, widths: { Max: 80 } }))).toMatchObject({ compact: true, widths: { Max: 80 } })
  })
})

describe('a ranked card: links out', () => {
  // Four hourly stamps an hour apart, so the extremes below have an hour to
  // name. The freezing level bottoms out in the third of them.
  const TIMES = [12, 13, 14, 15].map((h) => Date.UTC(2026, 8, 16, h))
  const hourly = series({
    precip_in: [0, 0, 0.1, 0],
    temp_f: [30, 21, 38, 25],
    wind_mph: [4, 22, 9, 12],
    freeze_ft: [9900, 9880, 9843, 9900],
    aqi: [31, 44, 58, 35],
  })
  const linked = { ...base, row: resultRow({ ...row, series: hourly }), modelId: 'gfs_seamless', times: TIMES }

  it('sends every metric to its own Windy layer, on the analyzed model', () => {
    const out = hrefs(ranked(linked)).join()
    for (const layer of ['rain', 'wind', 'temp', 'deg0', 'pm2p5']) expect(out).toContain(`https://www.windy.com/?gfs,${layer},`)
  })

  // The same split the table makes: a window total or an average is every hour
  // at once, so only a floor or a ceiling carries one.
  it('carries the hour behind a floor or a ceiling, and no other', () => {
    const out = hrefs(ranked(linked)).join()
    expect(out).toContain('gfs,deg0,2026-09-16-14,')
    expect(out).toContain('gfs,temp,2026-09-16-13,')
    expect(out).toContain('gfs,rain,46.8517')
  })

  // The freezing-level line is drawn whatever the model publishes, so the mark
  // standing in for a missing number must not be a link to nothing.
  it('leaves an absent freezing level unlinked', () => {
    const bare = resultRow({ ...row, series: hourly, freeze_min_ft: null, freeze_max_ft: null, freeze_avg_ft: null })
    const card = ranked({ ...linked, row: bare })
    expect(hrefs(card).join()).not.toContain('deg0')
    expect(allCells(card).map((c) => c.text)).toContain(UNAVAILABLE)
  })

  // A card built before an analysis knows a model still links the way it
  // always did: a coordinate and a layer.
  it('falls back to the coordinate and the layer with no model', () => {
    expect(hrefs(ranked(base)).join()).toContain('https://www.windy.com/?rain,46.8517,-121.7604,11')
  })
})

const MUIR = { name: 'Camp Muir', latitude: 46.83545, longitude: -121.73231, elevation_ft: 10080 }

// A pending dot's card (#832): the ranked card's header with no rank and no
// grid.
describe('a pending card', () => {
  it('says what is known of the destination, and no forecast', () => {
    const ground = { kind: 'read', reading: { elevationM: 3072, degrees: 21.5, aspect: 180 } } as const
    const card = pendingCard({ pending: { ...MUIR, source: 'csv' }, ground })
    expect([card.title, facts(card)]).toEqual(['Camp Muir', '10,080 ft 21° S'])
    expect([card.latitude, card.longitude]).toEqual([46.83545, -121.73231])
    expect(card.sections).toEqual([])
  })

  it("names a found or searched destination's type in the Type column's word", () => {
    expect(facts(pendingCard({ pending: { ...MUIR, kind: 'peak', source: 'polygon' } }))).toBe('Peak 10,080 ft')
    expect(facts(pendingCard({ pending: { ...MUIR, kind: 'volcano', source: 'search' } }))).toBe('Peak 10,080 ft')
  })

  // A pasted or clicked spot is named by its pair, and its card stands on the
  // lines every card does (TJ, 2026-11-04): the pair as the title, opening
  // CalTopo, then `Coordinates`, the height and the slope, the height the
  // ground's where the point has none of its own.
  const PAIR = { name: '48.07030, -121.07337', latitude: 48.0703, longitude: -121.07337, kind: 'coordinates' }
  const ground = { kind: 'read', reading: { elevationM: 1800, degrees: 14.2, aspect: 45 } } as const
  it('stands a coordinate-named destination on its pair, opening CalTopo, pending or ranked', () => {
    for (const card of [
      pendingCard({ pending: { ...PAIR, source: 'search' }, ground }),
      ranked({ rank: '', row: resultRow({ ...PAIR, type: 'coordinates', elevation_ft: null }), ground, columns: WINDOW_COLS }),
    ]) {
      expect(card.title).toBe('48.07030, -121.07337')
      expect(card.link).toEqual({ href: 'https://caltopo.com/map.html#ll=48.07030,-121.07337', label: 'Open in CalTopo' })
      expect(facts(card)).toBe('Coordinates 5,906 ft 14° NE')
    }
  })

  // A height of its own wins over the ground's.
  it("says a coordinate-named destination's own height where it has one", () => {
    expect(facts(pendingCard({ pending: { ...PAIR, source: 'search', elevation_ft: 6100 }, ground }))).toBe('Coordinates 6,100 ft 14° NE')
  })
})

const RAINIER = { name: 'Mount Rainier', kind: 'volcano', lat: 46.8529, lon: -121.7604, elevationFt: 14410 }

// A clicked label's card (#712): the card a ranked result wears, with the
// place's way in or out as its one button.
describe('a label card', () => {
  // The kind in the word the Type column will use once the place is analyzed,
  // so OSM's "volcano" reads as the table's "Peak".
  it("says what the feature is in the Type column's word", () => {
    expect(label(RAINIER).title).toBe('Mount Rainier')
    expect(facts(label(RAINIER))).toBe('Peak 14,410 ft')
  })

  // Most lakes and many summits carry no `ele` tag; the fact goes away rather
  // than printing a dash, because nothing was measured and failed.
  it('drops the elevation when the tile carries none, and says the slope after it', () => {
    expect(facts(label({ name: 'Snow Lake', kind: 'lake', lat: 47.4, lon: -121.4 }))).toBe('Lake')
    const ground = { kind: 'read', reading: { elevationM: 2198, degrees: 33.1, aspect: 315 } } as const
    expect(facts(label(RAINIER, false, { ground }))).toBe('Peak 14,410 ft 33° NW')
  })

  it('links a peak to Peakbagger and a lake to OpenStreetMap, named for the site', () => {
    expect(label(RAINIER).link).toMatchObject({ href: expect.stringContaining('peakbagger.com'), label: 'View on Peakbagger' })
    const lake = label({ name: 'Snow Lake', kind: 'lake', lat: 47.4, lon: -121.4 })
    expect(lake.link).toMatchObject({ href: expect.stringContaining('openstreetmap.org'), label: 'View on OpenStreetMap' })
    expect(label({ ...RAINIER, kind: 'water' }).link.label).toBe('View on OpenStreetMap')
  })

  // A trailhead from the pod's landmarks brings its OSM id, so it links to
  // that object; a crag goes to Mountain Project by name, as its row does
  // (#734).
  it('links a trailhead to its OSM object and a crag to Mountain Project', () => {
    const trailhead = label({ name: 'Mailbox Peak Trailhead', kind: 'trailhead', lat: 47.4875, lon: -121.7437, osmId: 'node/4578891234' })
    expect(trailhead.link.href).toBe('https://www.openstreetmap.org/node/4578891234')
    expect(facts(trailhead)).toBe('Trailhead')
    const WALL = { name: 'Lower Town Wall', kind: 'crag', lat: 47.8208, lon: -121.5555, osmId: 'relation/1234' }
    expect(label(WALL).link).toEqual({ href: 'https://www.mountainproject.com/search?q=Lower%20Town%20Wall', label: 'View on Mountain Project' })
    expect(facts(label(WALL))).toBe('Crag')
    const usStates = decodeUsStates(outlines as UsStateOutlines)
    expect(label(WALL, false, { usStates }).link.href).toBe('https://www.mountainproject.com/search?q=Lower%20Town%20Wall%20Washington')
  })
})

// A click on bare map (#832, TJ 2026-11-03): the spot's own card. A point is
// forecast by adding it and pressing Analyze (TJ, 2026-10-31).
describe('a spot card', () => {
  const read = (degrees: number, aspect: number | null) =>
    spot({ ground: { kind: 'read', reading: { elevationM: 8412 / FEET_PER_METER, degrees, aspect } } })

  it('titles the card with the coordinates, links them to CalTopo, and carries no forecast', () => {
    const card = spot({ mapZoom: 13 })
    expect(card.title).toBe('48.79012, -121.83211')
    expect(card.link).toEqual({ href: 'https://caltopo.com/map.html#ll=48.79012,-121.83211&z=14', label: 'Open in CalTopo' })
    expect(card.coordsHref).toBe(card.link.href)
    expect(facts(card)).toBe('Coordinates')
    expect(card.sections).toEqual([])
  })

  // Layout 1 (TJ, 2026-10-30): `8,412 ft [swatch] 38° NE`.
  it('says the height, the slope in its band and the way it faces', () => {
    expect(facts(read(38.7, 40))).toBe('Coordinates 8,412 ft 38° NE')
    expect(read(38.7, 40).facts[2]).toMatchObject({ kind: 'slope', swatch: SLOPE_BANDS[3].color })
  })

  it('stands a bar while it reads, and says nothing where there is no ground', () => {
    expect(spot({ ground: { kind: 'pending' } }).facts).toEqual([{ kind: 'word', text: 'Coordinates' }, { kind: 'pending', ch: SPOT_GROUND_CH }])
    expect(spot({ ground: { kind: 'none' } })).toEqual(spot())
  })
})

// Every card is one stack of sections (#832, TJ 2026-11-03): one per layer
// with something at the point, in the order the map hands them over, and a
// ranked card's score and forecast last.
describe("a card's sections", () => {
  const ANALYZED = Date.UTC(2026, 10, 3, 21, 36)
  const keys = (card: CardModel) => card.sections.map((s) => s.key)
  const open = (card: CardModel) => Object.fromEntries(card.sections.map((s) => [s.key, s.open]))

  it('hands each layer\'s section on as it was read, in the order given, ahead of the forecast', () => {
    const card = ranked({ ...base, sections: [FIRE, CLOSURE, RADAR] })
    expect(keys(card)).toEqual(['fire', 'closure-area', 'radar', FORECAST_SECTION])
    expect(section(card, 'fire')).toEqual({ kind: 'layer', key: 'fire', open: true, section: FIRE })
  })

  // Before an analysis every section stands open.
  it('opens every section on every card before an analysis', () => {
    for (const card of [
      pendingCard({ pending: { ...MUIR, source: 'csv' }, sections: [FIRE, RADAR] }),
      label(RAINIER, false, { sections: [FIRE, RADAR] }),
      spot({ sections: [FIRE, RADAR] }),
    ]) {
      expect(open(card)).toEqual({ fire: true, radar: true })
    }
    expect(open(ranked({ ...base, sections: [CLOSURE] }))).toEqual({ 'closure-area': true, [FORECAST_SECTION]: true })
  })

  // Once an analysis exists a card opens on its score, and folds the forecast
  // and every layer to its heading (TJ, 2026-11-04 and 2026-12-11; record
  // 0393). A danger to life stays open over the score (record 0473).
  it('folds the forecast and every layer but a danger once an analysis exists', () => {
    const card = ranked({ ...base, sections: [FIRE, CLOSURE, RADAR], analyzedAtMs: ANALYZED })
    expect(open(card)).toEqual({ fire: true, 'closure-area': false, radar: false, [FORECAST_SECTION]: false })
    expect(open(label(RAINIER, false, { sections: [CLOSURE], analyzedAtMs: ANALYZED }))).toEqual({ 'closure-area': false })
  })

  // A fold the reader made holds on every card, whichever way it went.
  it("takes the reader's own fold over the default", () => {
    const folds = new Map([
      ['fire', false],
      ['radar', true],
      [FORECAST_SECTION, true],
    ])
    expect(open(ranked({ ...base, sections: [FIRE, RADAR], folds, analyzedAtMs: ANALYZED }))).toEqual({
      fire: false,
      radar: true,
      [FORECAST_SECTION]: true,
    })
  })

  // With no column to show there is no forecast to section.
  it('stands the layers alone without a column, and nothing without either', () => {
    expect(keys(ranked({ rank: 1, row, sections: [FIRE] }))).toEqual(['fire'])
    expect(ranked({ rank: 1, row }).sections).toEqual([])
  })

  // The card's foot since record 0366: it belongs to the score as much as to
  // the forecast, so it stands apart from both.
  it('says when the report was analyzed on a ranked card with a section, and on no other', () => {
    expect(ranked({ ...base, analyzedAtMs: ANALYZED }).analyzed).toBe(updatedAt(ANALYZED))
    expect(ranked(base).analyzed).toBeNull()
    expect(ranked({ ...base, analyzedAtMs: null }).analyzed).toBeNull()
    expect(ranked({ rank: 1, row, analyzedAtMs: ANALYZED }).analyzed).toBeNull()
    expect(label(RAINIER, false, { sections: [RADAR], analyzedAtMs: ANALYZED }).analyzed).toBeNull()
  })
})

// The forecast section (#832): the model the numbers came from in its name.
describe("a ranked card's forecast section", () => {
  const compared = { ...row, modelId: 'ecmwf_ifs025', modelLabel: 'ECMWF IFS' } as ModelRow

  it("names a comparison row's own model, or the one model that answered every row", () => {
    expect(forecast(ranked({ ...base, row: compared, modelFallbackLabel: 'GFS Seamless' })).model).toBe('ECMWF IFS')
    expect(forecast(ranked({ ...base, modelFallbackLabel: 'GFS Seamless' })).model).toBe('GFS Seamless')
    expect(FORECAST_HEADING).toBe('Forecast')
  })

  // An archive report's numbers came from no model.
  it('names none with no model to name', () => {
    expect(forecast(ranked(base)).model).toBeNull()
  })

  // The forecast heading names the model, so the band drops it rather than say
  // it twice (#832). With no forecast section to name it, the band keeps the
  // line.
  it("says a comparison row's model on the band only without a forecast", () => {
    expect(ranked({ ...base, row: compared, columns: [...WINDOW_COLS, MODEL_COL] }).model).toBeNull()
    const bare = ranked({ ...base, row: compared, columns: [MODEL_COL] })
    expect([bare.model, forecast(bare)]).toEqual(['ECMWF IFS', undefined])
  })
})

// A ranked row's score and where its points went (records 0361, 0366 and
// 0398): one section over the forecast.
describe('a ranked card: the score', () => {
  const lost = { visibility: 28, wind: 21, temperature: 5, precipitation: 0, air: null }
  // Two days of three hours, all lit; the best stretch is the second day's
  // first two hours.
  const day1 = Date.UTC(2026, 11, 12, 18)
  const day2 = Date.UTC(2026, 11, 13, 18)
  const HOUR = 3_600_000
  const times = [day1, day1 + HOUR, day1 + 2 * HOUR, day2, day2 + HOUR, day2 + 2 * HOUR]
  const scored = {
    ...row,
    series_times: times,
    score: 46,
    score_lost: lost,
    best_start_ms: day2,
    best_end_ms: day2 + 2 * HOUR,
    score_hours: [10, 20, 30, 50, 42, 15],
    score_lit: times.map(() => true),
  }

  it('heads a section with the score and its best window, over the forecast', () => {
    const card = ranked({ ...base, row: scored })
    expect(card.sections.map((s) => s.key)).toEqual([SCORE_SECTION, FORECAST_SECTION])
    expect(score(card)).toMatchObject({ score: 46, when: bestWindowLabel(day2, day2 + 2 * HOUR) })
    expect(score(ranked({ ...base, row: { ...scored, best_start_ms: null } })).when).toBeNull()
    expect(SCORE_INFO_LABEL).toBe('About the Bluebird score')
  })

  // Every lit hour with a score, grouped by day, the best stretch marked.
  it('hands on each daylight hour by its day, and leaves the dark ones off', () => {
    expect(score(ranked({ ...base, row: scored })).days).toEqual([
      [
        { score: 10, best: false },
        { score: 20, best: false },
        { score: 30, best: false },
      ],
      [
        { score: 50, best: true },
        { score: 42, best: true },
        { score: 15, best: false },
      ],
    ])
    const dark = ranked({ ...base, row: { ...scored, score_lit: [true, true, false, true, true, false] } })
    expect(score(dark).days.map((day) => day.length)).toEqual([2, 2])
  })

  it('names each factor by the name its column wears, visibility for the sky', () => {
    expect(SCORE_PART_LABEL).toEqual({
      visibility: 'Visibility',
      wind: NOUN.wind,
      temperature: NOUN.temp,
      precipitation: NOUN.precip,
      air: NOUN.aqi,
    })
  })

  it('hands on what each factor took, nothing for one never read', () => {
    expect(Object.fromEntries(score(ranked({ ...base, row: scored })).losses.map((l) => [l.label, l.points]))).toEqual({
      Visibility: 28,
      [NOUN.wind]: 21,
      [NOUN.temp]: 5,
      [NOUN.precip]: 0,
      [NOUN.aqi]: 0,
    })
  })

  it('opens after an analysis, folds like any section, and is on no card whose row carries no score', () => {
    expect(score(ranked({ ...base, row: scored, analyzedAtMs: day1 })).open).toBe(true)
    expect(score(ranked({ ...base, row: scored, folds: new Map([[SCORE_SECTION, false]]) })).open).toBe(false)
    expect(score(ranked(base))).toBeUndefined()
  })
})

describe('sectionOpen', () => {
  const LAYERS = ['fire', 'fire-activity', 'closure-area', 'closure-trail', 'smoke', 'radar', 'snow']

  // Before an analysis a card opens whole (TJ, 2026-11-04).
  it('opens every section before an analysis', () => {
    for (const key of [...LAYERS, FORECAST_SECTION]) expect(sectionOpen(key, undefined, false)).toBe(true)
  })

  // After one, the score alone (record 0393), whatever the card and whatever
  // the layer, unless its section asks to stand open.
  it('opens only the score once an analysis exists', () => {
    expect(sectionOpen(FORECAST_SECTION, undefined, true)).toBe(false)
    expect(sectionOpen(SCORE_SECTION, undefined, true)).toBe(true)
    for (const key of LAYERS) expect(sectionOpen(key, undefined, true)).toBe(false)
  })

  // A danger to life (record 0473), until the reader folds it.
  it('keeps a section that asks to stand open after an analysis, until the reader folds it', () => {
    expect(sectionOpen('avalanche', undefined, true, true)).toBe(true)
    expect(sectionOpen('avalanche', new Map([['avalanche', false]]), true, true)).toBe(false)
  })

  it("lets the reader's choice win either way, and only for the section it names", () => {
    const folds = new Map([
      ['fire', true],
      [FORECAST_SECTION, false],
      ['radar', false],
    ])
    expect(sectionOpen('fire', folds, true)).toBe(true)
    expect(sectionOpen(FORECAST_SECTION, folds, true)).toBe(false)
    expect(sectionOpen('smoke', folds, true)).toBe(false)
    expect(sectionOpen('radar', folds, false)).toBe(false)
    expect(sectionOpen('snow', folds, false)).toBe(true)
  })
})

describe('what a subject is', () => {
  const pending = (over: Partial<PendingDestination>): PendingDestination => ({
    name: 'Camp Muir',
    latitude: 46.83545,
    longitude: -121.73231,
    source: 'csv',
    ...over,
  })

  // The coordinate the reader saw on the card, to the metre, is the one the
  // destination carries into the table and the share link.
  it('registers a spot at the five decimals its title shows', () => {
    expect(spotPlace(48.790123456, -121.832114999)).toEqual({
      label: '48.79012, -121.83211',
      description: '',
      kind: 'coordinates',
      lat: 48.79012,
      lon: -121.83211,
    })
    const spot = { kind: 'spot', lat: 48.790123456, lon: -121.832114999 } as const
    expect(subjectPlace(spot)).toEqual(spotPlace(48.790123456, -121.832114999))
    expect(subjectPoint(spot)).toEqual({ lat: 48.79012, lon: -121.83211 })
  })

  it('registers a label as a search by name does, and nothing for a row already in', () => {
    expect(subjectPlace({ kind: 'label', poi: RAINIER })).toMatchObject({ label: 'Mount Rainier', lat: 46.8529, lon: -121.7604 })
    expect(subjectPlace({ kind: 'pending', pending: pending({}) })).toBeNull()
    expect(subjectPlace({ kind: 'ranked', row: resultRow(), rank: 1 })).toBeNull()
  })

  // A pick in the search bar opens a card and adds nothing (PR 1048): a named
  // place its label's card, whose Add registers the place as the search found
  // it, its disambiguation line included; a pasted coordinate a bare spot's.
  it("opens a searched place's card, which registers the place as found", () => {
    const found = {
      label: 'Mount Si',
      description: 'Mount Si, King County, Washington, United States',
      kind: 'peak',
      lat: 47.488,
      lon: -121.723,
      elevationFt: 4167,
      osmId: 'node/123',
    }
    const subject = placeSubject(found)
    expect(subject).toEqual({
      kind: 'label',
      poi: { name: 'Mount Si', kind: 'peak', lat: 47.488, lon: -121.723, elevationFt: 4167, osmId: 'node/123' },
      place: found,
    })
    expect(subjectPlace(subject)).toBe(found)
    expect(cardAction(subject, {})).toBe('add')
    const pasted = spotPlace(48.79012, -121.83211)
    expect(placeSubject(pasted)).toEqual({ kind: 'spot', lat: 48.79012, lon: -121.83211 })
    expect(subjectPlace(placeSubject(pasted))).toEqual(pasted)
  })

  // A row in the analysis offers its way out; a place outside it its way in,
  // or its way back out once added.
  it('gives every card one button, and a ranked card one only on a map', () => {
    expect(cardAction({ kind: 'ranked', row: resultRow(), rank: 1 }, {})).toBeNull()
    expect(cardAction({ kind: 'ranked', row: resultRow(), rank: 1 }, { removable: true })).toBe('remove')
    expect(cardAction({ kind: 'pending', pending: pending({}) }, {})).toBe('remove')
    expect(cardAction({ kind: 'label', poi: RAINIER }, {})).toBe('add')
    expect(cardAction({ kind: 'label', poi: RAINIER }, { added: true })).toBe('remove')
  })

  it('names the row type it is, or will be', () => {
    expect(subjectType({ kind: 'label', poi: RAINIER })).toBe('peak')
    expect(subjectType({ kind: 'pending', pending: pending({ kind: 'crag', source: 'polygon' }) })).toBe('crag')
    expect(subjectType({ kind: 'pending', pending: pending({}) })).toBe('custom')
    expect(subjectType({ kind: 'spot', lat: 0, lon: 0 })).toBeNull()
  })
})

// A card in the results' Summary (#956) holds what its marker's does, under a
// head of its own.
describe('pickSections', () => {
  it("is a ranked card's own sections", () => {
    const scored = resultRow({ name: 'Goat Mountain', score: 70, score_lost: { visibility: 0, wind: 30, temperature: 0, precipitation: 0, air: 0 } })
    const view: CardView = { analyzedAtMs: 0, columns: displayedColumns(false, null), modelFallbackLabel: 'NOAA GFS' }
    const sections = pickSections(scored, view)
    expect(sections.map((s) => [s.kind, s.open])).toEqual([['score', true], ['forecast', false]])
    expect(sections).toEqual(cardModel({ kind: 'ranked', row: scored, rank: 1 }, view).sections)
  })
})
