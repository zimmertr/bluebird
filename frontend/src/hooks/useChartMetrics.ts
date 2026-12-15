import { useCallback, useEffect, useState } from 'react'
import {
  type ChartMetric,
  type ChartMetrics,
  addMetric,
  followRanking,
  leadWith,
  pickMetric,
  moveMetric, removeMetric,
  chartFamilies,
} from '../utils/chart/chartData'
import type { ChartLayout } from '../utils/chart/chartLayout'
import { writeViewPrefs } from '../utils/viewPrefs'

/**
 * The chart's metric slots (#499): one to four metrics, each its own panel,
 * and the arrangement a desk picked.
 *
 * Its own hook, called in `App.tsx` above the address bar's sync, because the
 * slots ride the share link (`chart=`) and `useUrlSync` runs before the
 * results view that draws the chart. The rules that move the list are pure,
 * in `utils/chart/chartData.ts` (`pickMetric`, `addMetric`, `removeMetric`,
 * `moveMetric`, and `chartFamilies` for the Metrics table's chart toggles).
 *
 * `restored` is a link's list, which the session opens on, and the ranking's
 * chart alone otherwise. The ranking's chart leads and is held while it
 * ranks (`ranked`, TJ, PR 1048, 2026-12-11; record 0400, as record 0290 had
 * it): a new ranking takes the first slot from the old one, as production
 * does (`followRanking`), and no press removes it, swaps it out or moves it. Every other panel is the
 * reader's, from the Metrics table's chart buttons and the chart's own
 * pickers.
 *
 * `storedLayout` is the arrangement this browser kept. It is a habit of the
 * browser's and never a link's (#864): a phone always stacks the panels, and
 * column choice and order, the same kind of setting, already live there.
 */
export function useChartMetrics(
  restored: ChartMetrics | undefined,
  storedLayout: ChartLayout | null,
  ranked: ChartMetric,
) {
  const [metrics, setMetrics] = useState<ChartMetrics>(() =>
    restored && restored.length > 0 ? leadWith(restored, ranked) : [ranked],
  )
  // A new ranking takes the first slot, in the render it changes in, against
  // the last value seen, so the chart never draws a frame without it.
  const [leading, setLeading] = useState(ranked)
  if (leading !== ranked) {
    setLeading(ranked)
    setMetrics((list) => followRanking(list, ranked))
  }
  // The arrangement the reader picked from the Panel layout menu, or null for
  // the panel count's own (#499). Kept while panels come and go, and drawn
  // whenever the count offers it (`layoutFor`).
  const [layout, setLayout] = useState<ChartLayout | null>(storedLayout)
  useEffect(() => {
    writeViewPrefs({ chartLayout: layout })
  }, [layout])

  // Props of the memoized chart, so each keeps one identity (#337).
  // New ones when the ranking changes, which a hand rarely does.
  const pick = useCallback(
    (index: number, m: ChartMetric) => setMetrics((list) => pickMetric(list, index, m, ranked)),
    [ranked],
  )
  const add = useCallback(() => setMetrics(addMetric), [])
  const remove = useCallback((index: number) => setMetrics((list) => removeMetric(list, index, ranked)), [ranked])
  const move = useCallback(
    (from: number, to: number) => setMetrics((list) => moveMetric(list, from, to, ranked)),
    [ranked],
  )
  // The Metrics table's chart toggles (record 0290): the same list, so a
  // panel the table draws is one the chart's own pickers can move or remove.
  const chart = useCallback(
    (keys: readonly ChartMetric[], on: boolean) => setMetrics((list) => chartFamilies(list, keys, on, ranked)),
    [ranked],
  )

  return { metrics, pick, add, remove, move, chart, layout, setLayout }
}

/** What `useChartMetrics` hands its callers. */
export type ChartMetricsState = ReturnType<typeof useChartMetrics>
