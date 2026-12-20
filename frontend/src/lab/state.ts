// The combined Summary lab's settings, its layouts and the store the app reads
// them from. Local to the lab branch: none of this ships.
import { useSyncExternalStore } from 'react'
import { type LeadSetup, leadSetupOf } from './leadState'

export type Layout =
  | 'now' | 'pick' | 'days' | 'timeline' | 'grid' | 'brief' | 'groups' | 'compare' | 'skyline' | 'weather' | 'questions'
  | 'board' | 'scatter' | 'story' | 'tiles' | 'dials'
export type Axis = 'temp' | 'wind' | 'elevation' | 'freeze' | 'depth' | 'score'
export interface Knobs {
  layout: Layout
  // What is in it
  overall: 'sentences' | 'short' | 'headline' | 'none'
  overallPlace: 'top' | 'bottom'
  word: boolean
  wordText: string
  wordStyle: 'tag' | 'bold'
  count: number
  countPhone: number
  score: boolean
  window: boolean
  bars: boolean
  weather: boolean
  ground: boolean
  metrics: boolean
  warnings: boolean
  elevation: boolean
  remove: boolean
  notes: boolean
  // How it is drawn
  scoreStyle: 'badge' | 'ring' | 'plain' | 'dot'
  barStyle: 'bars' | 'blocks' | 'line'
  bestMark: 'outline' | 'fill' | 'none'
  boxes: 'filled' | 'outlined' | 'none'
  split: number
  perDay: number
  goodAt: number
  fairAt: number
  xAxis: Axis
  yAxis: Axis
  // Sizes
  textDesk: number
  textPhone: number
  headScale: number
  overallScale: number
  scoreSize: number
  leading: number
  pad: number
  gap: number
  radius: number
  line: number
  shadow: boolean
}

export const COLOURS = [
  ['The page', 'page', 'Background', '#162034', '#f3f6fc'],
  ['The page', 'text', 'Text', '#ffffff', '#181c21'],
  ['The page', 'soft', 'Small text', '#cad5e2', '#42474e'],
  ['The page', 'link', 'Destination names', '#00bcff', '#00639b'],
  ['The page', 'line', 'Lines', '#45556c', '#c2c8d1'],
  ['Overall summary', 'overall', 'Background', '#1d293d', '#ffffff'],
  ['Overall summary', 'overallText', 'Text', '#ffffff', '#181c21'],
  ['Overall summary', 'wordBg', 'Opening word, background', '#007bc1', '#007bc1'],
  ['Overall summary', 'wordInk', 'Opening word, text', '#ffffff', '#ffffff'],
  ['Boxes', 'box', 'Box', '#1d293d', '#ffffff'],
  ['Boxes', 'boxLine', 'Box outline', '#45556c', '#c2c8d1'],
  ['Boxes', 'main', 'The box that leads', '#253349', '#e8f3fc'],
  ['Boxes', 'on', 'The one picked', '#007bc1', '#007bc1'],
  ['Boxes', 'onInk', 'The one picked, text', '#ffffff', '#ffffff'],
  ['Graphics', 'best', 'Best day or hours', '#ffffff', '#181c21'],
  ['Graphics', 'bestFill', 'Best day, filled', '#2a3950', '#dcecf9'],
  ['Graphics', 'empty', 'Empty part of a bar or dial', '#314158', '#d4dae3'],
  ['Graphics', 'icon', 'Icons', '#74d4ff', '#00639b'],
  ['Graphics', 'problem', 'Problem', '#ffd230', '#973c00'],
  ['Graphics', 'freeze', 'Freezing level', '#74d4ff', '#007bc1'],
  ['Scenery', 'skyTop', 'Sky, top', '#1d293d', '#b9ddf6'],
  ['Scenery', 'skyFoot', 'Sky, bottom', '#3c5f80', '#f0f8fe'],
  ['Scenery', 'snow', 'Snow caps', '#e2e8f0', '#ffffff'],
  ['Buttons and bars', 'btnBg', 'Button', '#1d293d', '#eef2f9'],
  ['Buttons and bars', 'btnInk', 'Button icon', '#ffffff', '#181c21'],
  ['Buttons and bars', 'btnLine', 'Button outline', '#62748e', '#72787f'],
  ['Buttons and bars', 'bar', 'Results bar', '#314158', '#e1e6ee'],
  ['Buttons and bars', 'barText', 'Results bar text', '#e2e8f0', '#181c21'],
  ['Buttons and bars', 'tab', 'View that is on', '#007bc1', '#007bc1'],
  ['Buttons and bars', 'tabInk', 'View that is on, text', '#ffffff', '#ffffff'],
  ['Buttons and bars', 'tabOff', 'Other views', '#0f172b', '#ffffff'],
  ['Buttons and bars', 'tabOffInk', 'Other views, text', '#90a1b9', '#42474e'],
] as const
export type ColourKey = (typeof COLOURS)[number][1]
export type Palette = Record<ColourKey, string>
export type Theme = 'dark' | 'light'
const paletteOf = (i: 3 | 4) => Object.fromEntries(COLOURS.map((c) => [c[1], c[i]])) as Palette
export const APP: Record<Theme, Palette> = { dark: paletteOf(3), light: paletteOf(4) }

const BASE: Knobs = {
  layout: 'now', overall: 'sentences', overallPlace: 'top', word: true, wordText: 'Overall:', wordStyle: 'tag',
  count: 5, countPhone: 5, score: true, window: true, bars: true, weather: true, ground: false, metrics: true, warnings: true, elevation: false, remove: false, notes: true,
  scoreStyle: 'badge', barStyle: 'bars', bestMark: 'outline', boxes: 'filled', split: 50, perDay: 3, goodAt: 70, fairAt: 40, xAxis: 'temp', yAxis: 'wind',
  textDesk: 14, textPhone: 15, headScale: 1.5, overallScale: 1.15, scoreSize: 36, leading: 1.4, pad: 14, gap: 12, radius: 10, line: 1, shadow: false,
}
export interface Setup { knobs: Knobs; dark: Palette; light: Palette }
type Uses = readonly (keyof Knobs)[]
const ALL: Uses = ['overall', 'overallPlace', 'word', 'wordText', 'wordStyle', 'warnings', 'notes', 'boxes', 'textDesk', 'textPhone', 'headScale', 'overallScale', 'leading', 'pad', 'gap', 'radius', 'line', 'shadow']
interface Design { id: Layout; name: string; what: string; knobs: Partial<Knobs>; uses: Uses; dark?: Partial<Palette>; light?: Partial<Palette> }

export const DESIGNS: readonly Design[] = [
  { id: 'now', name: "What's there now", what: 'The pull request as it stands at 0d07472. Its settings are in the first lab.', knobs: {}, uses: [] },
  { id: 'pick', name: 'Top pick', what: 'One destination large on the left, the next best as a list on the right. Press one to swap it in.',
    knobs: { split: 60, count: 6, scoreSize: 56, headScale: 1.8, bars: true, word: false, overall: 'short', ground: true },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'bars', 'weather', 'ground', 'metrics', 'elevation', 'remove', 'scoreStyle', 'barStyle', 'split', 'scoreSize'] },
  { id: 'days', name: 'Day by day', what: 'A column for each day instead of each destination, with the best places to be that day.',
    knobs: { overall: 'headline', word: false, bestMark: 'fill', perDay: 6, boxes: 'outlined', scoreStyle: 'badge' },
    uses: [...ALL.filter((u) => u !== 'warnings'), 'perDay', 'score', 'metrics', 'bestMark'] },
  { id: 'timeline', name: 'Timeline', what: 'Every destination on one shared time line, so you can see whose good hours overlap.',
    knobs: { overall: 'short', word: true, count: 8, countPhone: 6, barStyle: 'blocks', boxes: 'none', gap: 6, window: true, metrics: false, weather: false },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'barStyle', 'bestMark', 'scoreStyle', 'elevation', 'remove'] },
  { id: 'grid', name: 'Places by days', what: 'A grid of scores, destinations down and days across. The overall summary is its first row.',
    knobs: { overall: 'headline', word: false, count: 6, countPhone: 8, boxes: 'none', gap: 4, radius: 6 },
    uses: [...ALL, 'count', 'countPhone', 'bestMark', 'elevation', 'remove'] },
  { id: 'brief', name: 'Written briefing', what: 'No cards. A headline and short paragraphs in columns, the way a forecaster would write it.',
    knobs: { overall: 'sentences', word: false, count: 6, countPhone: 2, boxes: 'none', textDesk: 15, textPhone: 16, headScale: 1.7, leading: 1.5, scoreStyle: 'badge', ground: true, metrics: false, bars: false, scoreSize: 18 },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'weather', 'ground', 'elevation', 'scoreStyle'],
    dark: { page: '#1d293d' }, light: { page: '#ffffff' } },
  { id: 'groups', name: 'Good, fair, poor', what: 'Destinations sorted into three groups, each with its best window or the reason it is not better.',
    knobs: { overall: 'short', word: true, count: 18, countPhone: 6, goodAt: 70, fairAt: 55, scoreStyle: 'badge', weather: true, pad: 12 },
    uses: [...ALL, 'count', 'countPhone', 'goodAt', 'fairAt', 'score', 'window', 'weather', 'scoreStyle', 'remove'] },
  { id: 'compare', name: 'Side by side', what: 'One table. A column for each destination, a row for each thing you care about, the best in each row marked.',
    knobs: { overall: 'short', word: true, count: 6, countPhone: 3, boxes: 'none', bestMark: 'fill', ground: true, elevation: false, pad: 10 },
    uses: [...ALL, 'count', 'countPhone', 'window', 'ground', 'elevation', 'bestMark', 'scoreStyle', 'remove'] },
  { id: 'skyline', name: 'Skyline', what: 'Each destination as a peak at its real height, coloured by its score, with the freezing level across them.',
    knobs: { overall: 'short', word: false, count: 10, countPhone: 6, boxes: 'none', ground: false, weather: false, metrics: true, bars: false },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'weather', 'ground', 'metrics', 'elevation', 'scoreStyle'] },
  { id: 'weather', name: 'Weather app', what: 'Like the weather app on your phone: one place at a time, a large temperature, then its hours and its days.',
    knobs: { overall: 'short', word: true, count: 8, countPhone: 18, headScale: 1.6, scoreStyle: 'badge', scoreSize: 24, metrics: true, weather: false, boxes: 'filled' },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'weather', 'metrics', 'bars', 'scoreStyle', 'bestMark'] },
  { id: 'questions', name: 'Questions', what: 'When should I go, where is best, what will it be like and what should I watch for, each with its answer.',
    knobs: { overall: 'none', headScale: 1.35, count: 3, countPhone: 2, warnings: true },
    uses: [...ALL, 'count', 'countPhone', 'score', 'metrics', 'scoreStyle', 'bestMark'] },
  { id: 'board', name: 'Leaderboard', what: 'A ranked list with a bar for each score. Many destinations at once, a line each.',
    knobs: { overall: 'sentences', word: true, count: 8, countPhone: 7, boxes: 'none', gap: 4, weather: true, metrics: false },
    uses: [...ALL, 'count', 'countPhone', 'window', 'weather', 'metrics', 'elevation', 'remove'] },
  { id: 'scatter', name: 'Plotted', what: 'Every destination plotted by two things you choose, such as cold against wind. Press one to read about it.',
    knobs: { overall: 'short', word: true, count: 18, countPhone: 18, split: 62, boxes: 'filled', bars: true, ground: true },
    uses: [...ALL, 'count', 'countPhone', 'split', 'xAxis', 'yAxis', 'score', 'window', 'weather', 'ground', 'metrics', 'bars', 'barStyle', 'scoreStyle', 'elevation'] },
  { id: 'story', name: 'One page at a time', what: 'The overall summary fills the first page, then one destination to a page, with very large type.',
    knobs: { overall: 'sentences', word: false, headScale: 2.2, count: 8, countPhone: 18, scoreSize: 84, boxes: 'none', overallScale: 1.4, ground: true, metrics: false },
    uses: [...ALL.filter((u) => !/^(overall|overallPlace|word.*)$/.test(u)), 'count', 'countPhone', 'score', 'window', 'weather', 'ground', 'metrics', 'bars', 'barStyle', 'scoreStyle', 'scoreSize', 'elevation', 'remove'] },
  { id: 'tiles', name: 'Tiles', what: 'A wall of tiles in different sizes: the best place, the week, the runners-up, the conditions and what to watch for.',
    knobs: { overall: 'short', word: true, count: 6, countPhone: 2, scoreSize: 52, headScale: 1.5, gap: 10 },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'weather', 'ground', 'bestMark', 'scoreStyle', 'scoreSize'] },
  { id: 'dials', name: 'Dials', what: 'Cards again, with the score as a ring and four short meters for what it lost points to. No sentences.',
    knobs: { overall: 'short', word: false, count: 5, countPhone: 2, scoreStyle: 'ring', scoreSize: 30, bars: true, barStyle: 'blocks', weather: false, metrics: false, boxes: 'filled', pad: 12 },
    uses: [...ALL, 'count', 'countPhone', 'score', 'window', 'bars', 'barStyle', 'weather', 'metrics', 'scoreStyle', 'scoreSize', 'elevation', 'remove'] },
]
export const setupOf = (id: string): Setup => {
  const d = DESIGNS.find((x) => x.id === id) ?? DESIGNS[0]
  return { knobs: { ...BASE, ...d.knobs, layout: d.id }, dark: { ...APP.dark, ...d.dark }, light: { ...APP.light, ...d.light } }
}

let current: Setup = setupOf('now')
let lead: LeadSetup = leadSetupOf('now')
const listeners = new Set<() => void>()
/** Called by the lab page on each of its frames. */
export function setLab(setup: Setup, theme: Theme, summary: LeadSetup) {
  current = setup
  lead = summary
  for (const [key, hex] of Object.entries(summary[theme])) document.documentElement.style.setProperty(`--l-${key}`, hex)
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  root.dataset.lab = setup.knobs.layout
  for (const [key, hex] of Object.entries(setup[theme])) root.style.setProperty(`--c-${key}`, hex)
  listeners.forEach((f) => f())
}
export const useLead = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => lead).knobs
export const useLab = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f) } }, () => current).knobs
