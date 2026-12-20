import { type PointerEvent, useRef, useState } from 'react'
import type { SortBy } from '../types'
import { SUMMARY } from '../styles'
import { badgeStyle } from '../utils/results/pickBars'
import type { Spread, SpreadDot } from '../utils/results/resultsSummary'

interface Props {
  spread: Spread
  sortBy: SortBy
  byScore: boolean
  /** Whether a number is one hour's, which a metric's colours are read on. */
  pointSample: boolean
  /** The place in the ranking of the first card on show, whose dot is ringed and named. */
  first: number
  /** Turns the cards to the one at this place in the ranking. */
  onPick: (rank: number) => void
}

// How far from a dot the mouse may be and still be on it. A touch takes the
// nearest dot wherever it lands on the line, since a 10px dot is no target.
const MOUSE_REACH_PX = 12

/** A badge's ground, which a score spells as `background` and a metric's cell as `backgroundColor`. */
const fillOf = (badge: ReturnType<typeof badgeStyle>) => (badge ? ('background' in badge ? badge.background : badge.backgroundColor) : undefined)

/**
 * Every destination on one line under the paragraph (record 0483), the first
 * card on show ringed and named over its dot, so the ring moves as the cards
 * turn. Its score is left off, the card under the line saying it (the
 * maintainer, 2026-12-20: "The score was the part that was redundant"). The
 * mouse rings and names the dot it is on in that place, its score in a badge
 * of its card's colours, and a press turns the cards to that destination's set. Hidden from a screen
 * reader, which has the arrows and every card's name: the line is a shortcut
 * for a pointer, and two hundred dots would be two hundred stops.
 */
export default function SummarySpread({ spread, sortBy, byScore, pointSample, first, onPick }: Props) {
  const [hot, setHot] = useState<SpreadDot | null>(null)
  const lineRef = useRef<HTMLDivElement>(null)
  const pointer = useRef('mouse')
  const nearest = (clientX: number, reach: number) => {
    const box = lineRef.current?.getBoundingClientRect()
    if (!box || box.width === 0) return null
    let found: SpreadDot | null = null
    let gap = reach
    // Strictly nearer, so of dots on one spot the better ranked wins.
    for (const dot of spread.dots) {
      const away = Math.abs(box.left + (dot.at / 100) * box.width - clientX)
      if (away < gap) {
        gap = away
        found = dot
      }
    }
    return found
  }
  // A first card with no number has no dot, so the next one with a number stands in.
  const marked = hot ?? spread.dots.find((d) => d.rank >= first) ?? spread.dots[0]
  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') setHot(nearest(e.clientX, MOUSE_REACH_PX))
  }
  return (
    <div
      aria-hidden="true"
      data-summary-spread=""
      onPointerDown={(e) => (pointer.current = e.pointerType)}
      onPointerMove={move}
      onPointerLeave={() => setHot(null)}
      onClick={(e) => {
        const dot = nearest(e.clientX, pointer.current === 'mouse' ? MOUSE_REACH_PX : Infinity)
        if (dot) onPick(dot.rank)
      }}
      className={`${SUMMARY.spread} ${hot ? 'cursor-pointer' : ''}`}
    >
      <span>{spread.ends[0]}</span>
      <div ref={lineRef} className={SUMMARY.spreadLine}>
        <span className={SUMMARY.spreadRule} />
        {spread.dots
          .slice()
          .reverse()
          .map((dot) => (
            <span
              key={dot.rank}
              className={dot === marked ? SUMMARY.spreadMarked : SUMMARY.spreadDot}
              style={{ left: `${dot.at}%`, background: fillOf(badgeStyle(dot.row, sortBy, byScore, pointSample)) }}
            />
          ))}
        <span className={SUMMARY.spreadName} style={marked.at > 60 ? { right: `${100 - marked.at}%` } : { left: `${marked.at}%` }}>
          {marked.row.name}
          {hot && (
            <span className={SUMMARY.spreadScore} style={badgeStyle(hot.row, sortBy, byScore, pointSample)}>
              {hot.value}
            </span>
          )}
        </span>
      </div>
      <span>{spread.ends[1]}</span>
    </div>
  )
}
