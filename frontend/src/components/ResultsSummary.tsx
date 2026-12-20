import { type Ref, memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { AvalancheRatings } from '../hooks/useAvalancheRatings'
import type { ClosureProximity } from '../hooks/useClosureProximity'
import type { FireProximity } from '../hooks/useFireProximity'
import type { RankedOver } from '../metrics'
import { takeOrphanedFocus } from '../hooks/useFocusHandoff'
import { usePageSwipe } from '../hooks/usePageSwipe'
import { DISABLED, ICON_FRAMED, SUMMARY } from '../styles'
import { clamp } from '../utils/numbers'
import { geoKey } from '../utils/points'
import { leavingPage, slidePage } from '../utils/results/pageSlide'
import { barHeight, pickBars } from '../utils/results/pickBars'
import { type SummaryInputs, type SummaryPick, pickCount, paragraphOf, picksOf, spreadOf } from '../utils/results/resultsSummary'
import PickSet from './PickSet'
import SummarySpread from './SummarySpread'
import { IconFold } from './icons'

interface ResultsSummaryProps {
  /** The displayed rows in ranking order, never in a header sort's. */
  results: DestinationResult[]
  /** Every row those were cut from, in the same order. */
  field: readonly DestinationResult[]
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

/**
 * The report in plain words (#956, record 0474): the paragraph
 * `resultsSummary.ts` writes, with every destination on a line under it
 * (`SummarySpread`, record 0483), over the top rows, as many side by side as the
 * results have room for (record 0480), or one at a time where they are narrow,
 * which a swipe turns as the arrows do (record 0482).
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
  field,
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
  const single = count === 1 && results.length > 1
  const last = Math.max(0, results.length - count)
  const start = Math.min(at, last)
  // With one card, the ones either side of it too, which a swipe draws.
  const from = single ? Math.max(0, start - 1) : start
  const taken = single ? start - from + 2 : count
  const inputs = useMemo<SummaryInputs>(
    () => ({ rows: results, field, times, sortBy, sortDesc, byScore, over, nowMs }),
    [results, field, times, sortBy, sortDesc, byScore, over, nowMs],
  )
  const { lead, notes } = useMemo(() => paragraphOf(inputs), [inputs])
  const spread = useMemo(() => spreadOf(inputs), [inputs])
  const picks = useMemo(() => picksOf({ ...inputs, start: from, count: taken }), [inputs, from, taken])
  const listRef = useRef<HTMLOListElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const empty = results.length === 0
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
  const turnTo = (row: number, swiped = false) => {
    turned.current = { from: start, cards: count, leaving: swiped ? null : leavingPage(listRef.current) }
    setAt(row)
  }
  const { trackRef, swiping, onPointerDown } = usePageSwipe({
    enabled: single,
    hasPrevious: start > 0,
    hasNext: start < last,
    onTurn: (by) => turnTo(start + by, true),
  })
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
      // A jump from the line slides one set's width, as an arrow does, however far it goes.
      const pages = clamp((start - turn.from) / turn.cards, -1, 1)
      if (turn.leaving) slidePage(list, turn.leaving, pages, was - box.scrollTop)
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
  const sets = useMemo(() => {
    const first = start - from
    return { before: picks.slice(0, first), shown: picks.slice(first, first + count), after: picks.slice(first + count) }
  }, [picks, start, from, count])
  // One scale across the cards on show, and across the whole report where
  // there is one at a time, so the bars still read from card to card.
  const height = useMemo(() => {
    const rows = single ? results : sets.shown.map((p) => p.row)
    return barHeight(rows.map((row) => pickBars(row, times, { byScore, sortBy, over })), byScore, sortBy)
  }, [single, results, sets, times, byScore, sortBy, over])
  const checks = useMemo(
    () => ({ fireWarnings, closureWarnings, avalancheRatings }),
    [fireWarnings, closureWarnings, avalancheRatings],
  )
  if (empty) {
    return emptyReason === null ? null : <p className={SUMMARY.empty}>{emptyReason}</p>
  }
  const paged = results.length > count
  const name = (row: DestinationResult) => (
    <button type="button" onClick={() => onFocusResult(row)} className={SUMMARY.name}>
      {row.name}
    </button>
  )
  const previous = (face: string) => (
    <button
      ref={previousRef}
      type="button"
      aria-label={single ? 'Previous destination' : 'Previous destinations'}
      disabled={start === 0}
      onClick={() => turnTo(Math.max(0, start - count))}
      className={`${face} ${DISABLED}`}
    >
      <IconFold open={false} className="rotate-180" />
    </button>
  )
  const next = (face: string) => (
    <button
      ref={nextRef}
      type="button"
      aria-label={single ? 'Next destination' : 'Next destinations'}
      disabled={start === last}
      onClick={() => turnTo(Math.min(last, start + count))}
      className={`${face} ${DISABLED}`}
    >
      <IconFold open={false} />
    </button>
  )
  const set = (picks: readonly SummaryPick[], first: number, ref?: Ref<HTMLOListElement>) => (
    <PickSet
      ref={ref}
      picks={picks}
      start={first}
      times={times}
      sortBy={sortBy}
      byScore={byScore}
      over={over}
      height={height}
      checks={checks}
      nowMs={nowMs}
      onRemove={(row, i) => {
        removedAt.current = i
        onRemove(row)
      }}
      onFocusResult={onFocusResult}
      phone={phone}
      className={`${SUMMARY.picks} ${paged ? SUMMARY.picksPaged : ''}`}
    />
  )
  return (
    <div ref={rootRef} data-results-summary="" className={SUMMARY.pane}>
      {(lead.length > 0 || spread) && (
        <div className={SUMMARY.lead}>
          {lead.length > 0 && (
            <p>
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
          {spread && (
            <SummarySpread
              spread={spread}
              sortBy={sortBy}
              byScore={byScore}
              pointSample={over !== 'window'}
              first={start}
              // It becomes the first card on show, or as near the front as a
              // full set allows at the end of the ranking (the maintainer,
              // 2026-12-20: "Clicking on anything should make it the leftmost card").
              onPick={(rank) => {
                const to = Math.min(last, rank)
                if (to !== start) turnTo(to)
              }}
            />
          )}
        </div>
      )}
      <div className={SUMMARY.well}>
        {paged && !single && <div className={SUMMARY.turn}>{previous(ICON_FRAMED.button)}</div>}
        <div className={SUMMARY.frame}>
          <div ref={trackRef} onPointerDown={onPointerDown} className={SUMMARY.track}>
            {swiping && sets.before.length > 0 && (
              <div inert aria-hidden="true" className={SUMMARY.before}>
                {set(sets.before, start - 1)}
              </div>
            )}
            {swiping && sets.after.length > 0 && (
              <div inert aria-hidden="true" className={SUMMARY.after}>
                {set(sets.after, start + 1)}
              </div>
            )}
            {set(sets.shown, start, listRef)}
          </div>
        </div>
        {paged && !single && <div className={SUMMARY.turn}>{next(ICON_FRAMED.button)}</div>}
      </div>
      {notes.length > 0 && (
        <div className={SUMMARY.notes}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      {single && (
        <div className={SUMMARY.pager}>
          {previous(ICON_FRAMED.thumb)}
          <span>
            {start + 1} of {results.length}
          </span>
          {next(ICON_FRAMED.thumb)}
        </div>
      )}
    </div>
  )
}

export default memo(ResultsSummary)
