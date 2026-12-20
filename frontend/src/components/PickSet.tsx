import { type Ref, useMemo } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { RankedOver } from '../metrics'
import { ICON_DISMISS, SUMMARY } from '../styles'
import { SCORE_SCALE, hourlyScale } from '../utils/colors'
import { geoKey } from '../utils/points'
import { badgeStyle, pickBars } from '../utils/results/pickBars'
import { type DangerChecks, dangerSections, severityOf } from '../utils/results/pickDangers'
import { rowKeys } from '../utils/results/resultsCells'
import type { SummaryPick } from '../utils/results/resultsSummary'
import PickStrip from './PickStrip'
import PickWarning from './PickWarning'
import { IconClose } from './icons'

interface Props {
  picks: readonly SummaryPick[]
  /** Where the first of them stands in the report, from 0. */
  start: number
  times: number[]
  sortBy: SortBy
  byScore: boolean
  over: RankedOver
  /** How tall a bar stands, on the scale every card shares (`barHeight`). */
  height: (value: number) => number
  checks: DangerChecks
  nowMs: number
  onRemove: (row: DestinationResult, i: number) => void
  onFocusResult: (row: DestinationResult) => void
  phone: boolean
  className: string
  ref?: Ref<HTMLOListElement>
}

/**
 * One set of the Summary's cards (#956): as many as stand side by side, or the
 * one a phone shows (record 0482). Apart from `ResultsSummary` because a swipe
 * draws the sets either side of the one on show.
 */
export default function PickSet({
  picks,
  start,
  times,
  sortBy,
  byScore,
  over,
  height,
  checks,
  nowMs,
  onRemove,
  onFocusResult,
  phone,
  className,
  ref,
}: Props) {
  const bars = useMemo(
    () => picks.map(({ row }) => pickBars(row, times, { byScore, sortBy, over })),
    [picks, times, byScore, sortBy, over],
  )
  const warnings = useMemo(
    () => picks.map(({ row }) => dangerSections(geoKey(row.latitude, row.longitude), checks, nowMs).filter((s) => s.warning)),
    [picks, checks, nowMs],
  )
  const scale = byScore ? SCORE_SCALE : hourlyScale(sortBy)
  // One size across the cards, the step down where the longest would not fit.
  const numberSize = picks.some((p) => p.value.length > 8) ? SUMMARY.numberLong : SUMMARY.numberShort
  const keys = rowKeys(picks.map((p) => p.row))
  return (
    <ol ref={ref} start={start + 1} className={className}>
      {picks.map(({ row, value, covers, when, weather }, i) => (
        <li key={keys[i]} data-key={geoKey(row.latitude, row.longitude)} className={SUMMARY.pick}>
          <div className={`${SUMMARY.head} ${SUMMARY[severityOf(warnings[i]) ?? 'plain']}`}>
            <div className={SUMMARY.title}>
              <div className={SUMMARY.titleName}>
                <button type="button" onClick={() => onFocusResult(row)} className={SUMMARY.cardName}>
                  {row.name}
                </button>
              </div>
            </div>
            <div className={SUMMARY.remove}>
              <button
                type="button"
                data-remove-pick=""
                aria-label={`Remove ${row.name}`}
                onClick={() => onRemove(row, i)}
                className={ICON_DISMISS.button}
              >
                <IconClose size={ICON_DISMISS.glyph} />
              </button>
            </div>
            {warnings[i].length > 0 && (
              <div data-pick-warnings="" className={SUMMARY.labels}>
                {warnings[i].map((warning) => (
                  <PickWarning key={warning.kind} name={row.name} warning={warning} alone={warnings[i].length === 1} sheet={phone} />
                ))}
              </div>
            )}
          </div>
          <div className={SUMMARY.ranked}>
            {value !== '' && (
              <span className={`${SUMMARY.number} ${numberSize}`} style={badgeStyle(row, sortBy, byScore, over !== 'window')}>
                {value}
              </span>
            )}
            {when !== null && (
              <div data-pick-when="">
                {covers !== '' && <div className={SUMMARY.covers}>{covers}</div>}
                <div className={SUMMARY.when}>{when}</div>
              </div>
            )}
          </div>
          {scale && <PickStrip bars={bars[i]} height={height} scale={scale} />}
          {weather !== '' && <p className={SUMMARY.weather}>{weather}</p>}
        </li>
      ))}
    </ol>
  )
}
