# 0494. A ready-made list's rows read Peak, and a Source column says how each row came to be in the report

- Status: Accepted; amends [0239](0239-ranked-columns-after-name.md) (Type stands after the metrics, on a phone and at a desk) and [0281](0281-coordinate-lists-in-a-manifest-and-a-browsing-menu.md) (the manifest names the one kind its lists hold); amended by [0496](0496-a-destination-named-twice-is-one-row.md) (a row named twice is one row, which closes the chart question below)
- Date: 2026-12-22
- Decider: the maintainer (TJ), in an in-app lab and on issue #1129, 2026-12-22, and for the word `Coordinates` on 2026-12-23 in PR #1149
- Issues and PRs: #1129, PR #1149
- Cited in code as: #1129, record 0494
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `customList.ts`, `presetLists.ts`, `areaFinds.ts`, `tableColumns.ts`, `viewPrefs.ts`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `rowSources.ts`, `resultsCsv.ts`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useRowSources.ts`, `useTableView.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide, `ResultsTableRow.tsx`; [`docs/USAGE.md`](../USAGE.md), Results Table

## Context

The Type column said what a row is for a row an area found, and how it was added for the rest. Read in the running app on 2026-12-23, before the change: an area's row read `Peak`, a ready-made list's row `Custom`, a pasted row `Custom`, a place found by name `City`, a named place picked on the map `Peak`, and a bare spot `Coordinates`. So Mount Rainier read `Peak` from an area and `Custom` from The Bulger List, and nothing on a row said which list or area it came from (#1129).

## Decision

- **A ready-made list's row reads `Peak`** and links to Peakbagger, as an area's peak does. A pasted row stays `Custom`, and a bare spot added from the map stays `Coordinates`.
- **A Source column says how a row came to be in the report**, shown by default. Its heading is `Source`. A list's row reads the list's own name, an area's row the area's name (its own, or `Area 1`), a searched place `Search`, a place picked on the map `Map`, and a row from the Coordinates box `Coordinates`, the name of the button that opens the box. The lab's word for that last one was `Pasted`. Shown the PR's table on 2026-12-23, the maintainer wrote: "Pasted is terrible description. Why not like Custom | Coordinates?" So such a row reads `Custom` under Type and `Coordinates` under Source.
- **A row with several sources shows the first and a count**, as in `The Bulger List +1`. Lists come first, then areas, and every source is counted. The cell is cut at 240px.
- **An area is a row's source when that area's own discovery answer held the row**, not when the point merely falls inside its ring.
- **Type and Source stand after Wind by default, before Wildfire**, at a desk and on a phone. A saved column order still wins, and in one saved before this change Source lands beside Type.
- **The downloaded file names every source**, joined by `; `, and its Type is `peak` for a list's row. The file's order does not follow the screen: Type stays right after Name, with Source beside it.
- **A marker's card shows the corrected Type and gains no Source line.**
- **A link's format is untouched.** A place opened from a share link reads `Search`, even one that was picked on the map.
- **The request is untouched.** A list's row still travels as a custom destination with the four fields it had. The answer of `POST /api/destinations` gains one field, `also_found`: the found rows a custom row replaced.

## Evidence

Read in Chrome on 2026-12-23, on a local build with every upstream stubbed:

- The headers read `Name, Elevation, AQI, Cloud deck, Freezing level, Precipitation, Snow depth, Snowfall, Temperature, Wind, Type, Source, Wildfire, Closure`, at a desk and in a 386px frame.
- A list's rows read `Peak` and `Seven Summits`, an area's rows `Area 1`, a pasted row `Custom` and `Pasted` (the word then; `Coordinates` since 2026-12-23), a searched town `City` and `Search`, and a spot added from a map press `Coordinates` and `Map`. After a reload from the link every pinned place read `Search`.
- Adding a second list that shares six peaks turned those six rows to `Seven Summits +1` with no new analysis.
- With `Australia State and Territory High Points` leading and one more source, the cell measured 240px: the name 223.2px with an ellipsis (226px whole), and `+1` 12.8px, whole.
- The file's header began `Rank,Name,Bluebird score,Best window,Model,Type,Source,Elevation (ft)`, and its rows held `peak` beside `Seven Summits; Seven Summits (Bass List)`, `coordinates` beside `Map`, `city` beside `Search` and `custom` beside `Pasted`.
- A list row's card read `Peak`, linked to `www.peakbagger.com`, and carried no Source line.

## Alternatives rejected

- **An area as the source of every row inside its ring**: the ring did not find a row a list or a paste put there.
- **The file in the screen's order**: Type stays right after Name there.
- **A Source line on the marker's card.**
- **A link that carries how a place was added**: the format stays as it is, so a place from a link reads `Search`.

## Consequences

The manifest `lists.json` names the one kind its lists hold, `"kind": "peak"`, which the schema requires and the crawl script writes. The browser gives that kind to a list's row (`PRESET_LIST_KIND`, `mergeCustom`), and the request is unchanged.

What each area's own answers held is kept for the session in `areaFinds.ts`, fed by a run's discovery and by the count ahead of Analyze. A run's own answer keeps the reader's row where an area found the same coordinate and drops the found one, so on its own it could not say the area found that place. The count's answer, asked with no list, could, but the count runs only where the pod answers areas from its places table (`discovery_source`), and on a deployment that answers from Overpass such a row read its list alone. The maintainer chose on 2026-12-23 to fix that in the API: `POST /api/destinations` now lists each found row a custom one replaced under `also_found`, an additive field, and the browser notes those rows as the area's finds. Three things here are the build's, not decided on the issue, and the maintainer can turn any of them over: after lists and areas the order is `Search` or `Map`, then `Coordinates`; a pending row shows its Type and its Source in the table, where its Type read a dash before; and a header sort on Source writes `tsort=source` in the link, a new value of a parameter the link already had.

The chart still tells two rows of one name apart by their Type (`collidingType` in `chartData.ts`). A list's Mount Rainier and an area's now both read `Peak` there, and what should stand beside the name in that case was an open question for the maintainer. They closed it on 2026-12-23 by making the two one row ([0496](0496-a-destination-named-twice-is-one-row.md)); `collidingType` is unchanged.

The columns a browser remembers moved a generation (`columns10` in `viewPrefs.ts`), and every older one migrates with Source ticked.

`rowSources.test.ts`, `areaFinds.test.ts`, `useRowSources.test.tsx`, `tableColumns.test.ts`, `viewPrefs.test.ts`, `resultsCsv.test.ts` and `useTableView.test.tsx` hold the order, the count, the migration and the file. `frontend/e2e/sourceColumn.spec.ts` walks each way of adding a destination in the browser.
