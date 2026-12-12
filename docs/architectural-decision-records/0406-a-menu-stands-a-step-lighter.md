# 0406. A menu stands a step lighter than the surface it opens over

- Status: Accepted; amends [0201](0201-one-menu-for-every-trigger.md) and [0174](0174-desk-map-rows.md) (a menu's fill is no longer the legend card's); amended by the deeper overlay shadow, the frame outline and the light top edge, record [0408](0408-overlays-cast-a-shadow-that-shows-on-either-ground.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 11: "Lighter fill + deeper shadow". Claude chose the step after measuring raised
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`docs/STYLES.md`](../STYLES.md)

## Context

Opened over the controls card, the search list and the Layers menu wore the card's own slate-800 and read as one layer with it. In a dark interface a higher surface is a lighter one. The proposal was the table header's raised fill, but on raised the soft ink every menu's headings and descriptions wear reads about 4.0:1, under AA.

## Decision

- A new token, `menu`: in the dark theme the band's half step from the panel toward raised, in the light theme the floating fill, which is already lighter than its panel. `SURFACE_CHIP_CARD.menu` wears it, with the overlay shadow it had.
- The soft ink on it reads 4.71:1 dark and 8.91:1 light.
- The legend keeps the chips' fill: it opens beside the card, not over it, and the Layers menu that opens across it needs slate-800 under its outline for the 3:1 a boundary owes.

## Consequences

- Every menu reads one layer over what it opens on, in both themes.
