# 0397. The checkbox, rank, name and score stay put at a desk; the name alone on a phone

- Status: Accepted; amends [0142](0142-sticky-name-column.md) (more columns stay put at a desk); amended by the desk-only heads sticking past the top shade's rule, record [0413](0413-desk-only-sticky-heads-stick.md); amended by the score column scrolling with the metrics, record [0419](0419-the-score-column-scrolls-with-the-metrics.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 13: "On desk, Box, #, name, score. On mobile, only name"
- Issues and PRs: PR #1048
- Cited in code as: record 0397
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useStickyColumns.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTable.tsx`, `ResultsTableHeader.tsx`, `ResultsTableRow.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

Scrolling the results sideways at a desk took the checkbox, the rank and the score off with the metrics, so a reader comparing far columns lost which row was which and how it scored.

## Decision

- At a desk (Tailwind's `lg`, the 1024px `useIsDesktop` reads) the checkbox, rank, Name and Bluebird score columns stay put; on a phone Name alone, as before.
- Each stuck header carries `data-stick`, and `useStickyColumns` measures the stuck ones and writes each column's left offset to the table (`--stick-rank`, `--stick-name`, `--stick-score`), so the offsets follow the real widths.

## Consequences

- A phone keeps its width for metrics.
- A new column that should stay put names its kind in `STICK_ATTR` and wears the `stickyDesk` classes.
