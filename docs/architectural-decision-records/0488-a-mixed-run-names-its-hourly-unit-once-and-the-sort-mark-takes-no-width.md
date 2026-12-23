# 0488. A mixed run names its hourly unit once, and the sort's mark takes no width

- Status: Accepted; amends [0388](0388-a-metric-run-keeps-its-units-inline-and-draws-its-edges.md) (the units under Precipitation and Snowfall) and the arrow's slot of 2026-10-13 (the rule stands, the slot does not)
- Date: 2026-12-22
- Decider: the maintainer (TJ), who picked option B of #1130 on 2026-12-22
- Issues and PRs: #1130, PR #1149
- Cited in code as: #1130, record 0488
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTableHeader.tsx`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`docs/STYLES.md`](../STYLES.md), `TABLE.sortLabel` and `TABLE.sortMark`

## Context

A results column is as wide as its widest content, and in 29 of the 33 columns measured on 2026-12-19 that was the heading (#1130). Two things in a heading added width that no number needed. Precipitation and Snowfall repeated a unit on every column, because their total is in inches and their rates in inches per hour. And every sortable header held 14.6px for an arrow that one column shows at a time.

## Decision

- **A run whose columns differ in unit names the family's hourly unit in its heading**: `Precipitation (in/hr)` and `Snowfall (in/hr)` over `Avg`, `Min`, `Max` and `Total (in)`. `headerGroups` reads the unit from the family (`HOURLY_UNIT`), not from the run's first column, because a reader can stand the total first. `subHeaderCol` names a unit only where it is not the heading's.
- **No `ColDef` label changed.** A column's accessible name (`Precipitation avg (in/hr)`), its row in the Columns menu and its heading in the CSV are what they were.
- **The sort's mark is drawn on the sorted header alone and takes no width.** It hangs off the label, out of the flow (`TABLE.sortMark`), ahead of a number column's label and behind every other. A header holds its label and nothing else, so a column is no wider for a mark it does not show, and the rule of 2026-10-13 holds: no column moves when the sort moves.
- **The mark is the chevron at its 10px step** (`IconChevron`, `ICON.micro`), up for ascending and down for descending. The text arrow was about 10.6px wide and a header's padding is 8px, so on the narrowest header it would have covered the label or crossed into the next column. The chevron's stroke is 5px wide: it stands 1.5px off the label and ends 1.5px inside the cell's edge.
- **`aria-sort` says the direction.** The mark is hidden from a screen reader, so a sorted header's name is its label, as an unsorted one's is.
- **`Elevation (ft)` and `Wildfire (mi)` stay on one line, and the cell's padding stays 8px** (the maintainer, 2026-12-22; record [0396](0396-every-header-keeps-its-unit-inline.md) stands).

## Evidence

Column widths in px, Chrome on macOS, 2026-12-23, eight peaks, the same stubbed forecast before and after. A report of four days:

| Column | Before | After |
|---|---|---|
| Precipitation, Avg / Min / Max | 87.7 / 87.0 / 90.2 | 50.4 / 50.4 / 50.4 |
| Precipitation, Total | 79.4 | 64.8 |
| Snowfall, Avg / Min / Max | 87.7 / 87.0 / 90.2 | 50.4 / 50.4 / 50.4 |
| Snowfall, Total | 79.4 | 65.9 |
| AQI and Snow depth, Avg / Min / Max | 52.8 / 52.1 / 55.4 | 38.3 / 37.6 / 40.8 |
| Temperature and Wind, Avg / Min / Max | 52.8 / 52.1 / 55.4 | 50.4 / 50.4 / 50.4 |
| Freezing level, Avg / Min / Max | 58.1 each | 58.1 each |
| Cloud deck, Avg / Min / Max | 65.7 each | 65.7 each |
| Elevation (ft) | 102.1 | 87.5 |
| Wildfire (mi) | 99.4 | 84.8 |
| Type | 59.4 | 44.8 |
| Closure | 75.4 | 60.8 |
| Name | 214.6 | 200.0 |
| All 34 columns | 2,520.4 | 2,085.9 |

The Precipitation run went from 344.2px to 215.9px and Snowfall's from 344.2px to 217.0px. Freezing level and Cloud deck did not move, because their numbers (`14,411`, `≥30,000`) were already wider than `Avg` and its slot.

A report of one hour went from 1,677.4px to 1,473.3px across its 15 columns: `Precipitation (in/hr)` 138.7 to 124.1.

On a phone's layout 360px and 412px wide, Name is 94.4px and the four precipitation columns 216.0px, 310.4px together, so all four stand whole beside the name. Seven sorts in a row, across `#`, Name, Type and three number columns, moved no column. A double-click on a column's edge fitted `Avg` under AQI to 38.3px, its natural width, and the same again on a second double-click.

## Alternatives rejected

- **The unit in the heading and the arrow's slot kept** (option A): 8% narrower where this is 17%.
- **Cell padding of 6px on a phone** (option C): numbers in neighbouring columns stand closer together. Not built.
- **The text arrow hung into the padding**: 10.6px in 8px, so it covers 2.6px of the label or of the next column, and where a narrow number column stands first it slides under the Name column that stays put.
- **A unit on a second line for `Elevation (ft)` and `Wildfire (mi)`**: it would undo record 0396.

## Consequences

`tableColumns.test.ts` holds the two headings, the total's own unit, the unit read from the family with the total standing first, and every full label. `ResultsTableHeader.test.tsx` holds the rule rather than the markup: the mark on the sorted header alone in every sort, no header's content changing with the sort, the mark's side by alignment, its direction, and every name unchanged. `styles.test.ts` does the sum that keeps the mark's ink inside the padding.

`Total (in)` stands under a heading that says `in/hr`. A chevron is also what a menu's trigger wears; here it stands on a header that opens nothing.
