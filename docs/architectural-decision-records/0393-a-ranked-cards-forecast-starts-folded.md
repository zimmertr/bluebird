# 0393. A card's Forecast starts folded, and only the score opens

- Status: Accepted; amends [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (once an analysis exists, the score is the one section open by default); amended by [0473](0473-a-danger-to-life-stands-open-on-a-card.md) (a danger to life opens beside it)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 16
- Issues and PRs: PR #1048
- Cited in code as: record 0393
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `destinationCard.ts`; [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `destinationCards.ts`

## Context

Once an analysis existed, every card opened its Forecast grid, so the score card a reader opened for its number began with a tall table they had not asked for.

## Decision

- Once an analysis exists, every card opens with its sections folded but the score (`sectionOpen`).
- Before an analysis, a card opens every section as before.
- The first press opens what the default folded, and that choice holds on every card, as it did.

## Consequences

- A card opens short, on the number and why it is what it is, and the Forecast grid is one press away.
