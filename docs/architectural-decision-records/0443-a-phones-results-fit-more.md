# 0443. A phone's results table fits more rows and columns, and its chevron is a button

- Status: Accepted; amends [0304](0304-the-refreshed-look-and-a-denser-table.md) (a phone's name is one line, in 30% of the sheet)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on a page of mockups: "On mobile, the results table is too chunk and hard to use", and of the chevron, "barely looks like a button"
- Issues and PRs: PR #1085
- Cited in code as: record 0443
- Guide: [`docs/STYLES.md`](../STYLES.md), The results table and the results bar; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `ResultsTableRow.tsx`, `ResultsBar.tsx`

## Context

On a 412px phone the table showed seven rows and two columns beside the name. A name over about fourteen letters took a second line and made its row half as tall again, and each row gave 22px to a link that the card a tap opens also has. The chevron that folds the results was pulled into the title's line, where it touched the group under it and its faint frame was lost on the bar.

## Decision

- A name is one line and ends in an ellipsis. The card shows it whole.
- The link out of the name column is a desk's alone.
- A row has 6px over and under instead of 8, so it stands 32px. The name column takes 30% of the sheet at most, where it took 34%.
- The chevron is a 32px button in the title's row, in the panel's fill with the control edge, 8px clear of the group under it.

## Evidence

Measured 2026-12-15 on the mockup page at 412px wide, from today's settings to the chosen ones: whole rows in view from 7 to 9 and whole columns beside the name from 2 to 3, with the chevron taking no height. In the title's row it costs 16px, half a row.

## Consequences

- Two peaks whose names share their first twelve letters look alike in the column. Their ranks and their cards tell them apart.
- `SHEET_HEADER_PX` is 87 where it was 71.
