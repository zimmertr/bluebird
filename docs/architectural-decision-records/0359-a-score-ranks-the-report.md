# 0359. One score ranks a report by default, beside every metric

- Status: Superseded in part by [0361](0361-the-bluebird-score-as-points-lost.md) (the formula, the name `Score` and the colours) and by [0370](0370-the-forecast-grid-paints-the-score.md) (the grid paints the score); where the score shows stands; amended by the score keeping a direction of its own, record [0440](0440-the-score-has-its-own-direction.md)
- Date: 2026-12-08
- Decider: the maintainer (TJ), 2026-12-08: one score and no named lenses, called `Score`, listed first in the Metrics table and the ranking a new visit opens on, a column in the results, a breakdown on the marker's card, the sky's part called `Visibility`, the colours "Green to Maroon", and the criteria "fine to start with". The curves, the weights and the best-four-hours rule were Claude's proposal in PR #965, shown to the maintainer in that PR and in PR #1048's mockups
- Issues and PRs: #825, PR #965 (where the score was first built, with five lenses), PR #1048
- Cited in code as: record 0359
- Guide: [`frontend/src/utils/score/CLAUDE.md`](../../frontend/src/utils/score/CLAUDE.md); [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useRankingKnobs.ts`, `usePresentedReport.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MetricsTable.tsx`; [`docs/DATA.md`](../DATA.md), The score; [`docs/USAGE.md`](../USAGE.md), Metrics

## Context

A report ranked on one metric at a time. That answers "where is it least windy" and leaves the question the app is named for, "where is it a bluebird day", to the reader, who had to sort by wind, then by precipitation, then read the cloud deck against each summit's height.

PR #965 built a score with five named lenses (`Bluebird`, `Calm summit`, `Clean air`, `Fresh snow`, `Warmest`) and removed ranking on a metric. The maintainer judged the score "a cool/useful addition that speaks to the heart/goals/motives of Bluebird", and the rest a loss: no ranking on a metric was confusing, and the lens names were "subjective and vague qualifiers" (2026-12-08). So the score comes to `main` as one more thing to rank on, and every metric stays.

## Decision

**What it is.** A whole number from 0 to 100 for each destination over the window, computed in the browser from the hours an analysis already fetched. Nothing new is asked of any provider except the cloud layer's top (record 0357), which rides the cloud request every analysis already makes.

**An hour's score** is 100 times the weighted geometric mean of five factors, each between 0 and 1 and each floored at 0.05. Geometric, so one bad factor sinks the hour: a calm, dry hour inside the cloud is a bad hour. The floor keeps a ruined hour above zero, so ruined hours still rank among themselves. A factor the forecast did not answer drops out and the rest are reweighed.

| Factor | Card label | Weight | Reads | Curve (piecewise linear) |
|---|---|---|---|---|
| Sky | Visibility | 0.40 | cloud deck base and top against the destination's elevation | dry column, or summit above the layer's top: 1. Deck above the summit: 0.5 at the summit to 1 at 5,000 ft over it. Summit between base and top: 0. No elevation: 0.5 under any deck |
| Wind | Wind | 0.20 | wind at the destination's elevation, mph | 10: 1, 20: 0.7, 30: 0.3, 40: 0 |
| Dry | Precipitation | 0.20 | precipitation in the hour, inches | 0: 1, 0.01: 0.7, 0.05: 0.3, 0.1: 0 |
| Comfort | Temperature | 0.10 | temperature at the destination's elevation, °F | -10: 0, 10: 0.4, 25: 0.75, 40 to 70: 1, 85: 0.6 |
| Air | AQI | 0.10 | US AQI | 50: 1, 100: 0.6, 150: 0.2, 200: 0 |

**The window's score** is 0.75 times the best four consecutive daylight hours of any one day plus 0.25 times the mean of every daylight hour. A day out is one stretch of hours, so the best stretch carries the weight; the mean keeps a place with one good morning in a wet week under a place that is good all week. Daylight is computed in the browser from NOAA's solar position equations (`daylight.ts`). A window with no daylight hour, a night sample, is scored on every hour.

**Where it shows.**

- **Metrics table.** `Score` is the first row, a radio like every metric's. A new visit opens ranked on it. Picking a metric's radio or a direction lets go of the score; the score has no direction and no bounds.
- **Results.** A `Score` column after the name, on whenever any row has a score. The heading reads `Highest Score (N)`. The cell is tinted with the score's colour under the table's own ink, since the colour as text read 4.46:1 on its tint.
- **Map.** Under the score the markers wear the score's colour, hour by hour while the player runs, and the legend is titled `Score`. The forecast grid paints nothing, because a grid cell has no cloud deck to score, and its switch keeps its state for a metric ranking. No wind arrows are drawn.
- **Card.** A ranked marker's card carries a `Score` section over its forecast: the number on the heading, then a line for each factor with a bar and its number, blended the way the score is (three parts the best stretch, one part every daylight hour). The sky's line reads `Visibility`; the others wear their column's noun.
- **Link.** `rank=score` or `rank=metric`. A link written before the score that names `sort` or `desc` reads as a metric ranking, so it opens as it did. A link that names neither opens on the score.
- **While a run arrives.** A row that lands mid-run has no air quality and no cloud yet, so it is not scored until the run commits, and its Score cell is empty. Under a score ranking the arriving rows are held back and the report lands whole (`AnalyzeOptions.byScore`), the rule an air-quality or cloud-deck ranking already follows: a field ranked on numbers that have not landed would be ranked on numbers that then change.

**Colours.** The verdict ramp from maroon through green (`SCORE_SCALE`, thresholds 20, 35, 50, 65, 80), the ramp AQI and precipitation already wear with its good end at the top. The maintainer rejected a grey-to-blue ramp as the monochrome #965 had.

## Evidence

- The score reads fields the browser already holds: no request was added for it. The cloud top is record 0357's.
- The Score cell's contrast was measured by the browser suite's axe run on 2026-12-08: the scale's ink on its 20% tint read 4.46:1, under 4.5:1, which is why the cell keeps the table's ink.
- Scoring a held field once, measured in Node in the test container on 2026-12-08 (median of five): 200 rows over 96 hours 14.5 ms, 946 rows 57.9 ms, 1,500 rows 90.1 ms, and 1,500 rows over 384 hours 382 ms. It runs when a report commits and never per batch, which is the second reason arriving rows are not scored.
- `windowScore.test.ts`, `hourScore.test.ts`, `factors.test.ts` and `daylight.test.ts` pin the table above.

## Alternatives rejected

- Named lenses (#965): vague, and five formulas to explain (the maintainer, 2026-12-08).
- The score in place of ranking on a metric (#965): confusing, and it removed a question the app answered (the maintainer, 2026-12-08).
- An arithmetic mean of the factors: a summit in the cloud with no wind would score 60.
- Five part columns in the Columns menu: shown in the mockups as option C and not chosen; the card carries the parts.

## Open

The maintainer would like a reader to set the criteria themselves and has not said how (2026-12-08). Nothing here is built for it: the weights are one constant, `SCORE_WEIGHTS`, and the curves five more in `factors.ts`.
