import { useCallback, useLayoutEffect, useState, type RefObject } from 'react'
import { transitionMs } from './useExit'

/**
 * Whether a section of the controls card is mid-slide (record 0420): true from
 * the render that answers a press on its heading until its frame's transition
 * is over. `PanelSection` draws the slide and clips the body while it is, and
 * takes both off after, because a menu opened in a section hangs past its
 * foot.
 *
 * Only a press slides. The tutorial opens sections too, and it scrolls the
 * card to one and lights it on the frame it opens, where a section still
 * growing is measured at nothing. `press` says the next change is the
 * reader's.
 *
 * The time is read off the frame's computed transition, as `useExit` reads a
 * card's, so it is 0 for a reader who asked for less motion and in jsdom.
 */
export function useSlide(open: boolean, frameRef: RefObject<HTMLElement | null>): { sliding: boolean; press: () => void } {
  const [was, setWas] = useState(open)
  const [pressed, setPressed] = useState(false)
  const [sliding, setSliding] = useState(false)
  // Derived during render, so the commit that moves the body is the one that
  // clips it.
  if (was !== open) {
    setWas(open)
    setSliding(pressed)
    setPressed(false)
  }

  useLayoutEffect(() => {
    if (!sliding) return
    const ms = frameRef.current ? transitionMs(frameRef.current) : 0
    if (ms === 0) {
      setSliding(false)
      return
    }
    const timer = window.setTimeout(() => setSliding(false), ms)
    return () => window.clearTimeout(timer)
  }, [open, sliding, frameRef])

  return { sliding, press: useCallback(() => setPressed(true), []) }
}
