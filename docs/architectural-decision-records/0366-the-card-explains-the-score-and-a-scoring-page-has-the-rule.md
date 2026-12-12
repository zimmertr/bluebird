# 0366. The card shows the score's arithmetic, an info button explains it, and a Scoring page has the rule

- Status: Accepted; amended by the card reads at a map menu's size, record [0379](0379-the-reading-size-is-for-reading-surfaces.md); amended by the info card wearing the marker card's head and the Metrics (i) beside the name at a desk, record [0386](0386-the-score-card-wears-the-marker-cards-head.md); amended by the factor lines reading what each factor left with no total, and the info card saying what the score does not read, record [0387](0387-the-score-card-shows-what-each-factor-left.md); amended by the score row's (i) laid out in the label line, record [0410](0410-the-score-row-sits-like-every-metric-row.md); amended by the phone's (i) standing beside the name, record [0414](0414-the-phones-score-i-stands-beside-the-name.md)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 review on 2026-12-09: the score as a badge, the best window named with a strip of the hours, losses that add up to the badge, `Analyzed` as the card's footer, a facts row with no dots, an info button in place of a link to GitHub ("Users don't care about GitHub"), a popup in his own words, and a Scoring page beside Tutorial, Privacy and Terms; on 2026-12-10, detailed diagrams on the Scoring page, the hour's diagram one the reader can change, a × on the popup, and the (i) in the Metrics section and the map legend as well as on the card, in the Metrics section over the score's row rather than by the section's name, which did not tie it to the score. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048
- Cited in code as: record 0366
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `destinationCard.ts`; [`frontend/src/utils/popup/CLAUDE.md`](../../frontend/src/utils/popup/CLAUDE.md), `popupChrome.ts`; [`frontend/src/utils/score/CLAUDE.md`](../../frontend/src/utils/score/CLAUDE.md), `bestWindow.ts`, `scoreMarks.ts`, `scoreExamples.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ScoreRule.tsx`, `ScoreInfo.tsx`, `ScoringPage.tsx`, `ScoreDiagrams.tsx`, `ScoreTryOut.tsx`, `MetricsTable.tsx`, `MapLegend.tsx`, `PanelFooter.tsx`, `MapStage.tsx`; [`backend/CLAUDE.md`](../../backend/CLAUDE.md), `app/main.py`; [`docs/USAGE.md`](../USAGE.md)

## Context

On PR #1048 a marker's card said `Score` and the number as text, then five bars TJ could not add up to it (his image 19), and `Analyzed` sat inside the Forecast section, so folding the forecast took it away. The card linked to the score's rule on GitHub, which a reader of the app does not want.

## Decision

**The score section shows its arithmetic.** Its heading is `Bluebird score` with an (i) button beside the name. Its body opens on the score as a badge in its own colour beside `Best window` and the stretch's day and hours (`Sat, Dec 12, 8 AM to 4 PM`). Under that, a strip has a bar for every daylight hour in the window, grouped by day, each as tall as its score and in its colour, with the best stretch underlined. Then come the five factors, each a bar and the points it took, and a ruled `Points lost` line with the total. 100 minus the total is the badge. A factor with no answer reads `N/A`.

**`Analyzed` is the card's footer**, under both sections, so it stays when either is folded. **The facts row has no dots**: the type, the height and the slope stand apart on space alone.

**The info button opens a popup**, not a tooltip, so a phone has it too: the one menu's card at a desk, a bottom sheet headed `Bluebird score` on a phone. It holds TJ's paragraph, the line `A serious problem takes 70 points from an hour. A dangerous one takes all 100.`, a table of where each factor turns `Fine`, `Serious` and `Dangerous`, and the sentence `More on the Scoring page.`, whose last words are the link (the maintainer, 2026-12-11). At a desk the card has its own × beside the score's name.

**The (i) is in three places**: beside the score's name on a marker's card, over the Metrics section's score row, in the space the Min and Max headings leave at their left, and beside `Bluebird score` on the map legend's key while the score ranks. A reader meets the score in the panel and on the legend before any card. The results column's heading and the results title carry none.

**The Scoring page**, at `/scoring`, has the rule at full length, with a diagram for each part: an hour to try, whose 100 points and what each factor took follow a sky the reader picks and a slider for each other reading, each curve drawn over its readings with its points as a table, the five skies over a summit and what each costs, a day's hourly scores with the best stretch bracketed, the score's colours, daylight, the trip length, what a factor with no answer costs, worked examples, and what the score does not know. It is built the way Privacy and Terms are, a Vite entry of its own served by a GET and HEAD route, and the footer reads `Tutorial` `Scoring` `Privacy` `Terms`, apart on space alone.

**One source.** The popup and the page draw one component, `ScoreRule`, and every number on either is read from the scoring code: the table from the loss curves (`scoreMarks`), the curves themselves, and the examples scored by the same functions the app ranks with (`scoreExamples`), which `scoreDoc.test.ts` holds to `docs/BLUEBIRD_SCORE.md`.

### Claude's choices

- The strip is hidden from a screen reader, which hears the best window named in words above it.
- The badge's number is 16px bold, a step over the card's title, so it is the first thing the section says.
- The popup and the footer open the Scoring page in a new tab, as Privacy and Terms always have, so reading it never costs the reader their report.
- The popup at a desk heads itself with the score's name, as the phone's sheet does, and closes on its ×, Escape or a press outside. On a phone the sheet closes the way every sheet does.
- `Bluebird score` fills the Metrics score row's label cell (about 10px spare where the (i) needs about 18px), so the (i) stands in the empty cell over it, its glyph over the radio. TJ chose that over moving Trip length to a row of its own or shortening the row to `Score`, on 2026-12-10, after an (i) beside the section's name `Metrics` read as unrelated to the score.
- Each loss curve is drawn in the colour of the score its cost would leave, and the serious and dangerous marks are labelled where they fall.
- The page's text is drafted from `docs/BLUEBIRD_SCORE.md`. TJ approves it in the PR body before it ships.

## Consequences

- A change to a curve changes the popup's table, the page's curves and the page's examples at once, and fails `scoreDoc.test.ts` until the doc follows.
- The card is taller by the badge row and the strip.
- `ScoreDiagrams.tsx` draws its own SVG, the one file under `components/` besides `icons.tsx` that does, and `style-own-glyphs` exempts it by name.
- The app links to GitHub for nothing about the score.
