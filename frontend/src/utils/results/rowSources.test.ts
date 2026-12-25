import { beforeEach, describe, expect, it } from 'vitest'
import { areaFindsKey, areaFindsNow, forgetAreaFinds, recordAreaFinds } from '../areaFinds'
import type { ListedRow } from '../customList'
import { geoKey } from '../points'
import { PRESET_LISTS } from '../presetLists'
import { place } from '../../testSupport/fixtures'
import {
  SOURCE_MAP,
  SOURCE_COORDINATES,
  SOURCE_SEARCH,
  type SourceInputs,
  rowSources,
  sourceCell,
  sourceCsv,
  sourceText,
} from './rowSources'

// Two shipped lists, by the names the menu reads.
const [FIRST, SECOND] = PRESET_LISTS
const RING = { coordinates: [[[-121.9, 47.4], [-121.7, 47.4], [-121.7, 47.55], [-121.9, 47.4]]] }
const OTHER = { coordinates: [[[-121.6, 47.4], [-121.4, 47.4], [-121.4, 47.55], [-121.6, 47.4]]] }
const RAINIER = { name: 'Mount Rainier', latitude: 46.8529, longitude: -121.7604 }
const ADAMS = { name: 'Mount Adams', latitude: 46.2024, longitude: -121.4909 }
const SI = { name: 'Mount Si', latitude: 47.488, longitude: -121.723 }
const at = (row: { latitude: number; longitude: number }) => geoKey(row.latitude, row.longitude)
const listed = (row: typeof RAINIER, list: string): ListedRow => ({ ...row, list })

function inputs(over: Partial<SourceInputs> = {}): SourceInputs {
  return { csvRows: [], places: [], areas: [], areaNames: [], typesKeys: ['peak'], finds: areaFindsNow(), ...over }
}

beforeEach(() => forgetAreaFinds())

describe('rowSources', () => {
  // Each way of adding a destination, one row apiece.
  it('names a list by its name, a pasted row, a searched place and a map pick', () => {
    const out = rowSources(
      inputs({
        csvRows: [listed(RAINIER, FIRST.id), ADAMS],
        places: [
          place({ lat: 48.7768, lon: -121.8144 }),
          place({ label: '47.46436, -121.88478', kind: 'coordinates', lat: 47.46436, lon: -121.88478, origin: 'map' }),
        ],
      }),
    )
    expect(out.get(at(RAINIER))).toEqual([FIRST.name])
    expect(out.get(at(ADAMS))).toEqual([SOURCE_COORDINATES])
    expect(out.get(geoKey(48.7768, -121.8144))).toEqual([SOURCE_SEARCH])
    expect(out.get(geoKey(47.46436, -121.88478))).toEqual([SOURCE_MAP])
    expect([SOURCE_SEARCH, SOURCE_MAP, SOURCE_COORDINATES]).toEqual(['Search', 'Map', 'Coordinates'])
  })

  // A link's `pins` keep no field for how a place was added, so a restored
  // place carries no `origin` and reads Search, even one picked on the map.
  it('reads a place a share link restored as Search', () => {
    const restored = place({ label: 'North', kind: 'coordinates', lat: 47.5, lon: -121.9 })
    expect(restored.origin).toBeUndefined()
    expect(rowSources(inputs({ places: [restored] })).get(geoKey(47.5, -121.9))).toEqual([SOURCE_SEARCH])
  })

  it('counts a coordinate on two lists under both, in the order the lists were added', () => {
    const csvRows = [listed(RAINIER, SECOND.id), listed(ADAMS, SECOND.id), listed(RAINIER, FIRST.id)]
    const out = rowSources(inputs({ csvRows }))
    expect(out.get(at(RAINIER))).toEqual([SECOND.name, FIRST.name])
    expect(out.get(at(ADAMS))).toEqual([SECOND.name])
  })

  // The area is a source only where its own answer held the row. A point
  // that merely falls inside the ring is not one of its finds.
  it("names an area on the rows its own search found, and on no other row inside its ring", () => {
    recordAreaFinds(areaFindsKey(RING, 'peak'), [SI])
    const inside = { name: 'A town', latitude: 47.45, longitude: -121.8 }
    const out = rowSources(inputs({ csvRows: [inside], areas: [RING], areaNames: [''] }))
    expect(out.get(at(SI))).toEqual(['Area 1'])
    expect(out.get(at(inside))).toEqual([SOURCE_COORDINATES])
  })

  it("calls an area by its own name, or by its place among the areas where it has none", () => {
    recordAreaFinds(areaFindsKey(RING, 'peak'), [SI])
    recordAreaFinds(areaFindsKey(OTHER, 'peak'), [SI, ADAMS])
    const out = rowSources(inputs({ areas: [RING, OTHER], areaNames: ['Home Court', ''] }))
    expect(out.get(at(SI))).toEqual(['Home Court', 'Area 2'])
    expect(out.get(at(ADAMS))).toEqual(['Area 2'])
  })

  // The order the column counts in: lists, then areas, then how the place
  // was added, then the box.
  it('puts a list row inside an area under the list first, then the area, the place and the box', () => {
    recordAreaFinds(areaFindsKey(RING, 'peak'), [RAINIER])
    const out = rowSources(
      inputs({
        csvRows: [RAINIER, listed(RAINIER, FIRST.id)],
        places: [place({ lat: RAINIER.latitude, lon: RAINIER.longitude, origin: 'map' })],
        areas: [RING],
        areaNames: [],
      }),
    )
    expect(out.get(at(RAINIER))).toEqual([FIRST.name, 'Area 1', SOURCE_MAP, SOURCE_COORDINATES])
  })

  // The report and the panel can differ in their kinds while a change waits
  // on Analyze: an area is a source under either, and under no other.
  it('reads an area under the kinds it is handed and no others', () => {
    recordAreaFinds(areaFindsKey(RING, 'lake'), [SI])
    expect(rowSources(inputs({ areas: [RING] })).get(at(SI))).toBeUndefined()
    expect(rowSources(inputs({ areas: [RING], typesKeys: ['peak', 'lake'] })).get(at(SI))).toEqual(['Area 1'])
    // The same kinds handed twice name the area once.
    expect(rowSources(inputs({ areas: [RING], typesKeys: ['lake', 'lake'] })).get(at(SI))).toEqual(['Area 1'])
  })

  it('gives a row no input names no entry', () => {
    expect(rowSources(inputs()).size).toBe(0)
  })
})

describe('the Source cell', () => {
  it('shows the first source and counts the rest', () => {
    expect(sourceCell(['The Bulger List', 'Area 1'])).toEqual({ lead: 'The Bulger List', more: 1 })
    expect(sourceText(['The Bulger List', 'Area 1'])).toBe('The Bulger List +1')
    expect(sourceText(['The Bulger List', 'Area 1', 'Coordinates'])).toBe('The Bulger List +2')
    expect(sourceText(['Search'])).toBe('Search')
  })

  it('has nothing to show for a row with no source', () => {
    expect(sourceCell(undefined)).toBeNull()
    expect(sourceCell([])).toBeNull()
    expect(sourceText(undefined)).toBeNull()
  })

  it('names every source in the file', () => {
    expect(sourceCsv(['The Bulger List', 'Area 1'])).toBe('The Bulger List; Area 1')
    expect(sourceCsv(['Map'])).toBe('Map')
    expect(sourceCsv(undefined)).toBe('')
  })
})
