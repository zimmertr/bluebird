import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AnalyzeResponse, CustomDestination, DestinationResult, DiscoveredDestination, SortBy } from '../types'
import type { AnalyzedView } from './analyzeTypes'
import { windowCaption } from '../utils/calendar/calendar'
import { type PendingDestination, foundAsPending, pendingDestinations } from '../utils/customList'
import type { IdentityMap } from '../utils/elevationLookup'
import { type Place, placeType } from '../utils/geocode'
import { geoKey } from '../utils/points'
import { type PresentationKnobs, presentResults } from '../utils/present'
import { isRankingOrder } from '../utils/sortResults'
import { SCORE_KEY, type SortDir, type SortKey } from '../utils/tableColumns'
import { DEFAULT_TRIP_HOURS, type ScoreCache, scoreCache, scoreRows } from '../utils/score/windowScore'
import { grouped } from '../utils/numbers'

// Stands in for the analysis snapshot's covered set before the first analysis.
// A module constant rather than an inline `new Set()`, which would be a fresh
// identity on every render and rebuild the pending list underneath the map.
const NO_CUSTOM: ReadonlySet<string> = new Set()
// One array, so the memoized table and map see the same prop on every render.
const NO_PENDING: PendingDestination[] = []

export interface PresentedReportInputs {
  universe: DestinationResult[] | null
  response: AnalyzeResponse | null
  analyzed: AnalyzedView | null
  /**
   * The analysis the pending set is measured against: the real one, even
   * while the tutorial's demonstration stands in for `analyzed` (#536). The
   * demonstration covers none of the reader's destinations, so measured
   * against it every named one turned pending and raised the commit cue for
   * an analysis the reader never asked for.
   */
  coverage: AnalyzedView | null
  analysisSeq: number
  /** True while the field is still landing batch by batch (#337). */
  arriving: boolean
  /** The panel's live presentation knobs, which re-present the held field. */
  liveKnobs: PresentationKnobs
  /**
   * The panel's ranking, which a header sort follows and drops on a change.
   * The reader's even while the tutorial's demonstration is shown, so the
   * tour neither drops the reader's header sort nor writes its own.
   */
  view: { sortBy: SortBy; sortDesc: boolean }
  /**
   * The demonstration's own knobs while the tutorial shows it, or null (#850):
   * its ranking, its cap and no bounds, in place of the panel's live knobs,
   * so its twenty rows read in its order whatever the reader set.
   */
  demoKnobs?: PresentationKnobs | null
  pointSample: boolean
  /** Every ×-removed key, for the report, which is a snapshot of one analysis. */
  removedKeys: ReadonlySet<string>
  /** The removals still in force under the live scope, for the pending preview. */
  activeRemovedKeys: ReadonlySet<string>
  places: Place[]
  csvRows: CustomDestination[]
  // What the paste-time lookup has learned (#673), so a pending row shows
  // its elevation before any analysis.
  identity: IdentityMap
  /**
   * The field a polygon run found that no report holds yet (`useAnalyze`'s
   * `pendingField`, #782), or null. Its rows join the pending ones until
   * their forecasts land.
   */
  found: readonly DiscoveredDestination[] | null
  /** The header sort a link carried, read once at mount. */
  restoredTableSort: { key: SortKey; desc: boolean } | null
}

/**
 * The report as the reader sees it: the ranked rows on screen, the named
 * destinations no analysis has covered yet, and what the results bar says
 * about both.
 *
 * Every row derives from `presentResults` over the held field, so the table,
 * the markers and the count cannot disagree about which rows are on screen.
 */
export function usePresentedReport({
  universe,
  response,
  analyzed,
  coverage,
  analysisSeq,
  arriving,
  liveKnobs,
  view,
  demoKnobs = null,
  pointSample,
  removedKeys,
  activeRemovedKeys,
  places,
  csvRows,
  identity,
  found,
  restoredTableSort,
}: PresentedReportInputs) {
  // Remembers each row's real identity (type + osm_id) by coordinate: from
  // discovered rows (which carry an osm_id) and from searched places (whose
  // geocoding knew their kind and OSM id). Rows echoed through the custom path
  // come back as type "custom" with no osm_id; this map restores them so a
  // peak still links to Peakbagger and shows the right badge.
  const identityMapRef = useRef<Map<string, { type: string; osm_id: string | null }>>(new Map())

  // Registers the whole analyzed field, not only the displayed rows: the refresh
  // echoes the universe (#177), so a destination that ranked below the last cut
  // can surface in the next report and would otherwise come back permanently
  // identity-less (no peak link, wrong marker type).
  useEffect(() => {
    const rows = universe ?? response?.results
    if (!rows) return
    for (const r of rows) {
      if (r.osm_id) identityMapRef.current.set(geoKey(r.latitude, r.longitude), { type: r.type, osm_id: r.osm_id })
    }
  }, [response, universe])

  // Searched places know more than the custom echo carries: their geocoded
  // kind (peak vs not) and OSM id. Seed those identities so their ranked rows
  // link where the feature belongs.
  useEffect(() => {
    for (const p of places) {
      identityMapRef.current.set(geoKey(p.lat, p.lon), {
        type: placeType(p.kind),
        osm_id: p.osmId ?? null,
      })
    }
  }, [places])

  // The displayed report, re-derived from the held field on every knob change
  // (#188). presentResults owns the whole decision (band, removals, ranking,
  // cut).
  //
  // Rows returned without an osm_id (a refresh's custom echo) are re-tagged from
  // the remembered discovery identities by coordinate; genuine custom-CSV rows
  // simply have no match and pass through unchanged.
  const knobs = demoKnobs ?? liveKnobs
  // Every row scored before the derivation ranks them, so the table, the
  // markers and the cards read one scored field (record 0359). Keyed on the
  // field alone: a sort, cap or bound change re-presents the same scores.
  const times = response?.times
  // The tutorial's demonstration arrives scored (`demoReport` scores its own
  // rows at the default trip length, PR 1048), so it passes as it is and the
  // held cache keeps the reader's field for the tour's end.
  // A run's rows are scored as they arrive (record 0362): a row is drawn only
  // once everything its score reads has landed or finally failed, so the
  // number it lands with is the one it keeps.
  const scorable = demoKnobs === null
  // Its own value so a sort, cap or bound change, which rebuilds the knobs,
  // re-presents the same scores, and a new trip length re-scores them.
  const tripHours = knobs.tripHours ?? DEFAULT_TRIP_HOURS
  // The rows a run has drawn keep their identity from batch to batch, so each
  // is scored once rather than the whole field at every batch (58 ms for 946
  // rows over four days, measured 2026-12-08).
  const scoreCacheRef = useRef<ScoreCache | null>(null)
  const scored = useMemo(() => {
    if (!scorable || universe === null || !times) return universe
    scoreCacheRef.current = scoreCache(scoreCacheRef.current, times, tripHours)
    return scoreRows(universe, times, tripHours, scoreCacheRef.current)
  }, [scorable, universe, times, tripHours])
  const presented = useMemo(
    () => presentResults(scored, knobs, removedKeys),
    [scored, knobs, removedKeys],
  )
  const results = useMemo(
    () =>
      presented.rows.map((r) => {
        if (r.osm_id) return r
        const id = identityMapRef.current.get(geoKey(r.latitude, r.longitude))
        return id ? { ...r, type: id.type, osm_id: id.osm_id } : r
      }),
    [presented],
  )

  // The window the displayed rows describe, or null when nothing is displayed.
  // One string serves as both the line and its own tooltip: a narrow panel
  // ellipsizes it, and a truncated date range that cannot be recovered is
  // worse than no date range at all.
  const windowTitle =
    results.length > 0 && analyzed !== null
      ? windowCaption(analyzed.kind, analyzed.window.startMs, analyzed.window.endMs, pointSample, undefined, analyzed.asOfMs)
      : null

  // The detail-column sort, held here rather than inside ResultsTable (#125).
  //
  // Clicking one of the ranking columns re-cuts the whole field through
  // the panel knob and is already answered by `results` above. Clicking any
  // other column is a reading aid: it reorders the rows on screen without
  // changing which rows they are. A download has to leave in the order on
  // screen, so the table cannot be the only thing that knows that order.
  //
  // `results` therefore stays in ranking order for the markers, the legend,
  // the fire lookup and the chart's default selection, while the caller's
  // `tableRows` applies this sort for the table and the CSV. Handing the
  // sorted rows to the map would quietly make the markers follow a detail
  // sort, and the types would not complain.
  // The ranking's own order, which the header arrow shows while nobody has
  // pressed a header: the Score column while the score ranks the field
  // (record 0359), and the panel's metric otherwise.
  const byScore = liveKnobs.byScore === true
  const rankKey: SortKey = byScore ? SCORE_KEY : view.sortBy
  const rankDesc = view.sortDesc
  const [detailSort, setDetailSort] = useState<{ key: SortKey; dir: SortDir }>(() =>
    restoredTableSort
      ? { key: restoredTableSort.key, dir: restoredTableSort.desc ? 'desc' : 'asc' }
      : { key: rankKey, dir: rankDesc ? 'desc' : 'asc' },
  )

  // A link's header sort is for the report the link reopens, which is the
  // FIRST one after mount, so it outlives that report's arrival. The ranking
  // it was made under is held beside it: a change to either drops the sort
  // like any other, as does every report after the first.
  const keepRestoredSortRef = useRef(
    restoredTableSort ? { sortBy: rankKey, sortDesc: rankDesc, seq: analysisSeq } : null,
  )

  // Follow the ranking: on a new report, and on a live ranking change, drop any
  // detail-column sort and read in the order the rows arrived in.
  //
  // Keyed on the report rather than on the rows, which are a new array on every
  // live cap or bound change and would otherwise throw away a sort the
  // user just asked for.
  useEffect(() => {
    const kept = keepRestoredSortRef.current
    if (kept && kept.sortBy === rankKey && kept.sortDesc === rankDesc) {
      // The mount run, and then the first report, which the link's sort is for.
      if (analysisSeq === kept.seq) return
      if (analysisSeq === kept.seq + 1) {
        keepRestoredSortRef.current = null
        return
      }
    }
    keepRestoredSortRef.current = null
    setDetailSort({ key: rankKey, dir: rankDesc ? 'desc' : 'asc' })
  }, [rankKey, rankDesc, analysisSeq])

  // The header sort as a link carries it: null while it is the ranking's own
  // order, which is what the table shows when nobody clicked a header.
  const tableSort = useMemo(
    () =>
      isRankingOrder(detailSort, rankKey, rankDesc)
        ? null
        : { key: detailSort.key, desc: detailSort.dir === 'desc' },
    [detailSort, rankKey, rankDesc],
  )

  // A stable identity for the table's callback, for the reason `NO_TIMES`
  // exists: an inline arrow is a new prop on every render.
  const sortDetail = useCallback(
    (key: SortKey, dir: SortDir) => setDetailSort({ key, dir }),
    [],
  )

  // Custom destinations no analysis has covered yet, drawn as neutral pending
  // dots and un-forecasted rows. Pasted CSV rows count: a list should show up
  // the moment it's pasted, not only once an analysis returns.
  //
  // Measured against the analysis snapshot, never against `results`: those are
  // the top-`limit` rows, so asking them turned every added destination below
  // the cut back into an un-forecasted row (#205). Before the first analysis
  // there is no snapshot, so everything named is pending, which is the point.
  const customPending = useMemo(
    () =>
      pendingDestinations(
        csvRows,
        places,
        coverage?.customKeys ?? NO_CUSTOM,
        activeRemovedKeys,
        identity,
      ),
    [csvRows, places, coverage, activeRemovedKeys, identity],
  )

  // The field a polygon run found joins them, after the reader's own rows and
  // in the order discovery gave (#782). A row leaves as soon as the universe
  // holds it: its forecast landed mid-run, or the report a failure put back
  // already ranks it. A row the reader named too shows once, as theirs, and a
  // removed one not at all.
  const pending = useMemo(() => {
    if (!found?.length) return customPending
    // A reader's row the field made one with a found row of its name (record
    // 0496) already reads as that row will once its forecast lands: a pasted
    // row takes the found row's kind, and either takes its elevation.
    const fielded = new Map(found.map((d) => [geoKey(d.latitude, d.longitude), d]))
    const merged = customPending.map((p) => {
      const d = fielded.get(geoKey(p.latitude, p.longitude))
      if (!d) return p
      const kind = p.kind ?? (d.type === 'custom' ? undefined : d.type)
      const elevation_ft = p.elevation_ft ?? d.elevation_ft ?? undefined
      return kind === p.kind && elevation_ft === p.elevation_ft ? p : { ...p, kind, elevation_ft }
    })
    // The same list when no row changed, so nothing downstream redraws for it.
    const own = merged.some((p, i) => p !== customPending[i]) ? merged : customPending
    const shown = new Set(customPending.map((d) => geoKey(d.latitude, d.longitude)))
    for (const r of universe ?? []) shown.add(geoKey(r.latitude, r.longitude))
    const rows: PendingDestination[] = []
    for (const d of found) {
      const key = geoKey(d.latitude, d.longitude)
      if (shown.has(key) || activeRemovedKeys.has(key)) continue
      // Once each, since the table keys a pending row by its coordinate.
      shown.add(key)
      rows.push(foundAsPending(d))
    }
    return rows.length ? [...own, ...rows] : own
  }, [customPending, found, universe, activeRemovedKeys])

  // The table bar's row count: shown, of what the knobs admit, and (only when
  // a forecast bound is hiding some) of what was analyzed. An elected top-N
  // cut appends what it left out, since "of 1,500" would otherwise read as the
  // whole area. Null before a report exists, so the bar carries no count for
  // the pending-rows-only case.
  const rowCount = useMemo(() => {
    if (response === null) return null
    // "so far" while the field is still arriving (#337): the rows are real and
    // ranked, but both numbers are a floor and the order moves as the rest of
    // the batches land. Two words on the count that is already there, rather
    // than a second line or a box, because the count is the thing that is
    // provisional.
    const tail = arriving ? ' so far' : ''
    const shown = `${grouped(results.length)} of ${grouped(presented.eligible)}${tail}`
    // Comma-joined rather than parenthesized: the bar already wraps the whole
    // thing in parentheses, and a nested pair reads as a typo.
    if (presented.excluded > 0) {
      const analyzedCount = grouped(presented.eligible + presented.excluded)
      return `${shown} matching, ${analyzedCount} analyzed`
    }
    if (response.truncated && response.total_found != null) {
      return `${shown}, ${grouped(response.total_found)} found`
    }
    return shown
  }, [response, results.length, presented.eligible, presented.excluded, arriving])

  // Why the table is empty, when it is. Four ways to get here and four
  // different next moves, and the newest one is the most easily mistaken for a
  // failed analysis: the destinations were found and forecast, the filters
  // simply admit none of them.
  //
  // The fourth (#803, W4): destinations were found, so the area is not the
  // trouble, but every one came back with no forecast hour and was dropped.
  // Said only once the run has finished, since a field still arriving has
  // rows yet to land.
  const emptyReason = useMemo(() => {
    if (response === null || results.length > 0) return null
    if (presented.excluded > 0 && presented.eligible === 0) {
      const analyzedCount = presented.eligible + presented.excluded
      return `No destinations match these filters. ${grouped(analyzedCount)} ${analyzedCount === 1 ? 'was' : 'were'} analyzed.`
    }
    if (removedKeys.size > 0) {
      return 'All rows have been removed from this analysis. Use Removed above to restore them.'
    }
    if (response.total_queried > 0 && !arriving) return 'No forecast data for this window.'
    return 'No destinations found. Try a larger area.'
  }, [response, results.length, presented.eligible, presented.excluded, removedKeys, arriving])

  // The table over the demonstration reads in the demonstration's ranking,
  // and the reader's header sort waits under it for the tour's end (#850).
  const shownDetailSort = useMemo<{ key: SortKey; dir: SortDir }>(
    () =>
      demoKnobs
        ? { key: demoKnobs.byScore ? SCORE_KEY : demoKnobs.sortBy, dir: demoKnobs.sortDesc ? 'desc' : 'asc' }
        : detailSort,
    [demoKnobs, detailSort],
  )

  return {
    results,
    /** What `results` was cut from, which the summary's averages are over. */
    field: presented.ranked,
    windowTitle,
    detailSort: shownDetailSort,
    sortDetail,
    tableSort,
    // None while the tutorial's demonstration stands in for the report: the
    // reader's own unanalyzed rows stood over its twenty and were all a step
    // about the results had to show (TJ, 2026-12-15). They come back with the
    // reader's report, and the commit cue below counts them throughout.
    pending: demoKnobs ? NO_PENDING : pending,
    // The reader's own rows alone, which is what the commit cue counts: they
    // are inputs to the next analysis, where a found row is its output.
    customPendingCount: customPending.length,
    rowCount,
    emptyReason,
  }
}

/** What `usePresentedReport` hands its callers; the results sheet reads it whole. */
export type PresentedReport = ReturnType<typeof usePresentedReport>
