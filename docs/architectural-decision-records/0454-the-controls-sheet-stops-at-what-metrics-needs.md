# 0454. The Controls sheet stops at the height its tallest tab needs

- Status: Accepted; amends [0427](0427-a-phones-controls-are-three-tabs.md) (the sheet's height, which was the map less 194px on every phone); amended by [0470](0470-metrics-in-two-areas-with-an-elevation-bound.md) (`CONTROLS_FIT_PX` is 672px, and the map over the sheet 160px at least) and [0459](0459-a-phone-reads-a-step-larger.md) (`CONTROLS_FIT_PX` is 573px)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "Lets start by shrinking it. I notice, at least on my pixel 10 pro resolution, that the busiest window (Metrics) still has some empty space at the bottom. So we should be able to shrink all three to that minimum size, right?"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0454
- Guide: [`docs/STYLES.md`](../STYLES.md), the Controls sheet; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide: `resultsSheet.ts`

## Context

The Controls sheet stood the map less 194px tall on every phone, which holds the Metrics tab whole on a 390 by 760 map. On a taller phone the extra height went under the tabs' last rows. Once the lists moved onto a page of the sheet, the Destinations tab stood mostly empty, and on a Pixel 10 Pro even Metrics left room under its last row.

## Decision

- The sheet opens at the map less 194px, at half the map at least (record [0292](0292-controls-sheet-opens-at-half-the-map-at-least.md)), and at no more than the height the Metrics tab stands whole in, `CONTROLS_FIT_PX`, plus the home indicator's band.
- `CONTROLS_FIT_PX` is 571px, measured 2026-12-16 on the preview at a phone's width: Metrics' 434px of rows and the tab's 16px either side, and 105px of grip, tabs and foot.
- One height on every tab, so the sheet's top does not move when the tab changes.
- A drag still holds the sheet anywhere up to the top of the screen.

## Evidence

At 500 by 725 in Chrome, the Destinations tab's content was 116px, Forecast's 342px and Metrics' 434px, in a 394px panel that scrolled Metrics by 72px.

## Alternatives rejected

- A sheet that fits each tab. Its top would move every time the tab changed.
- Measuring the tabs as they render. The tabs that are not up are hidden, so they have no height to read, and the sheet would grow the first time Metrics opened.

## Consequences

- On a 390 by 844 phone the sheet's top stands 273px down rather than 194px, and the map shows more of itself over it.
- A change that makes Metrics taller or shorter moves the number: the browser suite fails a 390 by 844 sheet that leaves Metrics scrolling or more than 4px to spare under it, and its log prints what the tab needs.
