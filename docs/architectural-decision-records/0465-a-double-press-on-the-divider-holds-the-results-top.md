# 0465. A double press on the divider in Both holds the results' top

- Status: Accepted; amends [0259](0259-phone-results-sheet-drags-to-full-screen.md), under which the chart kept its height and the top moved
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the preview of PR #1101, after dragging the divider down and double pressing it: "Why does total size grow from default when resetting table height to default?", then choosing that it keep the total height, on a desk and a phone, over resetting both panels and over leaving it
- Issues and PRs: PR #1101, #837
- Cited in code as: record 0465
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`USAGE.md`](../USAGE.md), the three viewing modes

## Context

Both's divider trades height between the chart and the table, and the pair keeps its sum. Its double press did not. Since 2026-11-03 it put the table back at its first-load height and left the chart alone, because resetting both had been too much. So a divider dragged down and then double pressed left the chart with the height it had gained, gave the table its own back as well, and took the sum from the map.

## Decision

- **A double press on the divider is the drag that puts the table back** (`splitChartTable`): the table goes to its first-load height, the chart gives up or takes the difference, and the results' top does not move. This is what it already did on a phone at full screen.
- **The floors hold.** Results too short for the table's height give it what the chart's 120px floor leaves.
- **The map's grip is unchanged.** Its double press puts the chart back and the table keeps its height, so the top moves, as a drag on that grip moves it.

## Evidence

Computed from the layout constants, 2026-12-18. From Both's 220 and 220, a divider dragged down 100px leaves 320 and 120. A double press then gave 320 and 220, 100px taller than it began. It now gives 220 and 220.

## Alternatives rejected

- **Resetting both panels**: what it did before 2026-11-03. It moves the map when the reader has also resized the results with the map's grip.
- **Leaving it**: a drag and its reset do not cancel out.

## Consequences

`useResultsLayout.test.tsx` holds the reset after a drag each way, after the map's grip has moved, at the chart's floor, and on a phone at rest and at full screen.
