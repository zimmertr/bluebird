# 0439. The ranking's chart comes first, and the reader may swap it or close it

- Status: Superseded by [0461](0461-the-ranked-chart-is-held-and-metrics-rows-draw-no-chart.md), which holds the ranked chart again; it had superseded the hold in [0400](0400-the-ranked-metrics-chart-leads-and-is-held.md)
- Date: 2026-12-15
- Decider: the maintainer (TJ): "You used to be able to swap around the charted metric with this, despite the fact that the data may have been ranked on another metric", then "Yes, I can close it"
- Issues and PRs: PR #1085
- Cited in code as: record 0439
- Guide: [`frontend/src/utils/chart/CLAUDE.md`](../../frontend/src/utils/chart/CLAUDE.md), `chartData.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useChartMetrics.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `TimeSeriesChart.tsx`, `MetricsTable.tsx`; [`docs/USAGE.md`](../USAGE.md)

## Context

Record 0400 put the ranking's chart first and locked it there: its × and its dropdown were greyed and no other chart could move ahead of it. The maintainer had asked for the chart to be first. The locked dropdown went further than that, and stopped a reader ranking by one metric while charting another.

## Decision

- Any chart can be swapped, moved or closed, the first included. The last one left still cannot be closed (record [0390](0390-a-chart-always-keeps-one-panel.md)).
- Ranking by something else puts that metric's chart first again (`followRanking`). It takes the first slot, or trades places where it was already drawn.
- A shared link opens on the charts it names, in the order it names them, whatever it ranks by.

## Consequences

- The table can rank by one metric beside a chart of another. The results bar's title says what ranks.
