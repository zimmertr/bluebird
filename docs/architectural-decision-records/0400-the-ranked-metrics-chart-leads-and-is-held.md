# 0400. The ranked metric's chart leads and is held

- Status: Accepted; amends [0390](0390-a-chart-always-keeps-one-panel.md) and [0365](0365-the-score-is-a-metrics-row-and-no-chart-is-forced.md) (the ranking holds the first slot again). Superseded in part by [0439](0439-the-ranked-chart-is-the-readers-too.md) (the chart still leads, and is no longer held); the hold restored by [0461](0461-the-ranked-chart-is-held-and-metrics-rows-draw-no-chart.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 18
- Issues and PRs: PR #1048
- Cited in code as: record 0400
- Guide: [`frontend/src/utils/chart/CLAUDE.md`](../../frontend/src/utils/chart/CLAUDE.md), `chartData.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useChartMetrics.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MetricsTable.tsx`, `TimeSeriesChart.tsx`, `ResultsPanels.tsx`; [`docs/USAGE.md`](../USAGE.md)

## Context

With no metric forced, a reader could rank by wind and see no wind chart, so the chart and the table told different stories.

## Decision

- The chart of the metric the table ranks by stands first (`leadWith`, `rankedChartMetric`), and moves there when the ranking changes.
- It is held: its × greys, its picker cannot swap it out, and its Metrics row's chart button stays lit.
- The tour's own panels are not held.

## Consequences

- The first chart always explains the ranking, and the other three slots are the reader's.
