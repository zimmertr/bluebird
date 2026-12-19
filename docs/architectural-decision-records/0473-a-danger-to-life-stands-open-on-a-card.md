# 0473. A danger to life stands open on a card, over the score

- Status: Accepted; amends [0393](0393-a-ranked-cards-forecast-starts-folded.md) (a fire, a hotspot and avalanche danger from Considerable up open beside the score) and [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (a wildfire's and a hotspot's heading is its distance)
- Date: 2026-12-18
- Decider: the maintainer (TJ), on PR #1109, 2026-12-18
- Issues and PRs: #1062, PR #1109
- Cited in code as: record 0473
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `hazardSections.ts`, `pointReadout.ts`; `USAGE.md`

## Context

Once an analysis existed, every card opened on its score with each hazard folded to its heading. A wildfire beside the summit was one amber line over a score that took up the card, though the fire decides the trip and the score does not.

## Decision

- A section about something that could kill the reader opens on every card, after an analysis as before one (`PointSection.opens`): **Active wildfire**, **Fire activity**, and **Avalanche danger** from Considerable up.
- The reach is the one each section already has. A fire or a hotspot within 10 miles is the distance that marks the results table's Wildfire column, so a card and its row warn together.
- A wildfire's heading is its distance, `Active wildfire: 3.2 mi NW`, with the fire's name in the first row under it, `Name: Bolt Creek`. A destination inside the perimeter reads `0.0 mi`, where the card had left the distance out and said nothing of being inside. The maintainer chose it from three mockups. A satellite detection's heading follows it, `Fire activity: 3.2 mi NW`, where it read `Fire activity: Hotspot` over a `Distance` row.
- A closure still folds. It says where the reader may not go, and its heading names the order.
- Smoke, the radar, the snow and the forecast still fold, being weather.
- A fold the reader makes wins, and holds on every card until the page is reloaded.

## Evidence

Measured 2026-12-18 on the preview at `06d69438`: an open avalanche section is 96px. On a 1440 by 900 desk with the table open, and for one of two cards on a 390 by 844 phone, that puts the folded Forecast heading under the edge of the card's body, which scrolls. The score stayed in view in each.

## Alternatives rejected

- Every hazard folded. It keeps the score high on the card at the price of the fact that overrides it.
- The distance after the fire's name, which a long name cuts off, or held beside the link out, which widens the card.
- `Inside perimeter` for a destination inside the fire. `0.0 mi` reads as every other distance does.
- Every warning open, closures included.

## Consequences

- A card near a fire and in a dangerous avalanche zone at once opens on both, and its score can stand below the edge of the body.
