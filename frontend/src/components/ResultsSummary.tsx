import { memo, useMemo, useState } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { RankedOver } from '../metrics'
import { SUMMARY } from '../styles'
import { SCORE_SCALE, cellStyle, colorOnScale, scaleFor, scoreBadgeInk } from '../utils/colors'
import { rowKeys } from '../utils/results/resultsCells'
import { geoKey } from '../utils/points'
import { summarize } from '../utils/results/resultsSummary'
import { stripDays, tableStrip } from '../utils/score/scoreStrip'
import ScoreStrip from './ScoreStrip'

interface ResultsSummaryProps {
  /** The displayed rows in ranking order, never in a header sort's. */
  results: DestinationResult[]
  times: number[]
  sortBy: SortBy
  sortDesc: boolean
  byScore: boolean
  over: RankedOver
  /** Why there is no row to summarize, in the table's own words. */
  emptyReason: string | null
  /** Opens a destination's card, as its name in the table does. */
  onFocusResult: (row: DestinationResult) => void
}

/** The key the place's marker is known by (`useHoverLink`, record 0434). */
const placeKey = (row: DestinationResult) => geoKey(row.latitude, row.longitude)

/** The badge's colours: the score's own, or the ranked metric's as its cell wears it. */
function badgeStyle(row: DestinationResult, sortBy: SortBy, byScore: boolean, pointSample: boolean) {
  if (byScore) {
    if (row.score == null) return undefined
    return { background: colorOnScale(row.score, SCORE_SCALE), color: scoreBadgeInk(row.score) }
  }
  const scale = scaleFor(sortBy, pointSample)
  const value = row[sortBy]
  return scale && value != null ? cellStyle(value, scale) : undefined
}

/**
 * The report in plain words (#956, record 0474): the paragraph
 * `resultsSummary.ts` writes, over the top rows side by side, or stacked where
 * the results are narrow. A destination's name opens its card, as it does in
 * the table. Memoized because it stands under `App`, which renders on every
 * press, and the sentences read every hour of every row.
 */
function ResultsSummary({ results, times, sortBy, sortDesc, byScore, over, emptyReason, onFocusResult }: ResultsSummaryProps) {
  // When the summary was opened, which only tells a window already over from
  // one ahead, so it need not tick.
  const [nowMs] = useState(() => Date.now())
  const summary = useMemo(
    () => summarize({ rows: results, times, sortBy, sortDesc, byScore, over, nowMs }),
    [results, times, sortBy, sortDesc, byScore, over, nowMs],
  )
  if (summary === null) {
    return emptyReason === null ? null : <p className={SUMMARY.empty}>{emptyReason}</p>
  }
  const { lead, picks, notes } = summary
  const keys = rowKeys(picks.map((p) => p.row))
  const name = (row: DestinationResult) => (
    <button type="button" onClick={() => onFocusResult(row)} className={SUMMARY.name}>
      {row.name}
    </button>
  )
  return (
    <div data-results-summary="" className={SUMMARY.pane}>
      {lead.length > 0 && (
        <p className={SUMMARY.lead}>
          {lead.map((part, i) =>
            typeof part === 'string' ? (
              part
            ) : (
              <span key={i} data-key={placeKey(part.row)} className={SUMMARY.place}>
                {name(part.row)}
              </span>
            ),
          )}
        </p>
      )}
      <ol className={SUMMARY.picks}>
        {picks.map(({ row, value, when, weather }, i) => (
          <li key={keys[i]} data-key={placeKey(row)} className={SUMMARY.pick}>
            <div className={SUMMARY.head}>
              {value !== '' && (
                <span className={SUMMARY.badge} style={badgeStyle(row, sortBy, byScore, over !== 'window')}>
                  {value}
                </span>
              )}
              <div className="min-w-0">
                {name(row)}
                {when !== null && <div className={SUMMARY.when}>{when}</div>}
              </div>
            </div>
            {over === 'window' && <ScoreStrip wide days={tableStrip(stripDays(row, times))} />}
            {weather !== '' && <p className={SUMMARY.weather}>{weather}</p>}
          </li>
        ))}
      </ol>
      {notes.length > 0 && (
        <div className={SUMMARY.notes}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
    </div>
  )
}

export default memo(ResultsSummary)
