# 0486. The code the first screen shares with the lazy chunks is one chunk

- Status: Accepted
- Date: 2026-12-22
- Decider: the maintainer (TJ)
- Issues and PRs: #956, PR #1114; #1142 and #1146 for the Rolldown it answers
- Cited in code as: record 0486
- Guide: root guide, Architecture; [`DEVELOPMENT.md`](../DEVELOPMENT.md), The cold-load budgets; `frontend/vite.config.ts`; `.github/lighthouserc.js`

## Context

Vite 8.4.4's Rolldown 1.5 cuts one chunk for every set of entries and lazy chunks that shares modules, and the first screen fetches each of them. #1146 measured what that cost `main`: 14 scripts where there were 5, and 20,545 B.

The Summary (#956) is a lazy chunk that shares code with the first screen, the chart and the tutorial, so it made new sets: 21 scripts. On `7e3c1723` Lighthouse read 630,522 B of script against a budget of 620,000 and 738,007 B in all against 735,000.

Little of that was code. Measured on 2026-12-22 at a phone's width, through the pod, with Chrome's own byte counts (which run 1,267 B under Lighthouse's):

| Build | Scripts on the first load | Script on the wire | Their gzipped bytes |
|---|---|---|---|
| `main` (v0.155.12) | 14 | 617,120 B | 595,933 B |
| PR 1114 at `7e3c1723` | 21 | 629,255 B | 598,703 B |
| PR 1114 with the group | 9 | 607,025 B | 592,696 B |

The PR carried 2,770 B more code than `main` and 12,135 B more on the wire. The pod sends about 1,400 B of headers with every file: `contact.js`, 206 B gzipped, arrived as 1,548 B.

## Decision

- **One `codeSplitting` group, `shared`, takes every module the app's first screen loads that a lazy chunk loads too** (`tags: ['$initial']`, `minShareCount: 2`, in `frontend/vite.config.ts`).
- **A module one of the other four pages loads stays in Rolldown's own chunks.** The privacy, terms, scoring and 404 pages are documents of their own, and their scripts came out the same to the byte: 85,830 B, 96,646 B and 81,670 B gzipped for privacy, scoring and 404, before and after.
- **The group takes no dependency with it** (`includeDependenciesRecursively: false`). With the default it took React, which those four pages load, and each of them fetched the group.
- **The budgets do not move.**

## Alternatives rejected

- **Raising the two budgets by 12 KB**, which would have bought headers.
- **The group with no filter for the other pages**: 3 scripts for the app, and 147,209 B of it on each of the four pages, which loaded 82 to 97 KB.
- **`entriesAware` with a merge threshold of 60,000**: 10 scripts for the app, and the scoring page at 139,796 B where it loaded 96,646.
- **The Summary in the first load**, 9,994 B every first screen would pay for a view that opens after an analysis.

## Consequences

A new lazy chunk adds no file to the first load, so the next one costs its shared code and nothing for headers. `shared` changes whenever any module in it does, which costs no cache a release was keeping: `main` changes with every one.

No unit test reads the build's chunks. The Lighthouse gate holds the result, and the browser suite runs the built image.
