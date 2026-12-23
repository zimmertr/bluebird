// The lab's settings as the app reads them inside a lab frame. Local to the
// lab branch: none of this ships.
import { useSyncExternalStore } from 'react'
import { KNOBS, type Knobs } from './spec'

export type Theme = 'dark' | 'light'
export const START = Object.fromEntries(KNOBS.map((k) => [k.key, k.start])) as unknown as Knobs

let current: Knobs = START
let sent = ''
const listeners = new Set<() => void>()
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

/** Called for each message the lab page posts to its frames. */
export function setLab(knobs: Knobs, theme: Theme) {
  const text = theme + JSON.stringify(knobs)
  if (text === sent) return
  sent = text
  current = { ...START, ...knobs }
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  for (const [key, value] of Object.entries(current)) {
    root.setAttribute(`data-lab-${key.toLowerCase()}`, String(value))
    root.style.setProperty(`--lab-${key.toLowerCase()}`, typeof value === 'number' ? `${value}px` : String(value))
  }
  listeners.forEach((f) => f())
}
export const useLab = () => useSyncExternalStore(subscribe, () => current)
export const labNow = () => current
