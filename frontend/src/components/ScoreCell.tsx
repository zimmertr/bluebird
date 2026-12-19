import type { DestinationResult } from '../types'
import { TABLE } from '../styles'
import { SCORE_SCALE, colorOnScale, scoreBadgeInk } from '../utils/colors'
import { stripDays, tableStrip } from '../utils/score/scoreStrip'
import ScoreStrip from './ScoreStrip'

/**
 * A ranked row's score in the results table (PR 1048, task 8): the badge the
 * marker card opens on, the score in its own colour, then the strip of the
 * window's daylight hours (`ScoreStrip`). Past a week a bar stands for a day
 * (`tableStrip`).
 */
export default function ScoreCell({ row, times }: { row: DestinationResult; times: readonly number[] }) {
  const score = Math.round(Number(row.score))
  return (
    <span className={TABLE.scoreCell}>
      <span className={TABLE.scoreBadge} style={{ background: colorOnScale(score, SCORE_SCALE), color: scoreBadgeInk(score) }}>
        {score}
      </span>
      <ScoreStrip days={tableStrip(stripDays(row, times))} />
    </span>
  )
}
