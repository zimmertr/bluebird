# 0464. At a desk Table, Chart and Both each have a height of their own

- Status: Accepted; supersedes [0271](0271-desk-press-keeps-the-results-height.md)
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the preview of PR #1101, in three questions: "Why does "Table -> Both" share the table space instead of increasing in size to the normal table+chart view?", "When you switch from Both -> Table why does it stay the Both height instead of shrinking back down?" and "Why does Both -> Chart not shrink?". Told that the last undoes the 2026-11-04 request behind record 0271, choosing "Chart shrinks too"
- Issues and PRs: PR #1101, #850
- Cited in code as: record 0464
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide, the `ResultsSheet.tsx`/`ResultsPanels.tsx` bullet; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `layout.ts`; [`STYLES.md`](../STYLES.md), Motion; [`USAGE.md`](../USAGE.md), the three viewing modes

## Context

Record 0271 kept a desk's results at one height through every press. When it was written a desk opened on Both, so the room a press shared out was already two panels tall. Record 0463 opens a Current report on the table alone, at its 220px opening height. A press on Both then split 220px in two, and both panes came out at their 120px floors: a chart of two gridlines over two rows. Growing the results for Both alone left Table and Chart at Both's height afterwards.

## Decision

- **Each view has heights of its own**: Table's (`tableAlonePx`), Chart's (`chartAlonePx`) and Both's pair. Each opens at 220px a panel and keeps what its own grips, a double press or the chart's growth for its panels (record [0293](0293-a-desk-chart-grows-for-its-panels.md)) leave it at. No view takes another's.
- **Chart's legend stands under the chart's height**, not inside it, so at the opening heights Chart alone draws the chart Both does and a press between them draws no line again.
- **A press slides the results to the new height** at the panes' speed (`MOTION.room`), with the panes moving inside, clipped. The panes are drawn at their end size from the press, and a view's own height can differ from its share of Both, so without the slide the results would jump by the difference before they moved.
- **The tutorial's held room is unchanged** (record [0267](0267-tour-shows-chart-panels-layouts-and-pins.md)): the table and then the chart stand in one room from the Results card through Pinned hours, and each view's own height comes back after.
- **Not a press**: a report that opens Both by itself, the chevron, a grip and a window's resize slide nothing.

## Evidence

Computed from the layout constants, 2026-12-18, on a window 1000px tall. Both stands at 220 and 220 with an 8px divider, 448px. Table stands at 220, so the results move by 228px between the two. Chart stands at 220 and its legend, 39 to 71px, so they move by 157 to 189px.

On a window 720px tall Both stands at 168 and 120 under the map's floor, where Table alone stands at 220. Unslid, Both to Table would have raised the results by 100px at the press and then dropped them by 176.

## Alternatives rejected

- **Record 0271's one height**: a press on Both from a short table drew two panels at their floors.
- **Growing for Both alone**: one press on Both left every later Table 228px taller until the reader dragged it down.
- **Chart and Both sharing a height**: the chart alone would be about twice as tall and the map would hold still between the two, but it would be the one view that did not go back to its own height.

## Consequences

The map moves on every press that changes the view. The code that handed a room from view to view and split it back is gone. `useResultsLayout.test.tsx` holds each view's height through the others' drags, and where the slide starts and ends. `panelMotion.spec.ts` reads the results' top in every frame, one way on each press, and the chart at one size between Chart and Both. `analyze.spec.ts` reads the 228px out and back.
