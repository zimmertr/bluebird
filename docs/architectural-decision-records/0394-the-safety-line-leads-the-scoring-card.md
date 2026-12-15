# 0394. The safety line leads the score's info card, and the Scoring link is its footer

- Status: Accepted; amends [0387](0387-the-score-card-shows-what-each-factor-left.md) (where the line stands and how the link reads)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 19, with the sentence approved word for word
- Issues and PRs: PR #1048
- Cited in code as: record 0394
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ScoreRule.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

The info card ended on what the score does not read, under the factor table, where a reader who stopped at the table never met it.

## Decision

- The card opens on: `The Bluebird score is based solely on weather. Before entering the backcountry, evaluate avalanche danger, trail conditions and snow coverage.` (`SCORE_LIMITS_TEXT`), then the table.
- The Scoring link stands under a rule as the card's footer, in the helper type (`SCORE_RULE.card.footer`).

## Consequences

- The limit is the first thing the card says, and the link reads as where to go next rather than as one more row.
