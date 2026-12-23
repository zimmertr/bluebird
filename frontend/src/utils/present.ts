// How the held universe becomes the rows on screen (#188).
//
// The Analyze button is a spend boundary, not ceremony (#177). A knob that
// needs new upstream data keeps its explicit commit; a knob that only re-reads
// data the browser already holds applies live. Since #187 the browser holds
// the whole ranked field before the `limit` cut, so sort, limit and every
// forecast bound are pure re-presentation. This module is that derivation,
// extracted from App.tsx so it can be tested directly rather than through
// component wiring.
//
// It is deliberately the only place that answers "which rows are displayed",
// so the map markers, the results table, the header copy, and the "showing N
// of M" count cannot drift from each other.

import { DestinationResult, SortBy } from '../types'
import type { AnalyzedView } from '../hooks/analyzeTypes'
import { Constraints, filterConstraints, rankComparator } from './analysis/clientAnalyze'
import { compareAdded } from './model/modelCompare'
import { scoreComparator } from './score/windowScore'
import { geoKey } from './points'
import { isPointSample } from './forecastWindow'
import type { SelectionKind } from './calendar/calendarSelection'

/**
 * The knobs that decide presentation rather than what gets fetched.
 *
 * Recorded on each analysis as well as read live, so the two can be compared:
 * that comparison is the whole of `commitNeeded` below.
 */
export interface PresentationKnobs {
  sortBy: SortBy
  /** Highest first, for whichever ranks: the metric, or the score under `byScore`. */
  sortDesc: boolean
  limit: number
  /**
   * The forecast bounds. They need no narrowing predicate: every one of them
   * can only re-read rows already in hand, so loosening one is as live as
   * tightening it. No knob here gates a fetch, which is what makes the whole
   * derivation answerable from the held field.
   */
  constraints: Constraints
  /**
   * Whether the score ranks the field in place of `sortBy`
   * (record 0361). The rows must carry their score (`scoreRows`) for it to
   * rank them; one with none sorts last. Absent reads as a metric ranking.
   */
  byScore?: boolean
  /**
   * The trip length the rows were scored at, in hours (record 0361). Read by
   * `usePresentedReport`, which scores the field before this module ranks it;
   * nothing here reads it. Absent reads as the default.
   */
  tripHours?: number
}

/**
 * The knobs an analysis was run under, for comparison against the live ones.
 *
 * Nothing beyond the presentation knobs: no knob the panel offers decides
 * what gets fetched, so a snapshot never has to be compared value by value.
 */
export type AnalyzedSnapshot = PresentationKnobs

export type CommitReason =
  | 'window-changed'
  | 'model-changed'
  | 'polygon-changed'
  | 'types-changed'
  | 'destination-added'

/**
 * The change flags `commitNeeded` cannot compute from the knobs it holds: each
 * is a comparison against something the caller records about the last analysis
 * (its window, its model, its discovery inputs, its custom set). An object
 * rather than positional booleans, because five `false`s in a row is how a
 * caller swaps two of them without the compiler noticing.
 */
export interface CommitChanges {
  window: boolean
  model: boolean
  polygon: boolean
  types: boolean
  destinationAdded: boolean
}

/**
 * The identity of an analysis's discovery inputs: which areas were searched,
 * in order, and for which kinds. No area at all keys as `null`. One builder for both sides of the comparison — recorded off
 * the request when an analysis commits, and derived from the panel afterwards —
 * so the two can never disagree on spelling. The unnamed-peaks toggle joins
 * the types key because it widens what discovery finds the same way checking
 * another type does, and only while peaks are among the kinds
 * (`unnamedApplies`).
 */
export function discoveryKeys(
  areas: readonly { coordinates: number[][][] }[] | undefined,
  types: readonly string[] | undefined,
  includeUnnamed: boolean | undefined,
): DiscoveryKeys {
  return {
    polygonKey: JSON.stringify(areas?.length ? areas.map((area) => area.coordinates) : null),
    // Sorted so checking peaks then lakes and lakes then peaks are one
    // discovery, matching the order-independent cache key upstream.
    typesKey: `${[...(types ?? [])].sort().join(',')}${unnamedApplies(types, includeUnnamed) ? '|unnamed' : ''}`,
  }
}

/**
 * Whether the unnamed-peaks toggle widens this search (#803, M9): only while
 * peaks are among the kinds. Unticking Peaks hides the toggle and keeps its
 * value so ticking Peaks again brings it back (`DestinationsSection`), and a
 * hidden toggle that still rode the types key and the request was a second
 * discovery of the same question, and a commit cue for a change the reader
 * could not see.
 */
export function unnamedApplies(types: readonly string[] | undefined, includeUnnamed: boolean | undefined): boolean {
  return (includeUnnamed ?? false) && (types ?? []).includes('peak')
}

export interface DiscoveryKeys {
  polygonKey: string
  typesKey: string
}

/**
 * Which discovery inputs the panel has moved since the analysis: the ring, the
 * kinds, or both.
 *
 * The two are INDEPENDENT. Suppressing the types cue when the ring also moved
 * was tried and is wrong: a user who redrew the polygon *and* checked another
 * kind changed two things and is owed two sentences, and collapsing them
 * silently dropped the one they had just clicked (TJ, 2026-08-22).
 *
 * Both need a complete ring (`hasRing`), for the same reason from two sides:
 * mid-draw the polygon blocker is already speaking, a cleared ring leaves
 * nothing to re-search, and a type set with no ring discovers nothing — so a
 * report with no polygon at all can never go stale this way.
 *
 * Pure and here rather than inline in `App.tsx`, because Vitest runs in a bare
 * node environment: logic left in the component is untestable by construction,
 * which is exactly how the suppression above shipped uncaught.
 */
export function discoveryChanges(
  analyzed: DiscoveryKeys | null,
  panel: DiscoveryKeys,
  hasRing: boolean,
): { polygon: boolean; types: boolean } {
  if (analyzed === null || !hasRing) return { polygon: false, types: false }
  return {
    polygon: panel.polygonKey !== analyzed.polygonKey,
    types: panel.typesKey !== analyzed.typesKey,
  }
}

/**
 * Every reason the displayed report cannot be re-derived from what the
 * browser holds, or an empty array when it can and the knobs are therefore
 * live.
 *
 * Replaces `rankingStale`, which flagged any sort change. Once sort is live
 * that cue is not merely redundant, it is wrong: it would ask for an Analyze
 * that changes nothing. What survives is the honest inverse — the cue appears
 * exactly where a knob has stopped being live, so a user is never left
 * wondering why the table went quiet.
 *
 * Every reason is a CHANGE the caller reports rather than a comparison made
 * here, which is why the live knobs are not a parameter. The snapshot is still
 * taken because a null one means nothing has committed yet:
 *
 * - `'model-changed'`: a different weather model is behind the panel than behind
 *   the rows. Always a commit, and for a stronger reason than the window: the
 *   held field is not merely missing rows, every number in it came from a model
 *   the panel no longer names.
 * - `'window-changed'`: the forecast selection is not the one behind the rows.
 *   Always a commit, for a shorter window too: the browser may hold its hours
 *   (record 0471), and the report still moves only at the press. Worth
 *   naming since the calendar made changing it a click (#166), where typing
 *   two datetimes was hard to do by accident.
 * - `'polygon-changed'`: a complete polygon is drawn and it is not the ring
 *   the report's discovery searched — including when that report searched no
 *   ring at all. Silent while no complete polygon exists: mid-draw the
 *   polygon blocker already speaks, and a cleared ring leaves nothing to
 *   re-search.
 * - `'types-changed'`: the checked types (or the unnamed-peaks toggle) are
 *   not the ones discovery ran with. Independent of the polygon cue — a
 *   changed ring AND changed types are two sentences, not one (TJ,
 *   2026-08-22) — and, like it, silent while no complete polygon exists,
 *   because types without a ring discover nothing.
 * - `'destination-added'`: the panel names a custom destination the analysis
 *   never covered (`pendingDestinations` is the caller's predicate — the same
 *   one behind the map's pending dots, so the cue and the dots cannot
 *   disagree).
 *
 * No presentation knob raises a cue: every analysis fetches every column the
 * ranking and the bounds can read, the cloud deck included since #683, so a
 * sort, a bound or a limit is live over every committed report.
 *
 * ALL that apply, not the first (TJ, 2026-08-22): a user who changed both the
 * window and the model is owed both sentences, and the notice box bullets
 * them. The order is fixed, model first: a model change can clamp the window
 * as a side effect (`clampSelection`), and when both lines show, leading with
 * the model keeps the clamp attributed to its cause.
 */
export function commitNeeded(
  analyzed: AnalyzedSnapshot | null,
  changed: CommitChanges,
): CommitReason[] {
  // Nothing on screen yet, so nothing to be out of date with. Since #240
  // removed the server SSE fallback, a committed report always holds its full
  // field, so there is no path where a sort or a limit stops being live.
  if (analyzed === null) return []
  const reasons: CommitReason[] = []
  if (changed.model) reasons.push('model-changed')
  if (changed.window) reasons.push('window-changed')
  if (changed.polygon) reasons.push('polygon-changed')
  if (changed.types) reasons.push('types-changed')
  if (changed.destinationAdded) reasons.push('destination-added')
  return reasons
}

/** The panel as `panelCommitCues` compares it against the report. */
export interface PanelState {
  /** False while a run is in flight or before any report: no cue speaks then. */
  settled: boolean
  selectionKind: AnalyzedView['kind']
  windowMs: { startMs: number; endMs: number }
  forecastModel: string
  comparedModels: readonly string[]
  /** Every finished area, in order (record 0355). */
  areas: readonly { coordinates: number[][][] }[]
  destinationTypes: readonly string[]
  includeUnnamedPeaks: boolean
  /** How many named destinations no analysis has covered (`pendingDestinations`). */
  pendingCount: number
  sortBy: SortBy
  constraints: Constraints
}

/**
 * Every commit cue the panel shows, read off the panel and the report.
 *
 * `commitNeeded` above decides the order and the wording's reasons; this is
 * which panel state feeds each one, so that choice is testable too rather
 * than left inline in `App.tsx`.
 */
export function panelCommitCues(analyzed: AnalyzedView | null, panel: PanelState): CommitReason[] {
  // Mid-run the report is about to change, and before any report there is
  // nothing to be out of date with.
  if (!panel.settled || analyzed === null) return []
  // The forecast window is a data knob, a shorter one included: Analyze cuts
  // it from the hours in hand (record 0471), and until the press the report
  // describes the window it was run over.
  // The current hour is exempt, since its window moves with the clock and a
  // cue that never cleared would ask for an Analyze whose answer is already
  // on screen. Switching between the two arms still counts.
  const window =
    analyzed.kind !== panel.selectionKind ||
    (panel.selectionKind === 'days' &&
      (analyzed.window.startMs !== panel.windowMs.startMs ||
        analyzed.window.endMs !== panel.windowMs.endMs))
  // A model change is a data knob for a stronger reason than the window: every
  // number in the held rows came from a model the panel no longer names. A
  // newly ticked comparison is the same disagreement, since the browser holds
  // no forecasts for a model it never bought. Unticking one is not: its line
  // is drawn from numbers already in hand, so it stops at once.
  const model =
    analyzed.forecastModel !== panel.forecastModel ||
    compareAdded(analyzed.compareModels, panel.comparedModels)
  const discovery = discoveryChanges(
    analyzed,
    discoveryKeys(panel.areas, panel.destinationTypes, panel.includeUnnamedPeaks),
    panel.areas.length > 0,
  )
  return commitNeeded(analyzed, {
    window,
    model,
    polygon: discovery.polygon,
    types: discovery.types,
    // The same set behind the map's pending dots, so the cue and the dots
    // cannot disagree about what an analysis has not covered.
    destinationAdded: panel.pendingCount > 0,
  })
}

export interface Presentation {
  /** The rows to display, in display order. */
  rows: DestinationResult[]
  /** Every row they were cut from, in the same order, for a sentence about the whole field. */
  ranked: DestinationResult[]
  /**
   * How many destinations could appear in the table under the current forecast
   * bounds, before the `limit` cut and before removals. This is the "of M" in
   * "showing N of M destinations". Removals are excluded to match
   * `total_queried`, which has never counted them either.
   *
   * Counted from the held field rather than taken from `total_queried`, because
   * a bound applied live has to move it or the count describes a field the
   * table no longer shows. The two differ by however many candidates came back
   * with no usable forecast, which is the honest number here: a row without a
   * forecast can never be one of the N.
   */
  eligible: number
  /**
   * How many of the analyzed destinations the forecast bounds rejected.
   *
   * Reported separately rather than folded into `eligible` because they answer
   * different questions: `eligible` is how many rows the table could show, and
   * this is how much of the analysis is being hidden by a knob the user set. A
   * bound that quietly empties a report is the failure mode worth naming, so
   * the footer says "of 91 analyzed" exactly when this is non-zero.
   */
  excluded: number
}

/**
 * Derive the displayed rows from the held field and the live knobs.
 *
 * Order matters. The forecast bounds run first, and `eligible` is read between
 * them and the removals so the count describes the area rather than the user's
 * edits. The `limit` cut runs last, after removals, so
 * removing a row promotes the next one in rather than leaving a gap — and,
 * because both filters precede it, "the ten driest destinations that stay
 * under 20 mph" is literally what comes back rather than "whichever of the ten
 * driest happened to be calm". That ordering is the same one the backend's
 * `_rank_and_cut` in routes/analyze/phases.py uses, for the same reason.
 *
 * A null universe means no analysis has committed yet: since #240 removed the
 * server SSE fallback, there is no path that commits a response without also
 * holding its full field.
 */
export function presentResults(
  universe: readonly DestinationResult[] | null,
  knobs: PresentationKnobs,
  removedKeys: ReadonlySet<string>,
): Presentation {
  const kept = (rows: readonly DestinationResult[]) =>
    rows.filter((r) => !removedKeys.has(geoKey(r.latitude, r.longitude)))

  if (universe === null) {
    return { rows: [], ranked: [], eligible: 0, excluded: 0 }
  }

  const matching = filterConstraints(universe, knobs.constraints)
  const rows = kept(matching)
  rows.sort(knobs.byScore ? scoreComparator(knobs.sortDesc) : rankComparator(knobs.sortBy, knobs.sortDesc))
  return {
    rows: rows.slice(0, knobs.limit),
    ranked: rows,
    eligible: matching.length,
    excluded: universe.length - matching.length,
  }
}

/**
 * Does anything on screen carry a number for the ranked metric?
 *
 * The map's colour key answers "what do these colours mean", and a key over a
 * field that has no colours answers a question nobody asked. That case is real
 * for one metric: five of the eight forecast models publish no freezing level,
 * so a whole report can rank by it and every row read N/A. The markers are
 * already right — each wears the neutral no-value fill — and the key is the
 * only thing left asserting bands that nothing is drawn in.
 *
 * Read over the DISPLAYED rows rather than the held field, because the key
 * explains what is on the map. Live filters are what make those two different.
 *
 * Nothing to do with which metric it is: a report whose rows all lack AQI, or
 * one emptied by a bound, answers the same way. So there is no freezing-level
 * special case here, and a model that starts publishing the variable needs no
 * code change.
 */
export function fieldHasValue(
  rows: readonly DestinationResult[],
  sortBy: SortBy,
): boolean {
  return rows.some((row) => row[sortBy] != null)
}

/** What the displayed report is rendered under, and whether it is one hour. */
interface ReportView {
  view: { sortBy: SortBy; sortDesc: boolean; kind: SelectionKind; window: { startMs: number; endMs: number } }
  pointSample: boolean
}

/**
 * What the displayed report is rendered under: markers, legend, results
 * header, and table column order all read from here.
 *
 * With a field held, the panel's ranking IS the displayed ranking: the rows
 * are re-derived from it on every change, so reading the snapshot's would show
 * a legend that disagreed with the table. The window stays the snapshot's
 * either way: it is a data knob, and a point sample cannot become a range
 * without a new analysis. Before the first analysis there is no field and
 * nothing to disagree with, so the panel's selection answers.
 *
 * `pointSample` says whether the report's aggregates are one value three
 * times, which collapses the table's columns and drops the aggregate from the
 * ranking's name. It is counted off the window rather than read off a mode
 * name, so "a day narrowed to one hour" is recognized as the point sample it
 * is (#166).
 */
export function reportView(
  analyzed: AnalyzedView | null,
  sortBy: SortBy,
  sortDesc: boolean,
  selectionKind: SelectionKind,
  panelWindowMs: { startMs: number; endMs: number },
): ReportView {
  const view =
    analyzed !== null
      ? { sortBy, sortDesc, kind: analyzed.kind, window: analyzed.window }
      : { sortBy, sortDesc, kind: selectionKind, window: panelWindowMs }
  return { view, pointSample: isPointSample(view.window.startMs, view.window.endMs) }
}
