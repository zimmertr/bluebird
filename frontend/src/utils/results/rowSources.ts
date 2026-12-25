// How each row got onto the report (#1129, record 0494): the Source column.
//
// A row's Type says what it is. This says where it came from: a ready-made
// list by its name, an area by its name, the search bar, a press on the map,
// or the coordinates box. One row can have several, since a coordinate named
// twice is one destination (`distinctRows`, `mergeCustom`, `mergeDiscovered`),
// so the sources are joined here by coordinate, in the browser, from the
// inputs the panel already holds. The API carries none of it and a share link
// gains no field.
//
// Pure: `useRowSources` hands it the inputs and keeps the answer stable.

import { areaFindsKey } from '../areaFinds'
import type { ListedRow } from '../customList'
import { areaLabel } from '../drawGeometry'
import type { Place } from '../geocode'
import { geoKey } from '../points'
import { presetListById } from '../presetLists'

/**
 * The three fixed words (the maintainer, 2026-12-22). A list and an area go by
 * their own names. A row from the coordinates box reads `Coordinates`, the
 * name of the button that opens the box (the maintainer, 2026-12-23).
 */
export const SOURCE_SEARCH = 'Search'
export const SOURCE_MAP = 'Map'
export const SOURCE_COORDINATES = 'Coordinates'

/** What the file writes between a row's sources. */
export const SOURCE_SEPARATOR = '; '

export interface SourceInputs {
  /** The lists' rows and the box's, as `useDestinationInputs` joins them: a list's row carries its list's id. */
  csvRows: readonly ListedRow[]
  places: readonly Place[]
  areas: readonly { coordinates: number[][][] }[]
  areaNames: readonly string[]
  /**
   * The kinds the areas were asked for, as `discoveryKeys` spells them: the
   * report's and the panel's, which differ while a change waits on Analyze.
   * An area is a source under either.
   */
  typesKeys: readonly string[]
  /** What each area's own answers held, as `areaFinds.ts` keeps them (`areaFindsNow`). */
  finds: ReadonlyMap<string, ReadonlySet<string>>
}

/**
 * Every row's sources by `geoKey`, each a list of names in the order the
 * column counts them: the lists in the order they were added, then the areas
 * in the order they were drawn, then `Search` or `Map`, then `Coordinates`. A row
 * no input names has no entry.
 */
export function rowSources({ csvRows, places, areas, areaNames, typesKeys, finds }: SourceInputs): ReadonlyMap<string, readonly string[]> {
  const lists = new Map<string, Set<string>>()
  const pasted = new Set<string>()
  for (const row of csvRows) {
    const key = geoKey(row.latitude, row.longitude)
    if (row.list === undefined) {
      pasted.add(key)
      continue
    }
    const name = presetListById(row.list)?.name ?? row.list
    const held = lists.get(name)
    if (held) held.add(key)
    else lists.set(name, new Set([key]))
  }
  const out = new Map<string, string[]>()
  const add = (key: string, name: string) => {
    const held = out.get(key)
    if (!held) out.set(key, [name])
    else if (!held.includes(name)) held.push(name)
  }
  for (const [name, keys] of lists) for (const key of keys) add(key, name)
  areas.forEach((area, index) => {
    const name = areaLabel(areaNames, index)
    for (const typesKey of new Set(typesKeys)) {
      for (const key of finds.get(areaFindsKey(area, typesKey)) ?? []) add(key, name)
    }
  })
  for (const place of places) add(geoKey(place.lat, place.lon), place.origin === 'map' ? SOURCE_MAP : SOURCE_SEARCH)
  for (const key of pasted) add(key, SOURCE_COORDINATES)
  return out
}

/** A cell's two parts: the first source, and how many more the row has. */
export function sourceCell(names: readonly string[] | undefined): { lead: string; more: number } | null {
  return names?.length ? { lead: names[0], more: names.length - 1 } : null
}

/** The cell as one line, `The Bulger List +1`, which the column sorts on. */
export function sourceText(names: readonly string[] | undefined): string | null {
  const cell = sourceCell(names)
  if (!cell) return null
  return cell.more > 0 ? `${cell.lead} +${cell.more}` : cell.lead
}

/** The file's cell: every source by name, since a file has no card to open for the rest. */
export function sourceCsv(names: readonly string[] | undefined): string {
  return (names ?? []).join(SOURCE_SEPARATOR)
}
