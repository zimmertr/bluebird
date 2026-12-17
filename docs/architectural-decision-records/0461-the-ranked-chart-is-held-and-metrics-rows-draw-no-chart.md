# 0461. The ranked chart is held, and the Metrics rows draw no chart

- Status: Accepted; supersedes the rows' chart toggles in [0290](0290-metrics-rows-draw-chart-panels.md) and the release of the hold in [0439](0439-the-ranked-chart-is-the-readers-too.md), restoring [0400](0400-the-ranked-metrics-chart-leads-and-is-held.md)'s hold
- Date: 2026-12-17
- Decider: the maintainer (TJ), on the preview of PR #1090, after the Metrics names would not fit a phone at 14px: "Should we remove the chart enable/disable icon and just have charts be added/removed via the results area? And the chosen metric always has a chart enabled, like now", then choosing to remove it on desk and phone alike and to lock the ranked chart on, and "Yes, build it."
- Issues and PRs: #1070, PR #1090
- Cited in code as: record 0461
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `MetricsTable.tsx`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useChartMetrics.ts`; [`utils/chart/`](../../frontend/src/utils/chart/CLAUDE.md) guide, `chartData.ts`; [`src/`](../../frontend/src/CLAUDE.md) guide, `public/viewport.js`; [`STYLES.md`](../STYLES.md), the Metrics row; [`USAGE.md`](../USAGE.md), Metrics and the chart

## Context

Record 0459 grew a phone's text and controls to 14px. A Metrics row on a phone then held its radio, its name, a 28px chart button, a 68px aggregate menu and two 56px boxes, and five names ended in "…" on a 360px phone. Bluebird score, which also carries its (i), had 46px, about half its width at 14px. A five-digit bound such as 12000 was cut short in its box.

Fluid type was measured and set aside: none of nine large sites shrinks its text between 360px and 412px phones, and shrinking ours to 12px only moved the cut to fewer names. Every chart button a row carried also stood beside a results chart whose own +, × and pickers add, remove and swap the same panels.

## Decision

- **No Metrics row carries a chart button**, on a desk or a phone. A chart is added with the results chart's +, taken away with a panel's ×, and swapped with its picker. The label `Show {metric} on the chart` goes with it, and so do `chartFamilies` and the Shift range over the buttons.
- **The ranked metric's chart leads and is held while it ranks**, as record 0400 had it: its picker, its × and its grip take no press, and a link's list opens behind it (`leadWith`). Ranking by another metric moves that metric's chart into the first slot. Every other panel is the reader's.
- **A name too long for its row wraps** rather than ending in "…" (`METRIC_NAME`).
- **A phone's Min and Max boxes keep 4px either side of the number**, where they kept 8, so 12000 fits at 14px.
- **An iPhone or an iPad gets `maximum-scale=1`** from `public/viewport.js`, so tapping a 14px box no longer zooms the page. Android never gets it.

## Evidence

Measured in the report's lab on 2026-12-16 with the app's typeface and the widths taken from PR #1090's preview (radio 14 and its gap 10, grid gaps 6, aggregate 68, boxes 56, the (i) 32):

| | Cut at 360 · 390 · 412 | Wrapped at 360 · 390 · 412 | Metrics tab at 390 |
|---|---|---|---|
| 14px with the chart button, names cut | 5 · 1 · 0, and 12000 at each | 0 · 0 · 0 | 518px |
| 14px with no chart button, names wrap, 4px box padding | 0 · 0 · 0 | 1 · 0 · 0 | 518px |

The one name that wraps is Bluebird score on a 360px phone, 20px short of one line. Every other name keeps at least 8px. Shrinking the (i) to 24px and the boxes to 50px would fit it on one line, but cuts the boxes' values, and the maintainer declined further tuning.

iOS Safari zooms the page into a focused field whose text is under 16px. `maximum-scale=1` stops that, and Safari has let a reader pinch-zoom past it since iOS 10. This is not yet confirmed on a real iPhone.

## Consequences

- The chart is built from the results alone. A reader no longer charts a metric from the Controls without opening the results.
- The first chart always explains the ranking, so the table cannot rank by one metric beside a chart of another alone, which record 0439 allowed.
- A desk's Metrics label keeps about 21px over `Freezing level`, where it kept 3px.
- The browser tests that open a chart picker open a second panel's, as they did under record 0400.

## Alternatives rejected

- Fluid text, 12px at 360px to 14px at 412px. With the chart button gone it fits nothing the fixed 14px does not, and no site measured does it.
- Stacked rows, each name over its menu and boxes. Nothing is cut, but the tab grows about 300px, and the maintainer found it ugly.
- Moving the trip length out of the menu column. The maintainer kept it where the aggregates are.
- Keeping the chart button and shrinking the (i) and the boxes to make room. It cuts the boxes' values.
