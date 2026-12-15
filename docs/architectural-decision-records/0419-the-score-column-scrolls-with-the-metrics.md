# 0419. The score column scrolls with the metrics

- Status: Accepted; amends [0397](0397-sticky-columns-by-width.md) (which columns stay put at a desk)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: "I think we should unanchor the Bluebird Score column. We shouldn't force that on the user, just name, #, checkbox."
- Issues and PRs: PR #1048
- Cited in code as: record 0419
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTable.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

Record 0397 held four columns still at a desk while the table scrolls sideways: the checkbox, the rank, Name and Bluebird score. The first three say which row it is. The score is one of the things a reader compares, and a reader ranking on another metric gave it a fixed slice of the table's width whether they wanted it or not.

## Decision

- At a desk the checkbox, the rank and Name stay put. The Bluebird score column scrolls with the metrics.
- A phone is unchanged: Name alone stays put.

## Consequences

- The metrics get the score column's width back once the table is scrolled.
- Far along the table, a row's score is out of view like any other metric. Dragging the score column beside the metric being compared puts the two together.
