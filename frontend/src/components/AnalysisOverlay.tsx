import type { PaceReason } from '../utils/pacing'
import { useEffect, useState } from 'react'
import { logoUrl } from '../logo'
import type { Progress } from '../hooks/useAnalyze'
import { ACCENT, BUTTON_SECONDARY, FIGURES, LAYER, MOTION, PROSE, RADIUS, SR_ONLY, SURFACE_CARD, TEXT } from '../styles'
import { takeOrphanedFocus } from '../hooks/useFocusHandoff'
import { composeOverlay, type OverlayView } from '../utils/analysis/analyzeOverlay'

interface AnalysisOverlayProps {
  /** Whether an analysis is in flight; the card shows exactly while it is. */
  loading: boolean
  /** The run's latest phase line. */
  statusMessage: string | null
  /** The weather batches done and in all, once the total is known. */
  progress: Progress | null
  /** Seconds until the client pacer spends quota again, while it sleeps. */
  paceRemainingS: number | null
  /** Why it waits: the quota refilling or Open-Meteo not answering. */
  paceReason?: PaceReason
  /** Stops the analysis in flight. */
  onCancel: () => void
}

/**
 * The loading card over the map while an analysis runs (#409 cut it out of
 * `App.tsx`).
 *
 * Above the drawer, not under it. The drawer now stays open for the
 * length of a run, and an analysis with no visible progress is the
 * thing this overlay exists to prevent — so it takes the layer that
 * clears the drawer rather than the one that sits under it. On
 * desktop nothing moves: there is no drawer for it to clear.
 */
export default function AnalysisOverlay({
  loading,
  statusMessage,
  progress,
  paceRemainingS,
  paceReason,
  onCancel,
}: AnalysisOverlayProps) {
  // Elapsed-time counter for phases with no countable progress (the OSM
  // search). It lives here, beside the one card that shows it, so its 250 ms
  // tick re-renders the card rather than the whole page. The composition
  // reads it to stage the reassurance line once a search runs long.
  const [elapsed, setElapsed] = useState(0)
  const overlay = composeOverlay({
    analyzeLoading: loading,
    statusMessage,
    elapsedS: elapsed,
    rankedProgress: progress ? { processed: progress.processed, total: progress.total } : null,
    // Live countdown while the client pacer sleeps off a quota deficit;
    // `usePacedFetch` ticks it.
    paceRemainingS,
    paceReason,
  })

  useEffect(() => {
    if (!overlay.visible) {
      setElapsed(0)
      return
    }
    const start = Date.now()
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 250)
    return () => clearInterval(id)
  }, [overlay.visible])

  // What the live region below says: the status line and its detail while a
  // run is up, nothing otherwise.
  const percent = overlay.visible && overlay.progress?.shown ? `${overlay.progress.percent}%` : null
  const spoken = overlay.visible
    ? [percent ? `${overlay.message}, ${percent}` : overlay.message, overlay.detail].filter(Boolean).join(' ')
    : ''

  return (
    <>
      {/* The analysis phase would be the one moment the app goes silent for
          a screen reader, so each status line is announced as it changes;
          the detail line rides along, so failover news ("Trying backup map
          server…") is announced as well. The region is mounted for good and
          only its text comes and goes: a region that arrives already holding
          its text is not announced by most screen readers, which is how the
          first line of every run went unheard (#576). */}
      <div role="status" aria-live="polite" className={SR_ONLY}>
        {spoken}
      </div>
      {overlay.visible && <OverlayCard overlay={overlay} percent={percent} elapsed={elapsed} onCancel={onCancel} />}
    </>
  )
}

/** The card itself, drawn only while a run is up. */
function OverlayCard({
  overlay,
  percent,
  elapsed,
  onCancel,
}: {
  overlay: Extract<OverlayView, { visible: true }>
  percent: string | null
  elapsed: number
  onCancel: () => void
}) {
  return (
    <div className={`absolute inset-0 bg-page/60 ${LAYER.popover} flex items-center justify-center`}>
      <div className={`${SURFACE_CARD} px-6 py-5 text-center w-[280px]`}>
        <img
          src={logoUrl}
          width={256}
          height={256}
          alt=""
          className={`w-12 h-12 ${RADIUS.surface} object-cover mx-auto mb-3 animate-pulse`}
        />
        {/* Drawn for the eye; the live region above is what a screen
            reader hears, so the words are in the tree once. */}
        <div aria-hidden="true">
          {/* The count at the left and the percentage at the right, apart
              on space alone (PR 1048, task 9). */}
          {percent ? (
            <div className="flex items-baseline justify-between gap-3 text-left">
              <p className={`${PROSE.heading} leading-snug`}>{overlay.message}</p>
              <p className={`${PROSE.heading} leading-snug ${FIGURES}`}>{percent}</p>
            </div>
          ) : (
            <p className={`${PROSE.heading} leading-snug`}>{overlay.message}</p>
          )}
          {overlay.detail && (
            <p className={`${TEXT.caption} mt-1 leading-snug`}>{overlay.detail}</p>
          )}
        </div>
        {overlay.progress ? (
          // Weather phase — countable batch progress. The heading carries the
          // count and the percentage (analyzeOverlay.ts, record 0205), so the
          // bar draws the same number and nothing is printed under it.
          <div className="mt-3">
            <div className={`h-2 w-full ${RADIUS.pill} bg-raised overflow-hidden`}>
              <div
                className={`h-full ${ACCENT.mark} ${MOTION.progress}`}
                style={{ width: `${overlay.progress.percent}%` }}
              />
            </div>
          </div>
        ) : (
          // Search / analyzing phase — no countable progress; show activity.
          <div className="mt-3">
            <div className={`h-2 w-full ${RADIUS.pill} bg-raised overflow-hidden`}>
              <div className={`h-full w-1/3 ${RADIUS.pill} ${ACCENT.mark} animate-indeterminate`} />
            </div>
            <p className={`mt-1.5 ${TEXT.caption} ${FIGURES}`}>
              Elapsed {elapsed}s
            </p>
          </div>
        )}
        <button
          // Analyze turns disabled under the keyboard that pressed it, so
          // the run's one control takes the focus rather than the body (#576).
          ref={takeOrphanedFocus}
          onClick={onCancel}
          // `w-fit mx-auto` rather than leaning on the card's text
          // alignment: TAP.action makes every button a flex container,
          // which is block-level and fills its parent, so the label
          // centres inside a full-width box and the box itself has no
          // alignment left to inherit. Shrinking it to its content is
          // what gives `mx-auto` something to centre.
          className={`${BUTTON_SECONDARY} mt-4 w-fit mx-auto`}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
