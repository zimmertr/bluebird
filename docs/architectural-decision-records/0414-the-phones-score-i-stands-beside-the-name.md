# 0414. The phone's score (i) stands beside the name

- Status: Accepted; amends [0386](0386-the-score-card-wears-the-marker-cards-head.md) and [0366](0366-the-card-explains-the-score-and-a-scoring-page-has-the-rule.md) (where a phone's (i) stands in Metrics)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, who asked why a phone drew the (i) over the score's radio rather than beside it, as a desk does
- Issues and PRs: PR #1048
- Cited in code as: record 0414
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MetricsTable.tsx`

## Context

Record 0386 put the Metrics section's (i) beside `Bluebird score` at a desk and left a phone's over the score's radio, in the cell the Min and Max heads leave empty, on the belief that a phone's panel had no room beside the name. It does: the name's cell takes what the boxes and the aggregate leave, and with a 32px (i) and the chart toggle beside it the name still stands whole on a phone, as the maintainer's screenshot showed.

## Decision

- The (i) stands beside `Bluebird score`, outside the radio's label, at both widths. On a phone it opens its sheet, as it did over the row.
- The cell over the names stays empty, as it is at a desk.
- The name keeps its `truncate`, so a window that shows the aggregate on the narrowest phone cuts the name rather than pushing the boxes.

## Consequences

- The score's row reads the same at a desk and on a phone, and there is one (i) in Metrics at either width.
