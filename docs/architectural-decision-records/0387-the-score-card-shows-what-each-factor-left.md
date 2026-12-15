# 0387. The score card shows what each factor left, and says what the score does not read

- Status: Accepted; amends [0366](0366-the-card-explains-the-score-and-a-scoring-page-has-the-rule.md) (the factor lines, the total, and the info card's text); amended by the safety line leading the info card and the Scoring link as its footer, record [0394](0394-the-safety-line-leads-the-scoring-card.md); amended by one shared bar with a row per loss, record [0398](0398-the-score-card-draws-one-bar-and-a-row-per-loss.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: the factor lines read what each factor left with bars to match and no `Points lost` total; the info card says what the score does not read; `Analyzed:` and a section heading's name follow record 0383; the (i) stands a space from its name. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048, #1055, #1062
- Cited in code as: TJ, 2026-12-11; record 0387
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `destinationCard.ts`; [`frontend/src/utils/popup/CLAUDE.md`](../../frontend/src/utils/popup/CLAUDE.md), `popupChrome.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ScoreRule.tsx`; [`docs/USAGE.md`](../USAGE.md)

## Context

A marker card's score section drew one bar per factor as long as the points it took, in the colour of the score it left. Fay Peak at 82 drew a short green bar beside `-17` for temperature, so a bigger loss drew a longer bar in a colour that read as good. A `Points lost` line under the factors repeated 100 less the badge.

The Scoring page listed what the score cannot see: snow on the ground, avalanche danger, trail conditions, closures and fires. Nothing a reader meets beside a score said so, and the score reads highest on the first clear, calm day after a storm, often the day avalanche danger peaks.

The card's last line, `Analyzed: Dec 11, 2026, 7:26 PM`, was one italic line in one ink, and a section heading such as `Forecast: NOAA GFS` set both words in the ink. Record 0383 says a key is semibold in the ink and its value regular in the quieter ink.

## Decision

- Each factor line prints what the factor left of 100: `100`, `99`, `83`. Its bar is as long as that number, in that score's colour, so a factor that cost nothing draws a full bar. A factor with no answer still reads `N/A` and draws no bar. No total stands under the lines: a reader subtracts each from 100.
- The info card an (i) opens adds one line before its link: "The score reads the weather alone, not avalanche danger, snow on the ground or trail conditions." The Scoring page keeps its full list. `avalanche danger` leaves the line once #1062 brings it into the score, and `snow on the ground` once #1055's activity scores read it.
- Every card's time line is a key and its value: the source's name semibold in the ink, the time regular in the fine ink, small and upright. A section heading's name after the colon takes the label's ink.
- The (i) beside the score's name stands one space from it in the Metrics table, the legend and the marker card.

Claude chose: the number beside a bar is 100 less the loss, which holds the badge's arithmetic for a reader who subtracts; the time line keeps the fine ink it was measured at for AA rather than the label's; the (i) closes the gap by dropping its row's gap, or pulling its box back over it on the card, so its 24px target stays.

## Consequences

- A long bar means a good factor everywhere on the card.
- Closures and fires stay out of the score: they decide whether a reader can go, which the Closure and Wildfire columns answer.
