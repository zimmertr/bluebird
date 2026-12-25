// Lab for issue #1155: one Hazards column in place of Wildfire, Closure and
// Avalanche danger. Local to the lab branch: none of this ships. The knobs
// live in one object kept in this browser, and `?knobs=` (the Export JSON
// text) sets them.
import { useSyncExternalStore } from 'react'
import { AVALANCHE_AGREED_KEY, AVALANCHE_TERMS } from '../utils/viewPrefs'

export interface Knobs {
  /** The table's danger columns: today's three, or one column of the Summary's labels or of plain words. */
  layout: 'columns' | 'labels' | 'text'
  /** Whether unhealthy air (AQI over 150) joins the column. */
  air: 'out' | 'in'
  /** Whether a wildfire's label says how far it is. */
  fire: 'word' | 'miles'
  /** The column's heading. */
  heading: 'Hazards' | 'Dangers' | 'Warnings'
  /** Where the column stands: where Wildfire stands now, or after Best window. */
  place: 'end' | 'lead'
}

export const START: Knobs = { layout: 'labels', air: 'in', fire: 'word', heading: 'Hazards', place: 'end' }
const KEY = 'bblab-1155'

function stored(): Knobs {
  try {
    return { ...START, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Knobs>) }
  } catch {
    return START
  }
}

const params = new URLSearchParams(location.search)
/** The lab is on for a tab opened with `?lab=1155`, and stays on through the app's own address rewrites. */
let on = params.get('lab') === '1155'
try {
  if (on) sessionStorage.setItem('bblab', '1155')
  else on = sessionStorage.getItem('bblab') === '1155'
} catch { /* private mode */ }
export const LAB_ON = on

let current: Knobs = stored()
try {
  const given = params.get('knobs')
  if (given) current = { ...current, ...(JSON.parse(given) as Partial<Knobs>) }
} catch { /* not JSON: the stored knobs stand */ }
try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* private mode */ }

if (LAB_ON) {
  try {
    // The lab's report runs on the table view with the Avalanche danger
    // layer's notice already agreed to, so its ratings reach the table.
    localStorage.removeItem('bluebird_forecast_view')
    localStorage.setItem(AVALANCHE_AGREED_KEY, JSON.stringify({ terms: AVALANCHE_TERMS, at: Date.now() }))
  } catch { /* private mode */ }
}

const listeners = new Set<() => void>()
export function setLab(patch: Partial<Knobs>) {
  current = { ...current, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(current)) } catch { /* private mode */ }
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
/** The knobs, or today's layout when the lab is off. */
export function useLab(): Knobs {
  const knobs = useSyncExternalStore(subscribe, () => current)
  return LAB_ON ? knobs : { ...START, layout: 'columns' }
}

/** The phone-sized frame's own copy of the app: it draws no panel and follows the stage's knobs. */
export const IN_FRAME = window.top !== window
// The stage and its frame are two documents on one origin: a knob set in
// either reaches the other through storage.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY || e.newValue === null) return
  try {
    current = { ...START, ...(JSON.parse(e.newValue) as Partial<Knobs>) }
    listeners.forEach((f) => f())
  } catch { /* not ours */ }
})
