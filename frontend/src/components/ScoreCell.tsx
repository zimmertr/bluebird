import type { DestinationResult } from '../types'
import { TABLE } from '../styles'
import { SCORE_SCALE, colorOnScale, scoreBadgeInk } from '../utils/colors'
import { stripDays, tableStrip } from '../utils/score/scoreStrip'

/** The shortest bar, as a share of the strip: 2px of its 20, so a 0 still shows. */
const MIN_BAR_PCT = 10

/**
 * A ranked row's score in the results table (PR 1048, task 8): the badge the
 * marker card opens on, the score in its own colour, then the strip of the
 * window's daylight hours, each as tall as its score and in its colour, the
 * best stretch underlined, as the card draws it. Past a week a bar stands for
 * a day (`tableStrip`). The strip is hidden from a screen reader, which hears
 * the score here and the best window in the column beside it.
 */
export default function ScoreCell({ row, times }: { row: DestinationResult; times: readonly number[] }) {
  const score = Math.round(Number(row.score))
  const days = tableStrip(stripDays(row, times))
  return (
    <span className={TABLE.scoreCell}>
      <span className={TABLE.scoreBadge} style={{ background: colorOnScale(score, SCORE_SCALE), color: scoreBadgeInk(score) }}>
        {score}
      </span>
      {days.length > 0 && (
        <span aria-hidden="true" className={TABLE.strip}>
          {days.map((day, d) => (
            <span key={d} className={TABLE.stripDay}>
              {day.map((hour, h) => (
                <span key={h} className={TABLE.stripHour}>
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
      )}
    </span>
  )
}
