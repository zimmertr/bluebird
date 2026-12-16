# 0449. A phone's lists stand in the Destinations tab

- Status: Accepted; supersedes [0442](0442-a-phones-destinations-tab-shows-its-fields.md) (the tab is buttons again, with the lists under them); amends [0428](0428-a-phones-destinations-are-rows-under-pills.md) (List has no button); amended by [0451](0451-area-and-coordinates-open-a-part-of-the-section.md) (the parts have names, what is added comes after the coordinates, and the search is in the lists' box)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on an interactive mockup, after the preview of #1085: "I don't like how much space Custom coordinates takes" and "I prefer the behavior on Desktop where that line appears next to the three buttons"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0449
- Guide: [`docs/STYLES.md`](../STYLES.md), Roles; [`docs/USAGE.md`](../USAGE.md); [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`, `BrowseList.tsx`

## Context

Record 0442 filled an empty tab with a field for each way to add. The coordinates box took most of the room, though few people paste coordinates, and the line about searching and pressing the map sat under it. The **List** field looked like a dropdown and raised a second sheet.

## Decision

- The tab opens on a desk's line, `Search by name, or select a destination from the map.`, and then **Area** and **Coordinates** side by side, the desk's buttons.
- The ready-made lists fill the rest of the tab: the search box, the starred lists and the regions a desk's **List** menu holds. A row carries a checkbox, so a press adds a list and a second press takes it out.
- The kinds an area finds stand under the buttons, then what is added on a row each, then the lists.
- **Coordinates** opens its box as on a desk, under the buttons, with a × that empties and shuts it.
- The tab is the one thing that scrolls, with the lists' search box stuck to its top.
- The regions start folded, as they do in the desk's menu.

## Consequences

- `BrowseList` draws the rows for both widths. A desk's menu picks one and shuts, and a phone's ticks.
- The checkboxes take a Shift range, as every group in the app does (record [0227](0227-shift-range-every-checkbox-group.md)).
