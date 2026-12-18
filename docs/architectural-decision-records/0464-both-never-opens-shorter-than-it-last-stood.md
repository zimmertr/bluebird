# 0464. A press on Both never opens it shorter than it last stood

- Status: Accepted; amends [0271](0271-desk-press-keeps-the-results-height.md), whose press on Both always kept the results' height
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the preview of PR #1101: "Why does "Table -> Both" share the table space instead of increasing in size to the normal table+chart view?", then choosing that it grow over leaving it and over each view having a height of its own
- Issues and PRs: PR #1101, #850
- Cited in code as: record 0464, #850
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `layout.ts`; [`STYLES.md`](../STYLES.md), Motion; [`USAGE.md`](../USAGE.md), the three viewing modes

## Context

Record 0271 keeps a desk's results at one height through every press. When it was written a desk opened on Both, so the room a press shared out was already two panels tall. Record 0463 opens a Current report on the table alone, at its 220px opening height. A press on Both then split 220px in two, and both panes came out at their 120px floors: a chart of two gridlines over two rows.

## Decision

- **A press on Both takes the taller of two rooms** (`bothRoomPx`): the one the results stand in, or the one Both last stood in, which is its opening 220 and 220 until it has been drawn. The window still bounds it through `resolvePanelHeights`.
- **Results that grow hold no height while the panes move.** The map gives way as the pane opens, as it does when a report opens Both by itself.
- **Every other press keeps the height**, as record 0271 has it: Both to Table or Chart, Table to Chart and back, and a press on Both from results as tall as it last stood or taller.
- **The heights Both last stood at are written by every commit that draws it** (`bothSplitRef`), not by the press that leaves it, because a report of one hour can put the table in its place with no press.

## Evidence

Computed from the layout constants, 2026-12-18. On a window 1000px tall, Table to Both from the 220px opening table gave panes of 120 and 120, their floors, and now gives 220 and 220, so the results grow by 228px, the chart and its grip.

## Alternatives rejected

- **Leaving it**: the reader drags the grip up after every first press on Both.
- **Each view at a height of its own**: the map moves on every press, which record 0271 was made to stop.

## Consequences

A reader who drags the table shorter than Both stood and then presses Both gets Both's height back, where record 0271 shared the shorter room. `useResultsLayout.test.tsx` holds the growth from Table and from Chart and the room kept after it, and `analyze.spec.ts` reads the 228px in the browser.
