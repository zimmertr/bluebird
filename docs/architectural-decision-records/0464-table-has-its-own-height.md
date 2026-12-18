# 0464. At a desk Table has a height of its own, and Chart and Both share one

- Status: Accepted; amends [0271](0271-desk-press-keeps-the-results-height.md), whose press kept the results' height in every mode
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the preview of PR #1101. First: "Why does "Table -> Both" share the table space instead of increasing in size to the normal table+chart view?", choosing that it grow. Then: "When you switch from Both -> Table why does it stay the Both height instead of shrinking back down?", choosing that Table shrink back over keeping Both's height and over each view having a height of its own
- Issues and PRs: PR #1101, #850
- Cited in code as: record 0464, #850
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `layout.ts`; [`STYLES.md`](../STYLES.md), Motion; [`USAGE.md`](../USAGE.md), the three viewing modes

## Context

Record 0271 keeps a desk's results at one height through every press. When it was written a desk opened on Both, so the room a press shared out was already two panels tall. Record 0463 opens a Current report on the table alone, at its 220px opening height. A press on Both then split 220px in two, and both panes came out at their 120px floors: a chart of two gridlines over two rows. Growing the results for Both alone left them grown, so a press back to Table did not put back what the press on Both had changed.

## Decision

- **Table has a height of its own** (`tableAlonePx`), 220px until its grip is dragged. A press on Table goes to it, and the divider in Both does not change it.
- **Chart and Both share one room** (`sharedRoomRef`), which is what 0271 was asked for: "when we switch to Chart-only the vertical size of the results area doesn't change". A press between the two keeps the results' height, and a press on either from Table takes that room.
- **Both never opens shorter than it last stood** (`bothRoomPx`), so a Chart dragged short grows for it.
- **A press that changes the height slides the results to it**, at the panes' speed (`MOTION.room`), with the panes moving inside and clipped. Both's share of the table and Table's own height can differ, and the table is drawn at its new one from the press, so without the slide the results would jump by the difference before they moved.
- The heights Both last stood at are written by every commit that draws it (`bothSplitRef`), not by the press that leaves it, because a report of one hour can put the table in its place with no press.

## Evidence

Computed from the layout constants, 2026-12-18. On a window 1000px tall, Table to Both from the 220px opening table gave panes of 120 and 120, their floors. It now gives 220 and 220, so the results grow by 228px, the chart and its grip, and a press back to Table takes the 228px away.

On a window 720px tall Both stands at 166 and 120 under the map's floor, where Table alone stands at 220. Unslid, Both to Table would have raised the results by 100px at the press and then dropped them by 174.

## Alternatives rejected

- **Table keeping Both's height**: one press on Both left every later Table 228px taller until the reader dragged it down.
- **Each view at a height of its own, Chart included**: the map would move between Chart and Both, which record 0271 was made to stop.

## Consequences

The map moves on a press to or from Table. `useResultsLayout.test.tsx` holds the three heights and the slide's two ends. `panelMotion.spec.ts` reads the results' top in every frame: one way between Table and Both, and still between Chart and Both. `analyze.spec.ts` reads the 228px out and back.
