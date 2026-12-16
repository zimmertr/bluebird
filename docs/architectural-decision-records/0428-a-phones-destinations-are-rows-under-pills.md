# 0428. A phone's Destinations tab lists what is added on rows, under pills for the kinds

- Status: Accepted; amends [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (a phone draws rows where a desk draws chips). Amended by [0442](0442-a-phones-destinations-tab-shows-its-fields.md) (the three buttons are fields, and the tab scrolls as one). Amended by [0449](0449-a-phones-lists-stand-in-the-destinations-tab.md) (the lists stand in the tab, and List has no button). Amended by [0451](0451-area-and-coordinates-open-a-part-of-the-section.md) (what is added is the desk's chips at a finger's size, not rows)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on the mockup: a desk's words on the three buttons, and the Unnamed peaks checkbox left as it is ("I don't like the unnamed peaks checkbox change ,revert that")
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0428
- Guide: [`docs/STYLES.md`](../STYLES.md), Destinations on a phone; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`

## Context

A desk stands what is added as chips in one field, with the kinds to find under it. On a phone the chips wrapped one or two to a line, the field grew with each of them, and ten pushed the kinds off the screen.

## Decision

- List, Area and Coordinates are three equal buttons on one row.
- The kinds stand under them, over what is added, so a long list cannot push them away. Each is a pill a finger can hit. Under the pill is the same checkbox a desk draws, so the keyboard, Shift ranges and a screen reader meet what they always did. A ticked pill fills with the accent and shows a check.
- Each thing added is a 36px row in one box: its glyph, its name, its count or size at the right, and its ×. The box takes the height the tab has left and is all that scrolls, down to three rows; below that the whole tab scrolls.
- A press on an area's row opens it for editing and a press on a place's row goes to it on the map, as their chips do.
- Until something is added, the line `Search by name, or select a destination from the map.` stands where a desk has it.
- Unnamed peaks is a pill of its own, shown while Peaks is ticked, as on a desk.

## Consequences

- The same section draws two layouts from one set of parts (`ways`, `kinds`, `hint`, `editor`), so a word or a rule changes in both.
