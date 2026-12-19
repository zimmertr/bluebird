import { useCallback, useEffect, useLayoutEffect, useRef, useState, type TransitionEvent } from 'react'
import { PANEL_MS } from '../styles'
import { prefersReducedMotion } from '../utils/motion'
import type { ResultsMode } from '../utils/viewPrefs'

/**
 * Whether a desk's layout is moving: the results sliding to the height of the
 * view pressed, or their panes opening or closing on the collapse chevron or a
 * report's own chart. Null while nothing moves. The controls are a
 * card over the map (record 0363), so opening or closing them moves no edge.
 */
export type LayoutMotion = 'panes' | null

interface Layout {
  mode: ResultsMode
  collapsed: boolean
}

function sameLayout(a: Layout, b: Layout): boolean {
  return a.mode === b.mode && a.collapsed === b.collapsed
}

// How long the panes may move before the hold lets go without its end event,
// which never comes for a transition another press cut short.
const FALLBACK_MS = PANEL_MS * 3

/**
 * Whether a desk's layout is moving (#714; record 0202). While the results
 * change height, the map's box and the panes' bodies hold one size
 * (`LAYOUT_HOLD`, `usePaneMotion`), so a frame of the move moves boxes rather
 * than redrawing the map, the table or the chart; each is drawn at its new
 * size once, where the move starts or where it ends.
 *
 * A press's slide is `useResultsLayout`'s own, which says when it runs
 * (`sliding`); the panes stand still for it (`still`, record 0479). The panes'
 * motion is the difference between the layout the props ask for and the
 * one the last move settled at, worked out while rendering, so the hold lands
 * in the commit that starts the move. It is derived rather than set during
 * rendering because React can drop an update made while rendering: when a
 * lower-priority update to the same state waits in its queue (a move's end
 * that came after the fallback had already let go is one), the next render at
 * that priority starts again from before the update, and the move would run
 * unheld, resizing the map in every frame.
 *
 * Settled by the move's own `transitionend`, which bubbles to the root the
 * caller hands `onTransitionEnd` to, or after `FALLBACK_MS`. A move that
 * turns back before then is still moving: the slide back runs to its own end. Never moving on a
 * phone, where panes change at once, nor under a reduced-motion setting, where
 * nothing moves; there the settled layout follows the props.
 */
export function useLayoutMotion({
  isDesktop,
  mode,
  collapsed = false,
  still = false,
  sliding = false,
}: {
  isDesktop: boolean
  /** The results mode drawn. */
  mode: ResultsMode
  /** Whether the results are collapsed to their bar. */
  collapsed?: boolean
  /** Whether the panes last changed at once, on a press. */
  still?: boolean
  /** Whether the results are sliding to the height of the view pressed. */
  sliding?: boolean
}) {
  const [settled, setSettled] = useState<Layout>({ mode, collapsed })
  // Where the move under way is going, or null while nothing moves. A move
  // that turns back before it ends (Split pressed and Table pressed again
  // mid-move) asks for the layout it last settled
  // at, so the props alone read as still while the pane moves back; this is
  // what remembers it has not stopped. A ref, written only after a commit and
  // by the end, because as state it bought App a second render at the start
  // of every move.
  const headingRef = useRef<Layout | null>(null)
  const animate = isDesktop && !still && !prefersReducedMotion()
  const moved = !sameLayout(settled, { mode, collapsed })
  const from = moved ? settled : headingRef.current
  const motion: LayoutMotion = !animate || from === null || sameLayout(from, { mode, collapsed }) ? null : 'panes'

  const settle = useCallback((layout: Layout) => {
    headingRef.current = null
    setSettled(layout)
  }, [])

  // Where nothing animates, no end event comes to settle the layout.
  useLayoutEffect(() => {
    if (!animate && (moved || headingRef.current !== null)) settle({ mode, collapsed })
  }, [animate, moved, settle, mode, collapsed])

  // Keeps the heading on the move's target. A move that turned back starts
  // from where the one it cut short was going, so that becomes the layout it
  // moves from, and every render after this one reads it as moved.
  useLayoutEffect(() => {
    if (motion === null) return
    const heading = headingRef.current
    if (!moved && heading) setSettled(heading)
    headingRef.current = { mode, collapsed }
  }, [motion, moved, mode, collapsed])

  useEffect(() => {
    if (motion === null) return
    const timer = window.setTimeout(() => settle({ mode, collapsed }), FALLBACK_MS)
    return () => window.clearTimeout(timer)
  }, [motion, settle, mode, collapsed])

  // Only while something moves: a second end, the other pane's frame in Chart
  // to Table, finds the layout settled already.
  const onTransitionEnd = useCallback(
    (e: TransitionEvent<HTMLElement>) => {
      if (motion !== null && e.propertyName === 'grid-template-rows') settle({ mode, collapsed })
    },
    [motion, settle, mode, collapsed],
  )

  const moving: LayoutMotion = sliding ? 'panes' : motion
  return { motion: moving, onTransitionEnd }
}
