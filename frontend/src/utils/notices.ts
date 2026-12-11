/**
 * Dismissal for the panel's messages (#253). Every message in the list the
 * Analyze button's count opens is dismissable (TJ, 2026-08-22), and each
 * dismisses alone: the list groups by kind, never by dismissal. The one
 * class that is not is a blocker (#786; record 0208): it stands until the
 * reader supplies what it asks, and a dismissed blocker would leave a greyed
 * button with nothing to say for itself. A refused run is one of them since
 * #803: it stands until the panel describes a different request.
 *
 * The identity a dismissal is keyed to differs by class, and the choice is
 * what keeps dismissal from being annoying or dangerous:
 *
 * - The event notice (the run error) keys on its MESSAGE, because each new
 *   message is a new fact the reader has not seen.
 * - Derived warnings (commit cues, Analyze blockers, the fire line, the AQI
 *   line) key on their CONDITION (`blocker:polygon`, `cue:window-changed`),
 *   not their text — the polygon blocker counts down as you draw, and keyed
 *   by text it would be a new line on every click.
 *
 * The two classes are dismissed differently too (#736). The event notice is
 * one run's outcome, held as state, so dismissing it clears that state
 * (`useAnalysisRun.dismissEvent`): the line goes, the Analyze button stops
 * reading `Try again`, and the next run sets the event afresh if it fails
 * the same way. A derived line has no state to clear, so its dismissal is a
 * ledger entry keyed on its condition.
 *
 * The safety property is that a dismissal can never swallow a fresh notice,
 * and the annoyance property is that nothing resurfaces because the user
 * merely touched the UI. Both come from one rule: a ledger entry lives
 * exactly as long as its key is continuously active, and is pruned the
 * moment the key goes inactive. Panning, sorting and knob twiddling change
 * no key, so they resurface nothing; a condition that clears and later
 * re-triggers shows again.
 */

import type { AnalyzeBlocker } from './analysis/analyzeGate'

// The one event notice left: a refusal is a blocker since #803, and a
// blocker is never dismissed.
export type EventNoticeKind = 'error'

/**
 * The four kinds of message, each drawn with its own mark in the list and,
 * when it is the worst current, on the Analyze button's count (PR 1048):
 *
 * - `error`: the app cannot or will not do what was asked: every blocker
 *   that holds the Analyze button (record 0210), the refused run among them,
 *   a failed run, a data supplier that is unreachable.
 * - `warn`: something the report or the map lacks: a column that came back
 *   empty, a map layer that failed, a model that shortened the window.
 * - `pending`: what changed since the last analysis, the reason Analyze is
 *   worth pressing. It wears the accent the map's pending dots wear rather
 *   than a warning's amber, because nothing is wrong: the report simply
 *   predates the panel (record 0377).
 * - `info`: nothing is wrong and nothing is held up; a fact about the
 *   request worth knowing, such as where the archive's hours end.
 */
export type NoticeSeverity = 'error' | 'warn' | 'pending' | 'info'

/**
 * The kinds worst first: the order the button's count picks its mark by, so
 * a late-arriving error cannot leave the count wearing a note's mark. A
 * change outranks a note, since it is what makes a run worth having.
 */
export const SEVERITY_ORDER: readonly NoticeSeverity[] = ['error', 'warn', 'pending', 'info']

/**
 * One message bound for the list: identity, text and kind. `label` is the
 * shorter words a change is drawn in under its group's heading
 * (`Forecast range`), where `text` is the whole sentence a screen reader
 * hears; every other message is drawn in its `text`.
 */
export interface FooterMessage {
  key: string
  text: string
  severity: NoticeSeverity
  label?: string
}

/**
 * The four groups the list stands its messages in, in the order a reader can
 * act on them (record 0377): what stops a run, what failed to load, what
 * changed since the last analysis, and notes.
 */
export type MessageGroup = 'block' | 'fail' | 'change' | 'note'
export const GROUP_ORDER: readonly MessageGroup[] = ['block', 'fail', 'change', 'note']

/** Each group's heading over its rows, approved by the maintainer (2026-12-11). */
export const GROUP_HEADING: Record<MessageGroup, string> = {
  block: 'Before you analyze',
  fail: 'Did not load',
  change: 'Changed since the last analysis',
  note: 'Notes',
}

/**
 * Which group a message stands in, read off its key and kind: a blocker's
 * key, a change's `cue:`, then any other error or a failing map layer
 * (`layer:`), which is something that did not load. The rest are notes.
 */
export function messageGroup(m: FooterMessage): MessageGroup {
  if (blockerOf(m.key) !== null) return 'block'
  if (m.key.startsWith('cue:')) return 'change'
  if (m.severity === 'error' || m.key.startsWith('layer:')) return 'fail'
  return 'note'
}

/**
 * The worst severity among the messages current, or null with none: the mark
 * the Analyze button's count wears, and the one summary the button carries of
 * a list it has not opened.
 */
export function worstSeverity(messages: readonly FooterMessage[]): NoticeSeverity | null {
  return SEVERITY_ORDER.find((severity) => messages.some((m) => m.severity === severity)) ?? null
}

/**
 * The kind each Analyze blocker speaks as: every one of them an error (record
 * 0210). A blocker is the one kind of message that holds the button up, and
 * the button's count wears the worst kind current, so its error mark says
 * the button will not run before the list is opened. A table rather than one
 * constant because `blockerOf` reads its keys, and the type holds it to every
 * blocker the gate names.
 */
export const BLOCKER_SEVERITY: Record<AnalyzeBlocker, NoticeSeverity> = {
  area: 'error',
  window: 'error',
  dates: 'error',
  'compare-aqi': 'error',
  'compare-freeze': 'error',
  'compare-snow': 'error',
  destinations: 'error',
  polygon: 'error',
  types: 'error',
  // The vetoes #803 added, every one an error for the reason above.
  refusal: 'error',
  'over-cap': 'error',
  spend: 'error',
  'archive-cloud': 'error',
  'archive-freeze': 'error',
  'aqi-horizon': 'error',
  'model-domain': 'error',
  'bound-order': 'error',
}


/**
 * The list's groups (`GROUP_ORDER`), each with its messages in the caller's
 * order. An empty group is left out, so its heading is never drawn alone.
 */
export function messageGroups(
  messages: readonly FooterMessage[],
): { group: MessageGroup; messages: FooterMessage[] }[] {
  return GROUP_ORDER.map((group) => ({
    group,
    messages: messages.filter((m) => messageGroup(m) === group),
  })).filter((g) => g.messages.length > 0)
}

/** The identity of one event notice: what was said, and of which kind. */
export function noticeKey(kind: EventNoticeKind, message: string): string {
  return `${kind}:${message}`
}

/**
 * Which event a key names, or null for a derived line's key. The list reads
 * it to decide how a dismissal lands: an event's clears its state, a derived
 * line's joins the ledger.
 */
export function eventKindOf(key: string): EventNoticeKind | null {
  return key.startsWith('error:') ? 'error' : null
}

/** The key every blocker's line carries: its condition, as `panelMessages` spells it. */
export function blockerKey(blocker: AnalyzeBlocker): string {
  return `blocker:${blocker}`
}

/**
 * Which blocker a key names, or null for any other line. A blocker's is the
 * one kind of line a dismissal passes over (record 0208).
 */
export function blockerOf(key: string): AnalyzeBlocker | null {
  if (!key.startsWith('blocker:')) return null
  const blocker = key.slice('blocker:'.length)
  return blocker in BLOCKER_SEVERITY ? (blocker as AnalyzeBlocker) : null
}

/**
 * Drop every dismissal whose notice is no longer active. Returns the input
 * array unchanged (same reference) when nothing was pruned, so state setters
 * can skip a no-op update.
 */
export function pruneDismissals(
  dismissed: readonly string[],
  activeKeys: readonly (string | null)[],
): readonly string[] {
  const kept = dismissed.filter((key) => activeKeys.includes(key))
  return kept.length === dismissed.length ? dismissed : kept
}

/** Whether this message should stay hidden. */
export function isDismissed(key: string, dismissed: readonly string[]): boolean {
  return dismissed.includes(key)
}

/**
 * A list of names as English reads it: one alone, two joined by `and`, more by
 * commas with `and` before the last.
 *
 * Here rather than in `metrics.ts` because what it joins is model labels, which
 * are the server's strings rather than the metric vocabulary's. Here rather
 * than in the panel for the reason every derivation is: Vitest runs this repo
 * in the node environment, so a helper left inside a component is untestable by
 * construction.
 */
export function listPhrase(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
