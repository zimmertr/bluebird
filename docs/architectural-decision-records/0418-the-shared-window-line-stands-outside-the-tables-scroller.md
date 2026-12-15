# 0418. The shared window line stands outside the table's scroller

- Status: Accepted; amends [0367](0367-the-results-table-groups-its-headings-bands-its-rows-and-names-the-best-window.md) (where the line is drawn)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: "Why does 'Best windows mostly: Sat, 8 AM to 4 PM' scroll sideways alongside the results table columns? It should be static, it's not part of the table? It's like a table header? That's like Excel scrolling the ribbon menu sideways when you scroll through the columns?"
- Issues and PRs: PR #1048
- Cited in code as: record 0418
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `SharedWindowLine.tsx`

## Context

Record 0367 put a line over the results table that names the best window most rows share. `ResultsTable` drew it as a paragraph above the `<table>`, inside the box in `ResultsPanels` that scrolls the table on both axes. So the line was part of what scrolled: it left with the columns on a sideways scroll, and with the rows on a scroll down, while the table's header stayed.

The line is not a column's or a row's. It summarizes the report, as the results bar over it does, and that bar never moves.

## Decision

- The line is a component of its own, `SharedWindowLine`, and `ResultsPanels` draws it above the table's scroller.
- The table pane keeps its height (`tablePanelPx`): one box of that height holds the line and the scroller, and the scroller takes what the line leaves. No height the layout sums changes, and no number for the line's height is written anywhere.
- The line stays put on both axes. On a sideways scroll it does not move, and on a scroll down it stays over the header.

## Consequences

- With the line showing, the rows have its height less to scroll in, 28px at the line's 12px type and padding (8px above, 4px below, a 16px line), read off the role on 2026-12-15. A report whose rows share no window, and a single hour's, draw no line and lose nothing.
- The line is held with the table's body while the pane is shut (`Held`), so a shut pane still draws nothing.
- `ResultsTable` no longer knows about the line.
