# 0488. A mixed run names its hourly unit once, and the sort's arrow keeps its slot

- Status: Accepted; amends [0388](0388-a-metric-run-keeps-its-units-inline-and-draws-its-edges.md) (the units under Precipitation and Snowfall). The arrow's slot of 2026-10-13 stands
- Date: 2026-12-23
- Decider: the maintainer (TJ), who picked option B of #1130 on 2026-12-22, and on 2026-12-23, in an in-app lab on branch `lab/1149`, chose the arrow in its slot over option B's mark
- Issues and PRs: #1130, PR #1149
- Cited in code as: #1130, record 0488
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTableHeader.tsx`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`docs/STYLES.md`](../STYLES.md), `TABLE.sortLabel` and `TABLE.sortSlot`

## Context

A results column is as wide as its widest content, and in 29 of the 33 columns measured on 2026-12-19 that was the heading (#1130). Two things in a heading added width that no number needed. Precipitation and Snowfall repeated a unit on every column, because their total is in inches and their rates in inches per hour. And every sortable header held 14.5px for an arrow that one column shows at a time.

## Decision

- **A run whose columns differ in unit names the family's hourly unit in its heading**: `Precipitation (in/hr)` and `Snowfall (in/hr)` over `Avg`, `Min`, `Max` and `Total (in)`. `headerGroups` reads the unit from the family (`HOURLY_UNIT`), not from the run's first column, because a reader can stand the total first. `subHeaderCol` names a unit only where it is not the heading's.
- **No `ColDef` label changed.** A column's accessible name (`Precipitation avg (in/hr)`), its row in the Columns menu and its heading in the CSV are what they were.
- **The sort's mark is the text arrow in a slot of its own**, `↑` for ascending and `↓` for descending, as it was before #1130. Every sortable header holds the slot beside its label, in the flow (`TABLE.sortSlot`), ahead of a number column's label and behind every other. It is shown on the sorted header and hidden, with its room kept, on the rest.
- **The arrow stands inside its own cell.** It never reaches the next column or the rule down a metric's edge, and the rule of 2026-10-13 holds: no column moves when the sort moves, because a header is one width whether the sort is on it or not.
- **The slot costs width, and the maintainer took the cost.** It is 14.5px on every header whose heading is its widest content: `Avg` under AQI is 52.8px with it and was 38.3px without.
- **A sorted header's name ends in its arrow, and `aria-sort` says the direction.** A hidden slot is out of the name, so an unsorted header's name is its label.
- **`Elevation (ft)` and `Wildfire (mi)` stay on one line, and the cell's padding stays 8px** (the maintainer, 2026-12-22; record [0396](0396-every-header-keeps-its-unit-inline.md) stands).

## Evidence

Column widths in px, Chrome on macOS, 2026-12-23, eight peaks, the same stubbed forecast before and after. A report of four days:

| Column | Before | After |
|---|---|---|
| Precipitation, Avg / Min / Max | 87.7 / 87.0 / 90.2 | 52.8 / 52.1 / 55.4 |
| Precipitation, Total | 79.4 | 79.4 |
| Snowfall, Avg / Min / Max | 87.7 / 87.0 / 90.2 | 52.8 / 52.1 / 55.4 |
| Snowfall, Total | 79.4 | 79.4 |
| AQI and Snow depth, Avg / Min / Max | 52.8 / 52.1 / 55.4 | 52.8 / 52.1 / 55.4 |
| Temperature and Wind, Avg / Min / Max | 52.8 / 52.1 / 55.4 | 52.8 / 52.1 / 55.4 |
| Freezing level, Avg / Min / Max | 58.1 each | 58.1 each |
| Cloud deck, Avg / Min / Max | 65.7 each | 65.7 each |
| Elevation (ft) | 102.1 | 102.1 |
| Wildfire (mi) | 99.4 | 99.4 |
| Type | 59.4 | 59.4 |
| Closure | 75.4 | 75.4 |
| Name | 214.6 | 214.6 |
| All 34 columns | 2,520.4 | 2,311.4 |

The Precipitation run went from 344.2px to 239.7px, and so did Snowfall's: 209.0px between them, which is the whole of the table's 8%. No other column moved, since each still holds its slot. The Source column #1129 added, 71.6px here, is outside the 34.

A report of one hour did not move: 1,677.4px across the same 15 columns, where its one precipitation heading already carried its unit.

On a phone's layout 360px wide, Name is 94.4px and the four precipitation columns 239.7px, 334.1px together, so all four stand whole beside the name. Seven sorts in a row, across Name, Type, Source and four number columns, each drew `↑` on the sorted header and moved no column.

## What the lab showed

Option B of #1130 drew the mark on the sorted header alone and hung it off the label, out of the flow, so that no header held room for it. It was built first, as the chevron at its 10px step. The maintainer looked at it beside four other marks in an in-app lab on 2026-12-23, on `Avg` under AQI, the narrowest header, 38.3px wide:

| Mark | Where it stood against the cell's edge | All columns |
|---|---|---|
| Chevron, 10px, hung | its box 1px past the edge, its ink 1.5px inside it | 2,010.3px |
| Text arrow, filled triangle or drawn arrow, 10px, hung | 3px to 3.6px past the edge | 2,010.3px |
| Any of those at 12px, hung | 5px past the edge | 2,010.3px |
| Text arrow in its slot | inside the cell; the header 52.8px | 2,344.3px |

The maintainer's words on the hung chevron were that it "clips in a table divider line". An arrow or a small triangle beside the label, inside the header's own cell with its room reserved, is also the common pattern on the web: the W3C's sortable table example uses `▲` and `▼`.

## Alternatives rejected

- **A mark hung off the label with no slot** (option B of #1130, built and then replaced): the table measured 17% narrower than before #1130, where #1130 put option A, the slot kept, at 8%. But the mark stands in the cell's 8px of padding, 1.5px from the rule down a metric's edge at best, and past the cell's edge with any mark but the chevron.
- **A chevron, a filled triangle or a drawn arrow as the mark**: the maintainer saw each in the lab and chose the text arrow.
- **Cell padding of 6px on a phone** (option C): numbers in neighbouring columns stand closer together. Not built.
- **A unit on a second line for `Elevation (ft)` and `Wildfire (mi)`**: it would undo record 0396.

## Consequences

`tableColumns.test.ts` holds the two headings, the total's own unit, the unit read from the family with the total standing first, and every full label. `ResultsTableHeader.test.tsx` holds the slot on every sortable header in every sort, shown only on the sorted one and out of every other name, its side by alignment and its direction. `styles.test.ts` holds the slot in the flow, beside the label, hidden without giving up its room.

`Total (in)` stands under a heading that says `in/hr`.
