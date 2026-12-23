# 0487. The results view loads when there is something to list

- Status: Accepted
- Date: 2026-12-22
- Decider: the maintainer (TJ)
- Issues and PRs: #1117, PR #1149
- Cited in code as: #1117, record 0487
- Guide: root guide, Architecture; [`components/`](../../frontend/src/components/CLAUDE.md) guide, `resultsSheetChunk.ts`, `timeSeriesChartChunk.ts` and `ReportAnnouncement.tsx`; [`DEVELOPMENT.md`](../DEVELOPMENT.md), The cold-load budgets; `.github/lighthouserc.js`

## Context

The first download stood about 2 KB under the limit CI enforces, so the next feature that touched the first screen would have failed the `Lighthouse / Lighthouse` job (#1117). Most of that download cannot move: the map library and React are the first screen. The results table, its header, rows, menus and panes can, because the first screen draws none of them.

## Decision

- **`ResultsSheet` and everything only it imports are a chunk of their own.** `frontend/src/components/resultsSheetChunk.ts` holds the `lazy()`, the fetch (`loadResultsSheet`) and the hook `App.tsx` reads (`useResultsSheetChunk`).
- **The fetch starts when the results are wanted**: a run that will rank, a first destination, a link that names one, or the tutorial's start. A visit that names no destination never asks for the chunk.
- **The results show once the chunk is in hand.** `App.tsx` passes `useResultsView` its `showResults` only when the hook answers true, so the layout's `showTable` and the sheet's element arrive in one commit. `useResultsLayout` measures that element in effects keyed on `showTable`, and a sheet that mounted a download later would never be measured.
- **The report's announcement stays in the first download.** `ReportAnnouncement.tsx` holds the `role="status"` region that was in `ResultsSheet`, mounted from the first screen, because a region that arrives holding its text is not announced.
- **The chart's loader has a module of its own**, `timeSeriesChartChunk.ts`. `useTour` called `loadTimeSeriesChart` from `ResultsPanels.tsx`, and that one import would have carried the whole results view back into the first load.
- **No budget moved for this.**

## Evidence

Lighthouse in CI, the mobile preset, three runs each, every run the same to the byte (2026-12-23):

| Build | Total | Script | Script requests | Median first contentful paint |
|---|---|---|---|---|
| `main`'s code (`c00f139a`) | 715,567 B | 608,279 B | 12 | 4,318 ms |
| The results as a chunk (`f743b1c1`) | 703,583 B | 596,280 B | 13 | 4,328 ms |

That is 11,984 B off the first download. The chunk is 13.68 kB gzipped. `tableColumns.ts`, `columnResize.ts`, `chartData.ts`, `useScrollShadows.ts` and `useTableView.ts` stay in the first load, because the marker cards and `App.tsx` read them.

The press on Analyze to the first row, in Chrome on a built bundle served from localhost, with Open-Meteo and `POST /api/destinations` answered in the page (2026-12-23). The chunk's request started 6 to 61 ms after the press and took 13 to 35 ms.

| Discovery answers | Before | After |
|---|---|---|
| At once | 32 ms, 203 ms | 136 ms, 101 ms |
| After 300 ms | 332 ms, 979 ms | 331 ms, 339 ms |

## Alternatives rejected

- **Loading the marker cards on the first press on the map** (about 10,600 B): a reader can press the map the moment it appears, and the first card would lag. Not needed once the results freed 11,984 B.
- **Raising the limit**: every first visit could then grow, and `.github/lighthouserc.js` says never to widen a budget to make a red run green.
- **Drawing the lazy sheet under a `Suspense` as soon as it is wanted**: the layout would say the sheet shows while its element was still downloading, and the effects that measure it would have run against nothing.

## Consequences

The linter's `results-lazy` holds the `lazy()` in `resultsSheetChunk.ts`, and `results-never-static` fails a value import of `ResultsSheet`, `ResultsPanels`, `ResultsBar` or `ResultsTable` in `App.tsx`, `src/tour/` or `src/hooks/`. `frontend/e2e/firstDownload.spec.ts` holds that a first visit asks for no results chunk, that a run and a link with a destination each ask for it once, and that the region standing on the first screen is the one that says the report's title.

A fetch that fails is thrown in render for the root boundary, the way a rejected lazy is. A tab opened before a release asks for a chunk the new image does not hold; `staleChunk.ts` reloads it once, and the reader presses Analyze again.

On a slow connection the first rows can wait on the chunk where discovery answers faster than it downloads.
