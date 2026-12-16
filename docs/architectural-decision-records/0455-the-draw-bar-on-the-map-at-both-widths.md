# 0455. The draw bar stands on the map at both widths

- Status: Accepted; amends [0132](0132-phone-draw-bar.md) (the bar is no longer a phone's alone), [0412](0412-the-chips-glide-with-the-controls-card.md) (the glide is the chip column's, the draw bar's included) and [0451](0451-area-draws-and-a-phones-list-opens-a-page.md) (a desk's Area part no longer holds the name, Done and Cancel)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "Does it make sense to have the input box for the polygon name? Could that be defined on the map too like Mobile?", then on an interactive mockup, choosing the bar under the buttons with no draft chip in Added: "This looks fine, but the width of the area menu should align with the Legend and Analyze buttons. Not be wider."
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0455; TJ, 2026-12-16
- Guide: [`docs/USAGE.md`](../USAGE.md), Drawing an area; [`docs/STYLES.md`](../STYLES.md), `DRAW_BAR`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useGlide.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapDrawBar.tsx`, `MapRows.tsx`, `MapStage.tsx`, `DestinationsSection.tsx`

## Context

A phone draws an area with its Controls sheet shut, so its name, readout, Done and Cancel stand in a bar on the map under the chip row. A desk kept them in the Destinations section's Area part, where the name field, Done and Cancel arrived over the kinds as drawing started, and the readout stood beside the part's name. The same task had two layouts, and at a desk the commands that end a drawing stood away from the map it is drawn on.

## Decision

- The draw bar stands on the map at both widths, under the chip row: the area's name, the point count and, once the ring closes, its size, then Done and Cancel. Past the size cap the size says so, alone, in the error ink.
- It is as wide as the chip row, Legend to Analyze, and no wider: it takes the row's width and gives none of its own.
- It moves with the chips: the chips and the bar stand in one column, and the one glide that carries the chips beside the card and back under the search bar carries the column (TJ, 2026-12-16, on the preview: "These controls should be part of a unified interface that sizes and moves together"; at first the bar jumped while the chips glided).
- It hangs 4px under the chips at both widths, the gap every menu hangs under its button, where the legend card hangs, so its top meets the controls card's beside it. Only the rows of buttons stand 12px apart, the search bar over the chips. (TJ, 2026-12-16, on the preview. It first stood 4px under at a desk alone, then 12px at both widths to match the rows, which left it 8px under the controls card's top; TJ chose one rule: a menu hangs 4px under its button at every width.)
- A desk's legend card steps aside while a ring is drawn, since the bar hangs where the card does, and comes back as the drawing ends. The forecast player steps out at both widths, as it did on a phone.
- The Area part holds the kinds alone at both widths, and the large area's note under them.
- The bar's Cancel takes the keyboard Area greys under, and Area takes it back as the drawing ends.

## Alternatives rejected

- The name, Done and Cancel in the Area part, as the preview had them. The desk and the phone drew an area two ways.
- The bar where the controls card stands, with the card shut while drawing, as a phone's sheet shuts. The kinds would be out of reach while the area they search is drawn.
- A bar centred at the map's foot. It stood away from the chips and the search, where every other control on the map starts.
- A chip for the area being drawn in Added, holding its name. A field inside a chip is a small target, and Done and Cancel still needed a place.

## Consequences

- One component draws the drawing's controls at both widths, and the section no longer takes the drawing's name, count, cap or handlers.
- The linter's `style-map-rows` pins the rows' one glide to the element wearing `MAP_ROWS.chipColumn`, so a row added under the chips moves with them or fails the lint.
- The linter's `style-draw-counter` pins the section's one `STATUS` colour, the note, and `style-draw-bar` pins the bar's, the size past the cap.
