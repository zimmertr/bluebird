// The Summary lab's settings, its designs and the store the app reads them from.
// Local to the lab branch: none of this ships.
import { useSyncExternalStore } from 'react'

export interface Knobs {
  layout: 'sentence' | 'headline' | 'facts' | 'lines' | 'chips'
  place: 'above' | 'below' | 'side' | 'card'
  align: 'left' | 'center'
  wording: 'full' | 'short'
  showDay: boolean
  showTop: boolean
  showOther: boolean
  showProblem: boolean
  ownLines: boolean
  boldFacts: boolean
  problemMark: 'none' | 'icon' | 'colour'
  phoneLines: number
  word: boolean
  wordText: string
  wordStyle: 'tag' | 'outline' | 'bold' | 'above'
  visual: 'none' | 'score' | 'date' | 'weather'
  graphic: 'none' | 'week' | 'bars' | 'spread'
  graphicPlace: 'beside' | 'under'
  hills: boolean
  sizeDesk: number
  sizePhone: number
  weight: number
  leading: number
  headScale: number
  padY: number
  padX: number
  width: number
  inset: number
  radius: number
  line: number
  box: boolean
  shadow: boolean
  fade: boolean
  underline: boolean
  sideWidth: number
  factBoxes: boolean
  cardGap: number
  cardRadius: number
}

export const COLOURS = [
  ['Summary', 'ground', 'Background', '#193551', '#cbe0f1'],
  ['Summary', 'ground2', 'Background, other end of a fade', '#1d293d', '#eef2f9'],
  ['Summary', 'outer', 'Around it, when it is inset', '#162034', '#f3f6fc'],
  ['Summary', 'line', 'Line or outline', '#45556c', '#9aa0a8'],
  ['Summary', 'text', 'Text', '#ffffff', '#181c21'],
  ['Summary', 'soft', 'Small text', '#cad5e2', '#42474e'],
  ['Summary', 'link', 'Destination names', '#00bcff', '#00639b'],
  ['Summary', 'problem', 'Problem', '#ffd230', '#973c00'],
  ['Opening word', 'wordBg', 'Background', '#ffffff', '#181c21'],
  ['Opening word', 'wordInk', 'Text', '#1d293d', '#eef2f9'],
  ['Opening word', 'wordLine', 'Outline', '#62748e', '#72787f'],
  ['Extras', 'icon', 'Icons', '#74d4ff', '#00639b'],
  ['Extras', 'box', 'Fact boxes', '#253349', '#f8f9ff'],
  ['Extras', 'boxLine', 'Fact box outline', '#45556c', '#c2c8d1'],
  ['Extras', 'dateTop', 'Calendar page, top', '#007bc1', '#007bc1'],
  ['Extras', 'dateTopInk', 'Calendar page, month', '#ffffff', '#ffffff'],
  ['Extras', 'dateBg', 'Calendar page', '#e2e8f0', '#ffffff'],
  ['Extras', 'dateInk', 'Calendar page, day', '#0f172b', '#181c21'],
  ['Extras', 'axis', 'Graphic lines', '#62748e', '#9aa0a8'],
  ['Extras', 'bestMark', 'Best day outline', '#ffffff', '#181c21'],
  ['Extras', 'hillFar', 'Hills behind', '#24476b', '#b5d3ea'],
  ['Extras', 'hillNear', 'Hills in front', '#162f4b', '#8fbbdc'],
  ['Cards', 'well', 'Behind the cards', '#162034', '#f3f6fc'],
  ['Cards', 'card', 'Card', '#162034', '#f3f6fc'],
  ['Cards', 'cardHead', 'Card header', '#253349', '#e8ecf4'],
  ['Cards', 'cardWarn', 'Header with a warning', '#4a3b16', '#fde9a9'],
  ['Cards', 'cardGrave', 'Header with a serious warning', '#5a1f28', '#ffd5d2'],
  ['Cards', 'cardLine', 'Card lines', '#314158', '#c2c8d1'],
  ['Cards', 'cardName', 'Name', '#00bcff', '#00639b'],
  ['Cards', 'cardText', 'Text', '#e2e8f0', '#181c21'],
  ['Cards', 'cardStrong', 'Best window', '#ffffff', '#181c21'],
  ['Cards', 'cardSoft', 'Days under the bars', '#cad5e2', '#2d3238'],
  ['Buttons and bars', 'btnBg', 'Button', '#1d293d', '#eef2f9'],
  ['Buttons and bars', 'btnInk', 'Button icon', '#ffffff', '#181c21'],
  ['Buttons and bars', 'btnLine', 'Button outline', '#62748e', '#72787f'],
  ['Buttons and bars', 'bar', 'Results bar', '#314158', '#e1e6ee'],
  ['Buttons and bars', 'barText', 'Results bar text', '#e2e8f0', '#181c21'],
  ['Buttons and bars', 'tab', 'View that is on', '#007bc1', '#007bc1'],
  ['Buttons and bars', 'tabInk', 'View that is on, text', '#ffffff', '#ffffff'],
  ['Buttons and bars', 'tabOff', 'Other views', '#0f172b', '#ffffff'],
  ['Buttons and bars', 'tabOffInk', 'Other views, text', '#90a1b9', '#42474e'],
  ['Buttons and bars', 'foot', "Phone's arrow row and the note", '#1d293d', '#eef2f9'],
  ['Buttons and bars', 'footInk', 'Their text', '#e2e8f0', '#181c21'],
] as const
export type ColourKey = (typeof COLOURS)[number][1]
export type Palette = Record<ColourKey, string>
export type Theme = 'dark' | 'light'

const paletteOf = (i: 3 | 4) => Object.fromEntries(COLOURS.map((c) => [c[1], c[i]])) as Palette
export const APP: Record<Theme, Palette> = { dark: paletteOf(3), light: paletteOf(4) }

const NOW: Knobs = {
  layout: 'sentence', place: 'above', align: 'left', wording: 'full',
  showDay: true, showTop: true, showOther: true, showProblem: true,
  ownLines: false, boldFacts: false, problemMark: 'none', phoneLines: 0,
  word: true, wordText: 'Overall:', wordStyle: 'tag',
  visual: 'none', graphic: 'none', graphicPlace: 'beside', hills: false,
  sizeDesk: 18, sizePhone: 16, weight: 400, leading: 1.38, headScale: 1.5,
  padY: 12, padX: 16, width: 100, inset: 0, radius: 0, line: 1, box: false, shadow: false, fade: false,
  underline: false, sideWidth: 300, factBoxes: false, cardGap: 0, cardRadius: 0,
}

export interface Setup { knobs: Knobs; dark: Palette; light: Palette }
interface Design { id: string; name: string; what: string; knobs: Partial<Knobs>; dark?: Partial<Palette>; light?: Partial<Palette> }

const BLUE_TAG = { wordBg: '#007bc1', wordInk: '#ffffff', wordLine: '#007bc1' }
export const DESIGNS: readonly Design[] = [
  { id: 'now', name: "What's there now", what: 'The blue band with the solid tag.', knobs: {} },
  { id: 'grey', name: 'Quiet grey', what: 'The same band in the app’s grey, with a bold word and a heavier line.',
    knobs: { wordStyle: 'bold', line: 2 },
    dark: { ground: '#2a3950', line: '#62748e', wordInk: '#ffffff' }, light: { ground: '#dde3ec', line: '#9aa0a8', wordInk: '#181c21' } },
  { id: 'blue', name: 'Bluebird blue', what: 'The app’s own blue, solid, with white text.',
    knobs: { wordStyle: 'bold', underline: true, line: 0, weight: 500 },
    dark: { ground: '#007bc1', text: '#ffffff', link: '#ffffff', wordInk: '#ffffff', soft: '#ffffff', problem: '#ffffff' },
    light: { ground: '#007bc1', text: '#ffffff', link: '#ffffff', wordInk: '#ffffff', soft: '#ffffff', problem: '#ffffff' } },
  { id: 'open', name: 'Open page', what: 'No band at all. Larger words on the page, and the cards become separate tiles.',
    knobs: { word: false, sizeDesk: 22, sizePhone: 18, line: 0, padY: 18, cardGap: 12, cardRadius: 12, leading: 1.35 },
    dark: { ground: '#0f172b', well: '#0f172b', card: '#1d293d', cardHead: '#2a3950', cardLine: '#45556c', foot: '#0f172b' },
    light: { ground: '#e1e6ee', well: '#e1e6ee', card: '#ffffff', cardHead: '#eef2f9', foot: '#e1e6ee' } },
  { id: 'headline', name: 'Headline', what: 'One short line you read first, and the rest small under it.',
    knobs: { layout: 'headline', word: false, sizeDesk: 15, sizePhone: 15, headScale: 1.75, padY: 14 },
    dark: { ground: '#1d293d' }, light: { ground: '#ffffff' } },
  { id: 'note', name: 'Floating note', what: 'A rounded card of its own, lifted off the page above the others.',
    knobs: { inset: 12, radius: 12, box: true, shadow: true },
    dark: { ground: '#2a3950', line: '#62748e', ...BLUE_TAG }, light: { ground: '#ffffff', line: '#c2c8d1', outer: '#e1e6ee', ...BLUE_TAG } },
  { id: 'facts', name: 'Fact boxes', what: 'No sentences. The day, the top destination, its weather and the problem, a box each.',
    knobs: { layout: 'facts', word: false, factBoxes: true, wording: 'short', sizeDesk: 18, sizePhone: 16, problemMark: 'colour' },
    dark: { ground: '#1d293d' }, light: { ground: '#eef2f9' } },
  { id: 'lines', name: 'One line each', what: 'Each sentence on its own line behind an icon, so you can pick one out.',
    knobs: { layout: 'lines', word: false, sizeDesk: 16, sizePhone: 15, problemMark: 'icon', boldFacts: true },
    dark: { ground: '#1d293d' }, light: { ground: '#eef2f9' } },
  { id: 'score', name: 'Score up front', what: 'The best score, large in its colour, beside the sentence.',
    knobs: { visual: 'score', word: false, wording: 'full' },
    dark: { ground: '#253349' }, light: { ground: '#e1e6ee' } },
  { id: 'date', name: 'Calendar page', what: 'The best day as a page torn off a calendar, beside the sentence.',
    knobs: { visual: 'date', word: false, layout: 'headline', headScale: 1.35, sizeDesk: 16, sizePhone: 15 },
    dark: { ground: '#1d293d' }, light: { ground: '#eef2f9' } },
  { id: 'week', name: 'Week at a glance', what: 'A coloured tile for every day, how good it is for most destinations, beside a headline.',
    knobs: { graphic: 'week', layout: 'headline', word: false, sizeDesk: 15, sizePhone: 15, headScale: 1.5, wording: 'short' },
    dark: { ground: '#1d293d' }, light: { ground: '#ffffff' } },
  { id: 'spread', name: 'Where everyone lands', what: 'Every destination as a dot on one scale, with the best one named.',
    knobs: { graphic: 'spread', graphicPlace: 'under', word: false, wording: 'short', sizeDesk: 17, sizePhone: 16 },
    dark: { ground: '#1d293d' }, light: { ground: '#f8f9ff' } },
  { id: 'hills', name: 'Mountain sky', what: 'The words stand in a sky over a ridge line, in each theme’s own light.',
    knobs: { hills: true, fade: true, word: false, layout: 'headline', headScale: 1.6, sizeDesk: 16, sizePhone: 15, padY: 18, line: 0, weight: 500 },
    dark: { ground: '#0f2440', ground2: '#2b5c86', soft: '#e2e8f0', link: '#74d4ff' }, light: { ground: '#d9ecfa', ground2: '#f6fbff', soft: '#2d3238' } },
  { id: 'chips', name: 'One thin strip', what: 'As little height as it can take: the facts in a row of chips.',
    knobs: { layout: 'chips', wording: 'short', sizeDesk: 14, sizePhone: 14, padY: 8, word: true, wordStyle: 'bold', problemMark: 'icon' },
    dark: { ground: '#253349', wordInk: '#ffffff', box: '#1d293d' }, light: { ground: '#e1e6ee', wordInk: '#181c21' } },
  { id: 'card', name: 'First card', what: 'The summary is the first card in the row. A phone opens on it, and the next press is the first destination.',
    knobs: { place: 'card', layout: 'lines', word: true, wordText: 'All destinations', wordStyle: 'above', graphic: 'bars', graphicPlace: 'under', sizeDesk: 15, sizePhone: 17, line: 1, boldFacts: true, sideWidth: 320 },
    dark: { ground: '#2a3950', wordInk: '#ffffff' }, light: { ground: '#d9ecfa', wordInk: '#181c21' } },
  { id: 'side', name: 'Side column', what: 'A column down the left at a desk, the cards beside it. A phone shows two lines and More.',
    knobs: { place: 'side', layout: 'headline', word: false, sideWidth: 320, sizeDesk: 15, sizePhone: 16, headScale: 1.6, phoneLines: 2, ownLines: true, padY: 18, graphic: 'week', graphicPlace: 'under' },
    dark: { ground: '#1d293d' }, light: { ground: '#ffffff' } },
]

export const setupOf = (id: string): Setup => {
  const d = DESIGNS.find((x) => x.id === id) ?? DESIGNS[0]
  return { knobs: { ...NOW, ...d.knobs }, dark: { ...APP.dark, ...d.dark }, light: { ...APP.light, ...d.light } }
}

let current: Setup = setupOf('now')
const listeners = new Set<() => void>()
/** Called by the lab page on each of its frames. */
export function setLab(setup: Setup, theme: Theme) {
  current = setup
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  for (const [key, hex] of Object.entries(setup[theme])) root.style.setProperty(`--c-${key}`, hex)
  listeners.forEach((f) => f())
}
export const useLab = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => current).knobs
