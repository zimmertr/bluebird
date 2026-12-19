# 0480. A Summary card leads with the number that ranks it, over its hours, and every view opens at one height

- Status: Accepted; amended by [0482](0482-a-phone-shows-one-summary-card-at-a-time.md) (a narrow screen shows one card, where it stacked five); amends [0474](0474-the-results-have-a-summary-in-plain-words.md) (what a card holds, how many there are, where its warnings stand, and the metrics its sentence covers) and [0465](0465-each-desk-view-has-its-own-height.md) (Table and Chart open as tall as Split, where they were 157px shorter)
- Date: 2026-12-18
- Decider: the maintainer (TJ), over six rounds of a mockup on the real app with a switch for each choice
- Issues and PRs: #956, PR #1114
- Cited in code as: record 0480
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `ResultsSummary.tsx` and `PickStrip.tsx`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `resultsSummary.ts` and `pickBars.ts`; [`utils/analysis/`](../../frontend/src/utils/analysis/CLAUDE.md) guide, `hoursAhead.ts`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`USAGE.md`](../USAGE.md), Viewing the results

## Context

Each card held its marker card's score breakdown and forecast under a sentence. Ranked by wind, the breakdown stood under a wind number with nothing to say it was about the score: "there's no delination between the wind info and the bluebird score info". A heading for the metrics alone was "too inconsistent". The maintainer then asked what the view is for: "this summary doesn't need to show everything, right? It is a summary. The table shows everything and the chart illustrates it."

## Decision

- **A card is five things, top to bottom**, its warnings aside: the name, the ranked number, the hours it is about, that number hour by hour as bars, and the weather in words. The score's breakdown and the forecast are gone from it, and stay on the marker's card and in the table. The number and the bars follow whatever ranks the report, and the rest is the same in every ranking.
- **The name is 18px**, the paragraph's size, where it was the sentence's 14: "It is the primary identifer of the card". A card under 340px wide draws it at 16.
- **The name stands in a header every card has**, shaded, ruled off from the card, with the app's framed × in its corner: "I htink we should turn that section _into_ a proper header. That can be understood as a header both with and without a background color." A colour on some cards and bare ground on the rest read as a fault in the bare ones. A name with no warnings stands in the middle of the header, since the cards share its height.
- **The number stands on its own line**, 36px, in the score's colour or the metric's tint: "moving the metric out of the title and making it larger and centered on it's own line". A number of more than eight characters steps every card's down to 30px, so `≥30,000 ft` fits the narrowest.
- **`Best window` names the hours, small, over the day and the hours in bold.** Grey and unnamed, it was "a subtle grey when everything else on the cards is flashy", and bold and unnamed, "How is a user supposed to know this represents the best window?" Its hours are at full strength in the bars and underlined, and the rest are at 35%.
- **Its warnings stand on a line under the name**, where they were on the end of the sentence: "with our available room now, we should consider relocating the warnings again. Perhaps they could reserve line 2?" On the sentence each stood wherever its card's words ran out, so no two lined up. The cards share the line, so the parts under it stay level, and it takes no room while no card on show has a warning.
- **The name and its warnings stand on a colour**: "Before we were coloring the header for warnings and severity, we should do that again." Amber is the app's warning, and red is High or Extreme avalanche danger, when the danger scale advises against travel in avalanche terrain. The two steps and where red starts are Claude's, for review on the PR.
- **The bars fill what the other parts leave**, with the days named under them. The score's are daylight hours, as everywhere, and a metric's are every hour. They share one scale across the cards. Past a week a bar is a day.
- **The sentence covers every metric.** It was built from the five things the score reads, so the freezing level, the snow on the ground and new snow were never in it: "Why is the sentence not building from all metrics???" They have a sentence of their own after it. `Rain` and `snow` are told apart by the snowfall, where the first cut went by the temperature alone.
- **A report of one hour shows the twelve from it**, the hour lit, so its cards are like a window's: "I don't erally want summary to show different data based on current vs window." A list of every metric was tried in their place and turned down for that. The current hour is headed `Right now` and not `Best window`, because a better hour can be among the ones after it.
- **Those hours come in the request the hour does.** Open-Meteo prices any window up to 14 days as one, so twelve hours cost what one does. The run ranks on the hour alone, cut from the answer by the functions that already cut a shorter window from a longer one (record [0471](0471-a-shorter-window-is-cut-from-the-forecasts-in-hand.md)), and the row carries the rest (`ahead`). Hours already in hand are never bought again for the ones after them, so a Current report after today's draws what today's reached, which can be fewer than twelve. The hour stands alone where twelve would be answered by another endpoint or would reach past the last date Open-Meteo accepts.
- **As many cards as fit**, each 280px or wider, and 240 until the sentences wrapped too often and the parts stood too close ("maybe we should draw one less card on desktop too so we can wordwrap a little less and add more padding there also", the maintainer, 2026-12-19): "an ultrawide monitor should show many. Like 10. And a tiny monitor should show like 1-3". Where the results are too narrow for cards side by side there are five, stacked, as before.
- **Every view opens as tall as Split**, 448px, so a press on any of them moves nothing and the map holds still. Each still keeps a height of its own once a reader has sized it (record 0465), and a press to one that was sized still slides (record [0479](0479-a-results-view-is-there-at-the-press.md)).

## Evidence

Measured 2026-12-18, at 240px a card, on the built branch in headless Chromium, over 18 destinations with made-up weather. The results show 3 cards at a window 1024px wide, 5 at 1380 and 10 at 2560. In a 448px view every card fits without scrolling, for Current, 3, 7 and 10 days, and ranked by the score, wind, precipitation, the cloud deck, the freezing level and snow depth, with the bars 74 to 122px tall. On a window 800px tall, which gives the view 377px, it scrolls by 6px. Nothing ran past a card's edge, on a 360px phone either.

With the warnings' line, on real forecasts for 18 destinations the same day, the line is 20px and every card's parts stay level. Five cards at 1380px ran 1px past the 448 under a two-line paragraph and five lines of weather, so the bars' least height went from 80px to 72, and their row to 60 on 2026-12-19, when the note under the cards, where the air quality forecast ends, put a scrollbar on a week's report. Three warnings are 244px and fit one line on a card 252px wide or wider; on a narrower one they take two, and the cards then scroll by about 25px at their fullest.

A report of one hour asked each host once, for twelve hours.

## Alternatives rejected

- **The number in the title row**, beside the name: it left the card empty under it.
- **Wind, temperature, precipitation and air quality in a row under the sentence**: it repeated the sentence and left out the other metrics.
- **Table and Chart staying shorter than Split**: the map kept 157px more under them, and every press to or from Split or Summary moved it.

## Consequences

Table and Chart open over 157px more of the map than before. The tutorial's Results card through Pinned hours stand in the same 448px, where record 0267 gave them 440. A new visitor has no results panel until a report lands, so the first screen does not change.

A ranked metric covers every hour of the window, and its number stands over the best window's name all the same.

`pickBars.test.ts` holds the bars, `hoursAhead.test.ts` and `clientAnalyze.test.ts` the hours after one, and `summary.spec.ts` the card's layout in a browser at both widths. `panelMotion.spec.ts` reads the results' top through a press on every view.
