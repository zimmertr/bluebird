import PageShell, { Section } from './PageShell'
import ScoreRule from './ScoreRule'
import { PROSE, SURFACE_DIVIDER, TEXT } from '../styles'
import {
  type Curve,
  FACTORS,
  type Factor,
  LOSS_CURVES,
  SERIOUS_LOSS,
  SKY_CLEARANCE_FT,
  UNDER_DECK_LOSS,
} from '../utils/score/factors'
import { EXAMPLE_ELEVATION_FT, SCORE_EXAMPLES, exampleScore, skyWords } from '../utils/score/scoreExamples'
import { DEFAULT_TRIP_HOURS, TRIP_HOURS } from '../utils/score/windowScore'

// The Bluebird score at full length (record 0366): the rule the info popup
// gives in a paragraph and a table, then each curve drawn with its points,
// daylight, the trip length, what happens to a factor with no answer, worked
// examples and what the score does not know. Every number on it is read from
// the scoring code, so the page cannot state a number the score does not use.
//
// A separate Vite entry, as Privacy and Terms are, so a link to it downloads
// no map. Nothing here may import from the App tree.

/** The four curves, each with its heading and the unit its readings are in. */
const CURVES: { factor: keyof typeof LOSS_CURVES; heading: string; unit: string }[] = [
  { factor: 'wind', heading: 'Wind', unit: 'mph' },
  { factor: 'precipitation', heading: 'Precipitation', unit: 'in/hr' },
  { factor: 'air', heading: 'AQI', unit: 'US AQI' },
  { factor: 'temperature', heading: 'Temperature', unit: '°F' },
]

const PLOT_W = 300
const PLOT_H = 120
const PLOT_PAD = 6

/**
 * One curve drawn: the reading along the bottom and the points lost going up,
 * from 0 to 100. Hidden from a screen reader, which reads the table under it.
 */
function CurvePlot({ curve }: { curve: Curve }) {
  const xs = curve.map(([x]) => x)
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  const x = (v: number) => PLOT_PAD + ((v - lo) / (hi - lo)) * (PLOT_W - 2 * PLOT_PAD)
  const y = (loss: number) => PLOT_H - PLOT_PAD - (loss / 100) * (PLOT_H - 2 * PLOT_PAD)
  const points = curve.map(([v, loss]) => `${x(v)},${y(loss)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${PLOT_W} ${PLOT_H}`} className={`w-full max-w-sm ${PROSE.heading}`} aria-hidden="true">
      <line x1={PLOT_PAD} y1={y(0)} x2={PLOT_W - PLOT_PAD} y2={y(0)} stroke="currentColor" strokeWidth={1} className="opacity-30" />
      <line x1={PLOT_PAD} y1={y(100)} x2={PLOT_W - PLOT_PAD} y2={y(100)} stroke="currentColor" strokeWidth={1} className="opacity-30" />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  )
}

/** A curve's points as a two-column table. */
function CurveTable({ curve, unit }: { curve: Curve; unit: string }) {
  return (
    <table className={`${TEXT.caption} mt-2`}>
      <thead>
        <tr className={`border-b ${SURFACE_DIVIDER}`}>
          <th scope="col" className="py-1 pr-6 text-left font-semibold">
            Reading ({unit})
          </th>
          <th scope="col" className="py-1 text-left font-semibold">
            Points lost
          </th>
        </tr>
      </thead>
      <tbody>
        {curve.map(([reading, loss]) => (
          <tr key={reading}>
            <td className="py-0.5 pr-6 tabular-nums">{reading}</td>
            <td className="py-0.5 tabular-nums">{loss}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const FACTOR_WORD: Record<Factor, string> = {
  visibility: 'Visibility',
  wind: 'Wind',
  temperature: 'Temperature',
  precipitation: 'Precipitation',
  air: 'AQI',
}

const EXAMPLE_HEADS = ['Sky', 'Wind (mph)', 'Temperature (°F)', 'Precipitation (in/hr)', 'AQI', 'Score', 'Points lost'] as const

export default function ScoringPage() {
  return (
    <PageShell heading="Scoring" subtitle="How the Bluebird score is worked out">
      <ScoreRule />

      <Section id="points-lost" heading="Points lost">
        <div className="flex flex-col gap-6">
          <p className={PROSE.body}>
            Every daylight hour starts at 100. Each factor has a curve: a list of readings and what each one costs.
            Between two readings the cost runs in a straight line, and past either end it holds. The hour's score is
            100 minus what its factors cost, and never below 0.
          </p>
          {CURVES.map(({ factor, heading, unit }) => (
            <div key={factor}>
              <h3 className={`${PROSE.heading} mb-2`}>{heading}</h3>
              <CurvePlot curve={LOSS_CURVES[factor]} />
              <CurveTable curve={LOSS_CURVES[factor]} unit={unit} />
            </div>
          ))}
          <div>
            <h3 className={`${PROSE.heading} mb-2`}>Visibility</h3>
            <p className={PROSE.body}>
              Visibility has no curve. It asks where the destination stands against the cloud. Above the cloud, or
              under a clear sky, it costs nothing. Under a deck just overhead it costs {UNDER_DECK_LOSS}, falling to
              nothing once the deck is {SKY_CLEARANCE_FT.toLocaleString('en-US')} ft overhead. Inside the cloud it
              costs {SERIOUS_LOSS}, and never more, so a calm hour in cloud still beats a storm.
            </p>
          </div>
        </div>
      </Section>

      <Section id="daylight" heading="Daylight">
        <p className={PROSE.body}>
          Only daylight hours count. An hour counts when the sun is up for at least 30 minutes of it at the
          destination. A window with no daylight at all, such as a single hour at night, is scored on every hour it
          has.
        </p>
      </Section>

      <Section id="trip-length" heading="Trip length and the best stretch">
        <p className={PROSE.body}>
          The score is the average of the best stretch of daylight in your forecast window, inside one day. The
          stretch is as long as your trip: {DEFAULT_TRIP_HOURS} hours unless you pick{' '}
          {TRIP_HOURS.filter((h) => h !== DEFAULT_TRIP_HOURS).join(', ').replace(/, (\d+)$/, ' or $1')} in the score's
          row of the Metrics table. A longer good window scores higher, because bad hours inside the stretch pull its
          average down. Where no day has as much daylight as the trip, the stretch is the longest one there is.
        </p>
      </Section>

      <Section id="no-answer" heading="When a factor cannot be read">
        <p className={PROSE.body}>
          A factor the forecast has no answer for costs nothing, and a marker's card shows N/A on its line. Air quality
          is forecast about five days ahead, so later hours are scored without it. A window from the archive has no
          cloud, so it is scored without visibility.
        </p>
      </Section>

      <Section id="examples" heading="Worked examples">
        <p className={`${PROSE.body} mb-3`}>
          Each row holds its conditions steady for the whole stretch, at a destination{' '}
          {EXAMPLE_ELEVATION_FT.toLocaleString('en-US')} ft up.
        </p>
        <div className="overflow-x-auto">
          <table className={`w-full ${TEXT.caption}`}>
            <thead>
              <tr className={`border-b ${SURFACE_DIVIDER}`}>
                {EXAMPLE_HEADS.map((head) => (
                  <th key={head} scope="col" className="px-1 py-1 text-left font-semibold">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SCORE_EXAMPLES.map((e, i) => {
                const { score, lost } = exampleScore(e)
                const parts = FACTORS.filter((f) => lost[f] > 0).map((f) => `${FACTOR_WORD[f]} ${lost[f]}`)
                return (
                  <tr key={i} className={`border-b ${SURFACE_DIVIDER} last:border-b-0`}>
                    <td className="px-1 py-1">{skyWords(e.sky)}</td>
                    <td className="px-1 py-1 tabular-nums">{e.windMph}</td>
                    <td className="px-1 py-1 tabular-nums">{e.tempF}</td>
                    <td className="px-1 py-1 tabular-nums">{e.precipInHr}</td>
                    <td className="px-1 py-1 tabular-nums">{e.aqi}</td>
                    <td className="px-1 py-1 font-semibold tabular-nums">{score}</td>
                    <td className="px-1 py-1">{parts.length ? parts.join(', ') : 'Nothing'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="limits" heading="What the score does not know">
        <ul className={`${PROSE.body} list-disc space-y-2 pl-5`}>
          <li>Snow on the ground. A route under six feet of snow scores the same as a dry one.</li>
          <li>Avalanche danger. Read your avalanche center's forecast.</li>
          <li>Trail conditions: mud, blowdown, a washed-out bridge or a road that is not open yet.</li>
          <li>Closures and fires. The Closure and Wildfire columns and their map layers show those.</li>
        </ul>
      </Section>
    </PageShell>
  )
}
