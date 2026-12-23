# 0464. The results open no chart until there is a line to draw

- Status: Accepted; amends [0135](0135-phone-opens-on-the-map.md), whose hold was a phone's alone and covered only rows with no forecast. Amended by [0474](0474-the-results-have-a-summary-in-plain-words.md) (Summary waits for a report and not for a line).
- Date: 2026-12-18
- Decider: the maintainer (TJ): "I don't think we need to show the results chart until after an analysis has been run. It just takes up space which makes the control panel scroll while someone is still configuring an analysis", then, over a Current report on the same PR: "Can we also make it so the chart doesn't open by default unless a window is defined? a chart with one plotted data isn't that useful"
- Issues and PRs: PR #1101, #696
- Cited in code as: record 0464, #696
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `layout.ts`; [`USAGE.md`](../USAGE.md), the three viewing modes

## Context

Two states gave a reader a chart with nothing to read on it. Adding a destination lists it in the results table at once, as a row with no forecast. That is wanted, but with Both or Chart saved it also drew the chart's empty axes over those rows. And a report of one hour, which is what Current gives, drew one column of dots, the numbers the table already shows.

The results are docked under the map at a desk, so the chart's height comes out of the controls card, which then scrolled while the reader was still setting the analysis up. Record 0135 already held a phone's sheet to the table over rows with no forecast. It left a desk out because the results there cover nothing. They do take height, and the card needs it.

## Decision

- **Results with no line to chart draw the table alone, at either width** (`heldResultsMode`): only pending rows, or a report of one hour. The Table, Chart and Both buttons show Table while they do.
- **One hour is counted, not read off the When control.** `useResultsView` asks whether the report's `times`, the hours the chart plots, hold one entry, so a range narrowed to one hour counts too.
- **The saved mode is not written.** It comes back with the first report of more than one hour. A desk whose reader never picked a mode widens to Both on that report and not before.
- **A press on Chart or Both wins**, and draws the empty chart or the one hour. It lasts until a report of more than one hour, so running Current again keeps the chart that was asked for.
- **The tutorial's demonstration is not the reader's report.** It spans days, so it draws its chart, but it neither widens the reader's results nor forgets their press.

## Evidence

At the opening heights Both stands a 220px chart and its 8px grip over a 220px table (`DEFAULT_PANEL_HEIGHT`, `DOCKED_GRIP_PX`, read 2026-12-18), 448px in all. The table alone opens at 291px (record [0465](0465-each-desk-view-has-its-own-height.md)), so the hold gives the map and the controls card 157px back on a window tall enough for both.

The press was a ref before this change. Pressing the mode the hold was keeping back changed no state, so on a phone with Both saved and one chart the press drew nothing.

## Alternatives rejected

- **Greying Chart and Both while there is no line.** It would leave the reader no way to see where the chart will stand, or to chart one hour on purpose, and nothing on the button would say why it is grey.

## Consequences

`useResultsLayout.test.tsx` holds both widths to the table in both states, and covers the press, the mode coming back and the tutorial. `pendingField.spec.ts` checks a desk with Both saved in the browser, and `analyze.spec.ts` a Current report. A browser test that needs the chart to open by itself asks for a window in its link.
