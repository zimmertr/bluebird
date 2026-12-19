import type { DestinationResult, SortBy } from '../../types'
import { type RankedOver, SCORE_NOUN, rankedPhrase, sentenceNoun } from '../../metrics'
import { dayKey } from '../calendar/calendarDates'
import { HOUR_MS } from '../forecastWindow'
import { isCloudDeckMark } from '../cloudDeckMark'
import { grouped } from '../numbers'
import { CLOUD_DECK_CEILING_FT } from '../openMeteoAggregate'
import { geoKey } from '../points'
import { SNOW_DEPTH_CEILING_IN } from '../snowCeiling'
import { BEST_WINDOW, bestWindowLabel } from '../score/bestWindow'
import { solarDay } from '../score/daylight'
import { FACTORS, type Factor, LOSS_CURVES, ramp, visibilityLoss } from '../score/factors'
import { COLUMNS } from '../tableColumns'
import { cellText } from './resultsCells'

/**
 * The report in plain words (#956, record 0474): a paragraph saying how the
 * forecast looks, which day is best, what scores highest and what most of the
 * destinations share that is wrong, then the top rows with a sentence each.
 *
 * Every sentence and word here was approved by the maintainer on 2026-12-18,
 * so a change to one is a change to ask about. It reads the rows the table
 * shows, over each row's own best window, and fetches nothing.
 */

/** The narrowest a card beside others gets, and what the two arrows and their edges take of the row. */
export const PICK_MIN_PX = 280
export const PICK_ARROWS_PX = 78
/** The width the cards stand side by side from, `@4xl` in `SUMMARY`. */
export const PICKS_ACROSS_PX = 896

/**
 * How many cards the results have room for (record 0480): as many as fit at
 * their narrowest, where there are rows to turn to with the arrows beside them,
 * and one at a time where there is no room for two with their arrows (record
 * 0482).
 */
export function pickCount(widthPx: number, rows: number): number {
  if (widthPx < PICKS_ACROSS_PX) return 1
  const all = Math.floor(widthPx / PICK_MIN_PX)
  return rows <= all ? all : Math.floor((widthPx - PICK_ARROWS_PX) / PICK_MIN_PX)
}

/** What names the hour a Current report is about, where a window's card says `Best window`. */
export const RIGHT_NOW = 'Right now'

/** A piece of the paragraph: words, or a destination the reader can press. */
export type SummaryPart = string | { row: DestinationResult }

export interface SummaryPick {
  row: DestinationResult
  /** What ranks the report, as the pick's badge prints it. */
  value: string
  /** What its hours are called, if anything, and when they are, or null for a row with no score. */
  covers: string
  when: string | null
  /** The weather over them, in a sentence, and the freezing level and the snow in another. */
  weather: string
}

interface ResultsParagraph {
  lead: SummaryPart[]
  /** What the scores leave out, under the picks. */
  notes: string[]
}

export interface SummaryInputs {
  /** The displayed rows in ranking order. */
  rows: readonly DestinationResult[]
  /** Every row those were cut from, in the same order, which an average is over. */
  field: readonly DestinationResult[]
  times: readonly number[]
  sortBy: SortBy
  sortDesc: boolean
  byScore: boolean
  over: RankedOver
  nowMs: number
  /** The first row picked, as the reader pages through them, and how many. The paragraph is about every row whichever are shown. */
  start?: number
  count?: number
}

// Where a forecast reads as good or poor for everyone: the score's green
// starts at 85, and under 40 at least one problem is serious.
const GOOD_SCORE = 85
const POOR_SCORE = 40

// What a factor costs before its word is worth saying, before it is a problem
// the paragraph names, and before its strongest word. 21 and 49 are the marks
// the wind and precipitation curves are drawn through (`LOSS_CURVES`).
const NOTICED_LOSS = 5
const PROBLEM_LOSS = 21
const SEVERE_LOSS = 49
// Rain is named sooner than the rest, since a reader packs for it.
const NOTICED_PRECIP_LOSS = 2
// Under what three decimals can print, an hour is dry.
const DRY_IN_HR = 0.0005

const SKY = ['clear', 'above the clouds', 'cloudy', 'under low cloud', 'in the clouds'] as const
// How far over a destination a deck stands before it is cloud and not low cloud.
const LOW_CLOUD_FT = 2500
const COLD = ['cold', 'very cold', 'bitterly cold'] as const
const HEAT = ['warm', 'hot', 'very hot'] as const
// Between the two flat ends of the temperature curve, so it parts cold from heat.
const MILD_F = 60
const WIND = ['light wind', 'some wind', 'strong wind', 'very strong wind'] as const
const RAIN = ['a little rain', 'light rain', 'moderate rain', 'heavy rain'] as const
const SNOW = ['a little snow', 'light snow', 'moderate snow', 'heavy snow'] as const
const AIR = ['moderate air quality', 'poor air quality', 'very poor air quality'] as const

/** How many of the ascending marks `v` has reached. */
const tier = (v: number, marks: readonly number[]) => marks.filter((m) => v >= m).length

const windWord = (mph: number) => WIND[tier(mph, [12.5, 20, 30])]
// The National Weather Service's own classes of intensity, in inches an hour.
const precipWord = (inHr: number, snow: boolean) => (snow ? SNOW : RAIN)[tier(inHr, [0.01, 0.1, 0.3])]
// Open-Meteo counts an inch of water as seven of snow, so this is most of it
// falling as snow. By the temperature where a forecast carries no snowfall.
const SNOW_PER_WATER = 7
const fellAsSnow = (r: Reading) =>
  r.snowfall === null ? r.temp !== null && r.temp <= 32 : r.snowfall * 2 >= (r.precip ?? 0) * SNOW_PER_WATER
// The EPA's bands: moderate to 100, then unhealthy for some and for everyone.
const airWord = (aqi: number) => AIR[aqi <= 100 ? 0 : aqi <= 150 ? 1 : 2]

/**
 * The verbs of hours ahead, of the hour it is, and of hours already over.
 * `be` and `have` follow one destination, `are` and `hold` several.
 */
const VERBS = {
  ahead: { look: 'looks', be: 'should be', have: 'should have', are: 'should be', hold: 'should have', is: 'is', vary: 'varies', scores: 'scores', score: 'score', owns: 'has', own: 'have' },
  now: { look: 'looks', be: 'is', have: 'has', are: 'are', hold: 'have', is: 'is', vary: 'varies', scores: 'scores', score: 'score', owns: 'has', own: 'have' },
  past: { look: 'looked', be: 'was', have: 'had', are: 'were', hold: 'had', is: 'was', vary: 'varied', scores: 'scored', score: 'scored', owns: 'had', own: 'had' },
} as const

/** Every destination of `n`, and that or most of them. */
const everyOne = (n: number) => `${n === 2 ? 'both' : 'all'} destinations`
const shareOf = (count: number, n: number) => (count === n ? everyOne(n) : 'most destinations')
/** The same, where the sentence before has just named them. */
const ofThem = (count: number, n: number) => `${count < n ? 'Most' : n === 2 ? 'Both' : 'All'} of them`
const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`

/** `a`, `a and b`, `a, b and c`. */
function listed(words: readonly string[]): string {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`
}

/** `Saturday, July 10`, in the reader's own zone and locale. */
const dayName = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
// The space inside a time never breaks, so no line ends on a bare hour.
const hourName = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: 'numeric' }).replace(/\s/g, '\u00a0')
const localDay = (ms: number) => dayKey(new Date(ms))

type Scored = DestinationResult & { score: number; best_start_ms: number; best_end_ms: number }
const isScored = (r: DestinationResult): r is Scored =>
  r.score != null && r.best_start_ms != null && r.best_end_ms != null

/** One destination over its best window: each factor's average, and what it costs. */
interface Reading {
  wind: number | null
  temp: number | null
  precip: number | null
  aqi: number | null
  /** Inches of new snow an hour, and over all its hours. */
  snowfall: number | null
  newSnow: number | null
  /** The freezing level, in feet, and the snow on the ground, in inches. */
  freeze: number | null
  snowDepth: number | null
  /** An index into `SKY`, or null where the forecast carries no cloud. */
  sky: number | null
  cost: Record<Factor, number>
}

function read(row: Scored, times: readonly number[]): Reading {
  const grid = row.series_times ?? times
  const best = grid.flatMap((t, i) => (t >= row.best_start_ms && t < row.best_end_ms ? [i] : []))
  const mean = (values: readonly (number | null | undefined)[] | null | undefined) => {
    const held = best.flatMap((i) => values?.[i] ?? [])
    return held.length > 0 ? held.reduce((sum, v) => sum + v, 0) / held.length : null
  }
  const s = row.series
  const elevation = row.elevation_ft ?? row.terrain_ft ?? null
  const wind = mean(s?.wind_mph)
  const temp = mean(s?.temp_f)
  const precip = mean(s?.precip_in)
  const aqi = mean(s?.aqi)
  const snowfall = mean(s?.snowfall_in)
  const cost = (curve: keyof typeof LOSS_CURVES, v: number | null) => (v === null ? 0 : ramp(LOSS_CURVES[curve], v))
  return {
    wind,
    temp,
    precip,
    aqi,
    snowfall,
    newSnow: snowfall === null ? null : snowfall * best.length,
    freeze: mean(s?.freeze_ft),
    snowDepth: row.snow_depth_avg_in,
    sky: commonSky(best, elevation, s?.cloud_deck_ft, s?.cloud_top_ft),
    cost: {
      visibility:
        best.reduce((sum, i) => sum + (visibilityLoss(elevation, s?.cloud_deck_ft?.[i], s?.cloud_top_ft?.[i]) ?? 0), 0) /
        Math.max(1, best.length),
      wind: cost('wind', wind),
      temperature: cost('temperature', temp),
      precipitation: cost('precipitation', precip),
      air: cost('air', aqi),
    },
  }
}

type Hourly = readonly (number | null)[] | null | undefined

/** The sky most of the window's hours share, or null if any hour has no cloud reading. */
function commonSky(best: readonly number[], elevation: number | null, decks: Hourly, tops: Hourly): number | null {
  const counts: number[] = SKY.map(() => 0)
  for (const i of best) {
    const deck = decks?.[i]
    if (deck == null) return null
    counts[skyOf(elevation, deck, tops?.[i] ?? null)]++
  }
  return best.length > 0 ? counts.indexOf(Math.max(...counts)) : null
}

// The cases `visibilityLoss` costs an hour by, in words.
function skyOf(elevation: number | null, deck: number, top: number | null): number {
  if (deck >= CLOUD_DECK_CEILING_FT) return 0
  if (elevation === null) return 3
  if (top !== null && elevation > top) return 1
  if (deck > elevation) return deck - elevation >= LOW_CLOUD_FT ? 2 : 3
  return 4
}

interface Weather {
  text: string
  /** It opens on a state, `clear with light wind`, so it follows "be" and not "have". */
  state: boolean
}

/**
 * A reading in words: `clear, cold and dry with light wind`. `said` holds the
 * problems another sentence names, which this one leaves out.
 */
function weatherOf(r: Reading, said: readonly Factor[] = []): Weather {
  const says = (f: Factor) => !(said.includes(f) && r.cost[f] >= PROBLEM_LOSS)
  const states: string[] = []
  const nouns: string[] = []
  if (r.sky !== null && says('visibility')) states.push(SKY[r.sky])
  if (r.temp !== null && r.cost.temperature >= NOTICED_LOSS && says('temperature')) {
    states.push((r.temp < MILD_F ? COLD : HEAT)[tier(r.cost.temperature, [PROBLEM_LOSS, SEVERE_LOSS])])
  }
  if (r.precip !== null && r.precip < DRY_IN_HR) states.push('dry')
  if (r.wind !== null && says('wind')) nouns.push(windWord(r.wind))
  if (r.precip !== null && r.precip >= DRY_IN_HR && r.cost.precipitation >= NOTICED_PRECIP_LOSS && says('precipitation')) {
    nouns.push(precipWord(r.precip, fellAsSnow(r)))
  }
  if (r.aqi !== null && r.cost.air >= NOTICED_LOSS && says('air')) nouns.push(airWord(r.aqi))
  const text = states.length > 0 && nouns.length > 0 ? `${listed(states)} with ${listed(nouns)}` : listed([...states, ...nouns])
  return { text, state: states.length > 0 }
}

const sentence = (text: string) => (text === '' ? '' : `${capital(text)}.`)

// What an inch column prints as something, to a whole inch and to a tenth.
const SHOWN_DEPTH_IN = 0.5
const SHOWN_NEW_SNOW_IN = 0.05

/**
 * The metrics the score does not read, in a sentence of their own: `The
 * freezing level is 3,400 ft, with 23 in of snow on the ground and 2.4 in of
 * new snow.` No snow is said by saying nothing, and a model with no freezing
 * level leaves the snow alone. New snow is over more than one hour: an hour's
 * is the weather's own `light snow`.
 */
function groundOf(r: Reading, oneHour: boolean, past: boolean): string {
  const snow: string[] = []
  if (r.snowDepth !== null && r.snowDepth >= SHOWN_DEPTH_IN) {
    // The most the source can hold, which the table prints as a bound.
    const least = r.snowDepth >= SNOW_DEPTH_CEILING_IN ? 'at least ' : ''
    snow.push(`${least}${grouped(Math.round(r.snowDepth))}\u00a0in of snow on the ground`)
  }
  if (!oneHour && r.newSnow !== null && r.newSnow >= SHOWN_NEW_SNOW_IN) snow.push(`${r.newSnow.toFixed(1)}\u00a0in of new snow`)
  if (r.freeze === null) return sentence(listed(snow))
  const level = `the freezing level ${past ? 'was' : 'is'} ${grouped(Math.round(r.freeze / 100) * 100)}\u00a0ft`
  return sentence(snow.length > 0 ? `${level}, with ${listed(snow)}` : level)
}

interface Problem {
  factor: Factor
  hit: Reading[]
}

/** What more than half the destinations share that is wrong, the costliest two. */
function sharedProblems(readings: readonly Reading[]): Problem[] {
  const total = ({ factor, hit }: Problem) => hit.reduce((sum, r) => sum + r.cost[factor], 0)
  return FACTORS.map((factor) => ({ factor, hit: readings.filter((r) => r.cost[factor] >= PROBLEM_LOSS) }))
    .filter(({ hit }) => hit.length * 2 > readings.length)
    .sort((a, b) => total(b) - total(a))
    .slice(0, 2)
}

/** One shared problem and how far it runs: `strong wind from 22 to 31 mph`. */
function problemPhrase({ factor, hit }: Problem): string {
  if (factor === 'visibility') return 'low cloud'
  const key = ({ wind: 'wind', temperature: 'temp', precipitation: 'precip', air: 'aqi' } as const)[factor]
  const values = hit.flatMap((r) => r[key] ?? [])
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length
  const print = (v: number) =>
    factor === 'precipitation' ? v.toFixed(3) : String(Math.round(v)).replace('-', '\u2212')
  const low = print(Math.min(...values))
  const high = print(Math.max(...values))
  const ranged = (word: string, unit: string, joined = 'from') =>
    low === high ? word : `${word} ${joined} ${low} to ${high}${unit}`
  if (factor === 'wind') return ranged(windWord(mean), ' mph')
  if (factor === 'air') return ranged(airWord(mean), '', 'with an AQI from')
  if (factor === 'temperature') return ranged(mean < MILD_F ? 'low temperatures' : 'high temperatures', ' °F')
  return ranged(precipWord(mean, fellAsSnow(hit[0])), ' in/hr')
}

/**
 * Whether the row has a stretch as long as its best one scoring well on every
 * day that holds one. A day with fewer daylight hours left than that, the
 * window's first or last, says nothing either way.
 */
function goodEveryDay(row: Scored, times: readonly number[]): boolean {
  const grid = row.series_times ?? times
  const size = Math.max(1, Math.round((row.best_end_ms - row.best_start_ms) / HOUR_MS))
  const best = new Map<number, number>()
  let run = 0
  let sum = 0
  for (let i = 0; i < grid.length; i++) {
    const score = row.score_lit?.[i] ? row.score_hours?.[i] : null
    if (score == null) {
      run = 0
      sum = 0
      continue
    }
    const day = solarDay(grid[i], row.longitude)
    if (run > 0 && (grid[i] - grid[i - 1] !== HOUR_MS || solarDay(grid[i - 1], row.longitude) !== day)) {
      run = 0
      sum = 0
    }
    sum += score
    run++
    if (run > size) sum -= row.score_hours?.[i - size] ?? 0
    if (run >= size) best.set(day, Math.max(best.get(day) ?? 0, sum / size))
  }
  return best.size > 0 && [...best.values()].every((mean) => Math.round(mean) >= GOOD_SCORE)
}

/** The value most of `values` share, with its count. */
function commonest(values: readonly string[]): { value: string; count: number } {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best = { value: '', count: 0 }
  for (const [value, count] of counts) if (count > best.count) best = { value, count }
  return best
}

/** Sentences as one run of parts, a space between each two. */
const joined = (sentences: readonly SummaryPart[][]) => sentences.flatMap((s, i) => (i > 0 ? [' ', ...s] : s))

/** A value of the ranked metric as a row's badge prints it: `0.000 in`. */
function metricText(sortBy: SortBy, value: number | null | undefined): string {
  const col = COLUMNS.find((c) => c.key === sortBy)
  if (!col) return ''
  const text = cellText(col, value).replace(/^-/, '\u2212')
  return value == null || !col.unit ? text : `${text} ${col.unit}`
}

/** The ranked number as it is printed, the score's bare and a metric's with its unit. */
const printed = ({ byScore, sortBy }: SummaryInputs, value: number | null | undefined) =>
  byScore ? (value == null ? '' : String(value)) : metricText(sortBy, value)
const rankedValue = ({ byScore, sortBy }: SummaryInputs, row: DestinationResult) => (byScore ? row.score : row[sortBy])

/** The rows level with each other, as a subject: one, two by name, or one and how many others. */
function namesOf(tied: readonly DestinationResult[]): SummaryPart[] {
  if (tied.length === 1) return [{ row: tied[0] }]
  return [{ row: tied[0] }, ' and ', tied.length === 2 ? { row: tied[1] } : `${tied.length - 1} others`]
}

const windowOver = ({ times, over, nowMs }: SummaryInputs) =>
  over !== 'current' && times.length > 0 && times[times.length - 1] + HOUR_MS <= nowMs

/**
 * What a ranking other than the highest score has to say (the maintainer,
 * 2026-12-19): who is first and at what, the average, and who is at the other
 * end. All of it is about the number that ranks the field, where the score's
 * own paragraph is about the weather behind it. The number is said to be `at`
 * a destination, which reads right whatever its name ends in.
 */
function rankedLead(inputs: SummaryInputs): SummaryPart[] {
  const { field, sortBy, sortDesc, byScore, over } = inputs
  const v = windowOver(inputs) ? VERBS.past : VERBS.ahead
  const answered = field.filter((r) => rankedValue(inputs, r) != null)
  if (answered.length === 0) return []
  const texts = answered.map((r) => printed(inputs, rankedValue(inputs, r)))
  const first = texts[0]
  const last = texts[texts.length - 1]
  // One destination, or every one level, has no highest and no lowest.
  if (first === last && answered.length === field.length) {
    const who: SummaryPart = field.length === 1 ? { row: field[0] } : everyOne(field.length)
    if (!byScore) return [`The ${sentenceNoun(sortBy, over)} at `, who, ` ${v.is} ${first}.`]
    return [typeof who === 'string' ? capital(who) : who, ` ${field.length === 1 ? v.scores : v.score} ${first}.`]
  }
  const end = (text: string, noun: string): SummaryPart[] => {
    const tied = answered.filter((_, i) => texts[i] === text)
    return [...namesOf(tied), ` ${tied.length === 1 ? v.owns : v.own} the ${noun} at ${text}.`]
  }
  const out = [end(first, byScore ? `${sortDesc ? 'highest' : 'lowest'} ${SCORE_NOUN}` : rankedPhrase(sortBy, sortDesc, over))]
  if (last === first) return out[0]
  // Two rows are both named. A value printed as a bound, `≥30,000 ft`, is not
  // a number to average.
  if (answered.length > 2 && !texts.some(isCloudDeckMark)) {
    const values = answered.map((r) => Number(rankedValue(inputs, r)))
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length
    out.push([`The average across the destinations ${v.is} ${printed(inputs, values.every(Number.isInteger) ? Math.round(mean) : mean)}.`])
  }
  out.push(end(last, sortDesc ? 'lowest' : 'highest'))
  return joined(out)
}

/** When a row's score is about, in the paragraph's words. */
function timesOf(row: Scored, { times, over }: SummaryInputs) {
  const grid = row.series_times ?? times
  // The days the row could be scored on, as the reader's calendar has them.
  const days = new Set(grid.filter((_, i) => row.score_lit?.[i]).map(localDay))
  const oneDay = days.size <= 1
  const day = `on ${dayName(row.best_start_ms)}`
  const hours = `from ${hourName(row.best_start_ms)} to ${hourName(row.best_end_ms)}`
  return {
    oneDay,
    hours,
    when: over === 'current' ? 'right now' : over === 'hour' ? `${day} ${hours}` : oneDay ? day : 'across your window',
    /** After a score, what the paragraph has not said of when it is. */
    at: over !== 'window' ? '' : oneDay ? ` ${hours}` : `, ${day} ${hours}`,
  }
}

/**
 * The paragraph over one destination, which is about it by name: there is no
 * other for it to score highest of (the maintainer, 2026-12-19).
 */
function soloLead(row: Scored, reading: Reading, inputs: SummaryInputs): SummaryPart[] {
  const now = inputs.over === 'current'
  const v = now ? VERBS.now : windowOver(inputs) ? VERBS.past : VERBS.ahead
  // Its best window can be over before the forecast's is.
  const best = !now && row.best_end_ms <= inputs.nowMs ? VERBS.past : v
  const { score } = row
  const { oneDay, when, hours, at } = timesOf(row, inputs)
  const problems = sharedProblems([reading])
  const wrong = (owns: string) => (problems.length > 0 ? `it ${owns} ${listed(problems.map(problemPhrase))}.` : '')

  if (goodEveryDay(row, inputs.times)) {
    const { text, state } = weatherOf(reading)
    return [`The forecast ${v.look} good for `, { row }, ` ${when}.${text === '' ? '' : ` It ${state ? v.be : v.have} ${text}.`}`]
  }
  if (score < POOR_SCORE) {
    const scored = `It ${best.scores} ${at === '' ? '' : 'highest at '}${score}${at}.`
    return [`The forecast ${v.look} poor for `, { row }, ` ${when}. ${problems.length > 0 ? `${capital(wrong(v.owns))} ` : ''}${scored}`]
  }
  const { text, state } = weatherOf(reading, problems.map((p) => p.factor))
  const weather = now
    ? text === '' ? '.' : `. It ${state ? 'is currently' : 'currently has'} ${text}.`
    : ` ${hours}${text === '' ? '' : `, when it ${state ? best.be : best.have} ${text}`}.`
  const rest = ` ${best.scores} ${score}${weather}${problems.length > 0 ? ` However, ${wrong(best.owns)}` : ''}`
  return oneDay || now
    ? [{ row }, rest]
    : [`${dayName(row.best_start_ms)} ${best.is} the best day for `, { row }, `. It${rest}`]
}

function scoreLead(rows: readonly Scored[], readings: readonly Reading[], inputs: SummaryInputs): SummaryPart[] {
  const now = inputs.over === 'current'
  const v = now ? VERBS.now : windowOver(inputs) ? VERBS.past : VERBS.ahead
  // A best window can be over before the forecast's is.
  const isOver = (r: Scored) => !now && r.best_end_ms <= inputs.nowMs
  const top = rows[0]
  const best = isOver(top) ? VERBS.past : v
  const { score } = top
  const { oneDay, when, hours, at } = timesOf(top, inputs)
  const problems = sharedProblems(readings)
  const topWeather = weatherOf(readings[0], problems.map((p) => p.factor))
  const tied = rows.filter((r) => r.score === score)
  const level = (): SummaryPart[] =>
    tied.length === rows.length
      ? [`${capital(everyOne(rows.length))} ${best.score} ${score}.`]
      : [...namesOf(tied), ` ${best.score} highest at ${score}.`]
  const out: SummaryPart[][] = []

  if (rows.every((r) => goodEveryDay(r, inputs.times))) {
    out.push([`The forecast ${v.look} good for ${everyOne(rows.length)} ${when}.`])
    const weathers = readings.map((r) => weatherOf(r))
    const { value, count } = commonest(weathers.map((w) => w.text))
    if (value !== '' && count * 2 > rows.length) {
      const state = weathers.find((w) => w.text === value)?.state
      out.push([`${ofThem(count, rows.length)} ${state ? v.are : v.hold} ${value}.`])
    }
    return joined(out)
  }

  const hit = Math.min(...problems.map((p) => p.hit.length))
  const wrong = listed(problems.map(problemPhrase))

  if (score < POOR_SCORE) {
    out.push([`The forecast ${v.look} poor for ${everyOne(rows.length)} ${when}.`])
    if (problems.length > 0) out.push([`${ofThem(hit, rows.length)} ${v.own} ${wrong}.`])
    out.push(tied.length > 1 ? level() : [{ row: top }, ` ${best.scores} highest at ${score}${at}.`])
    return joined(out)
  }

  const bestDay = commonest(rows.map((r) => localDay(r.best_start_ms)))
  const shared = bestDay.count * 2 > rows.length
  if (!oneDay) {
    const onDay = rows.find((r) => localDay(r.best_start_ms) === bestDay.value) ?? top
    out.push([
      shared
        ? `${dayName(onDay.best_start_ms)} ${isOver(onDay) ? 'was' : v.is} the best day for ${shareOf(bestDay.count, rows.length)}.`
        : `The best day ${v.vary} by destination.`,
    ])
  }

  if (tied.length > 1) {
    out.push(level())
  } else if (now) {
    out.push([{ row: top }, ` ${v.scores} highest at ${score}.`])
    if (topWeather.text !== '') out.push([`It ${topWeather.state ? 'is currently' : 'currently has'} ${topWeather.text}.`])
  } else {
    // The day is named once: by the sentence before, or by the window itself.
    const named = oneDay || (shared && localDay(top.best_start_ms) === bestDay.value)
    const on = named ? '' : ` on ${dayName(top.best_start_ms)}`
    const weather = topWeather.text === '' ? '' : `, when it ${topWeather.state ? best.be : best.have} ${topWeather.text}`
    out.push([{ row: top }, ` ${best.scores} highest at ${score}${on} ${hours}${weather}.`])
  }
  if (problems.length > 0) {
    const all = hit === rows.length
    const who = all && tied.length === rows.length ? 'they' : shareOf(hit, rows.length)
    out.push([`However, ${who} ${rows.every(isOver) ? VERBS.past.own : v.own} ${wrong}.`])
  }
  return joined(out)
}

/** What the scores could not read, each a sentence. */
function scoreNotes(rows: readonly Scored[], readings: readonly Reading[], times: readonly number[], nowMs: number): string[] {
  const notes: string[] = []
  if (readings.some((r, i) => r.sky === null && rows[i].best_end_ms <= nowMs)) {
    notes.push('Past dates have no cloud data, so these scores leave out visibility.')
  }
  // The last hour air quality answers, where daylight hours follow it.
  const top = rows[0]
  const aqi = top.series?.aqi ?? []
  const grid = top.series_times ?? times
  let last = -1
  aqi.forEach((value, i) => {
    if (value != null) last = i
  })
  if (last >= 0 && grid.some((_, i) => i > last && top.score_lit?.[i])) {
    notes.push(`The air quality forecast ends on ${dayName(grid[last])}, so later scores leave it out.`)
  }
  return notes
}

/** The top rows, or the ones turned to, each with its sentences. */
export function picksOf(inputs: SummaryInputs): SummaryPick[] {
  const { rows, times, over, nowMs, start = 0, count = rows.length } = inputs
  return rows.slice(start, start + count).map((row) => {
    const reading = isScored(row) ? read(row, times) : null
    const ended = over !== 'current' && row.best_end_ms != null && row.best_end_ms <= nowMs
    return {
      row,
      value: printed(inputs, rankedValue(inputs, row)),
      // One picked hour is neither now nor the best of anything.
      covers: over === 'current' ? RIGHT_NOW : over === 'hour' ? '' : BEST_WINDOW,
      when: isScored(row) ? bestWindowLabel(row.best_start_ms, row.best_end_ms) : null,
      weather:
        reading === null
          ? ''
          : [sentence(weatherOf(reading).text), groundOf(reading, over !== 'window', ended)].filter((s) => s !== '').join(' '),
    }
  })
}

/**
 * The paragraph, over every row the ranking orders, so what it says of all the
 * destinations is true where the results cap cuts them. It is apart from the
 * picks because turning to the next ones changes none of it.
 */
export function paragraphOf(inputs: SummaryInputs): ResultsParagraph {
  const { rows, field, times, sortDesc, byScore, nowMs } = inputs
  const shown = new Map(rows.map((r) => [geoKey(r.latitude, r.longitude), r]))
  // A row past the cut has no marker to open, so its name is only a name.
  const linked = (parts: readonly SummaryPart[]) =>
    parts.map((part): SummaryPart => {
      if (typeof part === 'string') return part
      const row = shown.get(geoKey(part.row.latitude, part.row.longitude))
      return row ? { row } : part.row.name
    })
  // Ranked by a metric, or by the lowest score, the first row is not the one
  // that scores highest, so the sentences are about what it is first in.
  if (!byScore || !sortDesc) return { lead: linked(rankedLead(inputs)), notes: [] }
  const scored = field.filter(isScored)
  if (scored.length === 0) return { lead: [], notes: [] }
  const readings = scored.map((r) => read(r, times))
  const lead = scored.length === 1 ? soloLead(scored[0], readings[0], inputs) : scoreLead(scored, readings, inputs)
  return { lead: linked(lead), notes: scoreNotes(scored, readings, times, nowMs) }
}

/** Lab only: the paragraph's facts, apart, for the designs that are not sentences. */
export interface LabFact {
  key: 'day' | 'top' | 'weather' | 'problem' | 'middle' | 'last'
  label: string
  value: string
  sub: string
  row?: DestinationResult
}
export function labFacts(inputs: SummaryInputs): { facts: LabFact[]; headline: string; bestMs: number | null; score: string; row: DestinationResult | null; sky: number | null; wet: boolean } {
  const { field, times, byScore, sortBy, sortDesc } = inputs
  const top = field[0] ?? null
  const value = top ? printed(inputs, rankedValue(inputs, top)) : ''
  const scored = field.filter(isScored)
  const reading = top && isScored(top) ? read(top, times) : null
  const base = { score: value, row: top, sky: reading?.sky ?? null, wet: (reading?.precip ?? 0) >= DRY_IN_HR }
  if (!byScore || !sortDesc) {
    const last = field[field.length - 1]
    const nums = field.flatMap((r) => Number(rankedValue(inputs, r) ?? NaN)).filter(Number.isFinite)
    const noun = capital(rankedPhrase(sortBy, sortDesc, inputs.over))
    return {
      ...base, bestMs: null, headline: top ? `${top.name} has the ${rankedPhrase(sortBy, sortDesc, inputs.over)}` : '',
      facts: top ? [
        { key: 'top', label: noun, value: top.name, sub: value, row: top },
        { key: 'middle', label: 'Average', value: printed(inputs, nums.reduce((a, b) => a + b, 0) / Math.max(1, nums.length)), sub: 'across the destinations' },
        { key: 'last', label: sortDesc ? 'Lowest' : 'Highest', value: last.name, sub: printed(inputs, rankedValue(inputs, last)), row: last },
      ] : [],
    }
  }
  if (!reading || !top || !isScored(top)) return { ...base, bestMs: null, headline: '', facts: [] }
  const readings = scored.map((r) => read(r, times))
  const problems = sharedProblems(readings)
  const { text } = weatherOf(reading, problems.map((p) => p.factor))
  const day = commonest(scored.map((r) => localDay(r.best_start_ms)))
  const onDay = scored.find((r) => localDay(r.best_start_ms) === day.value) ?? top
  const { oneDay, hours } = timesOf(top, inputs)
  const all = scored.every((r) => goodEveryDay(r, times))
  const shared = day.count * 2 > scored.length
  const weekday = dayName(onDay.best_start_ms)
  const poor = top.score < POOR_SCORE
  const [states, winds] = text.split(' with ')
  const [problem, range] = problems.length === 1 ? problemPhrase(problems[0]).split(' from ') : [listed(problems.map(problemPhrase)), undefined]
  return {
    ...base,
    bestMs: onDay.best_start_ms,
    headline: all ? 'The forecast looks good every day' : poor ? 'The forecast looks poor' : shared ? `${weekday} is the best day` : 'The best day varies by destination',
    facts: [
      ...(oneDay ? [] : [{ key: 'day' as const, label: 'Best day', value: all ? 'Every day' : shared ? weekday : 'It varies', sub: all ? 'looks good' : shared ? `for ${shareOf(day.count, scored.length)}` : 'by destination' }]),
      { key: 'top' as const, label: 'Highest score', value: top.name, sub: `${top.score}, ${hours}`, row: top },
      ...(text === '' ? [] : [{ key: 'weather' as const, label: 'Weather there', value: capital(states), sub: winds ? `with ${winds}` : '' }]),
      ...(problems.length === 0 ? [] : [{ key: 'problem' as const, label: 'Watch for', value: capital(problem), sub: range ?? '' }]),
    ],
  }
}

/** Lab only: each local day's score, the middle destination's average daylight hour. */
export function labDays({ field, times }: SummaryInputs): { ms: number; score: number }[] {
  const days = new Map<string, { ms: number; rows: number[] }>()
  for (const row of field) {
    const grid = row.series_times ?? times
    const sums = new Map<string, { ms: number; sum: number; n: number }>()
    row.score_hours?.forEach((score, i) => {
      if (score == null || !row.score_lit?.[i]) return
      const key = localDay(grid[i])
      const held = sums.get(key) ?? { ms: grid[i], sum: 0, n: 0 }
      sums.set(key, { ms: held.ms, sum: held.sum + score, n: held.n + 1 })
    })
    for (const [key, { ms, sum, n }] of sums) {
      const held = days.get(key) ?? { ms, rows: [] }
      held.rows.push(sum / n)
      days.set(key, held)
    }
  }
  return [...days.values()].sort((a, b) => a.ms - b.ms).map(({ ms, rows }) => ({ ms, score: Math.round(rows.sort((a, b) => a - b)[rows.length >> 1]) }))
}
/** Lab only: every destination's ranked number. */
export const labValues = (inputs: SummaryInputs) =>
  inputs.field.flatMap((row) => { const v = rankedValue(inputs, row); return v == null ? [] : [{ row, value: Number(v) }] })

/** Lab only: everything a layout can draw of one destination. */
export interface LabHour { ms: number; score: number | null; lit: boolean; best: boolean; temp: number | null; wind: number | null; precip: number | null; snow: boolean; sky: number | null }
export interface LabRow {
  row: DestinationResult
  value: string
  when: string | null
  weather: string
  ground: string
  elevation: number | null
  wind: number | null
  temp: number | null
  precip: number | null
  aqi: number | null
  freeze: number | null
  depth: number | null
  newSnow: number | null
  sky: number | null
  cost: Record<Factor, number> | null
  hours: LabHour[]
}
export function labRows(inputs: SummaryInputs): LabRow[] {
  const { rows, times } = inputs
  return rows.map((row) => {
    const r = isScored(row) ? read(row, times) : null
    const elevation = row.elevation_ft ?? row.terrain_ft ?? null
    const grid = row.series_times ?? times
    const s = row.series
    return {
      row, value: printed(inputs, rankedValue(inputs, row)), elevation,
      when: isScored(row) ? bestWindowLabel(row.best_start_ms, row.best_end_ms) : null,
      weather: r ? sentence(weatherOf(r).text) : '', ground: r ? groundOf(r, inputs.over !== 'window', false) : '',
      wind: r?.wind ?? null, temp: r?.temp ?? null, precip: r?.precip ?? null, aqi: r?.aqi ?? null, freeze: r?.freeze ?? null,
      depth: r?.snowDepth ?? null, newSnow: r?.newSnow ?? null, sky: r?.sky ?? null, cost: r?.cost ?? null,
      hours: grid.map((ms, i) => {
        const deck = s?.cloud_deck_ft?.[i], precip = s?.precip_in?.[i] ?? null
        return {
          ms, score: row.score_hours?.[i] ?? null, lit: row.score_lit?.[i] ?? false,
          best: row.best_start_ms != null && row.best_end_ms != null && ms >= row.best_start_ms && ms < row.best_end_ms,
          temp: s?.temp_f?.[i] ?? null, wind: s?.wind_mph?.[i] ?? null, precip, snow: (s?.snowfall_in?.[i] ?? 0) > 0,
          sky: deck == null ? null : skyOf(elevation, deck, s?.cloud_top_ft?.[i] ?? null),
        }
      }),
    }
  })
}
export const labSky = (sky: number | null) => (sky === null ? '' : capital(SKY[sky]))
