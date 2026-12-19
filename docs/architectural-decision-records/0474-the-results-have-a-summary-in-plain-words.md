# 0474. The results have a summary in plain words, in the table's place

- Status: Accepted; amends [0223](0223-finger-controls-draw-32.md) (the results bar's buttons are 36px wide on a finger, where they were 44) and [0464](0464-no-chart-without-a-line.md) (a saved Summary is held to the table only while there is no report); amended by [0480](0480-a-summary-card-leads-with-the-ranked-number.md) (what a card holds and how many there are)
- Date: 2026-12-18
- Decider: the maintainer (TJ), who picked the layout, the five picks and the sentences from the mockups for #956
- Issues and PRs: #956, PR #1114
- Cited in code as: #956, record 0474
- Guide: [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `resultsSummary.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide, `ResultsSummary.tsx`; [`STYLES.md`](../STYLES.md); [`USAGE.md`](../USAGE.md), Viewing the results

## Context

The table and the chart show every number and leave the reader to work out what they say. Someone picking a day and a summit wants an answer in a sentence: how the forecast looks, which day is best, where to go, and what is wrong with it.

## Decision

- **A fourth view, Summary, beside Table, Chart and Both.** A paragraph stands over the top five rows, side by side at a desk and stacked on a phone. Each pick has its badge, its name, its best window, its strip of hours and one sentence of weather.
- **Under that stand the marker card's own sections**: where the score's points went, and the forecast folded. The maintainer picked it over the score's bar alone, with or without one line for a danger, from a third round of mockups. It is the marker card's own sections (`pickSections`), drawn by the same components (`ScoreBreakdown`, `MapCardSection`), so the two cannot come to say a place differently. The forecast folds on every card at once, so the five can be read across.
- **The score's section has no heading and does not fold.** With its heading it took 160px of each card, over a third of the 448 the view opens in, to name a score the badge over it already shows: "Most of this default space is consumed by the bluebird score subtractors" (the maintainer, 2026-12-18). Shown five layouts on the real app, from 160px down to 46, the maintainer chose to "start by just dropping the bluebird score folder and leaving the score breakdown as is". A screen reader still hears it named.
- **Each warning is a label on the end of the sentence**, such as `Wildfire 3.2 mi NW`, `Closure` and `Avalanche` with its level on its triangle, and a press opens it as the marker's card says it, in the one menu at a desk and a sheet on a phone. The first cut stacked the marker card's amber sections over the score, where one card's three pushed four others down. From a fourth round of mockups (the header in amber, a triangle alone, labels, or the sections) the maintainer picked labels, with "space is precious and they reserve multiple lines when, most of the time, there won't be any", so a card with no warning says nothing. One label for several, `Area closure +1`, hid a Considerable avalanche danger behind the count, and the maintainer asked to "display everything at once and not have the information be lossy". A fire's distance stays off its label beside another warning, so the three there can be take two lines. Only what the app marks as a warning has a label: avalanche danger below Considerable stays on the marker's card and in the table.
- **The dangers are the table's checks**, wildfire, area closure and avalanche danger, which run on every analysis. A marker's card asks the layers that are on instead. A destination with a danger keeps its place: the maintainer was offered leaving some out and chose none.
- **Each part of a card stands level with its neighbours'.** Side by side the cards share their rows, each as tall as the card that needs most of it: "I don't like how the sections of the cards don't line up" (the maintainer, 2026-12-18), where one card's sentence took two lines or its score lost points to four things and not three.
- **An arrow either side turns to the next five**, and the last set is always a full one. The set leaving slides out as the next slides in, over 200ms (the maintainer: "The left/right shift needs a fast animation"). **An × takes a destination out of the report**, the same removal as the table's (the maintainer, 2026-12-18: "maybe an `[x]` button on the top right to dismiss one for the current analysis?").
- **The cards stand on a recessed ground**, ruled off from the paragraph, after the maintainer asked for "some sort of visual separator between the summary sentence(s) and the info cards".
- **It is a reading of the rows on screen.** It takes the displayed rows in ranking order and each row's own best window, fetches nothing, and follows every sort, bound and removal.
- **It reads as a person would say it.** The sentences name dates and not bare weekdays, say "most destinations" and not "11 of 12", and say outright when the forecast looks good or poor for every destination. Good is a best stretch of 85 or more on every day for every row, and poor is a top score under 40.
- **A problem more than half the destinations share is named with its range**, the costliest two at most, and the sentence before it leaves that problem out. A problem is a factor that takes 21 points or more on average over the best window, the first mark on the wind and precipitation curves.
- **The maintainer approved every sentence and word.** They live in `resultsSummary.ts` alone.
- **A report ranked by a metric is about that metric**, and one ranked by the lowest score is about the score: who is first and at what, the average, and who is at the other end. It first said the first of the three alone, which read as if something had been dropped: "couldn't we just expand on the temperature info?" (the maintainer, 2026-12-19). The best day and the shared problems stay with the highest score, which reads several metrics. The average and the far end are over every row the ranking orders, so they hold where the results cap cuts the table, and there is no average where a value is printed as a bound (`≥30,000 ft`).
- **The paragraph counts its destinations.** One is named and compared with nothing, "Mount Hood scores 45" and not "scores highest", two are `both` and more are `all`, and where every one is level none is the highest: "\"..for all destinations\"? There's only 1 destination being ranked?" (the maintainer, 2026-12-19). A metric is said to be `at` a destination, so no name takes a possessive, `Three Fingers's`. It is about the whole ranked field, not the rows the results cap left.
- **A best window that is over is told in the past**, while the rest of the forecast is still ahead, and the current hour as it is rather than as it `should be`.
- **It stands in the table's pane** and under its grip (`panesOf`), at a height of its own, as every view has (record [0465](0465-each-desk-view-has-its-own-height.md)). At a desk it opens as tall as Both, 448px, because the cards need it.
- **On a phone it rests at the full stop**, just under the chips, as Chart and Both do (record [0467](0467-a-phones-chart-and-both-rise-to-the-chips.md)). At the table's rest it showed the paragraph and little else: "We should probably default to fullscreen for summary like we do both, otherwise nothing is readable" (the maintainer, 2026-12-18, on the preview).
- **The button is grey until there is a report.** One hour has a summary, though it has no line to chart.
- **The results bar's buttons are 36px wide on a finger.**
- **The view's code is fetched when it is first shown**, as the chart's is.
- **The table stays drawn behind it**, skipped by the browser (`content-visibility: hidden`) and brought up to date in renders React can interrupt, as a shut pane's body is kept (record [0216](0216-desk-moves-paint-less.md)).
- **Both is called Split**, since with four views "Both" no longer says which two (the maintainer, 2026-12-18). Only the word changed: a saved view and a link keep `both`.

## Evidence

Measured 2026-12-18 on the live app at 360px wide with touch, where the bar has 336px of content. A fourth button 44px wide put the switch at 181px beside a 181px group of buttons, and the row wrapped from 34px tall to 72. At 36px wide the two are 149px each and keep one line. Each button still presses 44px tall.

The cards' heights, laid out in the mockup on 2026-12-18 against the 448px they open in: 332 to 498px at a window 1780px wide, 332 to 519 at 1440 and 416 to 571 at 1024, by the weather and whether a warning is open. Past 448 the pane scrolls.

The first screen downloaded 698,192 bytes on a branch without this change and 702,438 with the view in the main bundle, over the 700,000 `lighthouserc.js` allows (CI, 2026-12-18).

Going back to a table of 182 rows, on the preview in headless Chromium at 1440px, 2026-12-18: building it at the press held the page for 220 to 270 ms, where Chart to Table, whose table is kept, held it for 65. Showing a kept table again took 97 to 149 ms of layout from `display: none` and 3 to 9 from `content-visibility: hidden`.

## Alternatives rejected

- **Factor scores in words**, "loses 12 points to wind". It explains the score, which the card already does, and not the weather.
- **A line saying which day to skip.** The maintainer saw no need for one.
- **The table's height.** The first cut shared it, so a press between the two moved nothing, and a phone showed a paragraph and no destination.
- **A button that hides on a phone.** The phone is where a sentence is worth the most over a table.

## Consequences

`resultsSummary.test.ts` holds each sentence to the weather that earns it, through the real score. `styles.test.ts` does the bar's sum, and `summary.spec.ts` checks the line, a phone's height and a press on a name in the browser at both widths. A fifth view would not fit the bar of a 360px phone.
