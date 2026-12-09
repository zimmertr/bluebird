// The shapes `useAnalyze` hands its callers: the progress of a run, a refusal,
// the snapshot a report was analyzed under, and the options a run records.
// Apart from the hook so a component or a pure module can name them without
// reading the hook that produces them.

import type { GeoPolygon } from '../types'
import type { WindowSource } from '../utils/forecastWindow'
import type { ElevationLookup } from './useElevationLookup'
import type { CountedField } from './useDestinationCount'
import type { SelectionKind } from '../utils/calendar/calendar'
import type { AnalyzedSnapshot } from '../utils/present'

export type Progress = {
  processed: number
  total: number
  percent: number
}

// An over-limit refusal, normalized from whichever path produced it (the
// server's structured 400, its 422, or the client-only paths'
// AnalysisRefusalError). It stands as a blocker on the Analyze button until
// the panel describes a different request (#803, `refusalStands`), and the
// button never reads `Try again` over it: a deterministic refusal run again
// can only repeat itself. The server's structured
// remedy fields stay on the API for direct callers; the SPA renders none of
// them (removed with #253's PR at TJ's request, 2026-08-22).
export type Refusal = {
  message: string
}

// A run that failed, in the error box. `retry` says whether running it again
// can do any good, which is what turns the Analyze button's word to `Try
// again` (#736, `retryStands`): a transient failure can, but a model with no
// coverage over the area answers the same request the same way every time,
// and the remedy its sentence names is a different model rather than a
// second attempt.
export type RunError = {
  message: string
  retry: boolean
}

// The data snapshot behind the current response: the window it sampled, and
// the presentation knobs it was requested with.
//
// The knobs are recorded so the live ones can be compared against them, which
// is how `utils/present.ts` decides whether the display can be re-derived from
// the held field or genuinely needs another Analyze (#188). Sort and limit
// are re-derived live, so this copy of them is history rather than the
// display source.
// Composes PresentationKnobs rather than restating them, so the recorded set
// and the compared set cannot drift apart.
export type AnalyzedView = AnalyzedSnapshot & {
  // Which arm of the forecast selection this was: the current hour, or chosen
  // days. A data knob — unlike sort and limit it is never re-derived, so it
  // always reads from here — and it decides only wording, since 'now' is the one
  // shape whose caption says when it was taken rather than what was asked for.
  kind: SelectionKind
  // The window as requested, epoch ms. Everything the display used to read off a
  // mode name is derived from this instead: whether the analysis was a point
  // sample (`isPointSample`, which counts hourly stamps rather than trusting a
  // label), and the range the results header states. Recorded off the request
  // like `customKeys` below, so it is path-independent.
  window: { startMs: number; endMs: number }
  // Which Open-Meteo endpoint answered this report. Classified ONCE, here,
  // beside the window it was classified from — the same discipline the routes
  // follow on the server — because the boundary is relative to `now`: a report
  // re-classified later could change endpoints while it sits on screen. The
  // forecast grid reads it to decide whether it may sample at all, since an
  // archive report has no model pitch to sample at (#123).
  windowSource: WindowSource
  // The custom destinations this analysis covered — searched places and pasted
  // CSV rows, by geoKey. Recorded off the request rather than read back off the
  // results, which are cut to `limit` and so cannot answer "was this analyzed?"
  // for a field bigger than the cut (#205).
  customKeys: ReadonlySet<string>
  // The model that produced every number in the field. A data knob like the
  // window, and recorded for the same reason: the panel's model can move
  // afterwards, and when it does the held rows are not stale so much as
  // answers to a different question.
  forecastModel: string
  // The discovery inputs behind the field, as `discoveryKeys` spells them:
  // which ring was searched, and for which kinds. Recorded so the panel can
  // ask whether the drawn polygon and checked types are still the ones this
  // report's discovery ran with. Derived off the request by default; the
  // weather-only refresh path carries no polygon in its request and passes
  // the panel's keys explicitly instead.
  polygonKey: string
  typesKey: string
  // The extra models the chart's comparison was bought for (#232). Recorded for
  // the same reason as `forecastModel`: the panel's ticks can move afterwards,
  // and a model ticked since is one the browser holds no forecasts for. Ticking
  // therefore cues a commit and unticking applies at once: the held field can
  // always answer a smaller question and never a larger one.
  compareModels: readonly string[]
  // When the report committed, epoch ms: what a Current report's caption
  // says it is "as of". Every commit stamps its own moment, a run that reused
  // every forecast it held included, so the caption names the last run rather
  // than the click that first sampled the hour (TJ, 2026-10-14). It is shown
  // to the minute; the Analyze button's pressed state is what answers a press.
  asOfMs: number
}

/**
 * What an analysis needs recording about it that its request cannot say, and
 * what its click does once it commits.
 *
 * An object rather than two more positional arguments: both fields are
 * optional and both are strings-or-arrays, so a caller that swapped them would
 * type-check.
 */
export interface AnalyzeOptions {
  /**
   * The discovery identity this run answers for, when the request cannot say
   * it: the weather-only refresh re-fetches a polygon report through the custom
   * path, so its request carries no polygon.
   */
  discovery?: { polygonKey: string; typesKey: string }
  /** The extra models the chart's comparison is buying forecasts for (#232). */
  compareModels?: readonly string[]
  /**
   * What each place the server will call "custom" really is, by coordinate
   * (`knownTypes` in clientAnalyze.ts, #545).
   */
  knownTypes?: Readonly<Record<string, string>>
  /**
   * Whether the score ranks the report (record 0359). Its rows then wait for
   * the run to finish rather than arriving batch by batch: a score reads the
   * air quality and the cloud column, which land at the end, so a field
   * ranked on it early would be ranked on numbers that then change. The
   * rule an air-quality ranking already follows (`onPartial` in
   * clientAnalyze.ts).
   */
  byScore?: boolean
  /**
   * The elevations the browser looked up ahead of the click (#673): what it
   * knows now, when it will know more, and where this run's own answer goes.
   */
  identity?: ElevationLookup
  /**
   * What the click that started this run changes once it commits: the
   * discovery record and the removal scope (#560). Carried on the options
   * because the run's commit, not the click, is when they apply.
   */
  onCommit?: () => void
  /**
   * The areas the run discovers in, in order (record 0355). The request
   * carries the API's shape, which names one polygon, so the areas ride
   * beside it and `discoverCandidates` sends one call an area. Absent for a
   * run with no area.
   */
  areas?: readonly GeoPolygon[]
  /**
   * The ring's field as the count ahead of Analyze found it, with the
   * discovery it answers (#803, D1): the run forecasts it in place of its own
   * discovery when the request asks the same question.
   */
  counted?: CountedField | null
}
