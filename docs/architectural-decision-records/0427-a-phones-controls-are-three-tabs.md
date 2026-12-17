# 0427. A phone's controls are three tabs over a fixed foot

- Status: Accepted; amends [0424](0424-the-browser-remembers-the-controls-sections.md) (a phone), [0207](0207-phone-controls-sheet-is-modal.md) (the sheet's top row and the map it leaves); amended by [0454](0454-the-controls-sheet-stops-at-what-metrics-needs.md) (the sheet stops at the height Metrics needs)
- Date: 2026-12-15
- Decider: the maintainer (TJ): "I like tabs", over sections that fold as a desk's do, and the last tab used as the one that opens
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0427
- Guide: [`docs/STYLES.md`](../STYLES.md), the phone map's rows; [`docs/USAGE.md`](../USAGE.md), On a phone; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `ControlsTabs.tsx`, `BottomSheet.tsx`, `AppDrawer.tsx`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useControlsTab.ts`

## Context

PR #1048 gave a desk's controls one card with three sections that fold, and left a phone's Controls sheet as it was: one scroll of nearly two screens, with the document links at its end. The maintainer asked whether a phone should have the same fold, saw it mocked up beside a row of tabs, and chose the tabs.

## Decision

- The sheet's top row holds Destinations, Forecast and Metrics as tabs, with Done at its right, where the title `Controls` stood. The sheet keeps that name for a screen reader.
- The tab that is up has the strong ink and a 2px accent line under it. The row stands on the head band a desk's card wears, and drags the sheet as the title row did.
- The sheet opens on the tab the reader last pressed, which this browser remembers in no link. The first time it opens on Destinations.
- Drawing an area turns the sheet to Destinations, where the new area's row is, and a tutorial step shows the tab it talks about. Neither is remembered.
- The document links and the theme button are the sheet's foot, in view on every tab.
- The sheet leaves 194px of map above it, where it left 256. At that height the Metrics tab, the tallest, fits a 390 by 760 map without scrolling.
- Each tab scrolls on its own and keeps its place while another is up. All three are mounted, so a press costs no work, and the arrow keys, Home and End move along them.

## Alternatives rejected

- Folding sections, as a desk has: with two open the sheet scrolls again, and a heading to press stands between the reader and every control.
- Remembering the tab with the desk's folds: a desk shows any number of the three and a phone shows one, so either would overwrite the other.

## Consequences

- A phone never shows two sections at once.
- The theme button is one press from the map on every tab.
