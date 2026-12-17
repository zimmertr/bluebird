# 0433. A phone's map buttons stand over Analyze, and its controls button is in the search bar

- Status: Accepted; amends [0135](0135-phone-opens-on-the-map.md) and [0254](0254-map-buttons-are-the-chips-height.md) (the two rows and what stands in them), [0147](0147-map-buttons-wear-the-app-chrome.md) (the compass's place), [0375](0375-the-controls-open-from-the-search-bars-left-end.md) (a phone's controls open from there too); amended by [0447](0447-a-phones-map-buttons-are-40px.md) (the buttons are 40px); amended by [0448](0448-a-phones-analyze-ends-the-chip-row.md) (the buttons stand on the scale's line, with no Analyze under them); amended by [0452](0452-the-controls-button-keeps-one-width.md) (the button is one width)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on the mockup
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0433
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; [`docs/USAGE.md`](../USAGE.md), On a phone; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapRows.tsx`, `PhoneFoot.tsx`

## Context

A phone kept the 3D and locate buttons at the right of its search box, the compass under them, and its controls on a chip in the second row. The map's top held seven things, the search had what was left, and the locate button stood as far from a thumb as the screen allows. A desk had moved its controls button into the search bar in PR #1048 and kept its map buttons at the bottom right.

## Decision

- The search bar runs the width of the map at both widths, the controls button at its left end: ☰, the window and the model. While the search has the keyboard or its list is open the button folds to the ☰.
- The second row is Legend and Layers.
- The compass, 3D and locate stand in a column at the bottom right over Analyze, in a desk's order, 12px apart, which is where two 44px presses meet on 32px buttons. The compass is there only while the map is turned or tilted.
- The column rides the results sheet with Analyze, and stands on the player while that is up. Where a sheet dragged high leaves it no room, it goes, as the player does.
- There is no zoom pair on a phone, as before.

## Consequences

- The controls, the search and the map's buttons are in the same places at both widths.
- The compass tops the column, so its coming and going moves neither button under it.
