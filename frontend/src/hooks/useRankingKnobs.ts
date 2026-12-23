import { useCallback, useEffect, useMemo, useState } from 'react'
import { DEFAULT_FAMILY_KEY, type MetricFamily, RANKED_FAMILIES, familyOf } from '../metrics'
import { type DirRow, publishDirs } from '../lab/dirs'
import { useLab } from '../lab/state'
import type { SortBy } from '../types'
import { type Constraints, NO_CONSTRAINTS } from '../utils/analysis/clientAnalyze'
import type { PresentationKnobs } from '../utils/present'
import { DEFAULT_TRIP_HOURS, type TripHours } from '../utils/score/windowScore'
import { DEFAULT_LIMIT, DEFAULT_SORT, type ShareableState, clampLimit } from '../utils/urlState'

/**
 * The presentation knobs: the ranking, its direction, each metric row's
 * aggregate, the forecast bounds and the results cap.
 *
 * Its own hook because these are the knobs that apply live (#188): nothing
 * here can gate a fetch, so nothing here reaches the analysis request's data
 * side, and `liveKnobs` is the one value `present.ts` re-derives the table
 * from.
 */
export function useRankingKnobs(restored: Partial<ShareableState> | null, maxLimit: number) {
  const [sortBy, setSortByRaw] = useState<SortBy>(() => restored?.sortBy ?? DEFAULT_SORT)
  const [sortDesc, setSortDesc] = useState(() => restored?.sortDesc ?? false)
  // Whether the score ranks the field in place of `sortBy` (record 0359). A
  // new visit opens on it; a link says which it was written under, and one
  // from before the score, which named a metric ranking with `sort` and
  // `desc` alone, reads as that ranking (`decodeLink`).
  const [byScore, setByScore] = useState(() => restored?.byScore ?? true)
  const rankByScore = useCallback(() => setByScore(true), [])
  // Which end of the score comes first (record 0440). Its own state beside the
  // metric's: a metric opens lowest first, since less rain and wind is better,
  // and the score opens highest first, so one direction for both would turn
  // the ranking over on every press of a radio.
  const [scoreDesc, setScoreDesc] = useState(() => restored?.scoreDesc ?? true)
  // LAB (#1124): under designs B and C each metric keeps a direction of its
  // own, opened on the end the lab's settings name. A change to those ends
  // puts every metric back on its opening end.
  const lab = useLab()
  const perFamily = lab.design !== 'today'
  const ends = RANKED_FAMILIES.map((f) => lab[f]).join()
  const opening = useMemo(
    () => Object.fromEntries(RANKED_FAMILIES.map((f, i) => [f, ends.split(',')[i] === 'high'])) as Record<MetricFamily, boolean>,
    [ends],
  )
  const [famDesc, setFamDesc] = useState(opening)
  useEffect(() => setFamDesc(opening), [opening])
  const metricDesc = perFamily ? famDesc[familyOf(sortBy)] : sortDesc
  const rankDesc = byScore ? scoreDesc : metricDesc
  const setRowDesc = useCallback(
    (row: DirRow, desc: boolean) => {
      if (row === 'score') setScoreDesc(desc)
      else if (perFamily) setFamDesc((d) => ({ ...d, [row]: desc }))
      else setSortDesc(desc)
    },
    [perFamily],
  )
  useEffect(() => {
    const all = Object.fromEntries(RANKED_FAMILIES.map((f) => [f, perFamily ? famDesc[f] : sortDesc]))
    publishDirs({ desc: { ...all, score: scoreDesc } as Record<DirRow, boolean>, set: setRowDesc })
  }, [perFamily, famDesc, sortDesc, scoreDesc, setRowDesc])
  // How long a stretch of daylight the score reads (record 0361). A
  // presentation knob like the rest here: the hours are held, so a new length
  // re-scores and re-ranks them and fetches nothing.
  const [tripHours, setTripHours] = useState<TripHours>(() => restored?.tripHours ?? DEFAULT_TRIP_HOURS)
  // Lowest and Highest turn over whichever ranking is in force, and never
  // change what ranks.
  const setRankDesc = useCallback(
    (desc: boolean) => setRowDesc(byScore ? 'score' : familyOf(sortBy), desc),
    [byScore, sortBy, setRowDesc],
  )
  // What each metric row's aggregate dropdown holds (#291), the active row's
  // entry always equal to sortBy. One state for every row because a
  // dropdown choice IS a ranking choice — picking an aggregate activates its
  // row, as its radio does,
  // so the two could only ever disagree by a missed update.
  const [rowKeys, setRowKeys] = useState<Record<MetricFamily, SortBy>>(
    () => restored?.rowKeys ?? { ...DEFAULT_FAMILY_KEY },
  )
  const setSortBy = useCallback((key: SortBy) => {
    setByScore(false)
    setSortByRaw(key)
    setRowKeys((rows) => (rows[familyOf(key)] === key ? rows : { ...rows, [familyOf(key)]: key }))
  }, [])
  // The forecast bounds (#115). None of them can gate a fetch — nothing knows
  // a destination's precipitation before it has
  // been fetched — so they are pure presentation and every one of them applies
  // live, loosening as well as tightening.
  const [constraints, setConstraints] = useState<Constraints>(
    () => restored?.constraints ?? NO_CONSTRAINTS,
  )
  // 200 rather than 100 because the pasted lists people bring are themselves
  // often 100 long (peakbagger exports, the lists in src/coordinate-lists/). At 100 a list plus
  // anything else — one searched peak, a polygon — spills over the cut on its
  // first analysis, which is what made #205 visible.
  const [limit, setLimit] = useState(() => clampLimit(restored?.limit ?? DEFAULT_LIMIT, maxLimit))
  // The initializer above clamps against the compiled fallback, because at
  // first render that is all useCapabilities has. Re-clamp once the real
  // ceiling lands so a deployment that publishes a lower one is honored on a
  // restored link too. Only ever lowers, so it cannot fight the knob.
  useEffect(() => {
    setLimit((prev) => clampLimit(prev, maxLimit))
  }, [maxLimit])

  // Every knob the Metrics table's boxes hold, back to its default. The
  // results cap is one of them (#341): it bounds nothing, but it is typed into
  // the same column and the button that clears that column cannot skip one
  // box.
  const clearFilters = useCallback(() => {
    setConstraints(NO_CONSTRAINTS)
    setLimit(DEFAULT_LIMIT)
  }, [])

  // The knobs the displayed report is rendered under: markers, legend, results
  // header, and table column order all read from here.
  const liveKnobs: PresentationKnobs = useMemo(
    () => ({ sortBy, sortDesc: rankDesc, limit, constraints, byScore, tripHours }),
    [sortBy, rankDesc, limit, constraints, byScore, tripHours],
  )

  return {
    sortBy,
    setSortBy,
    /** The metric's own direction, which a link and a request carry. */
    sortDesc: metricDesc,
    /** The score's own direction, which a link carries. */
    scoreDesc,
    /** The direction of the ranking in force, the score's or the metric's. */
    rankDesc,
    setRankDesc,
    byScore,
    rankByScore,
    tripHours,
    setTripHours,
    rowKeys,
    constraints,
    setConstraints,
    limit,
    setLimit,
    clearFilters,
    liveKnobs,
  }
}

/** What `useRankingKnobs` hands its callers; the controls drawer reads it whole. */
export type RankingKnobs = ReturnType<typeof useRankingKnobs>
