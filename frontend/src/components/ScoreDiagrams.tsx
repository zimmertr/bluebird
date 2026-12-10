import { useId, type ReactNode } from 'react'
import { PROSE } from '../styles'
import { SCORE_SCALE, colorOnScale, scoreBadgeInk } from '../utils/colors'
import { grouped } from '../utils/numbers'
import {
  type Curve,
  DANGEROUS_LOSS,
  FACTORS,
  type Factor,
  SERIOUS_LOSS,
  SKY_CLEARANCE_FT,
  UNDER_DECK_LOSS,
} from '../utils/score/factors'
import { SCORE_EXAMPLES, type ScoreExample, exampleScore } from '../utils/score/scoreExamples'
import { DEFAULT_TRIP_HOURS } from '../utils/score/windowScore'

// The Scoring page's diagrams (record 0366): drawings of the score's own
// numbers rather than glyphs, which is why they live here and not in
// `icons.tsx`, and why the linter's glyph ban exempts this module. Every
// number drawn is read from `utils/score/`, so a diagram cannot show a curve,
// a mark or an example the score does not use. The score's colours are its
// scale's (`SCORE_SCALE`, one ramp in both themes); everything else is drawn
// in the page's ink through `currentColor`, so each diagram follows the theme.
//
// Each is a fixed drawing scaled to its box, held at a width it stays legible
// at and scrolled sideways inside its own box on a narrow screen, never the page.

/** The score's colour for a number of points lost: the colour of the score that loss would leave. */
const lossColor = (loss: number) => colorOnScale(100 - loss, SCORE_SCALE)

const FONT = 11
const SMALL = 10

/** A drawing that keeps its legible width and scrolls inside its own box below it. */
function Frame({ width, height, label, children }: { width: number; height: number; label: string; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={label}
        className={`w-full ${PROSE.body}`}
        style={{ minWidth: width * 0.85 }}
        fontSize={FONT}
        fontFamily="inherit"
      >
        {children}
      </svg>
    </div>
  )
}

/**
 * One factor's curve: the reading along the bottom, the points it costs an
 * hour going up from 0 to 100, with the serious and the dangerous marks ruled
 * across. Each run between two points is drawn in the colour of the score
 * its middle would leave, each point is a dot with its cost over it and its
 * reading under the axis, and a reading too close to the last one to share
 * its line drops to a second line.
 */
export function LossCurveDiagram({ curve, unit, factor }: { curve: Curve; unit: string; factor: string }) {
  const W = 560
  const H = 250
  const L = 44
  const R = 70
  const T = 18
  const B = 56
  const xs = curve.map(([x]) => x)
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const x = (v: number) => L + ((v - lo) / (hi - lo)) * (W - L - R)
  const y = (loss: number) => T + (1 - loss / 100) * (H - T - B)
  const marks: [number, string][] = [
    [0, 'Fine'],
    [SERIOUS_LOSS, 'Serious'],
    [DANGEROUS_LOSS, 'Dangerous'],
  ]
  // A reading's label drops a line where it would touch the one before it.
  let lastX = -Infinity
  let lastRow = 1
  const readings = curve.map(([v]) => {
    const at = x(v)
    const row = at - lastX < 34 ? 1 - lastRow : 0
    lastX = at
    lastRow = row
    return { v, at, row }
  })
  return (
    <Frame width={W} height={H} label={`${factor}: points lost by reading, in ${unit}`}>
      {[0, 35, SERIOUS_LOSS, DANGEROUS_LOSS].map((loss) => (
        <g key={loss}>
          <line x1={L} x2={W - R} y1={y(loss)} y2={y(loss)} stroke="currentColor" strokeOpacity={0.18} strokeDasharray={loss === 0 ? undefined : '3 3'} />
          <text x={L - 6} y={y(loss) + 4} textAnchor="end" fill="currentColor" fontSize={SMALL}>
            {loss}
          </text>
        </g>
      ))}
      {marks.map(([loss, word]) => (
        <text key={word} x={W - R + 8} y={y(loss) + 4} fill={lossColor(loss)} fontWeight={600}>
          {word}
        </text>
      ))}
      {curve.slice(1).map(([v, loss], k) => {
        const [v0, loss0] = curve[k]
        return (
          <line
            key={v}
            x1={x(v0)}
            y1={y(loss0)}
            x2={x(v)}
            y2={y(loss)}
            stroke={lossColor((loss0 + loss) / 2)}
            strokeWidth={3}
            strokeLinecap="round"
          />
        )
      })}
      {curve.map(([v, loss]) => (
        <g key={v}>
          <circle cx={x(v)} cy={y(loss)} r={4} fill={lossColor(loss)} stroke="currentColor" strokeOpacity={0.5} />
          <text x={x(v)} y={y(loss) - 8} textAnchor="middle" fill="currentColor" fontSize={SMALL} fontWeight={600}>
            {loss}
          </text>
        </g>
      ))}
      {readings.map(({ v, at, row }) => (
        <g key={v}>
          <line x1={at} x2={at} y1={y(0)} y2={y(0) + 4 + row * 12} stroke="currentColor" strokeOpacity={0.4} />
          <text x={at} y={y(0) + 15 + row * 12} textAnchor="middle" fill="currentColor" fontSize={SMALL}>
            {grouped(v)}
          </text>
        </g>
      ))}
      <text x={L + (W - L - R) / 2} y={H - 6} textAnchor="middle" fill="currentColor">
        {factor} ({unit})
      </text>
      <text x={12} y={T + (H - T - B) / 2} textAnchor="middle" fill="currentColor" transform={`rotate(-90 12 ${T + (H - T - B) / 2})`}>
        Points lost
      </text>
    </Frame>
  )
}

/** The cases the visibility diagram draws, each a cloud layer's top and bottom in the panel's units, or none. */
const SKIES: { title: string; loss: number; cloud: [number, number] | null }[] = [
  { title: 'Clear sky', loss: 0, cloud: null },
  { title: `Base ${grouped(SKY_CLEARANCE_FT)} ft up`, loss: 0, cloud: [6, 16] },
  { title: 'Base just above', loss: UNDER_DECK_LOSS, cloud: [24, 34] },
  { title: 'In the cloud', loss: SERIOUS_LOSS, cloud: [30, 54] },
  { title: 'Above the cloud', loss: 0, cloud: [72, 88] },
]

/**
 * Visibility, which has no curve: the same summit under five skies, its
 * destination the dot at the top, each panel captioned with what that sky
 * costs an hour in the score's colour.
 */
export function VisibilityDiagram() {
  const P = 112
  const GAP = 8
  const H = 170
  const W = SKIES.length * P + (SKIES.length - 1) * GAP
  return (
    <Frame width={W} height={H} label="Visibility: what each sky costs an hour">
      {SKIES.map(({ title, loss, cloud }, i) => {
        const ox = i * (P + GAP)
        return (
          <g key={title} transform={`translate(${ox} 0)`}>
            <rect x={0} y={0} width={P} height={118} rx={6} fill="currentColor" fillOpacity={0.05} />
            <polygon points={`8,118 ${P / 2},40 ${P - 8},118`} fill="currentColor" fillOpacity={0.22} />
            {cloud && (
              <rect x={2} y={cloud[0]} width={P - 4} height={cloud[1] - cloud[0]} rx={8} fill="currentColor" fillOpacity={0.28} />
            )}
            <circle cx={P / 2} cy={40} r={4} fill="currentColor" />
            <text x={P / 2} y={136} textAnchor="middle" fill="currentColor" fontWeight={600}>
              {title}
            </text>
            <rect x={P / 2 - 26} y={145} width={52} height={18} rx={4} fill={lossColor(loss)} />
            <text x={P / 2} y={158} textAnchor="middle" fill={scoreBadgeInk(100 - loss)} fontWeight={600}>
              {loss === 0 ? '0' : `-${loss}`}
            </text>
          </g>
        )
      })}
    </Frame>
  )
}

/** The page's names for the factors, as a card names its lines. */
const FACTOR_WORD: Record<Factor, string> = {
  visibility: 'Visibility',
  wind: 'Wind',
  temperature: 'Temperature',
  precipitation: 'Precipitation',
  air: 'AQI',
}

/** The hour the Scoring page opens its try-out on: three factors costing something at once. */
export const HOUR_EXAMPLE: ScoreExample = SCORE_EXAMPLES.find((e) => {
  const { lost } = exampleScore(e)
  return FACTORS.filter((f) => lost[f] > 0).length >= 3 && exampleScore(e).score > 0
})!

/**
 * One hour taken apart: a bar of 100 points, the score it keeps first in its
 * colour, then a piece for each factor that cost something, named over or
 * under it in turn so two neighbours' names do not collide.
 */
export function HourDiagram({ hour }: { hour: ScoreExample }) {
  const { score, lost } = exampleScore(hour)
  const W = 560
  const H = 104
  const L = 8
  const span = W - 2 * L
  const x = (points: number) => L + (points / 100) * span
  const pieces = FACTORS.filter((f) => lost[f] > 0)
  let at = score
  return (
    <Frame width={W} height={H} label={`One hour: ${score} kept of 100`}>
      <rect x={x(0)} y={24} width={x(100) - x(0)} height={32} rx={4} fill="none" stroke="currentColor" strokeOpacity={0.25} />
      {score > 0 && (
        <>
          <rect x={x(0)} y={24} width={x(score) - x(0)} height={32} rx={4} fill={colorOnScale(score, SCORE_SCALE)} />
          <text x={x(score / 2)} y={45} textAnchor="middle" fill={scoreBadgeInk(score)} fontWeight={700}>
            {score}
          </text>
        </>
      )}
      {pieces.map((f, i) => {
        const from = at
        at += lost[f]
        const mid = x((from + at) / 2)
        const above = i % 2 === 0
        return (
          <g key={f}>
            <rect x={x(from)} y={24} width={x(at) - x(from)} height={32} fill="currentColor" fillOpacity={0.12 + i * 0.08} />
            <line x1={mid} x2={mid} y1={above ? 20 : 60} y2={above ? 12 : 68} stroke="currentColor" strokeOpacity={0.5} />
            <text x={mid} y={above ? 8 : 80} textAnchor="middle" fill="currentColor" fontSize={SMALL}>
              {FACTOR_WORD[f]} -{lost[f]}
            </text>
          </g>
        )
      })}
      <text x={x(100)} y={98} textAnchor="end" fill="currentColor" fontSize={SMALL}>
        100 - {100 - score} = {score}
      </text>
    </Frame>
  )
}

/** A day the stretch diagram draws: each lit hour's score, from 7 AM to 6 PM. */
const DAY_START = 7
const DAY_SCORES = [38, 52, 66, 78, 86, 90, 92, 88, 80, 70, 55, 42] as const

/** The best run of `size` hours in the day, and its average. */
function bestRun(scores: readonly number[], size: number): { start: number; mean: number } {
  let best = { start: 0, mean: -1 }
  for (let k = 0; k + size <= scores.length; k++) {
    const mean = scores.slice(k, k + size).reduce((a, b) => a + b, 0) / size
    if (mean > best.mean) best = { start: k, mean }
  }
  return best
}

const CLOCK = ['12 AM', '6 AM', '12 PM', '6 PM', '12 AM']

/**
 * A day out: the night shaded, each daylight hour a bar as tall as its
 * score and in its colour, and the best stretch as long as the default trip
 * bracketed under them with its average, which is the destination's score.
 */
export function StretchDiagram() {
  const W = 560
  const H = 190
  const L = 12
  const R = 12
  const T = 14
  const BASE = 120
  const hour = (W - L - R) / 24
  const x = (h: number) => L + h * hour
  const { start, mean } = bestRun(DAY_SCORES, DEFAULT_TRIP_HOURS)
  const from = DAY_START + start
  const to = from + DEFAULT_TRIP_HOURS
  return (
    <Frame width={W} height={H} label={`A day: the best ${DEFAULT_TRIP_HOURS} hours average ${Math.round(mean)}`}>
      <rect x={x(0)} y={T} width={x(DAY_START) - x(0)} height={BASE - T} fill="currentColor" fillOpacity={0.1} />
      <rect x={x(DAY_START + DAY_SCORES.length)} y={T} width={x(24) - x(DAY_START + DAY_SCORES.length)} height={BASE - T} fill="currentColor" fillOpacity={0.1} />
      <text x={x(DAY_START / 2)} y={T + 16} textAnchor="middle" fill="currentColor" fontSize={SMALL}>
        Night
      </text>
      <text x={x((DAY_START + DAY_SCORES.length + 24) / 2)} y={T + 16} textAnchor="middle" fill="currentColor" fontSize={SMALL}>
        Night
      </text>
      {DAY_SCORES.map((s, i) => {
        const h = DAY_START + i
        const top = BASE - (s / 100) * (BASE - T - 20)
        return (
          <g key={h}>
            <rect x={x(h) + 1.5} y={top} width={hour - 3} height={BASE - top} rx={2} fill={colorOnScale(s, SCORE_SCALE)} />
            <text x={x(h) + hour / 2} y={top - 4} textAnchor="middle" fill="currentColor" fontSize={9}>
              {s}
            </text>
          </g>
        )
      })}
      <line x1={x(0)} x2={x(24)} y1={BASE} y2={BASE} stroke="currentColor" strokeOpacity={0.4} />
      {CLOCK.map((label, i) => (
        <text key={i} x={x(i * 6)} y={BASE + 14} textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'} fill="currentColor" fontSize={SMALL}>
          {label}
        </text>
      ))}
      <path
        d={`M ${x(from) + 2} ${BASE + 22} v 6 H ${x(to) - 2} v -6`}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      />
      <text x={(x(from) + x(to)) / 2} y={BASE + 44} textAnchor="middle" fill="currentColor" fontWeight={600}>
        Best {DEFAULT_TRIP_HOURS} hours: average {Math.round(mean)}, the score
      </text>
    </Frame>
  )
}

/**
 * The score's colours: the ramp the markers, the table, the legend and the
 * card wear, blended between its stops, each stop marked with its number.
 */
export function ScoreRampDiagram() {
  const id = useId()
  const W = 560
  const H = 56
  const L = 8
  const span = W - 2 * L
  const x = (score: number) => L + (score / 100) * span
  const stops = SCORE_SCALE.thresholds
  return (
    <Frame width={W} height={H} label="The score's colours from 0 to 100">
      <defs>
        <linearGradient id={id}>
          {stops.map((t, i) => (
            <stop key={t} offset={`${t}%`} stopColor={SCORE_SCALE.colors[i]} />
          ))}
          <stop offset="100%" stopColor={SCORE_SCALE.colors[SCORE_SCALE.colors.length - 1]} />
        </linearGradient>
      </defs>
      <rect x={x(0)} y={6} width={span} height={22} rx={4} fill={`url(#${id})`} />
      {[...stops, 100].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={28} y2={34} stroke="currentColor" strokeOpacity={0.5} />
          <text x={x(t)} y={47} textAnchor={t === 0 ? 'start' : t === 100 ? 'end' : 'middle'} fill="currentColor" fontSize={SMALL}>
            {t}
          </text>
        </g>
      ))}
    </Frame>
  )
}
