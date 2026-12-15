# 0388. A metric's run keeps its units on one line and draws its edges

- Status: Accepted; amends [0367](0367-the-results-table-groups-its-headings-bands-its-rows-and-names-the-best-window.md) (the metric heading's rule and alignment) and [0304](0304-the-refreshed-look-and-a-denser-table.md) (a unit stays on its name's line inside a metric's run); amended by every header keeping its unit inline, record [0396](0396-every-header-keeps-its-unit-inline.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: units inline everywhere, and each run's own rule with a stronger line at its edges
- Issues and PRs: PR #1048
- Cited in code as: record 0388
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTableHeader.tsx` and `ResultsTableRow.tsx`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`docs/STYLES.md`](../STYLES.md)

## Context

The results header was four lines: a metric's heading over its unit, then each column's aggregate over its own unit where the run's units differ (`Total` over `(in)`). A heading with no unit, `AQI`, sat bottom aligned, level with its neighbours' units. The rule under each heading ran the cell's full width, so two runs side by side drew one unbroken rule, and the only vertical lines were the resize grips, alike between every pair of columns. A reader could not tell whose `Min` they read without counting.

## Decision

- Inside a metric's run the unit stays on its name's line: `Cloud deck (ft)` over the run, `Total (in)` and `Avg (in/hr)` under Precipitation. The header is two lines. A column that stands alone keeps its name over its unit, since it spans both rows anyway.
- A run's heading is top aligned, and its rule stops 8px short of each end, so two runs show two rules.
- A line in the edge ink runs down each run's edges, through the header and every row (`groupEdges`, `TABLE.groupEdge`). A run's first column draws it on its left and its last on its right, unless the next run draws its own left.

## Consequences

- Precipitation's and snowfall's columns are wider by their inline units.
- The edges are pseudo-elements, since a collapsed border on a sticky header cell stays behind when the header sticks.
