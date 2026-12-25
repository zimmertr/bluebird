# 0492. Each metric keeps its own Lowest or Highest, and opens on the end a reader looks for

- Status: Accepted; amends [0440](0440-the-score-has-its-own-direction.md) (the metrics no longer share one direction, and three of them open on Highest)
- Date: 2026-12-22
- Decider: the maintainer (TJ), in an in-app lab on 2026-12-22: option B of #1124 and the end each of the eight metrics opens on. Option C, the control on each row, was tried in four forms and not chosen
- Issues and PRs: #1124, PR #1149
- Cited in code as: #1124, record 0492
- Guide: [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `metrics.ts`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useRankingKnobs.ts`; [`docs/USAGE.md`](../USAGE.md), Metrics; [`docs/API.md`](../API.md), The Bluebird score

## Context

Record 0440 gave the Bluebird score a direction of its own and left the eight metrics sharing one, which opened on Lowest. Cloud deck therefore opened with the lowest cloud first, its worst end. And a reader who turned Cloud deck to Highest for the clearest summits, then picked Wind, got the windiest places first: the buttons held still and the meaning flipped (#1124).

## Decision

- **Each metric family keeps a direction of its own**, held for the session (`familyDesc` in `useRankingKnobs.ts`). Turning one over changes no other, and it comes back as the reader left it, under another of its aggregates too.
- **Each opens on the end below** (`DEFAULT_FAMILY_DESC` in `metrics.ts`):

| Ranking | Opens on | Listed first |
|---|---|---|
| Bluebird score | Highest | Best score |
| Cloud deck | Highest | Highest deck, the clearest window |
| Temperature | Highest | Warmest |
| Freezing level | Highest | Highest freezing level |
| AQI | Lowest | Cleanest air |
| Precipitation | Lowest | Driest |
| Wind | Lowest | Calmest |
| Snowfall | Lowest | Least new snow |
| Snow depth | Lowest | Least snow |

- **The one pair of `Lowest` and `Highest` buttons stays where it is.** It shows the direction of the ranking in force, so it may change when the reader picks another ranking.
- **A link means what it did.** `desc=1` is highest first and no `desc` is lowest first, for the metric the link ranks by. A link that names a metric with no `desc` opens on Lowest even where that metric now opens on Highest, and a new link for Cloud deck on its default writes `desc=1`. `rank=score-lowest` and `rank=score&desc=1` read as before.
- **The API is untouched.** `sort_desc` still defaults to `false`.
- **Nothing is fetched**, and rows with no value still sort last both ways.

## Evidence

Read in Chrome on 2026-12-23 over a made-up report of eight peaks: each of the eight metrics opened on the end in the table, the results heading and the folded Metrics heading read `Highest Min Cloud deck`, and the link carried `sort=cloud_deck_min_ft&desc=1&rank=metric`.

## Alternatives rejected

- **One direction through every switch**: from the score to Precipitation it lists the wettest places first.
- **The control on each metric's row**: the row already holds a label, a dropdown and two boxes. Four forms were tried in the lab and none chosen.
- **`Best` and `Worst` for the words**: temperature, the freezing level, snowfall and snow depth have no best end for every reader.

## Consequences

`useRankingKnobs.test.tsx` holds all eight opening ends, the independence of each family and what a link restores. `urlParams.test.ts` holds what a link writes and reads, and `frontend/e2e/score.spec.ts` walks the score, AQI and Cloud deck in the browser.

Readers used to Cloud deck, Temperature and Freezing level opening on Lowest see their order turned over. The Summary's lead and the chart's dashed line at the extreme hour read the direction in force, so they follow.
