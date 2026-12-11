import { type PaceReason, paceWaitLine } from '../pacing'

// Composes the full-screen loading overlay for an Analyze operation — a single
// ranked analysis (searched places and CSV rows ride inside it as custom
// destinations). Two destination-type-agnostic phases:
//   1. "Searching for destinations…"  — the pod's discovery (backend status).
//      A run with no polygon has no such phase and opens on the next one
//   2. "Retrieving {N} forecasts · {P}%" — the weather fetch (a lone forecast
//        reads "Retrieving forecast · {P}%")
//   3. "Retrieving elevation…" — a run with no polygon, only when the pod's
//      elevation lookup of its listed destinations is still out after the
//      weather has answered
//   4. "Retrieving air quality…", then "Retrieving cloud data…" — only when
//      either fetch is still out after the weather has answered (`tailMessage`)
//
// The message carries the TOTAL and the percentage of it that has landed, not
// a live "x of y" fraction; the filling progress BAR draws the same percentage
// underneath it and nothing is printed under the bar. The percentage joined the
// heading on 2026-10-21 (record 0205), when the maintainer chose this layout
// over a second line: the longest heading the cap allows, "Retrieving 1500
// forecasts · 100%", is 224px at 14px in the card's 230px (measured on a Mac).
//
// Under the message, one secondary `detail` line can appear: during
// retrieval, the live quota countdown while the pacer sleeps; during a long
// search, a timer-staged reassurance.
type OverlayProgress = { processed: number; total: number; percent: number }

export type OverlayView =
  | { visible: false }
  | { visible: true; message: string; detail: string | null; progress: OverlayProgress | null }

export interface OverlayInputs {
  analyzeLoading: boolean // ranked analysis in flight
  statusMessage: string | null // latest phase status (drives phase 1 + the gap)
  elapsedS: number // whole seconds since the overlay appeared
  rankedProgress: { processed: number; total: number } | null // batch progress
  // Seconds until the client-side pacer resumes spending quota; null/absent
  // when it is not sleeping. Rendered as a live countdown so a paced wait
  // reads as scheduled work, not a hang.
  paceRemainingS?: number | null
  // Why it is waiting; the quota when absent.
  paceReason?: PaceReason
}

// The discovery-phase heading. Shared with useAnalyze's optimistic seed so the
// staged reassurance below can key on "still actually searching" without a
// second copy of the string drifting.
export const SEARCHING_MESSAGE = 'Searching for destinations…'

// The wait a run with no polygon can end on (#579, the maintainer's words,
// 2026-10-01). Such a run discovers nothing: POST /api/destinations looks up
// the elevation of every pasted, searched or clicked destination, which can
// take seconds. The forecasts are fetched beside that lookup (#643), and no
// row can be reduced without its elevation, so this label stands once the
// forecasts are in and the lookup is not. A polygon run makes the same lookup
// inside its discovery request, where the browser cannot tell the two apart,
// so it keeps the searching label.
export const ELEVATION_MESSAGE = 'Retrieving elevation…'

// The retrieval heading before the first batch reports its total.
export const RETRIEVING_MESSAGE = 'Retrieving forecasts…'

// The tail (#579, the maintainer, 2026-10-01). Air quality and the cloud
// column are fetched beside the weather but awaited after it, so either can
// keep the run waiting with the bar already full. Each label names the fetch
// still out, air quality first, because that is the order the run awaits them.
export const AQI_TAIL_MESSAGE = 'Retrieving air quality…'
export const CLOUD_TAIL_MESSAGE = 'Retrieving cloud data…'

// The cloud label with its count once batches land (#849, approved by the
// maintainer 2026-11-13), worded as the weather's progress is, so a long
// cloud tail reads as moving rather than hung.
const CLOUD_COUNT_PREFIX = 'Retrieving cloud data: '
export function cloudTailMessage(processed: number, total: number, noun: string): string {
  return `${CLOUD_COUNT_PREFIX}${processed} of ${total} ${noun}s…`
}

// Which tail label stands, given what is still out once the weather has
// answered: air quality while it is open, then the cloud column, then none.
export function tailMessage(open: { aqi: boolean; cloud: boolean }): string | null {
  if (open.aqi) return AQI_TAIL_MESSAGE
  if (open.cloud) return CLOUD_TAIL_MESSAGE
  return null
}

const TAIL_MESSAGES: readonly string[] = [ELEVATION_MESSAGE, AQI_TAIL_MESSAGE, CLOUD_TAIL_MESSAGE]

// Staged reassurance, tiered to the measured mirror behavior (issue #180):
// overpass-api.de answers big polygons in 12-42s; a failover adds the backup
// mirror's 38-45s on top, so "up to 30 seconds" (the old copy) measured false
// the first time a search crossed it. Tier one covers the common case and we
// show the same message for both tiers now. The line names the polygon's size
// as the cause and leaves "Searching" to the heading above it, so it stays on
// one line of the 280px card, whose text has 232px: it is 163px at 12px on a
// Mac (the maintainer chose the wording on 2026-10-16).
const STILL_SEARCHING_AFTER_S = 20
const STILL_SEARCHING = 'Large areas can take a while.'

// "Retrieving forecast · {P}%" for exactly one, "Retrieving {N} forecasts · {P}%"
// otherwise. The dot is the legend's and the pace line's (pacing.ts).
function retrievingLabel(total: number, percent: number): string {
  return total === 1 ? `Retrieving forecast · ${percent}%` : `Retrieving ${total} forecasts · ${percent}%`
}

export function composeOverlay(i: OverlayInputs): OverlayView {
  if (!i.analyzeLoading) return { visible: false }
  // No batch progress yet — show the phase status ("Searching for
  // destinations…", then "Retrieving forecasts…" in the brief gap before the
  // first weather batch, where the total isn't known yet).
  if (!i.rankedProgress) {
    const message = i.statusMessage ?? RETRIEVING_MESSAGE
    // Staged copy only while genuinely searching — in the retrieval gap it
    // would contradict the heading above it.
    const staged =
      message === SEARCHING_MESSAGE && i.elapsedS >= STILL_SEARCHING_AFTER_S
        ? STILL_SEARCHING
        : null
    return { visible: true, message, detail: staged, progress: null }
  }
  const { processed, total } = i.rankedProgress
  const percent = total ? Math.round((processed / total) * 100) : 100
  // During retrieval the detail line carries the live pace countdown when the
  // quota bucket is refilling. A paced analysis must never look hung: the
  // countdown plus the elapsed timer is what proves the wait is scheduled.
  const detail = paceWaitLine(i.paceRemainingS ?? null, i.paceReason)
  // A tail label replaces the forecast count and its percentage once the
  // weather has answered; the bar stays full under it.
  const tail =
    i.statusMessage !== null &&
    (TAIL_MESSAGES.includes(i.statusMessage) || i.statusMessage.startsWith(CLOUD_COUNT_PREFIX))
      ? i.statusMessage
      : null
  return {
    visible: true,
    message: tail ?? retrievingLabel(total, percent),
    detail,
    progress: { processed, total, percent },
  }
}
