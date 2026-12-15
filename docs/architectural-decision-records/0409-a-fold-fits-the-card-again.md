# 0409. A fold fits the card again

- Status: Accepted; amends [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (a fold no longer leaves the card's size as it was)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: an opened Forecast section must grow the card, and a folded one shrink it, rather than scroll inside the height the card opened at
- Issues and PRs: PR #1048
- Cited in code as: record 0409
- Guide: [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `destinationCards.ts`

## Context

A marker's card opens with its sections folded but for the score and the forecast. A chevron's press redrew every card's markup and kept the body cap the card was fitted to when it opened. A card opened with Forecast folded was capped at that short height, so opening Forecast put the whole grid behind a scrollbar in a card a few rows tall. The grip could not help: a drag stops at the room on the card's side of its marker, and that room was the height the card already had.

## Decision

- After a fold, every card whose markup changed is fitted again as it was when it opened (`fold`, then `refit` in `destinationCards.ts`).
- The card whose chevron was pressed may move the map to stand whole, as opening does. The others fit where they stand, so one press moves the map once at most.
- A card the reader sized with the grip keeps that height, and its body scrolls under it.
- A press on anything else still moves nothing.

## Consequences

- An opened section shows in full where the map has room, and the map makes room where it does not, up to the cap every card opens under (three quarters of the map).
- A folded section gives its height back.
- A fold can now move the map, which it never did before. It moves it only for the card pressed, and only when that card no longer fits.
