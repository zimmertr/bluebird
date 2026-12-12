# 0401. The controls card shuts from the button that opened it, and has no ×

- Status: Accepted; amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the card's close button is gone)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 23: "Like Legend, no ×"
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `AppDrawer.tsx`, `MapRows.tsx`

## Context

Every other card on a desk's map opens and shuts from its chip: Legend, Layers, Columns, Models. The controls card alone carried a × of its own, as well as the search pill's left end that opened it.

## Decision

- The card has no close button. The pill's left end opens and shuts it, lights while it is open, and carries a chevron as Legend's and Layers' chips do (hidden while the button folds to its ☰ for a search).
- Shut with the keyboard inside, the card is inert at once and hands the keyboard back to that button (`useExit`).

## Consequences

- One way in and out for every card on the map.
- `ICON_FRAMED.header` and `PANEL_HEADER.actions`, which only the × and the theme button used, are gone.
