import { describe, expect, it } from 'vitest'
import { NOUN } from '../../metrics'
import type { AvalancheProps } from '../avalanche'
import type { PointSection } from '../pointReadout'
import { AIR_KIND, airSection, dangerSections, hazardOrder, pickWarnings, rowDangers, rowWarnings, severityOf, warningWords } from './pickDangers'

const KEY = '48.80000,-121.70000'
const NOW = Date.UTC(2026, 11, 18, 20)
const section = (kind: PointSection['kind']) => (): PointSection => ({ kind, layer: kind, title: '', source: '', rows: [] })
const at = { latitude: 48.8, longitude: -121.7 }
const ZONE = { center: 'Northwest Avalanche Center', zone: 'West Slopes North', url: null, valid_from: null, valid_until: null, danger_level: 3 } as unknown as AvalancheProps
const NONE = { fireWarnings: new Map(), closureWarnings: new Map(), avalancheRatings: new Map() }

describe('dangerSections', () => {
  it('reads each check at the destination, in the order a card stacks them', () => {
    const sections = dangerSections(
      rowDangers(KEY, {
        fireWarnings: new Map([[KEY, { ...at, miles: 3.2, name: 'Bear Creek', section: section('fire') }]]),
        closureWarnings: new Map([[KEY, { ...at, name: 'Order 12', url: null, section: section('closure-area') }]]),
        avalancheRatings: new Map([[KEY, { level: 3, zone: ZONE }]]),
      }),
      NOW,
    )
    expect(sections.map((s) => s.kind)).toEqual(['fire', 'closure-area', 'avalanche'])
  })

  it('says nothing where no check warns, and nothing of another destination', () => {
    expect(dangerSections(rowDangers(KEY, NONE), NOW)).toEqual([])
    const elsewhere = new Map([['47.00000,-121.00000', { ...at, miles: 1, name: 'Bear Creek', section: section('fire') }]])
    expect(dangerSections(rowDangers(KEY, { ...NONE, fireWarnings: elsewhere }), NOW)).toEqual([])
  })
})

describe('severityOf', () => {
  const avalanche = (danger: PointSection['danger']): PointSection => ({ ...section('avalanche')(), danger })
  it('is grave from High up, whatever stands beside it, and a warning for the rest', () => {
    const fire = section('fire')()
    expect(severityOf([])).toBeNull()
    expect([[fire], [avalanche(3)], [fire, avalanche(3)]].map(severityOf)).toEqual(['warning', 'warning', 'warning'])
    expect([[avalanche(4)], [avalanche(5)], [fire, avalanche(4)]].map(severityOf)).toEqual(['grave', 'grave', 'grave'])
  })
})

describe('warningWords', () => {
  const titled = (kind: PointSection['kind'], title: string): PointSection => ({ ...section(kind)(), title })
  it('says each in the fewest words, with nothing it leaves out of sight unheard', () => {
    expect(warningWords(titled('fire', '3.2 mi NW'), true)).toEqual({ word: 'Wildfire', detail: '3.2 mi NW', unseen: null })
    // Beside another warning, the distance would cost the card a line.
    expect(warningWords(titled('fire', '3.2 mi NW'), false)).toEqual({ word: 'Wildfire', detail: null, unseen: '3.2 mi NW' })
    expect(warningWords(titled('closure-area', 'Three Queens Fire Road and Trail Closure'), true)).toEqual({ word: 'Closure', detail: null, unseen: null })
    expect(warningWords(titled('avalanche', 'High'), true)).toEqual({ word: 'Avalanche', detail: null, unseen: 'High' })
  })
})

// Unhealthy air is the one warning no check finds: it comes from the forecast
// the row already holds (#1134, record 0489).
describe('the air among a pick\'s warnings', () => {
  const warned = (kind: PointSection['kind']) => (): PointSection => ({ ...section(kind)(), warning: true })
  const row = (aqi_max: number | null) => ({ ...at, aqi_max })

  it('warns over 150 and not at it, and never where there is no AQI', () => {
    expect(pickWarnings(row(150), NONE, NOW)).toEqual([])
    expect(pickWarnings(row(null), NONE, NOW)).toEqual([])
    expect(pickWarnings(row(151), NONE, NOW).map((s) => s.kind)).toEqual([AIR_KIND])
  })

  it('stands after what the checks found, which keep only their warnings', () => {
    const checks = {
      ...NONE,
      fireWarnings: new Map([[KEY, { ...at, miles: 3.2, name: 'Bear Creek', section: warned('fire') }]]),
      // A section that is no warning, as a closure beside the point can be.
      closureWarnings: new Map([[KEY, { ...at, name: 'Order 12', url: null, section: section('closure-area') }]]),
    }
    expect(pickWarnings(row(162), checks, NOW).map((s) => s.kind)).toEqual(['fire', AIR_KIND])
    expect(pickWarnings(row(40), checks, NOW).map((s) => s.kind)).toEqual(['fire'])
  })

  it('is headed by the metric and the worst hour, over the category', () => {
    expect(airSection(162.4)).toMatchObject({ layer: NOUN.aqi, title: '162', warning: true, rows: ['Unhealthy'] })
    expect(airSection(250).rows).toEqual(['Very unhealthy'])
    expect(airSection(301).rows).toEqual(['Hazardous'])
  })

  // The amber edge at every level: the red one stays avalanche danger's.
  it('is a warning at every level, never the gravest', () => {
    expect([151, 250, 500].map((aqi) => severityOf([airSection(aqi)]))).toEqual(['warning', 'warning', 'warning'])
  })

  // `AQI 162`, alone or beside another, with nothing left unseen.
  it('labels itself with its number, alone or not', () => {
    const said = { word: NOUN.aqi, detail: '162', unseen: null }
    expect(warningWords(airSection(162), true)).toEqual(said)
    expect(warningWords(airSection(162), false)).toEqual(said)
  })
})

// The table's Hazards cell reads the row's own entries, where a Summary card
// looks them up in the checks: one derivation either way (#1155).
describe('rowWarnings', () => {
  const warned = (kind: PointSection['kind']) => (): PointSection => ({ ...section(kind)(), warning: true })
  it('says for a row\'s own entries what pickWarnings says for its coordinate', () => {
    const fire = { ...at, miles: 3.2, name: 'Bear Creek', section: warned('fire') }
    const checks = { ...NONE, fireWarnings: new Map([[KEY, fire]]) }
    const looked = pickWarnings({ ...at, aqi_max: 162 }, checks, NOW)
    expect(rowWarnings(162, { fire }, NOW)).toEqual(looked)
    expect(looked.map((s) => s.kind)).toEqual(['fire', AIR_KIND])
    expect(rowWarnings(null, {}, NOW)).toEqual([])
  })
})

// The Hazards header's order (#1155): the gravest first, then the most, and
// none last, whichever way it runs.
describe('hazardOrder', () => {
  const s = (kind: PointSection['kind'], danger?: PointSection['danger']): PointSection => ({ ...section(kind)(), warning: true, danger })
  it('puts High and Extreme avalanche danger ahead of any count, then the most warnings', () => {
    const grave = hazardOrder([s('avalanche', 4)])!
    const three = hazardOrder([s('fire'), s('closure-area'), s('avalanche', 3)])!
    const one = hazardOrder([s('fire')])!
    expect(grave).toBeLessThan(three)
    expect(three).toBeLessThan(one)
    expect(hazardOrder([s('fire'), s('avalanche', 4)])!).toBeLessThan(grave)
  })

  it('is null for a row warned of nothing', () => {
    expect(hazardOrder([])).toBeNull()
  })
})
