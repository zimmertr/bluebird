# 0496. A destination named twice is one row: a reader's row and a found row of its name within 300 m

- Status: Accepted; amends [0159](0159-crags-destination-type.md) (in the web app, a reader's row and a found row of one name within 300 m are one row; past 300 m, and on the pod, they are two as 0159 has it) and [0494](0494-a-source-column-and-a-list-rows-type.md) (the chart question it left open is closed)
- Date: 2026-12-23
- Decider: the maintainer (TJ), on 2026-12-23, answering the question quoted under Context while reviewing PR #1149
- Issues and PRs: #1129, PR #1149
- Cited in code as: #1129, record 0496
- Guide: [`CLAUDE.md`](../../CLAUDE.md), mirror row 43; [`utils/analysis/`](../../frontend/src/utils/analysis/CLAUDE.md) guide, `namesakes.ts`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `usePresentedReport.ts`; [`docs/USAGE.md`](../USAGE.md), Destinations and Results Table; [`docs/API.md`](../API.md), Bringing your own destinations
- Related: [0177](0177-one-place-per-kind-and-name-within-300-m.md) (the pod's rule for the rows an area finds, which this applies to a reader's row), [0204](0204-a-failed-polygon-run-keeps-its-found-field.md), [0235](0235-count-the-ring-and-price-the-spend-before-analyze.md)

## Context

The pod makes a reader's row and a found row one only where they stand at the same coordinate to five decimals (`_merge_custom`). 0159 records the other half: a pasted row and a discovered row of one name at different points are two rows, Custom and Peak, as the maintainer decided on 2026-10-15.

A ready-made list carries its own point for each summit, and an area's search answers OpenStreetMap's. 0494 made a list's row read `Peak`, so a list's Mount Rainier and an area's Mount Rainier became two rows of one name and one type, and 0494 left open what the chart should print beside the shared name.

The maintainer answered that with a question of their own: should there not be only one Mount Rainier? The question then put to them, on 2026-12-23: "a ready-made list's Mount Rainier and an area's Mount Rainier are two rows today, because rows merge only at the same coordinate (to about 1 m) and the list uses Peakbagger's point while the area uses OpenStreetMap's. Now that a list's row knows it is a Peak, should the two become one row?" They chose "One row, pasted rows too".

## Decision

- **A reader's row and a found row of the same name within 300 m are one destination**, in the web app. The radius is the one the pod already uses for the rows an area finds (`rules.MERGE_RADIUS_M`, 0177).
- **The reader's row stands.** A list's row keeps reading the list first under Source, as in `The Bulger List +1`.
- **A list's row merges only with a found row of its own kind**, as the pod merges one kind with itself.
- **A pasted row merges too**, with the found row of its name, and its Type then reads that row's kind where it read `Custom`.

## Evidence

Nothing here was measured in a browser. `namesakes.test.ts` and `analysisPipeline.test.ts` hold the rule on test values, written 2026-12-23: two rows of one name 128 m apart are one and 400 m apart are two. Those distances are not a measurement of any real pair of points, and how far apart a list's point and OpenStreetMap's stand for a real summit has not been measured.

## Alternatives rejected

The maintainer was offered three answers and took the second:

- **One row, for a list's row alone**: a pasted row would have stayed a second row beside the found one.
- **Keep two rows**, and choose what the chart prints beside the shared name.

## Consequences

The merge is the browser's (`claimNamesakes` in `namesakes.ts`), run on a polygon run's field once the pod has answered and before the field is announced, so the pending rows, a failed run's held field (0204) and the ranked report hold the same rows. The request is unchanged, and so is the pod's own merge, by coordinate alone, which is what `docs/API.md` tells callers. Only the browser can apply the rule to a list's row, since a custom row carries no kind on the wire. The radius is a mirrored constant, row 43 of the root guide's table.

These are the build's, not decided in the question, and the maintainer can turn any of them over:

- The reader's row keeps its own coordinate and its place in the field, and takes the found row's OSM id and elevation where it had none.
- A searched or map-picked place that knows its kind follows the list's rule: it merges with a found row of that kind alone.
- Where several found rows of the name stand in reach, the nearest is taken, and a found row is taken once. Two rows of the reader's own are never merged with each other.
- A summit named for its height (`Peak 5961`) is never merged by that name, as the pod never merges one (0012).
- The order of a row's sources stays as 0494 has it. So a pasted or searched row that an area also found reads the area first, `Area 1 +1`, since areas stand ahead of `Search`, `Map` and `Coordinates`.

A found row a reader's row stands for is still that area's find: the reader's coordinate is noted under every area whose answer held the found row (`recordAreaFinds`), which is what the Source column counts. The count ahead of Analyze stands in for discovery only on a run with no list of the reader's (0235), so its field has no row to merge.

A pasted row's Type can change from `Custom` when an area's search answers, and it keeps the found kind for as long as the report holds the row, since `knownTypes` reads the held field. While it waits on its forecast it already reads that kind (`usePresentedReport`).

Names match to the letter, as the pod keys them. A list that spells a summit differently from OpenStreetMap still gives two rows.

The chart's `collidingType` is unchanged. Two rows of one name now reach it only as two places more than 300 m apart, which `main` already prints with their Type, or as two kinds, which the Type tells apart.
