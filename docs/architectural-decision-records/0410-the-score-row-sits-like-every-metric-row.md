# 0410. The score row sits like every metric row

- Status: Accepted; amends [0366](0366-the-card-explains-the-score-and-a-scoring-page-has-the-rule.md) (the (i) in the Metrics grid)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, who asked why **Bluebird score** did not sit the same as the metrics under it
- Issues and PRs: PR #1048
- Cited in code as: record 0410
- Guide: [`docs/STYLES.md`](../STYLES.md)

## Context

The score's row in the Metrics grid carries an (i) beside its name at a desk. The (i) is `CARD_FOLD`'s 24px press, and every label in the grid is a 16px line with 5px above and below it (`METRIC_LABEL_PITCH`). The (i) set the score's row 8px taller than every metric's row, so the score looked set apart, with more space between it and **Air quality** than between any two metrics. The type is the same in every row.

## Decision

- The score row's (i) takes `METRIC_INFO_IN_LINE`: 4px off above and below on a fine pointer, so its 24px press lays out in the 16px label line. The press does not shrink.
- The 24px circle reaches 4px past the label, inside the label's 5px margin, as a radio's does, so it meets no other row's target (WCAG 2.2 SC 2.5.8).
- On a touch screen the label is a finger's 32px and the (i) is 32px too, so nothing comes off there.
- The legend's (i) and the phone's (i) beside the Metrics heading stand in no label line and keep their size.

## Consequences

- The score's row is as tall as every metric's row, and the grid's pitch is even from the score down.
- `styles.test.ts` holds the sum: the press less twice the pull is the label line.
