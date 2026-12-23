# 0484. Every score number is black, on a scale whose floor is a deep red

- Status: Accepted; amends [0361](0361-the-bluebird-score-as-points-lost.md) (its colour at 0 and its badge ink)
- Date: 2026-12-20
- Decider: the maintainer (TJ), from a page of five options the same day
- Issues and PRs: #956, PR #1114
- Cited in code as: record 0484
- Guide: [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `colors.ts`; [`STYLES.md`](../STYLES.md), the score's scale; [`BLUEBIRD_SCORE.md`](../BLUEBIRD_SCORE.md), Colours

## Context

A score's badge took black or white, whichever read better on its colour, and the two tied at 15, in the middle of the reds. So a 16 wore black beside a 14 in white on two reds a reader could not tell apart. The maintainer, on the Summary's cards: "Why are Shuksan and Anderson scores using black and white text inside the score color? That is JANK", and "all numbers should be the same text color and show fine in all different marker colors".

## Decision

- **Every score badge sets its number in black** (`SCORE_INK`): the table's, the Summary's, a map card's and the score page's diagrams.
- **The scale's 0 is a deep red, `#e23b3b`** (`SCORE_FLOOR`), where the verdict ramp's maroon stood, blending to the 20's red as before. The rest of the scale does not move.

## Evidence

Measured 2026-12-20, black on the scale's colour: 4.92:1 at 0, its worst, and 5.58:1 at 20; on the maroon it was 2.53:1. White on the old scale read under 4.5:1 from about 16 up, 1.92:1 on the yellow at 60.

## Alternatives rejected

- **White on today's colours**, the maintainer's first pick: under the contrast rule on every orange, yellow and green.
- **White on darker shades**, the badges' alone or the whole scale's: both clear 4.5:1, but a yellow dark enough for white reads as a brown, and the maintainer found 50 to 70 "look terrible".
- **Black from red-700 (`#b91c1c`)**: 3.25:1 at 0, enough for the Summary's large number only.
- **The best ink per score**, which this replaces.

## Consequences

The darkest red is gone from the markers, the legend and the chart too, so a 0 and a 20 are closer in colour than they were. `colors.test.ts` holds black to 4.5:1 at every whole score and pins the floor.
