// Lab for issue 1124: which end each ranking opens on, and where the Lowest
// and Highest control stands. Local to the lab branch: none of this ships.
import type { MetricFamily } from '../metrics'

export const TITLE = 'Ranking direction (#1124)'
export const INTRO = 'Pick a ranking in a frame and watch which end it opens on, and whether a control moves that you did not press. Each frame is the real app on made-up weather.'

type End = 'low' | 'high'
export interface Knobs {
  design: 'today' | 'b' | 'c'
  cStyle: 'arrowAll' | 'arrowActive' | 'mark' | 'wordActive'
  aqi: End; precip: End; wind: End; cloud_deck: End; temp: End; freeze: End; snowfall: End; snow_depth: End
}
export interface Knob {
  key: keyof Knobs; label: string; group: string; kind: 'select' | 'range' | 'check' | 'text'
  options?: [string, string][]; min?: number; max?: number; step?: number; unit?: string
  start: Knobs[keyof Knobs]; when?: (k: Knobs) => boolean; note?: string
}
const ENDS: [string, string][] = [['low', 'Lowest first'], ['high', 'Highest first']]
const end = (key: MetricFamily, label: string, start: End, note?: string): Knob =>
  ({ key, label, group: 'Which end each metric opens on (B and C)', kind: 'select', options: ENDS, start, when: (k) => k.design !== 'today', note })

export const KNOBS: Knob[] = [
  { key: 'design', label: 'Design', group: 'Design', kind: 'select', start: 'today',
    options: [['today', "Today: one direction for all eight metrics"], ['b', 'B: each metric keeps its own, shared buttons'], ['c', 'C: each metric keeps its own, on its row']],
    note: 'Today: pick Wind, then Cloud deck, then the score, and watch Lowest and Highest. B: the same buttons, but each metric remembers its own end. C: no shared buttons.' },
  { key: 'cStyle', label: 'C: the control', group: 'Design', kind: 'select', start: 'arrowAll', when: (k) => k.design === 'c',
    options: [['arrowAll', 'An arrow on every row'], ['arrowActive', 'An arrow on the ranked row only'], ['mark', 'The ranked row’s ring is the arrow'], ['wordActive', 'The word on the ranked row only']],
    note: 'Press an arrow to turn that metric over. With the ring as the arrow, press the ranked row’s ring again to turn it.' },
  end('aqi', 'AQI', 'low'),
  end('precip', 'Precipitation', 'low'),
  end('wind', 'Wind', 'low'),
  end('cloud_deck', 'Cloud deck', 'high', 'Highest first lists the clearest summits. Today it opens on the lowest cloud.'),
  end('temp', 'Temperature', 'high'),
  end('freeze', 'Freezing level', 'high'),
  end('snowfall', 'Snowfall', 'low'),
  end('snow_depth', 'Snow depth', 'low'),
]
export const PRESETS: { name: string; knobs: Partial<Knobs> }[] = [
  { name: "A hiker's ends", knobs: { temp: 'high', freeze: 'high', snowfall: 'low', snow_depth: 'low' } },
  { name: "A skier's ends", knobs: { temp: 'low', freeze: 'low', snowfall: 'high', snow_depth: 'high' } },
  { name: 'All four lowest', knobs: { temp: 'low', freeze: 'low', snowfall: 'low', snow_depth: 'low' } },
]

export interface FrameSpec { id: string; label: string; w: number; h: number; src: string; steps: string; origin?: string; first?: boolean }
const dayOf = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
const SRC = `/?list=wa-bakers-dozen&mode=days&d1=${dayOf(0)}&d2=${dayOf(3)}`
export const FRAMES: FrameSpec[] = [
  { id: 'desk', label: 'Desk', w: 1380, h: 1040, src: SRC, steps: 'desk', first: true },
  { id: 'phone', label: 'Phone', w: 390, h: 844, src: SRC, steps: 'phone', first: true },
  { id: 'small', label: 'Small phone', w: 360, h: 740, src: SRC, steps: 'phone' },
]

type Step = (d: Document) => HTMLElement | null | undefined | 'skip'
const button = (d: Document, named: (b: HTMLButtonElement) => boolean) => [...d.querySelectorAll('button')].find(named)
const analyze: Step = (d) => button(d, (b) => b.textContent === 'Analyze' && !b.disabled && b.getAttribute('aria-disabled') !== 'true')
/** Holds until the report's rows are drawn, then a second more, since the report closes the controls. */
const report = (): Step => {
  let seen = 0
  return (d) => {
    if (!d.querySelector('table tbody tr')) return null
    seen += 1
    return seen > 4 ? 'skip' : null
  }
}
export const SCENARIOS: Record<string, Step[]> = {
  desk: [
    analyze,
    report(),
    (d) => button(d, (b) => (b.getAttribute('aria-label') ?? '').startsWith('Open controls')),
    (d) => button(d, (b) => b.textContent?.startsWith('Destinations') === true && b.getAttribute('aria-expanded') === 'true') ?? 'skip',
    (d) => button(d, (b) => b.textContent?.startsWith('Forecast') === true && b.getAttribute('aria-expanded') === 'true') ?? 'skip',
    (d) => button(d, (b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith('Metrics') && b.getAttribute('aria-expanded') === 'false'),
  ],
  phone: [
    analyze,
    report(),
    (d) => button(d, (b) => /controls/i.test(b.getAttribute('aria-label') ?? b.textContent ?? '') && b.getAttribute('role') !== 'tab'),
    (d) => [...d.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) => t.textContent === 'Metrics'),
  ],
}
export const API = (_url: URL, _init?: RequestInit): unknown => undefined
