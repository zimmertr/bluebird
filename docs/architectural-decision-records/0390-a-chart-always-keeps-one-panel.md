# 0390. A chart always keeps one panel, and no metric is forced

- Status: Accepted; amends [0365](0365-the-score-is-a-metrics-row-and-no-chart-is-forced.md) (an empty chart is no longer allowed; the ranking still holds no slot); amended by the ranked metric's chart leading and held, record [0400](0400-the-ranked-metrics-chart-leads-and-is-held.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: always keep one chart, its × greyed and its Metrics button held, swappable for any metric
- Issues and PRs: PR #1048
- Cited in code as: record 0390
- Guide: [`frontend/src/utils/chart/CLAUDE.md`](../../frontend/src/utils/chart/CLAUDE.md), `chartData.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useChartMetrics.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MetricsTable.tsx`, `TimeSeriesChart.tsx` and `ResultsBar.tsx`; [`docs/USAGE.md`](../USAGE.md)

## Context

Record 0365 let every chart be turned off, so AQI's was no longer forced. With none left, `Chart` and `Both` greyed and the only way back was a small chart button in the Metrics table. `Table` already shows the table alone, so the empty chart offered nothing that button did not.

## Decision

- The last panel left cannot be taken away. Its × greys, as the + greys at four, and its Metrics row's chart button stays lit and takes no press.
- Its picker swaps it for any metric, so no metric is held: the last one is whichever the reader kept.
- A link carries one to four names. `chart=none`, which this PR wrote and no release did, is gone, and a link naming no chart opens on the score.

## Consequences

- `Chart` and `Both` never grey for want of a chart, and the table-alone hold for an empty chart is gone.
