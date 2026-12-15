# 0386. The score's info card wears the marker card's head, and its (i) stands beside the name at a desk

- Status: Accepted; amends [0366](0366-the-card-explains-the-score-and-a-scoring-page-has-the-rule.md) (the info card's look and the Metrics (i)'s place); amended by the phone's (i) standing beside the name, record [0414](0414-the-phones-score-i-stands-beside-the-name.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from the round two plan page: the head band on the score's info card only, and the (i) beside `Bluebird score`
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ScoreInfo.tsx`, `MetricsTable.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

The card an (i) opens on a desk's map was flat: a title, a ×, then the text, beside the marker card it explains, which opens on a filled head band under a rule and a shade. The Metrics section's (i) stood over the score's radio because the 360px panel left no room beside `Bluebird score`; the desk's card is 392px since record 0378.

## Decision

The band is one role, `CARD_HEAD_BAND` in `styles.ts`, which the chart's card and the score's info card wear, matching the marker card's head. The info card carries its name and framed × on it. At a desk the Metrics (i) stands beside `Bluebird score`, outside the radio's label; a phone's panel, still at most 360px, keeps it over the radio.
