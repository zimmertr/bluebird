# 0372. The tour's demonstration is scored, and a card explains the score

- Status: Accepted; amends 0267 (the demonstration's ranking and its chart panels)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 plan signed off on 2026-12-09 (feedback item 1c): the demonstration scored by the app's own scoring with nothing fetched, the tour opening the card's sections and handing them back, thirteen cards with the Metrics card's new words and a Bluebird score card, the Chart card on the score's chart, the Markers card showing the score, and every card measured at a desk and on a phone. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048, #536, #850
- Cited in code as: PR 1048
- Guide: [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `src/tour/`

## Context

PR 1048 ranks every report by the Bluebird score until the reader picks a metric. The tutorial's demonstration was left unscored, so the score column, the score's marker colours and the card's score section dropped out while the tour ran and came back when it ended. The Metrics card still said to pick a metric to rank by, and nothing in the tour said what the score is.

## Decision

- **The demonstration is scored.** `demoReport` runs its made-up hours through `scoreRows`, the function every real report goes through, at the default trip length, and fetches nothing. It ranks the rows by the score, best first, so the marker card flies to the best one. The table, the markers and the card read the same columns before, during and after the tour.
- **Thirteen cards.** The Metrics card reads `Destinations rank by their Bluebird score unless you pick a metric. Set a lowest or highest value to hide destinations outside it.` A new card, `Bluebird score`, stands between Results and Chart and lights the score's heading in the demonstration's table: `Every destination starts at 100 and loses points for cloud, wind, precipitation, poor air and cold or heat during its best stretch of daylight. Select a marker to see where its points went.` Every other card's words are unchanged. A desk walks thirteen cards and a phone eleven.
- **The chart opens on the score.** The Results, Bluebird score, Chart and Markers cards draw the score's chart, and the Panels card and the two after it draw the score, the freezing level, snowfall and precipitation.
- **The card's sections.** A step about a section shows it open, Metrics included, and the reader's own open and shut sections come back when the step is left (record 0363 already held them apart, so this needed no change).
- **Every card fits.** The browser suite measures each card at a desk and on a phone: the whole card inside the screen and none of its text cut.

### Claude's choices

- The demonstration keeps the average temperature as the metric under the score, so its temperature columns still lead the metrics as they did.
- The Panels card's three added panels stay the three the maintainer named on 2026-11-04 (freezing level, snowfall in place of snow depth, precipitation), with the score where the temperature stood.
- The score card lights the score's heading rather than the whole column, since the column runs under the sheet's fold on a phone.
- The report hook passes the demonstration's rows as they arrive rather than scoring them again, so the cache of the reader's scored rows survives the tour.

## Evidence

- `demoReport.test.ts` holds the demonstration to the scores `scoreRows` gives and to the score's order. `tourSteps.test.ts` holds the thirteen cards and their words. `useTour.test.tsx` holds the score's chart panels and the table on the score card. `usePresentedReport.test.tsx` holds the demonstration's ranking and its header arrow. `tutorial.spec.ts` walks both widths and measures every card.

## Consequences

- A change to the score's rules changes the demonstration's order, and the marker card flies to whichever summit then scores best. No test names that summit.
