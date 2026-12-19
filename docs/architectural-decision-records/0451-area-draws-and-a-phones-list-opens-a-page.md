# 0451. Area starts drawing, Coordinates open inside Added, and a phone's List opens a page

- Status: Accepted; supersedes [0160](0160-types-greyed-without-a-usable-ring.md) (the kinds never grey) and [0449](0449-a-phones-lists-stand-in-the-destinations-tab.md) (a phone's lists are behind **List** again, on a page of the sheet); amends [0380](0380-coordinates-are-a-button-and-sit-in-the-destinations-frame.md) (the coordinates are one chip among the rest while their box is shut), [0428](0428-a-phones-destinations-are-rows-under-pills.md) (a phone's added things are chips, not rows), [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (the kinds and the drawing's commands stand in the area's part) and [0265](0265-coordinate-box-numbers-and-flags-its-lines.md) (the box is as tall as its text); amended by [0455](0455-the-draw-bar-on-the-map-at-both-widths.md) (the name, Done and Cancel stand in the draw bar on the map at both widths). Amended by [0458](0458-a-desks-lists-menu-ticks-as-a-phones-page-does.md) (a desk's menu ticks its rows too). Amended by [0472](0472-the-lists-menu-steps-down-by-level.md) (no rule between the rows). Amended by [0475](0475-the-added-box-reaches-the-search-around-its-chips.md) (at a desk the space around the chips reaches the search too)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the previews of #1085: "why aren't we just using the `Area`, `Coordinates`, and `Lists`, labels that we applied to the buttons?", then "Should clicking Area button automatically enter drawing mode or require a second click on Draw button to enter drawing mode? I am leaning on yes", choosing an **Area** that starts drawing over a **Draw** button inside the part, and "The obvious choice is extending the model picker side menu to choosing lists", choosing a **List** button that opens a page on a phone
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0451; TJ, 2026-12-16
- Guide: [`docs/USAGE.md`](../USAGE.md), Destinations; [`docs/STYLES.md`](../STYLES.md), Roles; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`, `CoordinateBox.tsx`, `BrowseList.tsx`, `Menu.tsx`, `PanelSection.tsx`

## Context

The buttons said **Area** and **Coordinates**, and what they opened said `Find in areas` and `Custom coordinates`. The box the second button opened stood over the kinds that belong to the first, was five lines tall whatever was in it, and shut from a × where everything else in the section cleared from `Clear all`.

A first pass made **Area** open a part holding a **Draw** button, Done and Cancel, so the kinds could be chosen before drawing. That made starting an area two presses, and **Draw** stood narrower than the two beside it. A phone had no **List** button: its lists stood in the tab under everything else, so the two widths offered different ways in.

## Decision

- The same three buttons at both widths, **List**, **Area** and **Coordinates**, in one row.
- **List** opens the ready-made lists: a menu at a desk, where a press adds a list and shuts it, and on a phone a page of the Controls sheet headed `Lists`, as the model list is (record [0450](0450-a-menu-in-the-controls-sheet-is-a-page-of-it.md)). On the page each row is a checkbox, so a press adds a list, a second takes it out, the page stays open over several, and Shift reaches a range (record [0227](0227-shift-range-every-checkbox-group.md)). The search is the first row of the lists' box and sticks to the page's top.
- **Area** starts drawing an area, as **List** adds a list. It greys while an area is drawn and at the cap. The first area with no kind ticked ticks Peaks.
- `Added` comes first, under the buttons, and always stands. Until anything is added it holds an empty box with `Add by list, area, coordinates, search, or a map selection.` in its placeholder ink (TJ's wording, 2026-12-16, which fits one line at a desk), where the first one added takes its place (TJ, 2026-12-16: "Should we just always have the box present ... That would make the UI change less"). A press on the empty box puts the keyboard in the map's search bar, since the box looks like a field; on a phone the bar shuts the Controls sheet as it takes it.
- The `Area` part stands under `Added` while an area is drawn or any is there, a share link's included. At a desk, while an area is drawn, it holds the area's name, then Done and Cancel side by side, Done greyed until the ring has three points, and the point count and size stand at the right of the part's name. The kinds come last, live before there is an area and never greyed, with `Unnamed peaks` on a line of its own under them, on an elbow from **Peaks**, the one kind it widens.
- A phone's sheet is shut while an area is drawn, and the draw bar on the map holds the name, Done and Cancel, so a phone's `Area` part holds the kinds alone.
- **Coordinates** opens the reader's coordinates inside the `Added` box, under the chips, with a rule over them (TJ, 2026-12-16: "I really liked the previous custom coordinates design where it appended to the added box"), closes them on the next press, and is lit while they are open. Closing them changes nothing. A share link that brought coordinates opens them. They have no heading: the gutter and the format line say what they are (TJ, 2026-12-16: "Just attach the coordinates to the bottom of added"). `Added`'s `Clear all` and the chip's × empty them.
- While the box is shut and holds rows they are one chip: one row reads as that row, its name or else its pair, and more read `Coordinates:` and their count (TJ, 2026-12-16: "Show the row if there is only one. Else, show Coordinates: n with a colon"), since a pasted hundred cannot be a hundred chips. A press on the chip opens the box in its place.
- Opening the box leaves the keyboard where it was, so a phone raises no keyboard over the box the reader just opened. A press into the box types. The box is its text and one line more, three lines at the least and twelve at the most, where it scrolls.
- A desk and a phone have the same buttons, parts, names and order, and the same box of chips: a phone's chips are 36px tall with a 32px ×, for a finger, where they were a row each (record [0428](0428-a-phones-destinations-are-rows-under-pills.md); TJ, 2026-12-16: "Is there a reason we're not using the chip-box on mobile like we are on desktop? I think it looks cleaner.").

## Alternatives rejected

- **Area** opening a part with a **Draw** button, Done and Cancel greyed beside it until drawing starts, which this record first said. Starting an area took two presses, and three commands stood before anything was drawn.
- **Draw** giving way to Done and Cancel as drawing starts, with the name field and the count arriving over them. Each step of a drawing changed the part under the reader's pointer.
- A phone's lists in place in the tab (record [0449](0449-a-phones-lists-stand-in-the-destinations-tab.md)). A phone and a desk offered different ways in, and an open region put a hundred rows under everything else in the tab.
- Greying the kinds while the area being drawn could not be searched yet (record [0160](0160-types-greyed-without-a-usable-ring.md)). The part changed as the first three points went down, and the messages under Analyze already say when an area cannot be searched.
- The hint as a line of its own that the box of chips replaced. The section changed shape at the first thing added.
- `Add by list, area, coordinates, search, or select from the map.` It took two lines in the box at a desk. Dropping the word that says how to pick from the map was ruled out (TJ, 2026-12-16).
- An empty box that does nothing when pressed. It looks like a field, and a press that types nowhere is a field that lies.
- What is added after the parts. It moved down whenever a part opened.
- The coordinates in a part of their own under `Added`. It put the reader's own destinations outside the box that holds every other one.
- A box that grows with any paste. A list of hundreds would push everything added off the screen.

## Consequences

- The kinds can be chosen before the first area only by starting it: the part stands from the first press.
- Enter on the map is Done while an area is drawn, except on a button that opens a menu, and an Escape that closes a menu closes it alone, because the panel's menus stay live while an area is drawn (`useDrawMode`, `usePopover`).
- `MenuBrowse` takes a `sheet` as `MenuSelect` does, and `BrowseList` lost the tab's own heading and its scroll correction, which only the tab needed.
- `PanelSection` no longer takes an `action`, because `Clear all` stands beside `Added` at both widths.
