import { useLayoutEffect, useState, type RefObject } from 'react'
import { transitionMs } from './useExit'

/**
 * Whether a section of the controls card is mid-slide (record 0420): true from
 * the render that opens or folds it until its frame's transition is over.
 * `PanelSection` clips the body while it is and takes the clip off after,
 * because a menu opened in a section hangs past its foot, and hides a folded
 * body from the Tab order only once it has gone.
 *
 * The time is read off the frame's computed transition, as `useExit` reads a
 * card's, so it is 0 for a reader who asked for less motion and in jsdom.
 */
export function useSlide(open: boolean, frameRef: RefObject<HTMLElement | null>): boolean {
  const [was, setWas] = useState(open)
  const [sliding, setSliding] = useState(false)
  // Derived during render, so no frame draws the old height without its clip.
  if (was !== open) {
    setWas(open)
    setSliding(true)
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

  return sliding
}
