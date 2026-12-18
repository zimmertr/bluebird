# 0448. A phone's Analyze ends the chip row, and the map's foot is one line

- Status: Accepted; amends [0377](0377-analyze-is-a-split-on-the-map-and-the-messages-a-menu.md) (a phone's split is a chip, as a desk's is), [0207](0207-phone-controls-sheet-is-modal.md) (the search bar and Analyze stand over the Controls sheet's dim), [0433](0433-a-phones-map-buttons-stand-over-analyze.md) (the map's buttons stand on the scale's line) and [0445](0445-a-desks-credits-fold-behind-the-i.md) (the (i) comes before the scale); amended by [0452](0452-the-controls-button-keeps-one-width.md) (the foot stands 12px over the results, and the band is 48px of 152). Amended by [0467](0467-a-phones-chart-and-both-rise-to-the-chips.md) (a full sheet covers the scale and the (i) rather than stopping under their band)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on an interactive mockup and then on the preview of #1085: "I think we should locate it next to Legend/layers like how it's done on Desktop" and "Map scale should be on the right side of (i) so that (i) doesn't move around as scale increases/decreases in size"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0448
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; [`docs/USAGE.md`](../USAGE.md), On a phone; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapRows.tsx`, `AnalyzeSplit.tsx`, `PhoneFoot.tsx`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide: `resultsSheet.ts`

## Context

A phone's Analyze was a 56px button floating at the map's bottom right, where a desk's is a chip after Legend and Layers. The scale, the (i) and the map's own buttons were placed around it, so the column stood 88px up and a raised results sheet had to leave the button a strip of map. The open Controls sheet dimmed it, so every change took a press on **Done** before the press that ran it.

## Decision

- Analyze and its count are the last member of the chip row at both widths, one size of the one component.
- With the Controls sheet open, the search bar and Analyze stand over its dim and take a press. A run shuts the sheet, and so does the search field as it takes the keyboard, since its list would hang over the sheet. Legend and Layers stay dimmed, and a press on them reaches the dim and shuts the sheet.
- The count opens the messages over the open controls, and **Done** goes back to them.
- The map's foot is one line, 10px over the results: the (i) 12px in from the left, the scale 8px after it, and the compass, 3D and locate column at the right with its foot on the same line. The column stands on the player while that is up.
- The (i) comes first at both widths, so a zoom that changes the scale's length moves nothing.
- A results sheet dragged high leaves the two rows and the 44px the scale stands in, 148px of map. It left 192.

## Alternatives rejected

- The (i) and the scale at the bottom right, with room kept for the scale at its widest. It would have put the map's buttons over them and cost the foot a second line.
- Every chip in reach over the open controls. Legend and Layers open sheets of their own, and a sheet rising over the controls from a chip above them leaves two to close.

## Consequences

- A thumb reaches further for Analyze than it did at the foot of the screen. The results sheet, the 3D button and locate keep that end.
- The credits' card opens beside the map's buttons at every phone width, so the rule that lifted it over Analyze under 412px is gone.
