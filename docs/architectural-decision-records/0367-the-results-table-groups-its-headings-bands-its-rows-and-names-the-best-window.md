# 0367. The results table groups its headings, bands its rows and names the best window

- Status: Accepted; amended by the shared best window's colon and two inks, record [0379](0379-the-reading-size-is-for-reading-surfaces.md); amended by each run's own rule, top aligned, and its edges, record [0388](0388-a-metric-run-keeps-its-units-inline-and-draws-its-edges.md); amended by the shared window line stands outside the table's scroller, record [0418](0418-the-shared-window-line-stands-outside-the-tables-scroller.md)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 plan signed off on 2026-12-09: one heading per metric over `Avg`, `Min` and `Max`, a metric's columns moving together, bands in the results table alone, the `Best window` column, the strip in the score cell, the headline over the table, the card's badge as the score cell and the link out in a fixed slot. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048
- Cited in code as: PR 1048, task 8
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`frontend/src/utils/score/CLAUDE.md`](../../frontend/src/utils/score/CLAUDE.md), `bestWindow.ts`, `scoreStrip.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTableHeader.tsx`, `ResultsTable.tsx`, `ResultsTableRow.tsx`, `ScoreCell.tsx`, `ColumnsPicker.tsx`; [`docs/USAGE.md`](../USAGE.md), the results table

## Context

The results table repeated a metric's name in every column, `Cloud deck · Min`, `Cloud deck · Max`, `Cloud deck · Avg`, and drew no line between rows since record 0360, so a long row of numbers was hard to follow across. The score cell was a bare number, and nothing in the table said when a destination's best hours fell, which the card had just learned to say (record 0366).

## Decision

**One heading per metric.** The header is two rows wherever a metric shows more than one column: the metric's name and unit span its columns (`Cloud deck (ft)`), and `Avg`, `Min` and `Max` stand under it, each sorting as any header does and named in full for a screen reader. Precipitation and snowfall, whose total is in inches and whose rates are in inches per hour, put the unit on each column instead. A column that stands alone spans both rows.

**A metric's columns move together.** Dragging a metric's heading carries every column under it, in the table and in the Columns menu, which lists each metric's columns under its name with one grip for the lot. The arrow keys on that grip step it past one column or metric at a time.

**The file's headings drop the dot**: `Cloud deck min (ft)`, because a file's heading is one phrase with no second line.

**Banded rows in the results table alone.** Every other row is a step from the panel toward the well. The marker card's table and the chart's card of readings keep their thin lines.

**The best window, in four places.** A `Best window` column beside the score (`Sat 8 AM to 4 PM`, the date in place of the weekday past a week); a strip in the score cell with a bar per daylight hour, grouped by day, sized and coloured by the hour's score, the best stretch underlined, one bar a day past a week; the line on the marker card (record 0366); and a headline over the table, `Best windows mostly Sat, 8 AM to 4 PM`, absent for a single hour.

**The score cell is the card's badge.** **The link out** beside a name stands at the cell's right edge, so the links form a column, and a name that wraps on a phone sets its lines tighter.

### Claude's choices

- The band goes toward the well rather than toward `raised`, because the hover lifts a row toward `raised`. A band the same way would leave a hovered banded row barely different from its neighbours. Every ink a row carries clears 4.5:1 on a plain row, a banded one and a hovered one, in both themes, which `styles.test.ts` holds.
- A parted metric (a reader's stored order from before the grouping) gets a heading for each part until a move joins it. A move lands the metric before the target when moving left and after it when moving right.
- The headline names the stretch at least half the rows share, and nothing when fewer than two rows have one.
- Past a week a day's bar stands at its best hour, so a day with one fine afternoon reads as one.
- A column's heading under a metric carries `data-at`, where its cells stand in a body row, because a spanned heading moves every index after it. Auto-fit and the browser suite read it.

## Consequences

- The header is taller by a row wherever a metric shows more than one column.
- The Columns menu is longer by a heading per metric.
- A stored column order that parts a metric still draws, with two headings, until the reader moves it.
