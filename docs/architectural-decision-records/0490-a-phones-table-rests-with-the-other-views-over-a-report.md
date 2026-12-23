# 0490. A phone's Table rests as tall as the other views once there is a report

- Status: Accepted; amends [0467](0467-a-phones-chart-and-both-rise-to-the-chips.md) (Table joins Chart and Split at the full stop over a report) and [0483](0483-every-destination-on-a-line-under-the-summary.md) (a switch from Summary to Table no longer lowers the sheet)
- Date: 2026-12-22
- Decider: the maintainer (TJ), on 2026-12-22: raise a phone's Table to the other views' height, and keep the sheet low before any report so the map stays in reach while destinations are added
- Issues and PRs: #1125, PR #1149
- Cited in code as: #1125, record 0490
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`USAGE.md`](../USAGE.md), Viewing the results

## Context

A phone's Chart, Split and Summary rest at the sheet's full stop, just under the chips (records 0467 and 0483). Table rested lower, at the height a sheet opens to over a map the reader still needs. So a press on Table dropped the sheet and a press on any other view raised it again: 409px on a map 844px tall and 332px on one 667px tall, as #1125 worked out from the constants in `resultsSheet.ts`. A phone opens a report on Summary (record 0483), so the first press on Table was the first jump.

## Decision

- **Over a report, a phone's Table rests at the full stop with the other three views.** A press on a view button moves the sheet 0px until the reader drags it.
- **Over rows nobody has forecast, the table rests low as before.** A searched place and a pasted list open the sheet before any analysis, and the reader still needs the map to add more. The sheet rises once, when the first report lands. A run's first rows and its commit, which opens Summary, are one height.
- **A drag is still the reader's.** It gives Table a height of its own, which it keeps through a press on another view. Let go at the stop, or pressed twice, the table rests there again. A height dragged before the report is kept when the report lands.
- **The camera frames for the low rest**, as it does for the other three views (record 0467). A searched place opens the sheet low, and the full stop leaves 6px of map under the rows, which is nothing to frame in.
- **Which view opens does not change.** A phone opens on Summary and a desk on Split (record 0483), and only a press on a view button is saved.

## Evidence

Measured 2026-12-23 in a frame 360px wide and 740px tall, in Chrome on macOS with made-up weather. A desk's pointer draws each grip 8px tall where a phone's is 24px, so a phone's sheet differs by the grips. With eight pending rows the sheet stood 258px tall. When the report landed it rose once to 608px, on Summary with no view saved and on Table with Table saved. Table, Chart and Summary then stood at 608px through every press.

The tutorial's Results and Bluebird score cards turn a phone's sheet to Table over the demonstration, which is a report. The sheet now stands at the full stop under both, as it already did under the Summary and Chart cards after them, so its top edge holds still from the Results card to the Panels card. The Results card covers the results bar, as the Summary and Chart cards do. The score's column starts 21px under the Bluebird score card.

## Alternatives rejected

- **All four views at one height partway up**: Split was raised because its chart and table could not be used lower (record 0467), and a Summary card needs the room too.
- **Table low, the rest high**: the sheet jumps on every press to or from Table.
- **Table at the full stop before any report too**: one pending row would cover the map the reader is still choosing destinations on.

## Consequences

`useResultsLayout.test.tsx` holds the one stop under every view, the low rest over pending rows, the single rise and the reader's drag. `frontend/e2e/chartTap.spec.ts` presses every pair of views at 360px on a touch page and holds the sheet's top to 0px of movement, and `fullScreen.spec.ts` starts its drag from the full stop.

After every analysis on a phone the sheet covers the map down to the chips, in Table as in the other views. The arrow on the results bar, a tap on a row and a drag bring the map back.
