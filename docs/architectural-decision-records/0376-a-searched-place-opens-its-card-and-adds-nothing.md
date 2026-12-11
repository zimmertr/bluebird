# 0376. A searched place opens its card and adds nothing

- Status: Accepted; amends [0364](0364-search-on-the-map-finds-lists-and-prefers-the-view.md) (a place pick no longer adds the place)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: a place picked in the search bar flies there and opens its card, whose Add puts it in the analysis; a list picked in the same bar is still added whole
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapStage.tsx` and `MapView.tsx`; [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `features.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `destinationCard.ts` and `basemapPoi.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

With the search on the map at every width (record 0364), the bar is how a reader jumps anywhere in the world. A pick added the place as a destination at once, so a search for a town or a trailhead to look around added a destination the reader then had to remove.

## Decision

- **A place pick frames the place and opens its card on it**: a named place the card a click on its label opens, a pasted coordinate the card a click on bare map opens. Nothing is added until the card's **Add**, which flips to **Remove** as it does for a label.
- **A list pick still adds the list**, since a list means only its destinations.

### Claude's choices

- The card carries the place as the search found it, so **Add** registers its disambiguation line, its elevation and its OSM id as a pick used to (`placeSubject`).
- The card opens as the camera starts to fly and does not pan to fit, since the frame centres the place. Nothing is added, so no results sheet opens, and the camera pads for the map as it stands.
- A pick made before the map has loaded frames the place in the opening frame and opens no card.

## Evidence

- `destinationCard.test.ts` holds the subject a place opens and the place its **Add** registers; `basemapPoi.test.ts` holds a place read as a label and back; `MapStage.test.tsx` holds that a pick frames the place with its card and registers nothing.

## Consequences

- Forecasting a searched peak takes one more press, on the card's **Add**, which stands where the pick landed.
