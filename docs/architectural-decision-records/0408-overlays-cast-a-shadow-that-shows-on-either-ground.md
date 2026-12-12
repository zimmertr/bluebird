# 0408. Overlays cast a shadow that shows on either ground, and menus wear the quieter frame

- Status: Accepted; amends [0406](0406-a-menu-stands-a-step-lighter.md) (its shadow and outline), [0131](0131-type-scale-floor-and-elevation-scale.md) (the `overlay` step's value) and [0174](0174-desk-map-rows.md) (a menu's edge is no longer the legend card's)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 11, from the round five lab's export: the half-step fill kept, the deeper shadow, a 1px light top edge, the softer outline; and, asked the same day, the deeper shadow on every overlay rather than on menus alone
- Issues and PRs: PR #1048
- Cited in code as: record 0408
- Guide: [`docs/STYLES.md`](../STYLES.md)

## Context

Record 0406 asked for a lighter fill and a deeper shadow on a menu opened over another surface, and built only the fill. The shadow stayed Tailwind's `2xl`, one 50px blur at 25% black, which does not show on the dark controls card. The search list is the card's width, so without a visible shadow its lighter fill read as a pale patch of the card. The maintainer said the colour was not the problem; the way it was built was.

## Decision

- `ELEVATION.overlay` is a theme token, `shadow-overlay` from `--ui-shadow-overlay`: in dark a 40px blur at 60% black over a 12px one at 35%, in light the same two in slate at 28% and 12%. Every overlay takes it, menus, marker cards, sheets and the tutorial's card alike, because the old value vanished on a dark ground for all of them. The scale keeps three steps.
- A menu (`SURFACE_CHIP_CARD.menu`) wears the quieter `frame` outline and a 1px light line inside its top (`inset-shadow-menu`, `--ui-menu-highlight`). The legend card keeps the structural edge.
- The frame reads 1.93:1 dark and 2.51:1 light on the card a menu opens across, under the 3:1 WCAG 1.4.11 asks of a component's boundary. A menu's rows are named by their words, and the depth now parts it from what is under it, so the maintainer took the quieter look.

## Consequences

- A menu, a marker card or a sheet visibly stands over what it opens on, in both themes.
