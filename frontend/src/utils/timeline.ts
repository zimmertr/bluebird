/**
 * The map timeline: which axis it plays, where the playhead is, and how long
 * each frame is held.
 *
 * All of it pure, for the reason `calendar.ts` is: Vitest here has no DOM, so
 * anything left inside the component is untestable by construction. The
 * component is wiring — a button, a range input, and a `setInterval`.
 *
 * ## Two axes, one transport
 *
 * Two different things in this app span time, and neither is a special case of
 * the other:
 *
 * - **Radar** is the last 50 minutes of observed rain, in six fixed frames. It
 *   exists whenever the layer is on, analysis or no analysis.
 * - **Forecast** is the analyzed window's own hourly grid, and every
 *   destination already holds a value at every hour of it. It exists whenever a
 *   report covers more than one hour.
 *
 * They share a bar because they answer the same gesture — drag time, watch the
 * map change — and because two bars would compete for the same corner of the
 * map. What they do not share is a playhead: scrubbing radar back an hour and
 * then switching to the forecast should not land the forecast an hour into
 * itself. Each axis keeps its own index, and switching restores where you left
 * that axis.
 *
 * ## Why the forecast defaults to selected
 *
 * Once an analysis lands, the forecast is what the visitor came for; radar is
 * context they turned on. So the axis switch defaults to Forecast when both are
 * available, and only ever moves on its own when the axis it is sitting on
 * stops existing.
 */

import { clamp } from './numbers'

export type TimelineAxis = 'radar' | 'forecast'

/**
 * How long each frame is held during playback, and the extra dwell on the last
 * one.
 *
 * 500 ms is the pace every radar loop on the internet plays at, and it is not
 * an arbitrary convention: below about 300 ms a moving storm reads as flicker
 * rather than motion, and above about 700 ms the eye loses the connection
 * between consecutive frames. Borrowed rather than tuned.
 *
 * The dwell exists because a loop with no pause has no beginning: the newest
 * frame is the answer to "what is happening now", and without a beat on it the
 * loop is a smear you have to watch twice. 1.5 s is about three ordinary
 * frames, which is long enough to read the newest picture and short enough not
 * to feel stalled.
 *
 * Both apply to the forecast axis too, where the same argument holds with the
 * last hour of the window standing in for "now".
 */
export const FRAME_MS = 500
export const LAST_FRAME_DWELL_MS = 1_500

/**
 * The player's speeds, in the order its button steps through them from the
 * one it opens on (TJ, 2026-12-11): 1x shows an hour for half a second, so a
 * 16-day window took over three minutes and the need was mostly faster; 8x
 * plays one in under 30 seconds (TJ added it, 2026-12-11). No 0x,
 * which is the pause the play button already is.
 */
export const PLAYBACK_SPEEDS = [1, 2, 4, 8, 0.5] as const
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number]
export const DEFAULT_SPEED: PlaybackSpeed = 1

export function isPlaybackSpeed(value: unknown): value is PlaybackSpeed {
  return PLAYBACK_SPEEDS.includes(value as PlaybackSpeed)
}

/** The speed the button steps to from `speed`, wrapping to the first. */
export function nextSpeed(speed: PlaybackSpeed): PlaybackSpeed {
  return PLAYBACK_SPEEDS[(PLAYBACK_SPEEDS.indexOf(speed) + 1) % PLAYBACK_SPEEDS.length]
}

/** The button's face: `0.5×`, `1×`, `2×`, `4×`. */
export function speedLabel(speed: PlaybackSpeed): string {
  return `${speed}\u00d7`
}

/**
 * How long the playhead rests on `index` of `count` frames, at `speed`. The
 * last frame's beat is not scaled: it is there to read the end by, whatever
 * pace the loop ran at.
 */
export function frameHoldMs(index: number, count: number, speed: PlaybackSpeed = DEFAULT_SPEED): number {
  const frame = FRAME_MS / speed
  return index >= count - 1 ? frame + LAST_FRAME_DWELL_MS : frame
}

/** The next frame, wrapping to the start. A one-frame axis stays put. */
export function nextFrame(index: number, count: number): number {
  if (count <= 1) return 0
  return (index + 1) % count
}

/** Hold an index inside an axis that may have changed length under it. */
export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0
  return clamp(index, 0, count - 1)
}

/**
 * Does anything span time right now, whatever the player's own switch says?
 *
 * This is what decides whether there is anything to PLAY, where
 * `availableAxes` below decides whether the bar is shown. Over a report the
 * player's Layers row greys while this is false, since a switch for a bar with
 * nothing in it has to be tried to learn it is empty; before any report the
 * row may be ticked and the bar waits for the hours (record 0441). The
 * switch's own value is untouched by either, so a reader who turned the player
 * off does not find it back on after a radar toggle.
 *
 * `forecastStamps` is how many hourly stamps the displayed report covers. Two
 * is the floor and it is a real one rather than a guard: a Current analysis, or
 * a day narrowed to a single hour, is one instant, and a transport over one
 * instant is a control with nowhere to go.
 */
export function playerAvailable(radarOn: boolean, forecastStamps: number): boolean {
  return radarOn || forecastStamps >= 2
}

/**
 * Which axes the transport can offer right now.
 *
 * `playerShown` is the Layers popover's own switch, and it answers first: the
 * player is a band across the bottom of the map that every marker card keeps
 * clear of, so it is off until the reader turns it on (#1079). Switched
 * off, nothing spans time as far as the map is concerned — no bar, no playhead,
 * and the markers keep the window aggregate colour they rank by. It is still an
 * overlay switch rather than a knob: it changes what is looked at, never what
 * was asked for, so no ranking and no fetch follows it.
 */
export function availableAxes(
  playerShown: boolean,
  radarOn: boolean,
  forecastStamps: number,
): TimelineAxis[] {
  if (!playerShown || !playerAvailable(radarOn, forecastStamps)) return []
  const axes: TimelineAxis[] = []
  if (radarOn) axes.push('radar')
  if (forecastStamps >= 2) axes.push('forecast')
  return axes
}

/**
 * The axis to show, given what is available and what was last chosen.
 *
 * Returns null when nothing spans time, which is what hides the bar entirely.
 *
 * The rule is "keep the reader's choice while it still exists, otherwise prefer
 * the forecast". Preferring the forecast is not a tie-break: it is the answer
 * to the question the analysis was run to ask, where radar is context the
 * reader switched on. That also makes an analysis landing while radar is
 * playing a move to the new thing rather than a silent stay on the old one.
 */
export function resolveAxis(
  available: TimelineAxis[],
  chosen: TimelineAxis | null,
): TimelineAxis | null {
  if (available.length === 0) return null
  if (chosen !== null && available.includes(chosen)) return chosen
  return available.includes('forecast') ? 'forecast' : available[0]
}

/**
 * Where a newly available axis starts.
 *
 * Both start at the end, and for the same reason from opposite directions:
 * radar's last frame is the present, and the forecast's grid begins at the
 * window the reader chose — so the frame that answers "and now?" is the last
 * one on radar and the first one on the forecast.
 */
export function initialIndex(axis: TimelineAxis, count: number): number {
  return axis === 'radar' ? Math.max(0, count - 1) : 0
}

/**
 * The hourly stamp nearest an instant, or null on an empty grid.
 *
 * The nearest rather than an exact match, because a chart hands back the x
 * value under the pointer, which on a wide chart is an interpolated instant
 * between two hourly points. The earlier stamp wins a tie.
 */
export function nearestIndex(times: readonly number[], ms: number): number | null {
  if (times.length === 0) return null
  let nearest = 0
  for (let i = 1; i < times.length; i++) {
    if (Math.abs(times[i] - ms) < Math.abs(times[nearest] - ms)) nearest = i
  }
  return nearest
}

/**
 * The label a scrub position reads as on the forecast axis.
 *
 * Weekday plus hour, matching the chart's own short-span axis ticks, so the
 * playhead line drawn on the chart and the readout above the map are the same
 * moment stated the same way. The weekday is the part a person reads when
 * asking "which afternoon", until the window holds one twice: `dated` then
 * states the date in its place (`repeatsAWeekday`, record 0463).
 */
export function forecastStampLabel(ms: number, dated = false): string {
  return new Date(ms).toLocaleString(
    [],
    dated ? { month: 'short', day: 'numeric', hour: 'numeric' } : { weekday: 'short', hour: 'numeric' },
  )
}

/**
 * Whether the hours reach a weekday a second time, so `Wed 2 PM` could be
 * either of two days. Counted in the reader's own days rather than in 168
 * hours, because a Wednesday evening and the next Wednesday morning are under
 * a week apart.
 */
export function repeatsAWeekday(times: readonly number[]): boolean {
  if (times.length === 0) return false
  const weekOn = new Date(times[0])
  weekOn.setHours(0, 0, 0, 0)
  weekOn.setDate(weekOn.getDate() + 7)
  return times[times.length - 1] >= weekOn.getTime()
}
