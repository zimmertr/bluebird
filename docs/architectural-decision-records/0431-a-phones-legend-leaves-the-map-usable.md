# 0431. A phone's legend leaves the map lit and usable

- Status: Accepted; amends [0136](0136-phone-menus-are-bottom-sheets.md) (the Legend sheet dims nothing). Amended by [0457](0457-every-phone-sheet-wears-one-head.md) (every sheet's title row stands on the head band, not the legend's alone)
- Date: 2026-12-15
- Decider: the maintainer (TJ): "I also agree with stopping dimming behind legend"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0431
- Guide: [`docs/USAGE.md`](../USAGE.md), The map's legend; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapLegend.tsx`, `BottomSheet.tsx`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useDialog.ts`

## Context

A legend is read against the markers it explains, and the sheet that held it dimmed them and took every press, so a reader memorised a band, shut the sheet and looked for its colour.

## Decision

- The Legend sheet dims nothing, and the map above it pans, zooms and opens cards.
- It shuts by Done, its grip, the Legend button, or Escape. A press on the map leaves it open, since that is what it is open for.
- It shuts when the reader turns to the search or the controls, which a lit map leaves in reach.
- Its title row stands on the head band a desk's legend card wears. Layers and the messages keep the plain top, the dim and the press outside that shuts them, because they are lists to choose from.
- A screen reader hears a panel that is not modal. The keyboard goes to it as it opens and Tab leaves it for the page.
- A card opened on the map keeps clear of it, as it does of the rows and the player.

## Consequences

- Legend and Layers open from one row and behave differently: one is read beside the map, the other covers it.
