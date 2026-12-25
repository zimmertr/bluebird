# 0479. At a desk the results view pressed is there at once, and the panel slides to its height in 160ms

- Status: Accepted; amended by [0491](0491-a-first-reports-chart-opens-inside-the-results.md) (a first report's chart opens inside results that keep their height); amends [0202](0202-panel-and-panes-move-at-one-speed.md) (a press on a view no longer opens and closes the panes, which the collapse chevron still does) and [0465](0465-each-desk-view-has-its-own-height.md) (the results slide to a view's height in 160ms, where it was 300)
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the preview of PR #1114, after listing how each switch moved: "All of this seems different and inconsistent. I think we need one, single, animation that plays for each transition that is the same every time. Maybe a variation for growing/shrinking/changing." Then, from the real app with a switcher over it, "160ms soft start/stop"
- Issues and PRs: #956, PR #1114
- Cited in code as: record 0479
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`, `useLayoutMotion.ts` and `usePaneMotion.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide, the `ResultsSheet.tsx`/`ResultsPanels.tsx` bullet; [`STYLES.md`](../STYLES.md), Motion

## Context

Each pane opened and closed on its own edge: the chart came down from the bar, the table came up from the foot, the chart's legend opened and shut between them, and Summary appeared over the table with no movement at all. With three views that made six switches and with four it made twelve, and which parts moved, and which way, depended on the two views.

## Decision

- **The view pressed is in place at once, whole.** Nothing inside it moves. All twelve switches are this one.
- **Where the two views differ in height, the results slide to the new one** over 160ms with a soft start and stop (`MOTION.room`, `ROOM_MS`). That is the only movement. Table and Chart open at one height and Split and Summary at another, so a switch inside either pair is instant.
- **The map is held at one size for the slide alone**, and is left alone between two views of one height.
- **A table drawn shorter than the view before it fills the room being left** until the slide ends, so no empty band shows over or under it. The chart is drawn once, at its own height, so the results coming down to Chart show their own surface under its legend.
- **Unchanged**: the collapse chevron, and a first report that opens its chart by itself, slide the panes over 300ms. A phone's views change at once. Under a reduced-motion setting every view changes at once, with no slide.

## Evidence

Measured 2026-12-18 on the preview of PR #1114 in headless Chromium at 1440x950, which draws the map in software, so the times are longer than a Mac's and only their difference counts.

Read in every frame over 18 destinations, commit be9a5cee: in all twelve switches the view pressed stood against the bar from the first frame. The four between views of one height moved nothing and left the map's canvas alone. The other eight slid 157px, one way. The results coming down to Chart showed up to 157px of their own surface under its legend, and no other switch showed any.

From the press to the first frame drawn, with 154 rows, one to three presses of each, before (commit 22cd7819) and after:

| Switch | Before | After |
|---|---|---|
| Table and Chart, either way | 176 to 187 ms | 91 to 98 ms |
| Split to Summary | 133 and 136 ms | 35 and 36 ms |
| Summary to Split | 187 ms | 104 ms |
| Table and Split, either way | 143 to 157 ms | 141 to 149 ms |
| Table to Summary | 119 and 129 ms | 123 and 136 ms |
| Summary to Table | 186 to 206 ms | 177 to 200 ms |

The first three rows are the switches between views of one height, which no longer hold and resize the map. The others still do, where the slide starts and ends.

## Alternatives rejected

- **The old view fading out over the new one**, 200ms. It was picked from a page of mockups and built (commit 7b38e37b). On the preview two tables or two charts showed at once: "the transitions are definitely too slow and appear to have ghosting" (the maintainer, 2026-12-18).
- **The new view fading in by itself.** Nothing ghosts, but the panel stands empty for a moment.
- **The slide at 120ms, at full speed from the start.** "I find the table\chart <-> split/summary change where it grows/shrinks a bit jarring since it happens so fast" (the maintainer, 2026-12-18).

## Consequences

The view can be read while the panel is still moving. `panelMotion.spec.ts` presses its way both ways between every two views and reads each frame: the view fills the results from the bar down, and their height moves one way or not at all.
