/**
 * What a phone's on-screen keyboard covers at the foot of the screen (PR
 * 1048, task 11; record 0371): the layout viewport's height less the part the
 * visual viewport still shows. Neither Safari nor Chrome shrinks the layout
 * viewport for the keyboard, so a sheet fixed to the screen's foot stands
 * behind it unless it is lifted by this much and held to what is left.
 *
 * Whole pixels and never below 0: a pinch-zoom moves the visual viewport too,
 * and a zoom that shows less of the page is not a keyboard, so the inset is
 * read only while a sheet that holds a text field is open.
 */
export interface KeyboardRoom {
  /** How far up the keyboard reaches from the screen's foot. */
  insetPx: number
  /** How much of the screen is left above it. */
  visiblePx: number
}

export function keyboardRoom(layoutHeight: number, visualHeight: number, visualTop: number): KeyboardRoom {
  const insetPx = Math.max(0, Math.round(layoutHeight - visualHeight - visualTop))
  return { insetPx, visiblePx: Math.round(visualHeight) }
}
