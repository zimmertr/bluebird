# 0365. The score is a Metrics row, and no chart is forced

- Status: Accepted; supersedes the first panel's hold in [0290](0290-metrics-rows-draw-chart-panels.md) (the chart no longer keeps a slot for the ranking); amended by the last panel being kept, record [0390](0390-a-chart-always-keeps-one-panel.md); amended by the ranked metric's chart leading and held, record [0400](0400-the-ranked-metrics-chart-leads-and-is-held.md)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 review on 2026-12-09: the score as the table's first row, charted by default, bounded like any row, the trip length where the aggregate goes, and no chart forced. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048
- Cited in code as: record 0365
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MetricsTable.tsx`, `TimeSeriesChart.tsx` and `ResultsBar.tsx`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useChartMetrics.ts` and `useResultsLayout.ts`; [`frontend/src/utils/chart/CLAUDE.md`](../../frontend/src/utils/chart/CLAUDE.md), `chartData.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `constraints.ts` and `urlParams.ts`; [`docs/USAGE.md`](../USAGE.md), Metrics

## Context

PR #1048 put the Bluebird score above the Metrics table as a lone radio, with no chart, no bounds and nowhere to set the trip length. Record 0290 had the chart keep its first panel for the ranking: that row's chart button stayed lit and took no press, and the panel followed whatever ranked. With the score ranking, that panel showed a metric the reader had not picked, and the chart could never be turned off.

## Decision

**The score is the Metrics table's first row**, under the column headings, with the same radio as every row and selected on arrival. Its chart button draws each destination's score hour by hour, 0 to 100. Its two boxes take a floor and a ceiling like any row, so a floor of 60 hides every destination under 60, live. Where a metric row has its Avg, Min or Max menu, the score's row has the trip length: `4 hr`, `8 hr`, `12 hr` or `16 hr`, named `Trip length`. A new length re-scores the held hours and fetches nothing.

**No chart is forced.** The chart keeps no slot for the ranking, so every row's chart button can be off, the first panel's and the score's included. A new visit charts the score alone. With nothing charted, the results show the table alone and the `Chart` and `Both` buttons grey. A share link with an empty chart says `chart=none`, so it does not open on the default.

The rest of record 0290 stands: a row per metric, a chart button on each, four panels at most, a greyed row's button greyed with it, and Shift ranges across the buttons.

### Claude's choices

- The score's chart line is the hourly score `scoreRows` already computes for the card, laid on the row's series as `score`, so the chart reads no second derivation.
- The score's bounds live in the browser alone. They join `Constraints` as `minScore` and `maxScore` and ride a link as `minscore` and `maxscore`. They are left out of the API request, because the pod has no score.
- The score's boxes are named `Bluebird score Min. The score must be at least this.` and `Bluebird score Max. The score must be at most this.`, and an empty one shows `score`, the way the air-quality row shows `aqi`. These strings are listed in the PR body for approval.
- The trip length hides for a single hour, as the aggregates do, since one hour has no stretch to choose.
- A Shift range over the chart buttons starts at the score's row, so it can reach from the score into the metrics.

## Consequences

- The chart's first slot takes the same picker, the same × and the same grip as the rest.
- A link written before this PR, with no `chart`, opens on the score's chart rather than the ranked metric's.
- The Metrics table is one row taller.
