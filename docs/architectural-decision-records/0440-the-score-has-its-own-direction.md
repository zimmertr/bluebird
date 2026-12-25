# 0440. Lowest and Highest turn the Bluebird score over too

- Status: Accepted; amended by [0492](0492-each-metric-keeps-its-own-direction.md) (each metric keeps a direction of its own); amends [0359](0359-a-score-ranks-the-report.md) (a press on a direction no longer leaves the score)
- Date: 2026-12-15
- Decider: the maintainer (TJ): "Shouldn't we be able to sort/rank by highest and lowest bluebird score too?", then "Yes, its own direction"
- Issues and PRs: PR #1085
- Cited in code as: record 0440
- Guide: [`docs/USAGE.md`](../USAGE.md), Metrics; [`docs/API.md`](../API.md), The Bluebird score; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useRankingKnobs.ts`; [`utils/score/`](../../frontend/src/utils/score/CLAUDE.md) guide: `windowScore.ts`

## Context

The score arrived as a ranking with one order, best first, and the Lowest and Highest buttons belonged to the metrics. While the score ranked neither was lit, and a press on either went back to the last metric, so a reader who wanted the worst scores landed on AQI.

## Decision

- The two buttons turn over whichever ranking is in force and never change what ranks.
- The score keeps a direction of its own, Highest until the reader turns it. The metrics keep theirs, so moving between the score and a metric changes neither.
- Turned over, the results read `Lowest Bluebird score`. A place with no score is last both ways.
- A link carries it as `rank=score-lowest`. `desc` was not free to carry it: links that say `rank=score&desc=1` are already shared, and there it is the metric's direction.

## Alternatives rejected

- One direction for everything. A metric opens lowest first, since less rain and wind is better, and the score opens highest first, so every change between the two would open on the wrong end.

## Consequences

- A link that ranks by a metric does not carry the score's direction, so the score is back to Highest for whoever opens it.
