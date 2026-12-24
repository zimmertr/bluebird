# 0452. The controls button keeps one width, the chips share it, and the map keeps 12px on every side

- Status: Accepted; amended by [0493](0493-a-phones-rows-and-sheets-stop-growing.md) (a phone's rows stop at the wider of half the map and 448px) and by [0497](0497-a-desks-controls-button-is-230px-and-its-bar-414px.md) (a desk's button is 230px, Legend and Layers 110.75px each and the legend card 227.5px); amends [0375](0375-the-controls-open-from-the-search-bars-left-end.md) and [0433](0433-a-phones-map-buttons-stand-over-analyze.md) (the controls button was as wide as its words), [0174](0174-desk-map-rows.md) (the chips were as wide as theirs, and a desk's map buttons stood 10px up) and [0448](0448-a-phones-analyze-ends-the-chip-row.md) (the map's foot stood 10px over the results)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "Can we make the combo controls/search button have a static size? So the width of the controls part stops changing based on the date window/model text?", with Legend and Layers aligned to it and the same padding on all four sides of the map. On the next preview TJ asked for Analyze to take the rest of the row. On the one after: "The `|` separator between the controls/search combo button should be exactly in the middle between the Layers and Analyze buttons", and, the providers gone from the legend, a card as wide as the chips under the controls button
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0452; TJ, 2026-12-16
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; `MAP_ROWS` in `frontend/src/styles.ts`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide: `resultsSheet.ts`

## Context

The controls button was as wide as its window and model, so a new date moved the search field beside it. Legend, Layers and Analyze were each as wide as their word, and no edge in the second row met one in the first. The rows stood 12px from the map's top and sides, and everything at its foot 10px up, the margin MapLibre gives its own controls.

## Decision

- The controls button is 208px on a desk. That is the 392px search pill less what the field needs to show its whole placeholder.
- On a phone it is the map's width less 232px, which is the same sum at a phone's 14px type, up to 228px. From 460px wide it is 228px.
- The chip row ends 2.5px short of the controls button, so the 6px between Layers and Analyze is centred on the pill's rule, which stands a pixel wide at the button's edge. Legend and Layers are half of that row each, less the 6px between them: 99.75px each on a desk and up to 109.75px on a phone.
- A desk's legend card is as wide as that row, 205.5px, so its right edge is Layers'. It was 224px, set by the fire activity key's line when it named its provider. The Layers menu stays as wide as its widest row.
- Analyze and its message count take the rest of the pill's width, under the search field, so the second row ends where the pill does: 180.5px on a desk, and on a phone the map's width less 24px, the chip row and the 6px gap, 244.5px on a 500px phone and 204.5px on a 360px one. The count takes its room inside that width rather than adding to it, and the run half fills the rest (TJ, 2026-12-16: "Should we increase the size of the combo-analyze button so that it consumes the remaining 50% under the search bar?").
- While the search has the keyboard the controls button folds to its ☰, as before. The chips keep their width.
- The (i), the scale and the map's own buttons stand 12px up, the inset of the other three sides, at both widths.

## Alternatives rejected

- Analyze as wide as Legend or Layers, which this record first said. It left half the row under the search field empty, and the count made it wider than its neighbours.
- Legend and Layers ending at the controls button's edge, which this record first said. The rule stands a pixel past that edge, so the gap under it sat 2.5px right of it.
- One pixel width at every phone size. At 228px a 360px phone would cut the placeholder to a few letters.

## Consequences

- The run half no longer stacks its three words to hold the widest: one width serves them all.
- A long window beside a long model is cut as it was: the model's name gives way first.
- A full results sheet stops at 152px of map, where it was 148, and Chart and Table together need 527px of height, where they needed 523.
