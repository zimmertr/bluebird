# 0417. A map card's section says what it holds while folded

- Status: Accepted; amends [0416](0416-one-card-anatomy-for-the-controls-and-the-map.md) and [0411](0411-the-cards-section-headings-wear-the-marker-cards.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: the folded Bluebird score heading should say the score, as the controls card's folded headings say what they are set to, and the open Forecast heading should drop the model, with the colon added and removed to match. Asked about the layer sections, he chose to keep their reading in the heading either way, and to show the score as a plain number. He noted that one card interface should have carried this over on its own. Later the same day he reversed the forecast half: the model stays on the Forecast heading open or folded, and only the score shows and hides with the fold
- Issues and PRs: PR #1048
- Cited in code as: record 0417
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `destinationCard.ts`

## Context

Record 0416 gave the controls card and the map's cards one style object, `CARD`, and one section heading, `CARD_SECTION`. It did not give them one heading rule. A section of the controls card reads `Forecast` while open and `Forecast: Current, NOAA GFS` while folded (`PanelSection`): the colon and what follows it say what a shut section is set to, and an open one shows that in its body. A map card's section said its name after a colon in both states, so an open forecast read `Forecast: NOAA GFS` over a grid, and a folded score read `Bluebird score` with nothing after it.

## Decision

- `cardSection` takes a `summary` beside its `name`. The summary follows the controls card's rule: after the layer and a colon while folded, gone with its colon while open. A `name` stands in both states.
- The score section's summary is the score as a plain number, in the summary ink: `Bluebird score: 15`.
- The forecast section keeps its model as its `name`, `Forecast: NOAA GFS`, open or folded, because the open grid does not say which model made it. Over an archive report it has none, so it reads `Forecast`.
- A layer section keeps its reading as its `name`, `Rain radar: Moderate precipitation`, open or folded, because that reading is the section's subject and no body repeats it.
- A comparison row's model line on the band shows only on a card with no forecast section, as before, so a card says the model exactly once.

## Consequences

- The score section reads as a section of the controls card does: its name while open, its name and the score while folded.
- The map card keeps one difference from the controls card: a heading's `name` (a layer's reading, the forecast's model) stands open too, where every controls section drops what follows its colon.
- The heading rule is still written twice, in `PanelSection` and in `cardSection`, until the single React card in issue #1067 replaces both.
