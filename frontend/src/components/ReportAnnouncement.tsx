import { useState } from 'react'
import { type RankedOver, resultsHeading } from '../metrics'
import type { SortBy } from '../types'
import { SR_ONLY } from '../styles'

interface ReportAnnouncementProps {
  /** Bumped once per committed report, which is when the title is said. */
  analysisSeq: number
  sortBy: SortBy
  sortDesc: boolean
  byScore: boolean
  over: RankedOver
  rowCount: string | null
  pendingCount: number
}

/**
 * What a committed report says to a screen reader: the results bar's own
 * title, as it reads in the commit that brought the report (#576). Held per
 * report rather than following the title, because a live sort or bound
 * retitles the bar on every keystroke and announcing each one would drown the
 * reader. Set while rendering, the way React derives state from a prop that
 * moved, so the words land in the same commit as the rows.
 *
 * Mounted for good, empty until the first report: a region that arrives
 * holding its text is not announced. That is why it is a module of its own in
 * the first download and no part of the results, which arrive in a chunk of
 * theirs when there is something to list (#1117, record 0487).
 */
export default function ReportAnnouncement({
  analysisSeq,
  sortBy,
  sortDesc,
  byScore,
  over,
  rowCount,
  pendingCount,
}: ReportAnnouncementProps) {
  const heading = resultsHeading(sortBy, sortDesc, over, rowCount, pendingCount, byScore)
  const [announced, setAnnounced] = useState({ seq: analysisSeq, text: '' })
  if (announced.seq !== analysisSeq) setAnnounced({ seq: analysisSeq, text: heading })
  return (
    <div role="status" className={SR_ONLY}>
      {announced.text}
    </div>
  )
}
