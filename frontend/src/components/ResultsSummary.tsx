import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { AvalancheRatings } from '../hooks/useAvalancheRatings'
import type { ClosureProximity } from '../hooks/useClosureProximity'
import type { FireProximity } from '../hooks/useFireProximity'
import type { RankedOver } from '../metrics'
import { takeOrphanedFocus } from '../hooks/useFocusHandoff'
import { DISABLED, ICON_DISMISS, ICON_FRAMED, SUMMARY } from '../styles'
import { SCORE_SCALE, cellStyle, colorOnScale, hourlyScale, scaleFor, scoreBadgeInk } from '../utils/colors'
import { rowKeys } from '../utils/results/resultsCells'
import { geoKey } from '../utils/points'
import { leavingPage, slidePage } from '../utils/results/pageSlide'
import { barHeight, pickBars } from '../utils/results/pickBars'
import { pickCount, summarize } from '../utils/results/resultsSummary'
import { dangerSections, severityOf } from '../utils/results/pickDangers'
import PickStrip from './PickStrip'
import PickWarning from './PickWarning'
import { IconClose, IconFold } from './icons'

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
  /** The table's checks, whose warnings stand under a card's name. */
  fireWarnings: FireProximity['warnings']
  closureWarnings: ClosureProximity['warnings']
  avalancheRatings: AvalancheRatings['ratings']
  /** Takes a destination out of the report, as its × in the table does. */
  onRemove: (row: DestinationResult) => void
  /** Opens a destination's card, as its name in the table does. */
  onFocusResult: (row: DestinationResult) => void
  /** A phone, where a warning opens a sheet. */
  phone: boolean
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
 * `resultsSummary.ts` writes, over the top rows, as many side by side as the
 * results have room for, or five stacked where they are narrow (record 0480).
 * Each card is its name, which opens its marker's card as it does in the table,
 * the number that ranks it, the hours it is about, the ranked number's bars and
 * the weather in words. Side by side, each part stands level with its
 * neighbours' (`SUMMARY.picks`). With more rows than cards, an arrow either
 * side moves through them a set at a time. Memoized because it stands under
 * `App`, which renders on every press, and the sentences read every hour of
 * every row.
 */
function ResultsSummary({
  results,
  times,
  sortBy,
  sortDesc,
  byScore,
  over,
  emptyReason,
  fireWarnings,
  closureWarnings,
  avalancheRatings,
  onRemove,
  onFocusResult,
  phone,
}: ResultsSummaryProps) {
  // When the summary was opened, which only tells a window already over from
  // one ahead, so it need not tick.
  const [nowMs] = useState(() => Date.now())
  // The first card's row. A new ranking or a new report starts from its first
  // again, set while rendering so no frame shows the old place; a removal
  // keeps it, and the last set is always a full one.
  const [at, setAt] = useState(0)
  const order = `${byScore ? 'score' : sortBy} ${sortDesc} ${times[0]} ${times.length}`
  const [orderBefore, setOrderBefore] = useState(order)
  if (order !== orderBefore) {
    setOrderBefore(order)
    setAt(0)
  }
  // The width decides how many cards there are, read before the first paint
  // and as the window is sized.
  const [width, setWidth] = useState(0)
  const count = pickCount(width, results.length)
  const last = Math.max(0, results.length - count)
  const start = Math.min(at, last)
  const summary = useMemo(
    () => summarize({ rows: results, times, sortBy, sortDesc, byScore, over, nowMs, start, count }),
    [results, times, sortBy, sortDesc, byScore, over, nowMs, start, count],
  )
  const listRef = useRef<HTMLOListElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const empty = summary === null
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const read = () => setWidth(root.clientWidth)
    read()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(read)
    watch.observe(root)
    return () => watch.disconnect()
  }, [empty])
  const previousRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  // A set opened from the foot of a stacked one starts at its top, and an
  // arrow that greys at the end hands the keyboard to the other.
  const turned = useRef<{ from: number; cards: number; leaving: HTMLElement | null } | null>(null)
  const turnTo = (row: number) => {
    turned.current = { from: start, cards: count, leaving: leavingPage(listRef.current) }
    setAt(row)
  }
  useLayoutEffect(() => {
    const turn = turned.current
    turned.current = null
    if (!turn) return
    const list = listRef.current
    // The box it scrolls in is the pane's (`ResultsPanels`).
    const box = rootRef.current?.parentElement
    if (list && box) {
      const was = box.scrollTop
      box.scrollTop += Math.min(0, list.getBoundingClientRect().top - box.getBoundingClientRect().top)
      if (turn.leaving) slidePage(list, turn.leaving, (start - turn.from) / turn.cards, was - box.scrollTop)
    }
    takeOrphanedFocus(previousRef.current)
    takeOrphanedFocus(nextRef.current)
  }, [start])
  // The × that takes a removed card's place takes the keyboard with it.
  const removedAt = useRef<number | null>(null)
  useLayoutEffect(() => {
    const i = removedAt.current
    removedAt.current = null
    if (i === null) return
    const all = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-remove-pick]') ?? [])]
    takeOrphanedFocus(all[Math.min(i, all.length - 1)] ?? null)
  }, [results])
  const bars = useMemo(
    () => (summary?.picks ?? []).map(({ row }) => pickBars(row, times, { byScore, sortBy, over })),
    [summary, times, byScore, sortBy, over],
  )
  const scale = byScore ? SCORE_SCALE : hourlyScale(sortBy)
  const height = barHeight(bars, byScore, sortBy)
  const warnings = useMemo(
    () =>
      (summary?.picks ?? []).map(({ row }) =>
        dangerSections(placeKey(row), { fireWarnings, closureWarnings, avalancheRatings }, nowMs).filter((s) => s.warning),
      ),
    [summary, fireWarnings, closureWarnings, avalancheRatings, nowMs],
  )
  if (summary === null) {
    return emptyReason === null ? null : <p className={SUMMARY.empty}>{emptyReason}</p>
  }
  const { lead, picks, notes } = summary
  const paged = results.length > count
  // One size across the cards, the step down where the longest would not fit.
  const numberSize = picks.some((p) => p.value.length > 8) ? SUMMARY.numberLong : SUMMARY.numberShort
  const keys = rowKeys(picks.map((p) => p.row))
  const headTint = (of: (typeof warnings)[number]) => {
    const severity = severityOf(of)
    return severity === null ? '' : SUMMARY[severity]
  }
  const name = (row: DestinationResult) => (
    <button type="button" onClick={() => onFocusResult(row)} className={SUMMARY.name}>
      {row.name}
    </button>
  )
  return (
    <div ref={rootRef} data-results-summary="" className={SUMMARY.pane}>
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
      <div className={SUMMARY.well}>
        {paged && (
          <button
            ref={previousRef}
            type="button"
            aria-label="Previous destinations"
            disabled={start === 0}
            onClick={() => turnTo(Math.max(0, start - count))}
            className={`${ICON_FRAMED.button} ${DISABLED} ${SUMMARY.previous}`}
          >
            <IconFold open={false} className="rotate-180" />
          </button>
        )}
        <div className={SUMMARY.frame}>
          <ol ref={listRef} start={start + 1} className={`${SUMMARY.picks} ${paged ? SUMMARY.picksPaged : ''}`}>
            {picks.map(({ row, value, covers, when, weather }, i) => (
              <li key={keys[i]} data-key={placeKey(row)} className={SUMMARY.pick}>
                <div className={`${SUMMARY.head} ${headTint(warnings[i])}`}>
                  <div className={SUMMARY.title}>
                    <div className={SUMMARY.titleName}>{name(row)}</div>
                    <button
                      type="button"
                      data-remove-pick=""
                      aria-label={`Remove ${row.name}`}
                      onClick={() => {
                        removedAt.current = i
                        onRemove(row)
                      }}
                      className={`${ICON_DISMISS.button} ${SUMMARY.remove}`}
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
        </div>
        {paged && (
          <button
            ref={nextRef}
            type="button"
            aria-label="Next destinations"
            disabled={start === last}
            onClick={() => turnTo(Math.min(last, start + count))}
            className={`${ICON_FRAMED.button} ${DISABLED} ${SUMMARY.next}`}
          >
            <IconFold open={false} />
          </button>
        )}
      </div>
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
