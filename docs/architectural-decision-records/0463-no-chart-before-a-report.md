# 0463. The results draw no chart before a report, at a desk as on a phone

- Status: Accepted; amends [0135](0135-phone-opens-on-the-map.md), whose hold was a phone's alone
- Date: 2026-12-18
- Decider: the maintainer (TJ): "I don't think we need to show the results chart until after an analysis has been run. It just takes up space which makes the control panel scroll while someone is still configuring an analysis."
- Issues and PRs: PR #PRNUM, #696
- Cited in code as: record 0463, #696
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `layout.ts`; [`USAGE.md`](../USAGE.md), the three viewing modes

## Context

Adding a destination lists it in the results table at once, as a row with no forecast. That is wanted. A reader whose saved mode is Both or Chart also got the chart's empty axes over those rows, before any analysis. The results are docked under the map at a desk, so the chart's height came out of the controls card, which then scrolled while the reader was still setting the analysis up.

Record 0135 already held a phone's sheet to the table in this state. It left a desk out because the results there cover nothing. They do take height, and the card needs it.

## Decision

- **Results that hold only pending rows draw the table alone at either width** (`heldResultsMode`). The Table, Chart and Both buttons show Table while they do.
- **The saved mode is not written.** It comes back when the first forecasts of a run arrive.
- **A press on Chart or Both during the hold wins**, and draws the empty chart.
- **A press lasts until the next report.** It is state rather than a ref, and a report forgets it, so a report that is cleared leaves the table alone again.

## Evidence

At the opening heights Both stands a 220px chart and its 8px grip over a 220px table (`DEFAULT_PANEL_HEIGHT`, `DOCKED_GRIP_PX`, read 2026-12-18), so the hold gives the map and the controls card 228px back on a window tall enough for both.

The press was a ref before this change. Pressing the mode the hold was keeping back changed no state, so on a phone with Both saved and one chart the press drew nothing.

## Alternatives rejected

- **Greying Chart and Both until a report lands.** It would leave the reader no way to see where the chart will stand, and nothing on the button would say why it is grey.

## Consequences

`useResultsLayout.test.tsx` holds both widths to the table, the press that lifts the hold and the hold's return, and `pendingField.spec.ts` checks a desk with Both saved in the browser.
