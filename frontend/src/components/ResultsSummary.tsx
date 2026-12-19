import { Fragment, memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { DestinationResult, SortBy } from '../types'
import type { AvalancheRatings } from '../hooks/useAvalancheRatings'
import type { ClosureProximity } from '../hooks/useClosureProximity'
import type { FireProximity } from '../hooks/useFireProximity'
import { type Before, beforeSlide, slideSection } from '../map/sectionSlide'
import { SCORE_NOUN, type RankedOver } from '../metrics'
import { takeOrphanedFocus } from '../hooks/useFocusHandoff'
import { CARD_TEXT, DISABLED, ICON_DISMISS, ICON_FRAMED, SUMMARY } from '../styles'
import { SCORE_SCALE, cellStyle, colorOnScale, scaleFor, scoreBadgeInk } from '../utils/colors'
import { type CardModelSection, pickSections } from '../utils/destinationCard'
import { rowKeys } from '../utils/results/resultsCells'
import { geoKey } from '../utils/points'
import { leavingPage, slidePage } from '../utils/results/pageSlide'
import { PICK_COUNT, summarize } from '../utils/results/resultsSummary'
import type { ColDef } from '../utils/tableColumns'
import { dangerSections } from '../utils/results/pickDangers'
import { stripDays, tableStrip } from '../utils/score/scoreStrip'
import { MapCardSection } from './MapCard'
import { ScoreBreakdown } from './MapCardScore'
import PickWarning from './PickWarning'
import ScoreStrip from './ScoreStrip'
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
  /** The table's checks, whose warnings a card's sentence ends on. */
  fireWarnings: FireProximity['warnings']
  closureWarnings: ClosureProximity['warnings']
  avalancheRatings: AvalancheRatings['ratings']
  /** The table's columns, which each card's forecast follows, and the model its numbers came from. */
  columns: readonly ColDef[]
  modelId: string
  modelFallbackLabel: string | null
  /** Takes a destination out of the report, as its × in the table does. */
  onRemove: (row: DestinationResult) => void
  /** Opens a destination's card, as its name in the table does. */
  onFocusResult: (row: DestinationResult) => void
  /** A phone, where a warning opens a sheet. */
  phone: boolean
}

/** The key the place's marker is known by (`useHoverLink`, record 0434). */
const placeKey = (row: DestinationResult) => geoKey(row.latitude, row.longitude)

/** The sections under a card, each in a row its neighbours share. */
const ROWS = ['score', 'forecast'] as const satisfies readonly CardModelSection['kind'][]

/** Nothing folded by hand, hoisted so the first render's is one value. */
const NO_FOLDS: ReadonlyMap<string, boolean> = new Map()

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
 * the results are narrow, each with the sections of its marker's card under
 * its name. Side by side, each part of a card stands level with its
 * neighbours' (`SUMMARY.picks`). The name opens that card on the map, as it does in the table. With
 * more rows than cards, an arrow either side moves through them a set at a
 * time. Memoized because it stands under `App`, which renders on every press,
 * and the sentences read every hour of every row.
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
  columns,
  modelId,
  modelFallbackLabel,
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
  const last = Math.max(0, results.length - PICK_COUNT)
  const start = Math.min(at, last)
  const summary = useMemo(
    () => summarize({ rows: results, times, sortBy, sortDesc, byScore, over, nowMs, start }),
    [results, times, sortBy, sortDesc, byScore, over, nowMs, start],
  )
  // A section folded on one card folds on all five, as it does on every
  // marker's card, so they can be read across.
  const [folds, setFolds] = useState<ReadonlyMap<string, boolean>>(NO_FOLDS)
  const listRef = useRef<HTMLOListElement>(null)
  const cards = () => [...(listRef.current?.querySelectorAll<HTMLElement>('[data-card-sections]') ?? [])]
  const pressed = useRef<{ key: string; from: Before[] } | null>(null)
  function fold(key: string, open: boolean) {
    pressed.current = { key, from: cards().map((c) => beforeSlide(c, key, null)) }
    setFolds(new Map(folds).set(key, open))
  }
  // Each card slides from where it stood, as a marker's does.
  useLayoutEffect(() => {
    const press = pressed.current
    pressed.current = null
    if (!press) return
    cards().forEach((card, i) => press.from[i] && slideSection(card, press.key, press.from[i], null, false))
  }, [folds])
  const rootRef = useRef<HTMLDivElement>(null)
  const previousRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  // A set opened from the foot of a stacked one starts at its top, and an
  // arrow that greys at the end hands the keyboard to the other.
  const turned = useRef<{ from: number; leaving: HTMLElement | null } | null>(null)
  const turnTo = (row: number) => {
    turned.current = { from: start, leaving: leavingPage(listRef.current) }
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
      if (turn.leaving) slidePage(list, turn.leaving, (start - turn.from) / PICK_COUNT, was - box.scrollTop)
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
  const sections = useMemo(
    () =>
      (summary?.picks ?? []).map(({ row }) =>
        pickSections(row, {
          folds,
          columns,
          modelId,
          modelFallbackLabel,
          times,
          rankedBy: byScore ? null : sortBy,
          pointSample: over !== 'window',
          // A summary is of a report, so its cards fold as a marker's do after an analysis.
          analyzedAtMs: nowMs,
        }),
      ),
    [summary, nowMs, folds, columns, modelId, modelFallbackLabel, times, byScore, sortBy, over],
  )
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
  const paged = results.length > PICK_COUNT
  const keys = rowKeys(picks.map((p) => p.row))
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
            onClick={() => turnTo(Math.max(0, start - PICK_COUNT))}
            className={`${ICON_FRAMED.button} ${DISABLED} ${SUMMARY.previous}`}
          >
            <IconFold open={false} className="rotate-180" />
          </button>
        )}
        <div className={SUMMARY.frame}>
          <ol ref={listRef} start={start + 1} className={`${SUMMARY.picks} ${paged ? SUMMARY.picksPaged : ''}`}>
            {picks.map(({ row, value, when, weather }, i) => (
              <li key={keys[i]} data-key={placeKey(row)} data-card-sections="" className={SUMMARY.pick}>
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
                {over === 'window' && <ScoreStrip wide days={tableStrip(stripDays(row, times))} />}
                {(weather !== '' || warnings[i].length > 0) && (
                  <p className={SUMMARY.weather}>
                    {weather}
                    {warnings[i].map((warning) => (
                      <Fragment key={warning.kind}>
                        {' '}
                        <PickWarning name={row.name} warning={warning} alone={warnings[i].length === 1} sheet={phone} />
                      </Fragment>
                    ))}
                  </p>
                )}
                {ROWS.map((kind) => {
                  const held = sections[i].filter((section) => section.kind === kind)
                  return (
                    held.length > 0 && (
                      <div key={kind} className={`${CARD_TEXT.card} ${CARD_TEXT.body} ${SUMMARY.section[kind]}`}>
                        {held.map((section) =>
                          // The score's has no heading: the card's badge is its
                          // name and its number already.
                          section.kind === 'score' ? (
                            <div key={section.key} role="group" aria-label={SCORE_NOUN}>
                              <ScoreBreakdown score={section.score} losses={section.losses} />
                            </div>
                          ) : (
                            <div key={section.key}>
                              <MapCardSection section={section} onFold={(key) => fold(key, !section.open)} />
                            </div>
                          ),
                        )}
                      </div>
                    )
                  )
                })}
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
            onClick={() => turnTo(Math.min(last, start + PICK_COUNT))}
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
