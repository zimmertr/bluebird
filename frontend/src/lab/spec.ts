// Lab for issue 1131: what a sideways phone and an upright tablet get in
// place of a stretched phone layout. Local to the lab branch: none of this
// ships.
export const TITLE = 'Sideways phone and upright tablet (#1131)'
export const INTRO = 'The real app at the sizes the issue names, on made-up weather. A caps the widths. B also stands the results beside the map on a short, wide screen. C starts the desk layout at 768px. These frames have a mouse, not a finger, so nothing here tests a press.'

export interface Knobs {
  layout: 'today' | 'a' | 'b' | 'c'
  state: 'report' | 'table' | 'empty' | 'controls'
  capRows: boolean; rowRule: 'fixed' | 'half' | 'halfmin'; rowCap: number; rowAlign: 'left' | 'centre'
  capSheets: boolean; sheetCap: number; sheetAlign: 'centre' | 'left' | 'right'
  sideW: number; sideAt: 'right' | 'left'; sideBelow: number
}
export interface Knob {
  key: keyof Knobs; label: string; group: string; kind: 'select' | 'range' | 'check' | 'text'
  options?: [string, string][]; min?: number; max?: number; step?: number; unit?: string
  start: Knobs[keyof Knobs]; when?: (k: Knobs) => boolean; note?: string
}
const caps = (k: Knobs) => k.layout === 'a' || k.layout === 'b'
const side = (k: Knobs) => k.layout === 'b'
export const KNOBS: Knob[] = [
  { key: 'layout', label: 'Layout', group: 'Layout', kind: 'select', start: 'today',
    options: [['today', 'Today: the phone layout, stretched'], ['a', 'A: cap the widths'], ['b', 'B: cap, and results beside the map when short and wide'], ['c', 'C: the desk layout from 768px wide']],
    note: 'C moves the line for every screen 768px or wider, so a sideways phone gets the desk layout too. Its frames reload from a second server.' },
  { key: 'state', label: 'Show', group: 'Layout', kind: 'select', start: 'report',
    options: [['report', 'After a run, the view it opens on'], ['table', 'After a run, the table'], ['empty', 'Before a run'], ['controls', 'After a run, controls open']] },
  { key: 'capRows', label: 'Cap the rows', group: 'A: widths', kind: 'check', start: true, when: caps },
  { key: 'rowRule', label: 'Rows stop at', group: 'A: widths', kind: 'select', start: 'half', when: (k) => caps(k) && k.capRows,
    options: [['half', 'Half the screen, or 448px where half is under 392px'], ['halfmin', 'Half the screen, never under 448px'], ['fixed', 'One width, set below']],
    note: 'The controls button shows its dates and model whole once the rows are 436px wide. Half of an 820px tablet is 410px and half of an 844px phone is 422px, so the first rule still cuts it there; the second does not.' },
  { key: 'rowCap', label: 'That width', group: 'A: widths', kind: 'range', min: 320, max: 800, step: 4, start: 392, when: (k) => caps(k) && k.capRows && k.rowRule === 'fixed',
    note: 'The search bar, and under it Legend, Layers and Analyze. 392px is the desk’s search bar.' },
  { key: 'rowAlign', label: 'Rows stand', group: 'A: widths', kind: 'select', start: 'left', options: [['left', 'At the left'], ['centre', 'In the middle']], when: (k) => caps(k) && k.capRows },
  { key: 'capSheets', label: 'Cap the sheets', group: 'A: widths', kind: 'check', start: true, when: caps,
    note: 'Controls, Legend, Layers, Messages, Columns and Models. The results keep the whole width.' },
  { key: 'sheetCap', label: 'Sheets stop at', group: 'A: widths', kind: 'range', min: 360, max: 900, step: 10, start: 480, when: (k) => caps(k) && k.capSheets },
  { key: 'sheetAlign', label: 'Sheets stand', group: 'A: widths', kind: 'select', start: 'centre', options: [['centre', 'In the middle'], ['left', 'At the left'], ['right', 'At the right']], when: (k) => caps(k) && k.capSheets },
  { key: 'sideW', label: 'Results’ width', group: 'B: results beside the map', kind: 'range', min: 280, max: 640, step: 10, start: 420, when: side },
  { key: 'sideAt', label: 'Results stand', group: 'B: results beside the map', kind: 'select', start: 'right', options: [['right', 'At the right'], ['left', 'At the left']], when: side },
  { key: 'sideBelow', label: 'On screens shorter than', group: 'B: results beside the map', kind: 'range', min: 380, max: 700, step: 10, start: 500, when: side,
    note: 'And wider than tall. A taller screen keeps its results across the bottom.' },
]
export const PRESETS: { name: string; knobs: Partial<Knobs> }[] = []

export interface FrameSpec { id: string; label: string; w: number; h: number; src: string; steps: string; first?: boolean }
const dayOf = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
const SRC = `/?list=wa-bakers-dozen&mode=days&d1=${dayOf(0)}&d2=${dayOf(2)}`
const frame = (id: string, label: string, w: number, h: number, first = false): FrameSpec => ({ id, label, w, h, src: SRC, steps: '', first })
export const FRAMES: FrameSpec[] = [
  frame('side960', 'Your phone, sideways', 960, 386, true),
  frame('side844', 'A phone, sideways', 844, 390),
  frame('tab820', 'A tablet, upright', 820, 1180, true),
  frame('tab768', 'A small tablet, upright', 768, 1024),
  frame('tabwide', 'A tablet, sideways', 1180, 820),
  frame('phone', 'A phone, upright', 390, 844),
  frame('desk', 'A desk', 1280, 800),
]
/** Where a frame loads from and what it does first, for the settings in force. */
export const frameOf = (spec: FrameSpec, knobs: Knobs) => ({
  // The desk line is fixed when the app is built, so design C is a second server.
  origin: knobs.layout === 'c' ? `${location.protocol}//${location.hostname}:8132` : '',
  steps: knobs.state,
  src: knobs.state === 'empty' ? '/' : spec.src,
})

type Step = (d: Document) => HTMLElement | null | undefined | 'skip'
const button = (d: Document, named: (b: HTMLButtonElement) => boolean) => [...d.querySelectorAll('button')].find(named)
const analyze: Step = (d) => button(d, (b) => b.textContent === 'Analyze' && !b.disabled && b.getAttribute('aria-disabled') !== 'true')
const report = (): Step => {
  let seen = 0
  return (d) => {
    if (!d.querySelector('table tbody tr')) return null
    seen += 1
    return seen > 4 ? 'skip' : null
  }
}
export const SCENARIOS: Record<string, Step[]> = {
  empty: [],
  report: [analyze, report()],
  table: [analyze, report(), (d) => button(d, (b) => b.getAttribute('aria-label') === 'Show table only' && !b.disabled)],
  controls: [analyze, report(), (d) => button(d, (b) => /controls/i.test(b.getAttribute('aria-label') ?? b.textContent ?? '') && b.getAttribute('role') !== 'tab')],
}
export const API = (_url: URL, _init?: RequestInit): unknown => undefined
