# 0358. A press on bare map stands a marker under the card it opens

- Status: Accepted
- Date: 2026-12-08
- Decider: the maintainer (TJ), 2026-12-08: "When you click on a point on the map, the popup to add the point as a destination should have the arrow point to a marker on the map using the default pre-analyze color"
- Issues and PRs: PR #1048
- Cited in code as: record 0358
- Guide: [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `spotMarkers.ts`, `destinationCards.ts`, `layerOrder.ts`

## Context

A press on ground that holds no destination opens a card for that point, with `Add to analysis` in its title row (#832). The card's tip pointed at bare map. Every other card on the map points at something drawn: a ranked marker, a pending dot, a label's icon. So the reader saw a card about a place with nothing marking the place, and after a pan could not tell where the tip had been aimed.

## Decision

- **The point the card describes wears a marker while the card is open.** `map/spotMarkers.ts` owns a source and two layers, the halo and the dot of `MARKER_PAINT` in `PENDING_COLOR`, the blue every destination wears before a run colours it. `destinationCards.ts` sets the marker when a spot card opens and clears it when the card closes.
- **Adding the point trades the marker for the pending dot.** `Add to analysis` registers the point, the pending layer draws its dot in the same colour at the same place, and the spot marker is cleared, so nothing moves under the card. `Remove from analysis` on a pinned card puts the spot marker back while the card stands.
- **Under the pending dots.** The two layers take the pending slot's first places in `layerOrder.ts`, so a real destination at the same point draws over it.

## Evidence

- `PENDING_COLOR` is `#3b82f6` in `map/mapStyles.ts`, the colour the maintainer asked for by description.
- Unit tests in `spotMarkers.test.ts`, `destinationCards.test.ts` and `features.test.ts` hold the marker to the card's life.

## Alternatives rejected

- A crosshair or a pin of its own design: a second mark for "a place not yet analyzed", where the app already has one.
- Leaving the marker after the card closes: a dot that is no destination, which the next run would not rank.
