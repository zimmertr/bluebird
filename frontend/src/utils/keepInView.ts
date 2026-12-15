/**
 * Keeps a section in view while it opens inside a card that scrolls (record
 * 0420). With the results up, both cards on the map are cut short, so a
 * section opened near the foot put its whole body below the cut and only its
 * arrow changed.
 *
 * Only the card's own scroller moves. `scrollIntoView` would also scroll every
 * clipped box around it, the map's among them, where a card hangs past the
 * map's edge.
 */

/** Where the scroller must go to show the span, its top edge first where it is taller than the view. */
export function scrollToShow(view: Span, span: Span): number {
  const above = span.top - view.top
  if (above < 0) return above
  const below = span.bottom - view.bottom
  return below > 0 ? Math.min(below, above) : 0
}

interface Span {
  top: number
  bottom: number
}

/**
 * Follows a section from its first edge to its last while its body slides
 * open, so the card scrolls with the slide rather than after it, and stops
 * once `ms` is up. Answers with the stop, for a caller that goes first.
 */
export function keepInView(scroller: HTMLElement, first: Element, last: Element, ms: number): () => void {
  const show = () => {
    const span = { top: first.getBoundingClientRect().top, bottom: last.getBoundingClientRect().bottom }
    const by = scrollToShow(scroller.getBoundingClientRect(), span)
    if (by !== 0) scroller.scrollTop += by
  }
  show()
  if (typeof ResizeObserver === 'undefined') return () => {}
  const observer = new ResizeObserver(show)
  observer.observe(last)
  // A frame past the slide, whose last size is reported on its last frame.
  const timer = window.setTimeout(() => observer.disconnect(), ms + 50)
  // Stopped by a caller that has just stood the section at its last height,
  // it shows that height too.
  return () => {
    window.clearTimeout(timer)
    observer.disconnect()
    show()
  }
}
