import { type RefObject, useLayoutEffect } from 'react'

/** The smallest the body may be drawn: 14px copy at 10.5px. Past it the card scrolls rather than shrink further. */
export const FIT_FLOOR = 0.75
const STEP = 0.01

/**
 * Draws a card's body at the largest size that stands whole in the window, for
 * a card that is meant to be read at a glance (the welcome message; record
 * 0438).
 *
 * The size is the CSS `zoom` in `--fit`, which the parts that may shrink read
 * (`WELCOME.part`): type, spacing and line breaks shrink together, where a
 * smaller type size alone would leave the gaps. Measured rather than worked
 * out from the window, because how many lines the copy takes depends on the
 * width, the font that loaded and the reader's own text size.
 */
export function useFitZoom(cardRef: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const card = cardRef.current
    if (!card) return
    const fit = () => {
      for (let zoom = 1; ; zoom -= STEP) {
        const at = Math.max(FIT_FLOOR, zoom)
        card.style.setProperty('--fit', at.toFixed(2))
        if (at === FIT_FLOOR || card.scrollHeight <= card.clientHeight) return
      }
    }
    fit()
    window.addEventListener('resize', fit)
    // The app's own face can land after the first paint and take another line.
    void document.fonts?.ready.then(fit)
    return () => window.removeEventListener('resize', fit)
  }, [cardRef])
}
