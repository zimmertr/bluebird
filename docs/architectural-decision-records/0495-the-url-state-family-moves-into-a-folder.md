# 0495. The URL state modules move into `utils/url/`, an eighth family folder with its own guide

- Status: Accepted. Extends [0231](0231-utils-families-in-folders.md).
- Date: 2026-12-23
- Decider: the maintainer (TJ), on 2026-12-23, choosing to split the guide in PR #1149 and leaving the choice of family to the build
- Issues and PRs: PR #1149
- Cited in code as: none
- Guide: [`CLAUDE.md`](../../CLAUDE.md), the Documentation table and the convention on nested `CLAUDE.md` files; [`frontend/src/utils/url/CLAUDE.md`](../../frontend/src/utils/url/CLAUDE.md)

## Context

`frontend/src/utils/CLAUDE.md` measured 149,554 characters on `main` at 20e7e7b8 and 153,143 on PR #1149's branch at 1b22f379, on 2026-12-23. The bullets that PR added for its own modules took it past the 150,000-character limit [0047](0047-guide-split-by-directory.md) split the guides for. [0231](0231-utils-families-in-folders.md) says a guide that nears the limit splits along a family again.

## Decision

- Three modules move into `frontend/src/utils/url/` with their tests and `urlParams.golden.json`: `urlState.ts`, `urlParams.ts` and `urlSync.ts`. They are the modules that write the shareable session into a link, read it back, and decide when the address bar is written.
- Every file keeps its name, no folder gets an `index.ts`, and each bullet moves into the new guide with only its path changed, as 0231 set.
- Every import names the new path, and so does the `round-one-home` check's probe in `frontend/tools/eslint/checks/data.js`.
- The Documentation table lists the new guide, and the root guide counts eight family folders beside `utils/score/`.

## Evidence

Measured with `wc -c` on 2026-12-23:

| Guide | On the branch at 1b22f379 | After this change |
|---|---|---|
| `frontend/src/utils/CLAUDE.md` | 153,143 | 145,711 |
| `frontend/src/utils/url/CLAUDE.md` | none | 7,499 |

The maintainer left the family to the build, and the build chose this one for the number of files to edit. Counted with `grep` on 2026-12-23, as the files under `frontend/` that import any module of a family, the family's own files included: 21 for these three, 61 for the map's point readouts (the radar, the snow depth and the tiles they hold), 75 for the hazard modules (wildfires, fire activity, closures, smoke, avalanche danger and their sections), and 94 for the table's column modules.

## Alternatives rejected

These are the build's, weighed on the counts above:

- **The hazard family**: about 17,300 characters, for 75 files to edit, and several rows of the root guide's mirror table name its paths.
- **The table's column modules, into `utils/results/`**: about 14,800 characters, for 94 files, and linter checks and tests that read those paths as text.
- **The map's point readouts**: about 13,800 characters, for 61 files.

## Consequences

A new module that writes, reads or syncs the link gets its bullet in `frontend/src/utils/url/CLAUDE.md`. `useUrlSync.ts` stays in `hooks/`, as a hook. The utils guide has about 4,300 characters of room, so the next family moves soon. The record index's Guide column still says `utils/` guide for records linked from the moved bullets, as it did after 0231 and 0353. Nothing enforces the size limit.
