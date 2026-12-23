/**
 * A row's centring flight, flown again when the canvas is resized while it is
 * in the air (#714; record 0202).
 *
 * `flyTo` fixes the pixel it carries its target to when it starts, in the
 * canvas's own pixels, and holds the target there to the end whatever the
 * canvas does meanwhile. At a desk the map's canvas is resized where a layout
 * move ends (`useLayoutMotion`), and the box it held through the move is
 * centred on the map's column, so the resize moves the canvas's origin: the
 * pixel at the middle of the held box is below the column's foot once the
 * box is the column again. A row pressed in the half second after a report
 * landed flew its marker there, under the results, with its card off the map.
 *
 * No target chosen at the press is right on both sides of that resize, so the
 * flight is flown again after it: from where the camera stands, to the target
 * placed for the canvas as it now stands, in the time the first flight had
 * left, so it lands when that one would have. The screen point it heads for is
 * the same one, since the held box and the column share a centre. Only while
 * it is in the air: a flight that has landed, that another camera move has
 * stopped, or that the reader's hand has taken over is forgotten at its
 * `moveend`, so a resize never moves a camera at rest.
 *
 * A flight whose time is up is in the air until that `moveend`. A resize can
 * come first: the map lands a flight in a frame of its own, and a page held
 * for longer than the flight hears of the resize before it draws one. Such a
 * flight lands at once, on the canvas as it now stands; forgotten there, it
 * ended on the held box's pixel, under the results (PR 1114, 2026-12-23).
 */
import type * as maplibregl from 'maplibre-gl'

/**
 * Places a centring's target for the canvas as it stands and flies there in
 * the time it is given. `again` is false for the press's own flight and true
 * for each one a resize sends after it, which must not open what the reader
 * has closed since.
 */
type Aim = (durationMs: number, again: boolean) => void

export interface Centring {
  /**
   * Fly with `aim`. A cut (0ms) is not kept: it has landed before any resize
   * can come.
   */
  fly(map: maplibregl.Map, durationMs: number, aim: Aim): void
  /** Fly a centring still in the air again, for the canvas as it now stands. */
  reaim(): void
}

interface Flight {
  map: maplibregl.Map
  aim: Aim
  endsAt: number
}

export function createCentring(now: () => number = () => performance.now()): Centring {
  let flight: Flight | null = null

  const fly = (map: maplibregl.Map, durationMs: number, aim: Aim, again = false) => {
    // Cleared before the new flight starts, because starting it stops the one
    // in the air, whose `moveend` comes inside `aim`.
    flight = null
    aim(durationMs, again)
    if (durationMs <= 0) return
    const mine: Flight = { map, aim, endsAt: now() + durationMs }
    flight = mine
    const landed = () => {
      map.off('moveend', landed)
      if (flight === mine) flight = null
    }
    map.on('moveend', landed)
  }

  return {
    fly: (map, durationMs, aim) => fly(map, durationMs, aim),
    reaim() {
      if (flight === null) return
      fly(flight.map, Math.max(0, flight.endsAt - now()), flight.aim, true)
    },
  }
}
