import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { PAGE_MS } from '../styles'
import { prefersReducedMotion } from '../utils/motion'
import { swipeTurn, type SwipeSample } from '../utils/results/pageSwipe'

// How far a finger goes before it is a swipe or a scroll, whichever way it went.
const SLOP_PX = 8

interface PageSwipe {
  /** Whether there is more than one page and they are turned by a finger. */
  enabled: boolean
  hasPrevious: boolean
  hasNext: boolean
  onTurn: (by: -1 | 1) => void
}

/**
 * A finger turning the Summary's one card on a phone (record 0482): the track
 * follows it sideways, and on release goes on to the next card or back. The
 * caller draws the cards either side while `swiping` is true, so there is
 * something to pull in, and clears the way for scrolling with `touch-pan-y`.
 *
 * The track is moved on the element rather than through a render, so a drag
 * costs no pass over the card a frame. A mouse has the arrows.
 */
export function usePageSwipe({ enabled, hasPrevious, hasNext, onTurn }: PageSwipe) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [swiping, setSwiping] = useState(false)
  const latest = useRef({ hasPrevious, hasNext, onTurn })
  latest.current = { hasPrevious, hasNext, onTurn }
  // Ends the settling of the swipe before, where one is still running.
  const land = useRef<(() => void) | null>(null)

  // The card turned to is drawn in the track's own place by the same commit
  // that drops its neighbours, so this is when the track goes back.
  useLayoutEffect(() => {
    if (!swiping && trackRef.current) trackRef.current.style.transform = ''
  }, [swiping])

  const onPointerDown = (e: ReactPointerEvent) => {
    if (!enabled || e.pointerType === 'mouse' || !e.isPrimary) return
    land.current?.()
    const from = { x: e.clientX, y: e.clientY }
    const samples: SwipeSample[] = [{ at: e.timeStamp, px: 0 }]
    let sideways = false

    const move = (px: number) => {
      const track = trackRef.current
      const { hasPrevious: back, hasNext: on } = latest.current
      // Past either end it gives a little, so the end is felt.
      if (track) track.style.transform = `translateX(${(px > 0 ? back : on) ? px : px / 4}px)`
    }
    const onMove = (ev: PointerEvent) => {
      const px = ev.clientX - from.x
      const down = Math.abs(ev.clientY - from.y)
      if (!sideways) {
        if (Math.max(Math.abs(px), down) < SLOP_PX) return
        if (down >= Math.abs(px)) return stop()
        sideways = true
        setSwiping(true)
      }
      samples.push({ at: ev.timeStamp, px })
      move(px)
    }
    const onUp = (ev: PointerEvent) => {
      stop()
      if (!sideways) return
      const track = trackRef.current
      const width = track?.offsetWidth ?? 0
      const px = ev.type === 'pointercancel' ? 0 : ev.clientX - from.x
      samples.push({ at: ev.timeStamp, px })
      const turn = ev.type === 'pointercancel' ? 0 : swipeTurn(samples, width)
      const by = (turn > 0 ? latest.current.hasNext : latest.current.hasPrevious) ? turn : 0
      const done = () => {
        if (land.current !== done) return
        land.current = null
        for (const a of track?.getAnimations?.() ?? []) a.cancel()
        setSwiping(false)
        if (by !== 0) latest.current.onTurn(by)
      }
      land.current = done
      const at = track?.style.transform ?? ''
      if (track) track.style.transform = `translateX(${-by * width}px)`
      if (!track || typeof track.animate !== 'function' || prefersReducedMotion()) return done()
      track.animate([{ transform: at }, { transform: track.style.transform }], { duration: PAGE_MS, easing: 'ease-out' }).onfinish = done
    }
    const stop = () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
    }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp)
  }
  return { trackRef, swiping, onPointerDown }
}
