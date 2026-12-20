# 0361. The Bluebird score is points lost from 100, over the best stretch of daylight as long as the trip

- Status: Accepted; supersedes 0359 in part (the formula, the name and the colours; where the score shows stands); amended by 0484 (its colour at 0 and its badge ink)
- Date: 2026-12-09
- Decider: the maintainer (TJ), 2026-12-09, in review of PR #1048: the name `Bluebird score`; a score a reader can add up from its card; 70 points at a factor's serious mark and all 100 at its dangerous one ("100 at extremes"), after asking why -80°F scored 30; the temperature curve; a trip length of 4, 8, 12 or 16 hours carried in the link; no purple on the ramp. The curve points between the marks, the rounding and the tie rule were Claude's proposal on the plan page the maintainer signed off
- Issues and PRs: #825, PR #1048, #1055 (presets by activity, which will key the curve table)
- Cited in code as: record 0361
- Guide: [`frontend/src/utils/score/CLAUDE.md`](../../frontend/src/utils/score/CLAUDE.md); [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useRankingKnobs.ts`, `usePresentedReport.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `colors.ts`, `urlParams.ts`; [`docs/BLUEBIRD_SCORE.md`](../BLUEBIRD_SCORE.md); the root guide, Rules for every change (the product's name)

## Context

Record 0359 scored an hour as 100 times a weighted geometric mean of five factors, each floored at 0.05, and a window as three parts its best four daylight hours and one part the mean of every daylight hour. A marker's card drew a bar for each factor.

The maintainer could not get from a card's five bars to its score (2026-12-09). A product of powers cannot be added up by eye, and the window's blend meant the bars described hours the best stretch never held. Three more things came out of the same review:

- A reading far past a curve's last point cost no more than the point itself, so -80°F scored what -10°F did.
- The ramp was the AQI's bands reversed, so a 52 was red.
- `Score` named nothing. The app is asked one question, where is it a bluebird day, and the score is its answer.

## Decision

**The name.** `Bluebird score`, wherever the score is named. It is the second phrase allowed to say "Bluebird" without "Forecast", beside the idiom "Bluebird day". `SCORE_NOUN` in `metrics.ts` is its one spelling.

**An hour's score** is 100 minus the points its five factors take, never below 0. Each curve is piecewise linear through its points and flat outside them.

| Factor | Reads | Points (reading, points lost) |
|---|---|---|
| Wind | mph at the destination's elevation | (10, 0) (20, 21) (30, 49) (40, 70) (50, 100) |
| Precipitation | in/hr | (0, 0) (0.01, 21) (0.05, 49) (0.1, 70) (0.3, 100) |
| AQI | US AQI | (50, 0) (100, 28) (150, 56) (200, 70) (300, 100) |
| Temperature | °F at the destination's elevation | (-20, 100) (-10, 70) (0, 50) (10, 30) (20, 15) (32, 5) (40, 0) (75, 0) (85, 15) (95, 45) (100, 70) (105, 100) |
| Visibility | cloud base and top against the destination's elevation | no cloud column, or above the top: 0. Base D feet overhead: 35 x (1 - min(1, D / 5000)). Inside the cloud: 70, and never more |

70 is where a problem turns serious and 100 where it turns dangerous. Up to 70 the wind, precipitation and AQI curves are record 0359's restated as points lost (its factor of 0.7 is 21 points of the 70, 0.3 is 49). Cloud stops at 70 so a calm hour in cloud still outranks a storm in it.

**A destination's score** is the average of the hours in its best stretch of daylight, rounded to a whole number. The stretch is as long as the trip, 8 hours unless the reader picks 4, 12 or 16, inside one of the destination's own solar days. Where no day in the window holds that many daylight hours, the stretch is the longest run there is, so a short day is scored whole and two hours left of a day at the window's edge cannot outrank a full one. The mean of every daylight hour is gone from the score: a card can only show the arithmetic of the hours its number was made from.

**The trip length** is a presentation knob beside the sort and the cap (`useRankingKnobs`). It re-scores the held field, fetches nothing and raises no cue. A link carries it as `trip`, left out at 8, so a shared score ranking opens as its sender saw it.

**What cannot be read costs nothing.** A null factor takes no points and its card line reads `N/A`. An hour none of the five answered has no score.

**The card's arithmetic.** Where an hour's losses pass 100, each factor keeps its proportion of the 100 there is. Over the stretch, each factor's points are rounded down and the points still owed go out by largest remainder, so the lines add up to exactly 100 minus the score.

**Ties.** Rows rank by the stretch's average before rounding, then by what the stretch would have lost before the floor at 0, least first. A field of zeros still ranks.

**Colours.** `SCORE_SCALE` anchors maroon at 0, red at 20, orange at 40, yellow at 60 and green from 85, in the verdict ramp's own hues without its purple. One ramp in both themes. A badge's number is black or white, whichever reads better (`scoreBadgeInk`).

## Evidence

- The sixteen worked examples in `docs/BLUEBIRD_SCORE.md` are run through `scoreRow` by `scoreDoc.test.ts`, which also holds the page's curve tables to `LOSS_CURVES`.
- `windowScore.test.ts` runs 200 seeded rows at each of the four trip lengths and requires every card's lines to sum to 100 minus its score.
- Badge contrast, measured 2026-12-09 with WCAG 2's formula over every whole score: the better of black and white is 4.65:1 at its worst, on the red of a 15. `colors.test.ts` holds it score by score.
- Day length on the June solstice is 15 h 59 m at Seattle and 16 h 12 m at 49°N (NOAA's equations, computed 2026-12-09), which is why the trip menu stops at 16.
- The plan page's ramp used red-600 and red-900 where this one uses the verdict ramp's red-500 and red-800. The verdict hues were kept so a red in the score column is the red of the wind column beside it; the worst badge contrast is within 0.04 of the plan's either way.

## Alternatives rejected

- Keeping the geometric mean and explaining it better: no card can show a product a reader adds up.
- A flat ceiling of 70 for every factor: -80°F then scores 30 (the maintainer, 2026-12-09).
- Trip lengths of 20 and 24 hours: they would add at most one hour of daylight in Washington.
- Scoring the remnant of a day as a stretch of its own: two fine evening hours would outrank eight breezy ones the next day.
- The AQI's bands for the ramp: red at 50 and yellow at 80 put half of every field in red.

## Open

Presets by activity (#1055) would swap `LOSS_CURVES` whole, which is why the four curves are one table keyed by factor. Nothing else is built for it.
