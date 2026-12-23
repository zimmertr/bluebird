// Lab for PR 1149's three open questions. Local to the lab branch: none of
// this ships. The knobs live in one object, kept in this browser's storage,
// and the root carries each as a `data-lab-*` attribute for `lab.css`.
import { useSyncExternalStore } from 'react'

export interface Knobs {
  /** #1130: the sort's mark in a results header. */
  sortMark: 'chevron' | 'arrow' | 'slot' | 'triangle' | 'caret'
  sortSize: 10 | 12
  /** #1129 E7: what stands beside a name two chart rows share. */
  chartName: 'type' | 'source' | 'both' | 'none'
  /** #1131: where a phone's sheet stands while the tutorial holds it open. */
  tourSheet: 'now' | 'uncapped' | 'left' | 'right'
}
export type Group = 'sort' | 'chart' | 'tour'

export const START: Knobs = { sortMark: 'chevron', sortSize: 10, chartName: 'type', tourSheet: 'now' }
const KEY = 'bblab'

function stored(): Knobs {
  try {
    return { ...START, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Knobs>) }
  } catch {
    return START
  }
}

// `?lab=sort|chart|tour` picks the group the panel opens on, and `&knobs=`
// (the Export JSON text) sets the knobs. Read once, before the app rewrites
// the address with its own parameters.
const params = new URLSearchParams(location.search)
// The app rewrites the address and drops `lab`, so a tab remembers which
// question it was opened on and a reload opens the same one.
const TOP = window.top === window
let asked = params.get('lab')
try {
  if (TOP && asked) sessionStorage.setItem('bblab-asked', asked)
  if (TOP && !asked) asked = sessionStorage.getItem('bblab-asked')
} catch { /* private mode */ }
/** A lab link that names a report presses Analyze itself, once. */
export const AUTO_RUN = (asked === 'sort' || asked === 'chart') && params.get('run') !== '0'
/** The chart question opens on the chart alone, where the legend's chips print the names. */
export const AUTO_CHART = asked === 'chart'
export const FIRST_GROUP: Group = asked === 'chart' || asked === 'tour' ? asked : 'sort'
/** The tutorial inside the stage's frame: it draws no panel and follows the stage's knobs. */
export const INNER = asked === 'inner'
/** `?lab=tour` in a tab of its own: the tutorial in a phone-sized frame, the knobs outside it. */
export const STAGE = asked === 'tour' && TOP
// Each question opens on the view that shows it, whatever this browser last
// chose: the table for the sort's mark, the chart alone for the names.
try {
  if (asked === 'sort') localStorage.removeItem('bluebird_forecast_view')
  if (asked === 'chart') localStorage.setItem('bluebird_forecast_view', JSON.stringify({ modeChosen: 'chart' }))
} catch { /* private mode */ }
let current: Knobs = stored()
try {
  const given = params.get('knobs')
  if (given) current = { ...current, ...(JSON.parse(given) as Partial<Knobs>) }
} catch { /* not JSON: the stored knobs stand */ }

const listeners = new Set<() => void>()
function paint() {
  const root = document.documentElement
  for (const [key, value] of Object.entries(current)) root.setAttribute(`data-lab-${key.toLowerCase()}`, String(value))
  root.style.setProperty('--lab-sort-size', `${current.sortSize}px`)
}
paint()
try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* private mode */ }

export function setLab(patch: Partial<Knobs>) {
  current = { ...current, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* private mode */ }
  paint()
  listeners.forEach((f) => f())
  // The tutorial measures its target again on a resize.
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
}
// The stage and its frame are two documents on one origin: a knob set in
// either reaches the other through storage.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  current = stored()
  paint()
  listeners.forEach((f) => f())
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
})
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
export const useLab = () => useSyncExternalStore(subscribe, () => current)
export const labNow = () => current

// Every row's sources by `geoKey`, as `useRowSources` last derived them: the
// chart's naming reads the first, which nothing hands it in the PR.
let sources: ReadonlyMap<string, readonly string[]> = new Map()
const sourceListeners = new Set<() => void>()
export const setLabSources = (map: ReadonlyMap<string, readonly string[]>) => {
  if (map === sources) return
  sources = map
  // After the render that derived them, since a store may not move during one.
  queueMicrotask(() => sourceListeners.forEach((f) => f()))
}
export const labSources = () => sources
export const useLabSourcesVersion = () =>
  useSyncExternalStore((f) => { sourceListeners.add(f); return () => { sourceListeners.delete(f) } }, () => sources)
