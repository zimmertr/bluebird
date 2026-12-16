# 0368. Analyze wears the accent, and no glyph separates words

- Status: Accepted; supersedes the warm Analyze button in 0360 and the one separator in 0222; the bar across a PR preview parts its facts with `|` (TJ, 2026-12-16, PR #1085: "It looked better that way")
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 plan signed off on 2026-12-09 (feedback items 11 and 18): Analyze in the accent, the orange gone, no separator glyph on any screen, and the table of cases in task 9 of that plan. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048
- Cited in code as: PR 1048, task 9
- Guide: [`docs/STYLES.md`](../STYLES.md), The Analyze fill; [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `styles.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `metrics.ts`, `analyzeOverlay.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `AnalysisOverlay.tsx`, `ModelPicker.tsx`; [`docs/USAGE.md`](../USAGE.md)

## Context

Record 0360 gave the Analyze button a warm fill of its own, so the one press that spends a forecast looked different from every other primary button. Beside the sky accent on the segments, the chips and the selected days, the orange read as a second brand colour rather than as a signal.

Record 0222 made the middle dot the app's one separator. By December it joined words in the table's and the file's headings, the chips, the cards' facts, the legend, the progress line, the pacing waits and the model picker. A dot between two words says nothing about how they relate, and a row of them reads as template chrome.

## Decision

**Analyze wears the accent fill**, the same blue in both themes, under a white label, in the panel and on a phone's map. `BUTTON_ANALYZE` is `BUTTON_PRIMARY`. The tokens `act`, `act-hover` and `on-act` and the `ACT` role are gone. Selected segments stay solid blue, and nothing is tinted. The contrast numbers are the accent fill's, which `styles.test.ts` already pins: white on it is 4.56:1 in both themes.

**No glyph separates words.** Items stand apart by space, a quieter ink or a comma:

- A metric's label is one phrase: `Wind max (mph)`, in the file's headings and wherever the label is read whole. The table groups its headings (record 0367).
- The progress line sets its percentage at the card's other end: `Retrieving 40 forecasts` at the left, `55%` at the right.
- The waits take a comma: `Open-Meteo quota, resuming in 30s`, `Open-Meteo is unavailable, retrying in 30s`. The grid's legend reads `Waiting 45s`.
- The model picker has two columns, `Resolution` and `Range`, each right-aligned.
- The footer's links and the cards' facts stand apart by space, and a chip's count by its quieter ink.

The lint check `no-separator-glyph` fails a middle dot or a spaced bar in any string or JSX text under `src/`, tests aside.

### Claude's choices

- The Fire column's three ticking dots are a loading sign, not a separator, so `fireProximity.ts` is exempt from the check.
- The map's credit keeps its bars. MapLibre's attribution control puts one between sources, and `basemapCredit.ts` parts the basemap's three credits with the same bar so the line reads one way (record 0268). Dropping them would mean drawing the whole credit line ourselves, every link and the phone's compact form with it, so the check exempts that file.
- The preview banner reads `You are viewing a preview release of Bluebird Forecast, PR 123, commit 0123456`.
- The model picker's range column is 7ch wide and the resolution column takes what is left, so the widest first line still fits the panel.
- A screen reader hears the progress as `Retrieving 40 forecasts, 55%`, the comma standing in for the space the eye sees.

## Evidence

- `styles.test.ts`, the Analyze buttons: `BUTTON_ANALYZE` equals `BUTTON_PRIMARY`, both paint the accent with the on-fill label, and no `act` token is left in `index.css`.
- `frontend/tools/eslint/checks/data.js`, `no-separator-glyph`, with its fixture.

## Consequences

- The one press that spends a forecast no longer looks different from the welcome dialog's button. Its place in the panel, its badge and its word (`Analyze` or `Try again`) are what set it apart.
- A new string with a dot or a bar between words fails the linter.
- The map credit still carries bars.
