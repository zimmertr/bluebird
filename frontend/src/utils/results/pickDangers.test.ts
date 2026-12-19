import { describe, expect, it } from 'vitest'
import type { AvalancheProps } from '../avalanche'
import type { PointSection } from '../pointReadout'
import { dangerSections, warningWords } from './pickDangers'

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

describe('warningWords', () => {
  const titled = (kind: PointSection['kind'], title: string): PointSection => ({ ...section(kind)(), title })
  it('names the first warning in short and counts the rest', () => {
    const fire = titled('fire', '3.2 mi NW')
    const closure = titled('closure-area', 'Three Queens Fire Road and Trail Closure')
    const avalanche = titled('avalanche', 'High')
    expect(warningWords([fire, closure, avalanche])).toEqual({ word: 'Wildfire', detail: '3.2 mi NW', more: 2 })
    // An order's name is too long for a label.
    expect(warningWords([closure])).toEqual({ word: 'Area closure', detail: null, more: 0 })
    expect(warningWords([avalanche])).toEqual({ word: 'Avalanche', detail: 'High', more: 0 })
  })
})
