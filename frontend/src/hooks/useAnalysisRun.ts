import { useRef, useState } from 'react'
import { type AnalysisFailure, analysisFailure } from '../utils/analysis/analysisFailure'
import type { EventNoticeKind } from '../utils/notices'
import type { ForecastModelOption } from './useCapabilities'
import { usePacedFetch } from './usePacedFetch'
import type { Progress, Refusal, RunError } from './analyzeTypes'

// The state of the analysis in flight: whether one runs, what it says it is
// doing, how far it has got, and how it failed. Apart from the report it
// produces (useAnalysisRun owns none of the rows) because the two reset on
// different events: this clears when a run starts, the report only when a new
// one commits.

export interface RunHooks {
  // A run that did not finish, cancelled or failed. It must change nothing,
  // so this is where the report it began over is put back. Told which, since
  // a failed polygon run keeps the field it found and a cancel does not (#782).
  // The error comes too, for the run's report of what failed it (record 0339).
  onFailure: (kind: AnalysisFailure['kind'], error: unknown) => void
  // Any run ending, whatever the outcome.
  onSettled: () => void
}

export function useAnalysisRun(models: readonly ForecastModelOption[]) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<RunError | null>(null)
  const [refusal, setRefusal] = useState<Refusal | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [progress, setProgress] = useState<Progress | null>(null)
  // How many runs have ended in an error or a refusal (#803): a cancel is the
  // reader's own doing and counts nothing. A number rather than a flag, so
  // the message list opens for each failure, the same one twice included,
  // and an effect keyed on it fires once per failure rather than per render.
  const [failureSeq, setFailureSeq] = useState(0)
  // The overlay's live countdown while the client pacer sleeps off a quota
  // deficit. Shared with the forecast grid and the model comparison, which
  // sleep against the same budget (#394).
  const { paceRemainingS, paceReason, onPace, clear: clearPace } = usePacedFetch()
  const abortRef = useRef<AbortController | null>(null)

  // Abort the in-flight request. The fetch loops swallow AbortError so no
  // error banner shows: the user chose to stop.
  function cancel() {
    abortRef.current?.abort()
  }

  // Clear the event states. Also the first thing a run does, which is what
  // makes an identical error from the next Analyze show again (notices.ts).
  function clearEvents() {
    setError(null)
    setRefusal(null)
  }

  // The reader dismissed the error line (#253, #736). An event notice is a
  // fact about one run, so dismissing it clears the event rather than hiding
  // its text: the next run sets it afresh if it fails the same way, and the
  // Analyze button, which reads `Try again` off the error (`retryStands`),
  // reads `Analyze` again at once. A refusal is never dismissed: it is a
  // blocker that stands until the panel changes (#803, `refusalStands`).
  function dismissEvent(kind: EventNoticeKind) {
    if (kind === 'error') setError(null)
  }

  // Announce the retrieval phase with the final count the moment discovery
  // settles, like the streaming endpoint's up-front progress event.
  function announce(total: number) {
    setProgress({ processed: 0, total, percent: 0 })
  }

  function onProgress(processed: number, total: number, message: string) {
    clearPace()
    setStatusMessage(message)
    setProgress({ processed, total, percent: total ? Math.round((processed / total) * 100) : 100 })
  }

  // The tail label replaces the status; the progress stays full under it.
  function onTail(message: string) {
    setStatusMessage(message)
  }

  // One run. `seed` is the first-phase label, so nothing generic flashes in
  // the gap between the click and the first event. Resolves true only when
  // `body` finished: a cancel and a failure resolve false, so the caller can
  // tell a run that committed from one that must change nothing (#560).
  async function run(seed: string, body: (signal: AbortSignal) => Promise<void>, hooks: RunHooks): Promise<boolean> {
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    clearEvents()
    setProgress(null)
    clearPace()
    setStatusMessage(seed)
    let finished = false
    try {
      await body(controller.signal)
      finished = true
    } catch (e) {
      const failure = analysisFailure(e, models)
      hooks.onFailure(failure.kind, e)
      if (failure.kind === 'cancel') setStatusMessage(null)
      else {
        if (failure.kind === 'refusal') setRefusal({ message: failure.message })
        else setError({ message: failure.message, retry: failure.retry })
        setFailureSeq((n) => n + 1)
      }
    } finally {
      abortRef.current = null
      setLoading(false)
      hooks.onSettled()
      setStatusMessage(null)
      setProgress(null)
      clearPace()
    }
    return finished
  }

  return {
    run,
    cancel,
    clearEvents,
    dismissEvent,
    announce,
    onProgress,
    onTail,
    onPace,
    loading,
    error,
    refusal,
    failureSeq,
    statusMessage,
    progress,
    paceRemainingS,
    paceReason,
  }
}
