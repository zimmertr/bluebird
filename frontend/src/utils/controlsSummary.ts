import { selectionLocalWindow, shortWindow, type ForecastSelection, type SelectionKind } from './calendar/calendar'
import { isPointSample } from './forecastWindow'

/**
 * The When control's two arms, by the word each one shows.
 *
 * Spelled here rather than in `ForecastCalendar.tsx`, because the controls
 * chip says `Current` for the live arm too, and a second spelling is a word
 * that can be renamed in one place and not the other. The calendar draws its
 * segment from this; the summary reads it.
 */
export const WHEN_ARM_LABEL: Readonly<Record<SelectionKind, string>> = {
  now: 'Current',
  // "Dates" rather than "Days" or "Range": this arm is silent about count and
  // about tense, and it has to be. It holds a single day as readily as
  // several, and most of the days it can reach are behind today, so anything
  // future-facing would mislabel most of the grid.
  days: 'Dates',
}

/**
 * The dot between the window and the model on the controls button (TJ,
 * 2026-12-11; record 0378), the one separator glyph the app draws of its own:
 * the linter's `no-separator-glyph` leaves this file alone for it.
 */
export const SUMMARY_DOT = '·'

/**
 * What the controls are set to ask about: the window, the model's name, and
 * the count of models compared beside it (`+1`, or empty). The count is its
 * own part so the bar can cut a long name and still show it (TJ, 2026-12-11).
 */
export interface ControlsSummary {
  window: string
  model: string
  more: string
}

/**
 * The controls chip's words (PR 1048): the window, `Dec 9–13`, `Current`
 * for the current hour or `Dec 12, 9 AM` for one chosen hour, then the
 * model's name, which the chip sets in quieter ink. The Dates arm with no day
 * picked has no window yet and says `Dates`, the word its segment shows.
 *
 * The model falls back to its id, as the panel's own sentences do, so a link
 * naming a model this deployment stopped publishing still reads as something.
 * `extra` models compared beside it follow its name as `+1`, as the model
 * picker's closed field says them (`comparedExtra`, TJ 2026-12-11).
 */
export function controlsSummary(
  selection: ForecastSelection,
  models: readonly { id: string; label: string }[],
  modelId: string,
  extra = 0,
  now: Date = new Date(),
): ControlsSummary {
  const model = models.find((m) => m.id === modelId)?.label ?? modelId
  const more = extra > 0 ? `+${extra}` : ''
  const local = selection.kind === 'days' ? selectionLocalWindow(selection, now) : null
  if (local === null) return { window: WHEN_ARM_LABEL[selection.kind], model, more }
  const startMs = Date.parse(local.start)
  const endMs = Date.parse(local.end)
  return { window: shortWindow(startMs, endMs, isPointSample(startMs, endMs), now), model, more }
}

/** The model's name with its compared count, `NOAA GFS +1`, as the model picker's closed field reads. */
export function modelWords(summary: ControlsSummary): string {
  return summary.more ? `${summary.model} ${summary.more}` : summary.model
}

/**
 * The collapsed Forecast heading's line, `Dec 9–13 · NOAA GFS`: the bar's
 * words with the bar's dot, since it is the same summary (TJ, 2026-12-11).
 */
export function forecastSummary(summary: ControlsSummary): string {
  return `${summary.window} ${SUMMARY_DOT} ${modelWords(summary)}`
}

/**
 * The three sections of the controls, by the anchor each one's `<section>`
 * carries. At a desk the card shows each open or collapsed to a one-line
 * summary, independently of the others (#825; record 0363).
 */
export type PanelSectionId = 'destinations' | 'forecast' | 'metrics'
export const PANEL_SECTIONS: readonly PanelSectionId[] = ['destinations', 'forecast', 'metrics']

/** Each section's name: its heading in a desk's card, and its tab on a phone (record 0427). */
export const SECTION_NAME: Readonly<Record<PanelSectionId, string>> = {
  destinations: 'Destinations',
  forecast: 'Forecast',
  metrics: 'Metrics',
}

/** The ids that tie a phone's tab to the panel it shows (`ControlsTabs`, `PanelSection`). */
export const controlsTabId = (id: PanelSectionId) => `controls-tab-${id}`
export const controlsPanelId = (id: PanelSectionId) => `controls-panel-${id}`

/** The Destinations section's line while nothing is added. */
export const NOTHING_ADDED = 'None yet'
