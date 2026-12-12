# 0398. The score card draws one bar, a row per loss, and a line from each segment to its number

- Status: Accepted; amends [0387](0387-the-score-card-shows-what-each-factor-left.md) (one shared bar in place of a bar per factor)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 15: option B1, rows like a two-column table, connectors into the number, coloured
- Issues and PRs: PR #1048
- Cited in code as: record 0398
- Guide: [`frontend/src/utils/popup/CLAUDE.md`](../../frontend/src/utils/popup/CLAUDE.md), `popupChrome.ts` (`scoreBreakdown`); [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `destinationCard.ts`, `colors.ts`

## Context

A bar per factor drew five short bars that each had to be read against a hundred the reader could not see.

## Decision

- One bar a hundred wide: the score in its own colour, then a segment for each factor that took points, largest first, in the score scale's red a step lighter each (`SCORE_LOSS_COLOR`, `LOSS_SHADES`).
- Under it one row per losing factor, largest first: swatch, name, `-N`. A factor that took nothing has no row.
- A thin line in each segment's colour runs from it to its row's number. Rows and segments share an order, so no two lines cross.
- The score's number sits in its segment where it fits; the losses carry none, since the lighter reds cannot hold 4.5:1.

## Consequences

- The segments sum to 100 exactly, because `windowScore` rounds by largest remainder.
