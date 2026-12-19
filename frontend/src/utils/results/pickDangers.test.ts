import { describe, expect, it } from 'vitest'
import type { AvalancheProps } from '../avalanche'
import type { PointSection } from '../pointReadout'
import { dangerSections, severityOf, warningWords } from './pickDangers'

const KEY = '48.80000,-121.70000'
const NOW = Date.UTC(2026, 11, 18, 20)
const section = (kind: PointSection['kind']) => (): PointSection => ({ kind, layer: kind, title: '', source: '', rows: [] })
const at = { latitude: 48.8, longitude: -121.7 }
const ZONE = { center: 'Northwest Avalanche Center', zone: 'West Slopes North', url: null, valid_from: null, valid_until: null, danger_level: 3 } as unknown as AvalancheProps
const NONE = { fireWarnings: new Map(), closureWarnings: new Map(), avalancheRatings: new Map() }

describe('dangerSections', () => {
  it('reads each check at the destination, in the order a card stacks them', () => {
    const sections = dangerSections(
      KEY,
      {
        fireWarnings: new Map([[KEY, { ...at, miles: 3.2, name: 'Bear Creek', section: section('fire') }]]),
        closureWarnings: new Map([[KEY, { ...at, name: 'Order 12', url: null, section: section('closure-area') }]]),
        avalancheRatings: new Map([[KEY, { level: 3, zone: ZONE }]]),
      },
      NOW,
    )
    expect(sections.map((s) => s.kind)).toEqual(['fire', 'closure-area', 'avalanche'])
  })

  it('says nothing where no check warns, and nothing of another destination', () => {
    expect(dangerSections(KEY, NONE, NOW)).toEqual([])
    const elsewhere = new Map([['47.00000,-121.00000', { ...at, miles: 1, name: 'Bear Creek', section: section('fire') }]])
    expect(dangerSections(KEY, { ...NONE, fireWarnings: elsewhere }, NOW)).toEqual([])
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
