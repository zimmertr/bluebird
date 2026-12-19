/**
 * The React root behind each popup on the map (#1067): MapLibre places a
 * popup and is handed an element, and React draws what is in it. A root each,
 * rather than one that portals into every popup, so a card that redraws asks
 * nothing of the others.
 *
 * A card's fit measures it in the moment it is drawn, so a draw is flushed
 * rather than left for React to schedule. React cannot flush while it is
 * itself drawing or running effects, which is where the map hears of a new
 * ranking or a layer switched on, so whoever hears of one there waits for
 * React to finish first (`afterReact`).
 */
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { afterLeaving } from './popupMotion'

export interface CardRoot {
  /** What MapLibre is handed: the same element for as long as the popup stands, whichever side it is built on. */
  element: HTMLElement
  /** Says what to draw. Nothing is on the page until `flushCards` returns. */
  render(ui: ReactElement): void
  /**
   * Lets the root go once its popup has closed and faded. Never in the moment
   * it closes: an effect can be what closes it, and taking down fifty cards'
   * trees there held the press that closed them up by a frame or more.
   */
  release(): void
}

export function createCardRoot(): CardRoot {
  const element = document.createElement('div')
  const root = createRoot(element)
  return {
    element,
    render: (ui) => root.render(ui),
    release: () => afterLeaving(element, () => root.unmount()),
  }
}

/** Every `render` made inside is on the page when this returns, in one pass. */
export function flushCards(renders: () => void): void {
  flushSync(renders)
}

/** `then` once React is done with whatever it is in the middle of, and before the next paint. */
export function afterReact(then: () => void): void {
  queueMicrotask(then)
}
