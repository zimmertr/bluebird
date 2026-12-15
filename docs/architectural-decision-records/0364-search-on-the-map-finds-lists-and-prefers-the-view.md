# 0364. Search stands on the map at every width, finds the ready-made lists and prefers the view

- Status: Accepted; supersedes the desk half of [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (a desk's search no longer stands in the Destinations field) and amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the card stands under the search bar); amended by [0376](0376-a-searched-place-opens-its-card-and-adds-nothing.md) (a place pick opens its card and adds nothing); amended by Peaks being ticked as the first area starts, record [0425](0425-peaks-is-ticked-as-the-first-area-starts.md)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 review on 2026-12-09: search on the map at every width as the phone and production have it, lists found as the reader types and shown above the places, the field cleared after a pick, the two add buttons plain, the chips' box only once there is a chip, the hint line alone lighting the map, Peaks ticked for the first area. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; record 0364
- Guide: [`docs/API.md`](../API.md), Place lookup; [`backend/CLAUDE.md`](../../backend/CLAUDE.md), `app/routes/geocode.py`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `SearchBox.tsx`, `MapRows.tsx`, `MapView.tsx` and `DestinationsSection.tsx`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `geocode.ts` and `presetLists.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useDestinationInputs.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

PR #1048 had moved a desk's search into the Destinations field, under the chips (record 0355). TJ's review found four problems with it:

- The model picker drew through its result list, and the list covered the two add buttons.
- A search had to be cleared by hand before the next one.
- The two add buttons each carried a description line, which made them tall and made the section jump when the first chip arrived.
- The glow on the map's places fired from anywhere in the section, which read as noise.

Search also never used a position. The pod sent Nominatim the name alone. On 2026-12-09 a search for "Sugarloaf Mountain" returned New York, Brazil, Maryland and Arizona. With a view box over Colorado it returned ten Colorado peaks.

## Decision

- **One search bar at the map's top left at every width**, reading `Search for a destination`. At a desk it is the controls card's 361px, and the card stands under it, the two one column (`MAP_ROWS.lead`). The search row is raised over everything after it in the map's stack (`MAP_ROWS.row`, `z-20`), so its list hangs over the card and the chips whole.
- **The ready-made lists are found as the reader types.** They ship with the app, so finding one costs no request and Nominatim's rule against search-as-you-type does not reach them. Matches stand above the places, five at most, from two letters, with those already added left out (`findLists`). Picking one adds the chip `Search by list` adds. Places are still searched on Enter.
- **A pick empties the field.** At a desk the field keeps the keyboard, so a second search is typed straight in.
- **The view leads.** `GET /api/geocode` takes an optional `bbox`, the map's view as `west,south,east,north`. The pod rounds it outward to 0.1 degrees, keys its cache on the rounded box, and forwards it to Nominatim as a `viewbox` without `bounded`, so places in view are preferred and the rest still come. The browser then puts the places inside the view first, nearest the centre leading (`orderByView`). The parameter is optional with a default, so the change is additive.
- **Destinations**: `Search by list` and `Search by area` are the ordinary secondary button at the ordinary control height, with no description lines, the same before and after a pick. The hint `Search by name, or select a destination from the map.` stands under them while nothing is added, and hovering it, and nothing else, glows the map's places. The chips stand in the recessed box only once there is one, in the order added, each name followed by its count or size in the quieter ink with no mark between: `The Bulger List` `100`, `Area 1` `~4 km²`. The list menu's last entry reads `Custom coordinates`.
- **Peaks ticks itself** when the first area is drawn and no kind is ticked. A reader who unticks it keeps it unticked.

Claude's choices, listed in the PR for TJ's review:

- While only lists stand under the field, no row is highlighted, so Enter searches places rather than taking a list the reader never pointed at. When places arrive, the first place takes the highlight.
- A phone's field lets the keyboard go after a pick, because the keyboard covers the map the pick just moved. The field still empties.
- A view across the antimeridian, or one wide enough to cover the world, sends no box (`searchView`).
- A list row in the results reads its name, its count in the quieter ink and its region on the line beneath, the way its chip will read.

## Evidence

- Nominatim, 2026-12-09: "Sugarloaf Mountain" alone answered New York, Brazil, Maryland and Arizona first; with `viewbox` over Colorado it answered ten Colorado peaks.
- `backend/tests/test_geocode.py` holds the box forwarded rounded and unbounded, the cache keyed on the rounded box, and a malformed box refused with a `422` before any call. `geocode.test.ts` holds the order and the request, `SearchBox.test.tsx` the lists, the highlight and the clearing, and `presetLists.test.ts` the matching.
