# 0403. The controls card fades in and out like a menu

- Status: Accepted; amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the card is no longer shown and hidden in one frame)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 25: "Same 150ms fade-slide"
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `AppDrawer.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

Every menu fades and slides 4px over 150ms, in and out (record 0201). The controls card, now opened by a menu's trigger, appeared and vanished in one frame.

## Decision

- `DESK_CARD.card` composes `MENU_MOTION`, and `useExit` keeps the card mounted under `data-state="closing"` while it fades out.
- Reduced motion turns it off, as it does every menu.

## Consequences

- The card reads as one more menu, and its fade is the one the others use.
