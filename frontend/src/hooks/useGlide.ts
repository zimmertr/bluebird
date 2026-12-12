import { useLayoutEffect, useRef, type RefObject } from 'react'
import { prefersReducedMotion } from '../utils/motion'

/**
 * The attribute an element that glides carries, so a menu opening from a
 * button inside it can finish the glide first and measure the button where
 * it lands (`usePopover`), rather than where it stood part way.
 */
export const GLIDE_ATTR = 'data-glide'

/** Ends any glide the element stands inside, so it is measured at its new place. */
export function finishGlide(el: Element) {
  for (const running of el.closest(`[${GLIDE_ATTR}]`)?.getAnimations?.() ?? []) running.finish()
}

/**
 * Slides an element from where it stood to where a layout change put it,
 * whenever `key` changes (record 0412). The layout moves at once, as it
 * would anyway, and the element is drawn back at its old place and eased
 * to its new one over `ms`, the FLIP technique, so nothing has to animate
 * a property the browser cannot interpolate (a flex row turning into a
 * column, here). It measures only when `key` changes, so it costs nothing
 * on any other render, and the place it measured last is where the element
 * rests, since nothing else moves it between changes.
 *
 * Under a reduced-motion setting, in a browser without the Web Animations
 * API, or the first time it measures, the element simply stands at its new
 * place. An element a menu's button stands in carries `GLIDE_ATTR`, so the
 * menu can land the glide before it measures (`finishGlide`).
 */
export function useGlide(ref: RefObject<HTMLElement | null>, key: unknown, ms: number) {
  const rest = useRef<{ left: number; top: number } | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    // A glide still running would be measured part way; the new one starts
    // from where the last measurement left the element.
    for (const running of el.getAnimations?.() ?? []) running.cancel()
    const { left, top } = el.getBoundingClientRect()
    const before = rest.current
    rest.current = { left, top }
    if (!before || prefersReducedMotion() || typeof el.animate !== 'function') return
    const dx = before.left - left
    const dy = before.top - top
    if (dx === 0 && dy === 0) return
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
      duration: ms,
      easing: 'ease-out',
    })
  }, [ref, key, ms])
}
