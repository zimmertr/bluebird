import { AnalysisRefusalError } from './clientAnalyze'
import { COVERAGE_MESSAGE_TAIL, OpenMeteoModelCoverage } from '../openMeteoErrors'
import type { ForecastModelOption } from '../../hooks/useCapabilities'
import { isAbort } from '../abort'

// What a failed analysis tells the reader. Apart from the hook that runs an
// analysis because the decision is pure: which box a failure lands in, and the
// one sentence it says there.

export type AnalysisFailure =
  // The reader stopped the run. Not an error worth surfacing.
  | { kind: 'cancel' }
  // Deterministic, so it gets no retry: it stands as a blocker until the
  // panel describes a different request (#803, `refusalStands`).
  | { kind: 'refusal'; message: string }
  // `retry`: whether the Analyze button should offer the run again as `Try
  // again` (#736, `retryStands`).
  | { kind: 'error'; message: string; retry: boolean }

export function analysisFailure(e: unknown, models: readonly ForecastModelOption[]): AnalysisFailure {
  if (isAbort(e)) return { kind: 'cancel' }
  if (e instanceof AnalysisRefusalError) return { kind: 'refusal', message: e.message }
  if (e instanceof OpenMeteoModelCoverage) {
    // The label comes from the models list, because only the caller has it.
    const label = models.find((m) => m.id === e.modelId)?.label ?? e.modelId
    // No retry: the same model over the same area has no more coverage on a
    // second request than on the first.
    return { kind: 'error', message: `${label} ${COVERAGE_MESSAGE_TAIL}`, retry: false }
  }
  // Everything else is transient and worth a `Try again`, the Open-Meteo
  // timeout (#545) as much as an unreachable host: each already carries the
  // approved sentence, so the message passes through unchanged.
  return { kind: 'error', message: e instanceof Error ? e.message : 'Unknown error', retry: true }
}
