import type { StripBar } from '../utils/score/scoreStrip'
import { SUMMARY, TABLE } from '../styles'
import { SCORE_SCALE, colorOnScale } from '../utils/colors'

/** The shortest bar, as a share of the strip: 2px of the table's 20, so a 0 still shows. */
const MIN_BAR_PCT = 10

/**
 * A row's daylight hours as bars, each as tall as its score and in its colour,
 * the best stretch underlined as the marker card draws it: a fixed width a bar
 * in the table's score cell, and the whole width of a pick in the summary
 * (`wide`), where a day is as wide as its hours are many. Hidden from a screen
 * reader, which hears the score and the best window beside it.
 */
export default function ScoreStrip({ days, wide = false }: { days: readonly (readonly StripBar[])[]; wide?: boolean }) {
  if (days.length === 0) return null
  const shape = wide ? SUMMARY : TABLE
  return (
    <span aria-hidden="true" className={shape.strip}>
      {days.map((day, d) => (
        <span key={d} className={shape.stripDay} style={wide ? { flexGrow: day.length } : undefined}>
          {day.map((hour, h) => (
            <span key={h} className={shape.stripHour}>
              <span
                className={TABLE.stripBar}
                style={{ height: `${Math.max(MIN_BAR_PCT, hour.score)}%`, background: colorOnScale(hour.score, SCORE_SCALE) }}
              />
              <span className={hour.best ? TABLE.stripBest : TABLE.stripRest} />
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}
