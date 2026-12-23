// Where each row came from, joined by coordinate in the browser. Lab only
// (#1129): the hooks that hold the lists, the pasted rows, the areas and the
// places each note theirs here, and the table reads the answer per row.
import { useSyncExternalStore } from 'react'
import type { DestinationResult, GeoPolygon } from '../types'
import { pointInRing } from '../utils/fireProximity'
import { geoKey } from '../utils/points'
import { ORIGINS, type Knobs } from './spec'

type How = 'search' | 'map'
const lists = new Map<string, string[]>()
const pasted = new Set<string>()
const places = new Set<string>()
const searched = new Set<string>()
const how = new Map<string, How>()
let areas: { name: string; ring: number[][] }[] = []
let version = 0
const listeners = new Set<() => void>()
// After the render that noted something, never during it.
const bump = () => queueMicrotask(() => { version += 1; listeners.forEach((f) => f()) })
export const useSourcesVersion = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => version)

type At = { latitude: number; longitude: number }
export function noteLists(entries: { name: string; rows: readonly At[] }[]) {
  lists.clear()
  for (const { name, rows } of entries) {
    for (const r of rows) {
      const key = geoKey(r.latitude, r.longitude)
      const held = lists.get(key) ?? []
      if (!held.includes(name)) lists.set(key, [...held, name])
    }
  }
  bump()
}
export function notePasted(rows: readonly At[]) {
  pasted.clear()
  for (const r of rows) pasted.add(geoKey(r.latitude, r.longitude))
  bump()
}
export function noteAreas(polygons: readonly GeoPolygon[], names: readonly string[]) {
  areas = polygons.map((p, i) => ({ name: names[i]?.trim() || `Area ${i + 1}`, ring: p.coordinates[0] as number[][] }))
  bump()
}
export function notePlaces(held: readonly { lat: number; lon: number }[]) {
  places.clear()
  for (const p of held) places.add(geoKey(p.lat, p.lon))
  bump()
}
export const noteSearched = (lat: number, lon: number) => { searched.add(geoKey(lat, lon)) }
export function noteAdded(lat: number, lon: number) {
  const key = geoKey(lat, lon)
  how.set(key, searched.has(key) ? 'search' : 'map')
  bump()
}

/** A row as the lab's settings say it should read: its type, and where it came from. */
export function labRow<T extends DestinationResult>(row: T, knobs: Knobs): T {
  const key = geoKey(row.latitude, row.longitude)
  const from = lists.get(key) ?? []
  const isPlace = places.has(key)
  const isPasted = pasted.has(key) && from.length === 0 && !isPlace
  const within = row.type !== 'custom' && !isPlace && from.length === 0
    ? areas.filter((a) => pointInRing(row.longitude, row.latitude, a.ring as never)).map((a) => a.name)
    : []
  const listed =
    from.length <= 1 || knobs.several === 'all' ? from.join(', ')
    : knobs.several === 'count' ? `${from[0]} +${from.length - 1}`
    : from[0]
  const source =
    from.length > 0 ? listed
    : isPlace ? ((how.get(key) ?? ORIGINS[row.name] ?? 'search') === 'map' ? knobs.wordMap : knobs.wordSearch)
    : isPasted ? knobs.wordPasted
    : within.join(', ')
  const type =
    from.length > 0 && row.type === 'custom' && knobs.listType === 'peak' ? 'peak'
    : isPasted && row.type === 'custom' && knobs.pastedType === 'coordinates' ? 'coordinates'
    : row.type
  return { ...row, type, source }
}
