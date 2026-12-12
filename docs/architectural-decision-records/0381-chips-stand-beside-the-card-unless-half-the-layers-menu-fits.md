# 0381. The chips stand beside the controls card unless half the Layers menu fits under them

- Status: Superseded by [0389](0389-the-chips-move-only-when-the-card-opens-or-shuts.md); amended [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (a second condition for the chip row under the card)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: the chips "should only" stand under the card "when at least 50% of the Layers menu can be drawn"
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useCardChips.ts`

## Context

At a desk with the controls card open, the Legend, Layers and Analyze chips stood under the card wherever the legend's card kept 120px of the map under its chip. Nothing asked how much of a chip's menu fitted between the chip row and the window's foot, so on a 725px window the Layers menu showed 213px of its 456px and scrolled the rest.

## Decision

The chips stand under the card only while both hold: the legend's card keeps its 120px, and half the Layers menu, 228px, fits between the chip row and one inset over the window's foot (`CHIP_MENU_UNDER_CARD_MIN_PX`). Otherwise they stand beside the card as the map's first row, where every menu has the window's whole height. The Layers menu is the measure because it is the tallest chip menu.

## Evidence

The Layers menu with all 13 rows drawn is 456px (measured 2026-12-11 on the PR 1048 preview, `LAYERS_MENU_PX`).

## Consequences

A new layer row changes the menu's height, and the number is measured again then.
