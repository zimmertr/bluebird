# 0451. Area and Coordinates open and close a part of the Destinations section

- Status: Accepted; amends [0449](0449-a-phones-lists-stand-in-the-destinations-tab.md) (the order of a phone's tab, and the lists' search inside their box), [0380](0380-coordinates-are-a-button-and-sit-in-the-destinations-frame.md) (the coordinates' box has a part of its own, and they are one chip among the rest), [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (the kinds stand with the area's own button), [0160](0160-types-greyed-without-a-usable-ring.md) (the kinds can be ticked before there is an area) and [0265](0265-coordinate-box-numbers-and-flags-its-lines.md) (the box is as tall as its text)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "why aren't we just using the `Area`, `Coordinates`, and `Lists`, labels that we applied to the buttons?" and "tapping the `Coordinates` button a second time, after it has been opened, should close the element. Same with Area". He chose a `Draw on the map` button inside the part over an Area button that starts drawing at once, and the same section on a desk
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0451; TJ, 2026-12-16
- Guide: [`docs/USAGE.md`](../USAGE.md), Destinations; [`docs/STYLES.md`](../STYLES.md), Roles; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`, `CoordinateBox.tsx`, `BrowseList.tsx`, `PanelSection.tsx`

## Context

The buttons said **Area** and **Coordinates**, and what they opened said `Find in areas` and `Custom coordinates`. The lists had no heading at all. The box the second button opened stood over the kinds that belong to the first, was five lines tall whatever was in it, and shut from a × where everything else in the section cleared from `Clear all`. **Area** started drawing at once, so it had nothing to close.

## Decision

- Each part wears its button's word: `Area`, `Coordinates` and, on a phone, `Lists`. `Added` names what has been added.
- They stand in that order whichever was opened first: `Area`, `Coordinates`, `Added`, then `Lists`. The lists go last because they run as long as the reader opens them, and anything under them would be out of sight.
- **Area** and **Coordinates** open their part and close it on the next press, and are lit while it is open. Closing one changes nothing that was set in it. A share link that brought an area or coordinates opens that part.
- `Area` holds **Draw on the map**, which starts an area, and the kinds. The kinds can be ticked before there is an area. They grey while one being drawn is not an area yet, or is past the size limit.
- `Unnamed peaks` has a line of its own under the kinds, on an elbow from **Peaks**, the one kind it widens.
- `Coordinates` holds the box, with `Clear all` beside the name. The box is its text and one line more, three lines at the least and twelve at the most, where it scrolls.
- The reader's coordinates are one thing among what is added, with their count and a ×. A press on it opens their box, so a closed box still shows that it is part of the analysis.
- `Search lists` is the first row of the lists' box, and stays at the tab's top as the rows scroll.
- A desk and a phone have the same parts, names and order. A desk keeps its **List** menu and its chips, and a phone its lists in place and its rows.

## Alternatives rejected

- **Area** starting a drawing at once, with the kinds shown after it. A second press then has no part to close, and the kinds cannot be chosen first.
- The lists over what is added, in the buttons' order. An open region is a hundred rows on a phone, with everything added under them.
- A box that grows with any paste. A list of hundreds would push everything added off the screen.

## Consequences

- Starting an area takes two presses where it took one.
- `PanelSection` no longer takes an `action`, because `Clear all` stands beside `Added` at both widths.
