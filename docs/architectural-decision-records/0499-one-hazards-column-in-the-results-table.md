# 0499. One Hazards column carries a row's Summary labels, and the file keeps each check as a column of its own

- Status: Accepted. Supersedes [0023](0023-wildfire-column-toggleable.md); supersedes [0469](0469-avalanche-danger-behind-an-agreement.md) in part (the Avalanche danger column, its window marks and the file's silence on danger) and [0092](0092-closure-dash-is-no-order-found.md) in part (the N/A outside the closure feeds' coverage); amends [0489](0489-unhealthy-air-wears-the-warning-triangle.md) (unhealthy air is labelled in the table too)
- Date: 2026-12-24
- Decider: the maintainer (TJ), on #1155, 2026-12-24, from the in-app lab: `{"layout":"labels","air":"in","fire":"word","heading":"Hazards","place":"end"}`. The file: "2, but give them separate columns when downloaded", then "Plus an air column"
- Issues and PRs: #1155
- Cited in code as: #1155, record 0499
- Guide: [`utils/`](../../frontend/src/utils/CLAUDE.md) guide: `tableColumns.ts`, `viewPrefs.ts`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide: `pickDangers.ts`, `resultsCells.ts`, `resultsCsv.ts`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useTableView.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `ResultsTableRow.tsx`, `ResultsTable.tsx`; [`docs/USAGE.md`](../USAGE.md), Results Table; [`docs/STYLES.md`](../STYLES.md)

## Context

The results table carried three hazard columns: Wildfire (mi), Closure and, while its layer was on, Avalanche danger. Each was mostly dashes, and the Closure column was as wide as the longest order title in the report, up to its 256px cap. Unhealthy air had no column at all: it was labelled on a Summary card alone (0489). The Summary already said every hazard a row had, in one line of labels, each opening the warning's card.

## Decision

- **One column, headed `Hazards`, replaces the three.** It stands where Wildfire stood, last, after Type and Source, and the reader can move it like any other.
- **A cell is the row's Summary labels**, the same button (`PickWarning`) opening the same card: a popup at a desk, a section of a sheet the destination heads on a phone. The labels come from one derivation, `rowWarnings` in `pickDangers.ts`, which a Summary card reads through `pickWarnings`, so a row cannot say one thing in the table and another on its card.
- **Every label reads its kind alone**, `Wildfire` with no distance, so a row of three stands in one width (the lab's `fire: word`). The distance, the order's name and the rating are on the card.
- **What joins:** a wildfire within the warning distance, an area closure, air whose worst hour is over 150, and avalanche danger from Considerable up while the Avalanche danger layer is on (the consent rule in 0469 stands).
- **A press on the header sorts the gravest first:** High and Extreme avalanche danger, then the rows warned of the most, and a row warned of nothing last either way (`hazardOrder`).
- **A row warned of nothing reads the dash. N/A** stands where a check could not answer for the row: the wildfire check failed or the row is outside its US coverage, the closure check failed, or, with no sentence, the avalanche check failed. N/A carries its first cause's approved note, the wildfire check's before the closure check's. A row outside the closure feeds' eight states reads the dash, since most of the country is outside them.
- **While any check runs, the cell ticks the shared dots** rather than labels a late answer would add to.
- **No avalanche mark.** The `‡` and `§` and their two lines under the table go with the column. A rating's card says when it ends, and the label follows the rating in effect now, as the Summary's does.
- **The Columns menu has one `Hazards` entry**, shown by default, in place of the Wildfire and Closure entries. A column set stored before it shows Hazards where either was shown (`columns11`, `withHazardsKey`), and a stored order stands Hazards at the first of their places (`orderWithHazards`). A link's header sort on a retired column opens on Hazards (`linkSortKey`).
- **The file keeps each check as a column of its own**, always in this order at the end: `Wildfire (mi)` and `Closure` as before, then `Avalanche danger`, which reads `Considerable until Dec 30, 2026` while the layer is on and is empty otherwise, and `Air quality`, the EPA's category for a row whose worst hour is over 150. This reverses 0469's silence on danger in the file: the cell carries the rating's own end date, in the reader's zone and locale, so a file read later says when the rating stopped holding.

## Evidence

The lab on #1155, 2026-12-24, measured a Hazards column holding three labels at about 290 to 336px wide. The maintainer picked labels, the air in, the fire as a word, the heading `Hazards` and the far end, and asked for the file's columns kept apart.

## Alternatives rejected

- Three columns, as before: mostly dashes, and no room for the air.
- The fire's distance on its label: one row's label wider than the next's, and the card says it.
- One `Hazards` column in the file: a script reads a column by header and a spreadsheet filters by one, and a list of words in a cell does neither.
- The avalanche marks in the cell: a mark per label read as part of the label, and the card names the end.
- N/A for a row outside the closure feeds: it would stand on nearly every row outside Oregon and Washington.

## Consequences

- `useAvalancheRatings` no longer works out whether the window outlasts a rating, since no mark reads it. It still works out each rating's level for the window, which the label and the CSV read.
- The avalanche.org credit line the file carries for its other suppliers is not written for the Avalanche danger column: a new line of copy, which waits for the maintainer.
- `styles.test.ts` pins the Hazards cell's role, `TABLE.hazards`, and the approved tooltip count in `ResultsTableRow.tsx`, now two.
