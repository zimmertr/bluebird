import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react'
import type { SortBy } from '../types'
import { SUMMARY } from '../styles'
import { clamp } from '../utils/numbers'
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
  /** Makes the one at this place in the ranking the first card on show. */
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
 * turn. No number is printed on the line: the card says it (the maintainer,
 * 2026-12-20: "Remove the bluebird score from it outright. Even under
 * mouseover."). The mouse rings and names the last dot it was on, and keeps
 * it named while it moves between dots, until it leaves the line; the name
 * jumping back to the first card's between two dots read as broken. A press
 * makes that destination the first card on show. The name is centred over its
 * dot, and held inside the line's row at either end. Hidden from a screen
 * reader, which has the arrows and every card's name: the line is a shortcut
 * for a pointer, and two hundred dots would be two hundred stops.
 */
export default function SummarySpread({ spread, sortBy, byScore, pointSample, first, onPick }: Props) {
  const [hot, setHot] = useState<SpreadDot | null>(null)
  // Whether the mouse is on a dot now, rather than between two.
  const [onDot, setOnDot] = useState(false)
  const lineRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLSpanElement>(null)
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
  // Centred over the dot, and moved in from either end of the row as far as
  // it would otherwise stand past it. Written on the element, since it needs
  // the name's own width, and again whenever the line changes width.
  useLayoutEffect(() => {
    const line = lineRef.current
    const name = nameRef.current
    const row = line?.parentElement
    if (!line || !name || !row) return
    const place = () => {
      const l = line.getBoundingClientRect()
      const r = row.getBoundingClientRect()
      const w = name.getBoundingClientRect().width
      const centred = (marked.at / 100) * l.width - w / 2
      name.style.left = `${clamp(centred, r.left - l.left, Math.max(r.left - l.left, r.right - l.left - w))}px`
    }
    place()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(place)
    watch.observe(line)
    return () => watch.disconnect()
  }, [marked])
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const dot = nearest(e.clientX, MOUSE_REACH_PX)
    setOnDot(dot !== null)
    if (dot) setHot(dot)
  }
  return (
    <div
      aria-hidden="true"
      data-summary-spread=""
      onPointerDown={(e) => (pointer.current = e.pointerType)}
      onPointerMove={move}
      onPointerLeave={() => {
        setHot(null)
        setOnDot(false)
      }}
      onClick={(e) => {
        const dot = nearest(e.clientX, pointer.current === 'mouse' ? MOUSE_REACH_PX : Infinity)
        if (dot) onPick(dot.rank)
      }}
      className={`${SUMMARY.spread} ${onDot ? 'cursor-pointer' : ''}`}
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
        <span ref={nameRef} className={SUMMARY.spreadName}>
          {marked.row.name}
        </span>
      </div>
      <span>{spread.ends[1]}</span>
    </div>
  )
}
