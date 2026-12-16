# 0451. Area and Coordinates open and close their place in the Destinations section

- Status: Accepted; supersedes [0160](0160-types-greyed-without-a-usable-ring.md) (the kinds can be ticked before there is an area, and never grey); amends [0449](0449-a-phones-lists-stand-in-the-destinations-tab.md) (the order of a phone's tab, and the lists' search inside their box), [0380](0380-coordinates-are-a-button-and-sit-in-the-destinations-frame.md) (the coordinates are one chip among the rest while their box is shut), [0428](0428-a-phones-destinations-are-rows-under-pills.md) (a phone's added things are chips, not rows), [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (the kinds stand with the area's own button, and Done and Cancel with Draw) and [0265](0265-coordinate-box-numbers-and-flags-its-lines.md) (the box is as tall as its text)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "why aren't we just using the `Area`, `Coordinates`, and `Lists`, labels that we applied to the buttons?" and "tapping the `Coordinates` button a second time, after it has been opened, should close the element. Same with Area". TJ chose a `Draw` button inside the part over an Area button that starts drawing at once, and the same section on a desk. On the next preview: "can we just draw all three buttons at once when a user clicks `Area`? with unavailable options like `Done` greyed out?"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0451; TJ, 2026-12-16
- Guide: [`docs/USAGE.md`](../USAGE.md), Destinations; [`docs/STYLES.md`](../STYLES.md), Roles; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`, `CoordinateBox.tsx`, `BrowseList.tsx`, `PanelSection.tsx`

## Context

The buttons said **Area** and **Coordinates**, and what they opened said `Find in areas` and `Custom coordinates`. The lists had no heading at all. The box the second button opened stood over the kinds that belong to the first, was five lines tall whatever was in it, and shut from a × where everything else in the section cleared from `Clear all`. **Area** started drawing at once, so it had nothing to close.

## Decision

- Each part wears its button's word: `Area`, `Coordinates` and, on a phone, `Lists`. `Added` names what has been added.
- `Added` comes first, under the buttons, and always stands. Until anything is added it holds an empty box with the line that says where a destination comes from in its placeholder ink, `Add by list, area, coordinates, search, or select from the map.` (TJ's wording, 2026-12-16, kept although it takes two lines in the box on a desk and on a phone under about 400px), where the first one added takes its place, so the box is there before anything is (TJ, 2026-12-16: "Should we just always have the box present ... That would make the UI change less"). A press on the empty box puts the keyboard in the map's search bar, since the box looks like a field and the search is where a name is typed; on a phone the bar shuts the Controls sheet as it takes it (TJ, 2026-12-16: "I think maybe it should be first in line, below the Area/Coordinates buttons?"). Under it stand `Area`, `Coordinates` and, on a phone, `Lists`, in that order whichever was opened first. The lists go last because they run as long as the reader opens them.
- **Area** opens its part under `Added`, and **Coordinates** opens the reader's coordinates inside the `Added` box, under the chips, with a rule over them (TJ, 2026-12-16: "I really liked the previous custom coordinates design where it appended to the added box"). Each closes on the next press and is lit while open. Closing one changes nothing that was set in it. A share link that brought an area or coordinates opens that part.
- `Area` holds **Draw** (named `Draw on the map` until TJ shortened it, 2026-12-16), **Done** and **Cancel** in one row from the moment it opens, then the area's name, then the kinds. What cannot act yet is greyed: Done until the ring has three points, Cancel and the name until drawing starts, and Draw while an area is drawn or at the cap. While an area is drawn its point count and size stand at the right of the part's name. So drawing moves nothing in the part (TJ, 2026-12-16: "Minimize how much the UI changes during the flow basically").
- While an area is drawn the **Area** button greys, since its Done and Cancel are in the part, and **List** and **Coordinates** stay live.
- The kinds can be ticked before there is an area, and they never grey. Opening `Area` with no area and no kind ticked ticks Peaks, so the line Peaks brings is there before drawing starts.
- `Unnamed peaks` has a line of its own under the kinds, on an elbow from **Peaks**, the one kind it widens.
- The coordinates have no heading of their own: the box is the last part of `Added`, under a rule, and its gutter and format line say what it is (TJ, 2026-12-16: "Just attach the coordinates to the bottom of added"). `Added`'s `Clear all` and the chip's × empty it. While the box is shut and holds rows they are one chip: one row reads as that row, its name or else its pair, and more read `Coordinates:` and their count (TJ, 2026-12-16: "Show the row if there is only one. Else, show Coordinates: n with a colon"), since a pasted hundred cannot be a hundred chips; and a press on the chip opens the box in its place. Opening it leaves the keyboard where it was, as `Area` shows its part without starting to draw, so a phone raises no keyboard over the part the reader just opened (TJ, 2026-12-16). A press into the box types. The box is its text and one line more, three lines at the least and twelve at the most, where it scrolls.
- The reader's coordinates are one thing among what is added: their box inside `Added` while it is open, and a chip with their count and a × while it is shut, so a closed box still shows that it is part of the analysis.
- `Search lists` is the first row of the lists' box, and stays at the tab's top as the rows scroll.
- A desk and a phone have the same parts, names and order, and the same box of chips: a phone's chips are 36px tall with a 32px ×, for a finger, where they were a row each (record [0428](0428-a-phones-destinations-are-rows-under-pills.md); TJ, 2026-12-16: "Is there a reason we're not using the chip-box on mobile like we are on desktop? I think it looks cleaner."). A desk keeps its **List** menu, and a phone its lists in place. A phone's sheet is shut while an area is drawn, and the draw bar on the map holds the name, Done and Cancel, so a phone's `Area` part holds **Draw** and the kinds.

## Alternatives rejected

- **Area** starting a drawing at once, with the kinds shown after it. A second press then has no part to close, and the kinds cannot be chosen first.
- **Draw** giving way to Done and Cancel as drawing starts, with the name field and the count arriving over them. Each step of a drawing changed the part under the reader's pointer.
- Greying the kinds while the area being drawn could not be searched yet (record [0160](0160-types-greyed-without-a-usable-ring.md)). The part changed as the first three points went down, and the messages under Analyze already say when an area cannot be searched.
- The hint as a line of its own that the box of chips replaced. The section changed shape at the first thing added.
- An empty box that does nothing when pressed. It looks like a field, and a press that types nowhere is a field that lies.
- What is added after the parts. It moved down whenever a part opened.
- The lists over what is added, in the buttons' order. An open region is a hundred rows on a phone, with everything added under them.
- The coordinates in a part of their own under `Added`, as `Area` has, which this record first said. It put the reader's own destinations outside the box that holds every other one.
- A box that grows with any paste. A list of hundreds would push everything added off the screen.

## Consequences

- Starting an area takes two presses where it took one.
- Done and Cancel stand greyed beside **Draw** before anything is drawn.
- Enter on the map is Done while an area is drawn, except on a button that opens a menu, and an Escape that closes a menu closes it alone, because the panel's menus stay live while an area is drawn (`useDrawMode`, `usePopover`).
- `PanelSection` no longer takes an `action`, because `Clear all` stands beside `Added` at both widths.
