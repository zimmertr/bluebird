# 0447. A phone's map buttons are 40px, and its words 14px

- Status: Accepted; amends [0254](0254-map-buttons-are-the-chips-height.md) (32px is a desk's height), [0222](0222-one-card-one-close-one-type-ramp.md) (12px is a desk's chip and search type) and [0433](0433-a-phones-map-buttons-stand-over-analyze.md) (the column's buttons grow with them); amended by [0459](0459-a-phone-reads-a-step-larger.md) (a phone's reading text steps up to the map's 14px)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on a Pixel 10 Pro: "The mobile map interface feels a bit tiny on my Pixel 10 pro. The Analyze button feels right sized, but the rest of the buttons feel too small."
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0447
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; `PHONE_CHROME` and `SEARCH_TYPE` in `frontend/src/styles.ts`; `PHONE_ROWS_PX` in `frontend/src/utils/results/resultsSheet.ts`

## Context

Record 0254 brought every button on the map to 32px at both widths, which was judged at a desk. On a phone they stand beside a 56px Analyze button.

## Decision

- Under 1024px the search bar, Legend, Layers, 3D, locate and the compass are 40px, and their words are 14px.
- A search result's name is 14px there, and the line under it 12px.
- Analyze, the scale and the (i) keep their size, as the maintainer asked. A desk keeps every size it had.
- The gaps stay 12px. A finger's press still reaches 6px past each button, so two presses meet and neither takes the other's.

## Evidence

The rows end 104px down the map, where they ended at 88. A results sheet dragged to its highest stop leaves 192px of map, where it left 176. Table and chart together now need more than 567px of screen height, where they needed 551.

The search field keeps 160px for `Search for a destination`, which is 157.4px at 14px. On a 412px phone that leaves 127px for the window and the model, so a date range cuts the model's name short.

## Alternatives rejected

- 44px. The column of three over Analyze would take 156px of the map, and the rows would end 112px down.
