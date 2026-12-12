# 0404. The controls card's section headings stand on the band

- Status: Accepted; amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the heading row's fill and the room under it)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 17: option B, banded headings with Metrics shut
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PanelSection.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

The card's three sections read as one list: a heading row was the card's own fill with a rule over it, so a reader could not tell at a glance there were three, or which were open.

## Decision

- Each heading row stands on the band the marker card's and chart card's heads wear (`CARD_SECTION.head`), and the controls start 10px under it (`pt-2.5`).
- Metrics starts folded, as it already did.
- Measured on the band: the name 12.39:1 dark and 14.42:1 light, the summary and fold 4.71:1 and 7.89:1, `Clear all` 5.69:1 and 5.43:1.

## Consequences

- An open section adds 10px; three folded sections still measure 122px.
