# 0491. At a desk a first report's chart opens inside the results, which keep their height

- Status: Accepted; amends [0479](0479-a-results-view-is-there-at-the-press.md) (a first report that opens its chart by itself no longer moves the results' top or holds the map, where Split is as tall as the table stood) and [0202](0202-panel-and-panes-move-at-one-speed.md) (that one move holds the map at no size)
- Date: 2026-12-23
- Decider: the maintainer (TJ), on 2026-12-23, from a frame log of PR #1114: the results stay at their height, the chart slides open in the top of that box while the table under it shrinks, and every switch a reader presses keeps its motion
- Issues and PRs: PR #1149, found in PR #1114
- Cited in code as: record 0491
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts` and `useLayoutMotion.ts`; [`USAGE.md`](../USAGE.md), Viewing the results

## Context

At a desk with no view ever pressed, a run's pending rows stand in the table alone. Record 0480 made that table as tall as Split, so a press on a view would move nothing. When the first rows landed, the layout widened to Split by itself. The table's pane took Split's shorter height at once and the chart's pane slid open over 300ms, so the results fell from 491px to 263px and grew back to 491px, and the map was held at the window's height for the move and then resized. PR #1114's session read that in a frame log at 1440x900. Nobody had seen it on a screen.

## Decision

- **Where Split stands as tall as the table did, the results keep their height while the chart opens.** They wear the height they had when the report came. The chart's pane slides open in the top of that box at the panes' speed, and the table under it is pushed down past the foot, where the box cuts it.
- **The table is drawn at Split's height once, when the pane has opened.** Until then its body keeps the height it had alone, so no frame of the move lays the rows out again.
- **The map is neither held nor resized for that move** (`opensInside`, which `useLayoutMotion` reads as a pane standing still). The results' top edge does not move, so the map has nothing to follow.
- **Where the heights differ, the move is the one it was**: a table the reader dragged before the report, or the tutorial's taller room. The panes move and the map is held (record 0202). A window too short for Split opens no chart, as before.
- **Every switch a reader presses keeps its motion** (records 0474 and 0479), and so does the collapse chevron.
- **Under a reduced-motion setting nothing is held**: the panes change at once between two layouts of one height.

## Evidence

Before, in the browser suite's motion job on `93f4b69d` (1440x900, 2026-12-23, the fixtures answering at once): the results were first drawn 263px tall with their top at 637px, then 454px at 446px, then 491px at 409px, and the map's canvas stood 900px tall until the move ended and 409px after.

After, in Chrome on macOS in a frame 1440px by 900px with the forecasts held back 700ms (2026-12-23): the results stood 491px tall with their top at 409px in every frame from the pending rows to a second after the report, and the canvas stood 409px tall in every one. The chart's pane grew from 0 to 228px over about 290ms, and the table's pane went from 456px to 228px in one step about 50ms after it.

## Alternatives rejected

- **Animating the table's height beside the chart's**: two transitions that must agree in every frame, with the rows laid out again in each.
- **Opening Split with no motion**: the chart would appear over half the table at once, and the first report is where a reader learns the chart is there.
- **Leaving the pending table short again**: a press on a view would move the results, which record 0480 ended.

## Consequences

`useResultsLayout.test.tsx` holds the held height, the table's body, the pane's end, the timer for an end that never comes, a press that cuts the move short, a sized table, reduced motion and a report of one hour. `frontend/e2e/panelMotion.spec.ts` holds the forecasts back until the pending table has settled, then holds the results' top and height and the canvas' size in every frame. `centring.spec.ts` shortens the pending table first, so its report still moves the map and its press lands inside that move.

For the length of the move the foot of the table is out of reach, about 300ms.
