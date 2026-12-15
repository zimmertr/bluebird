import { memo, useMemo } from 'react'
import type { DestinationResult } from '../types'
import { SHARED_WINDOW } from '../styles'
import { longerThanAWeek, sharedBestWindow } from '../utils/score/bestWindow'

/**
 * The line over the results table that names the best window most rows
 * share, `Best windows mostly: Sat, 8 AM to 4 PM` (record 0367), or nothing
 * where the rows share none and for a single hour.
 *
 * A component of its own, drawn by `ResultsPanels` above the table's
 * scroller rather than by the table inside it (record 0418): it says
 * something about the whole report, so it stays where it is while the
 * columns scroll sideways and the rows scroll under the header, as the
 * results bar over it does.
 */
function SharedWindowLine({
  results,
  pointSample,
  times,
}: {
  results: readonly DestinationResult[]
  pointSample: boolean
  /** The report's hours, for a row that carries none of its own. */
  times: readonly number[]
}) {
  const shared = useMemo(
    () => (pointSample ? null : sharedBestWindow(results, longerThanAWeek(results[0]?.series_times ?? times))),
    [results, pointSample, times],
  )
  if (!shared) return null
  return (
    <p className={SHARED_WINDOW.line}>
      <span className={SHARED_WINDOW.key}>Best windows mostly:</span> {shared}
    </p>
  )
}

export default memo(SharedWindowLine)
