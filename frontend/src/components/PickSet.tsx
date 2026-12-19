import { type Ref, useMemo } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { RankedOver } from '../metrics'
import { ICON_FRAMED, SUMMARY } from '../styles'
import { SCORE_SCALE, cellStyle, colorOnScale, hourlyScale, scaleFor, scoreBadgeInk } from '../utils/colors'
import { geoKey } from '../utils/points'
import { pickBars } from '../utils/results/pickBars'
import { type DangerChecks, dangerSections, severityOf } from '../utils/results/pickDangers'
import { rowKeys } from '../utils/results/resultsCells'
import type { SummaryPick } from '../utils/results/resultsSummary'
import PickStrip from './PickStrip'
import PickWarning from './PickWarning'
import { IconClose } from './icons'

interface Props {
  picks: readonly SummaryPick[]
  /** Where the first of them stands in the report, from 0, and how many rows that has. */
  start: number
  rows: number
  /** One card at a time, which says where it stands among the rest. */
  single: boolean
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
 * One set of the Summary's cards (#956): as many as stand side by side, or the
 * one a phone shows (record 0482). Apart from `ResultsSummary` because a swipe
 * draws the sets either side of the one on show.
 */
export default function PickSet({
  picks,
  start,
  rows,
  single,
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
                <button type="button" onClick={() => onFocusResult(row)} className={SUMMARY.name}>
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
                className={ICON_FRAMED.button}
              >
                <IconClose size={ICON_FRAMED.glyph} />
              </button>
            </div>
            {single && (
              <div className={SUMMARY.position}>
                {start + i + 1} of {rows}
              </div>
            )}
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
                <div className={SUMMARY.covers}>{covers}</div>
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
