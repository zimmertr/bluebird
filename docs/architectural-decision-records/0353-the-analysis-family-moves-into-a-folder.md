# 0353. The analysis modules move into `utils/analysis/`, a seventh family folder with its own guide

- Status: Accepted. Extends [0231](0231-utils-families-in-folders.md).
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11, choosing "Split it now" when a prompt audit flagged the size of `frontend/src/utils/CLAUDE.md`
- Issues and PRs: #1065
- Cited in code as: none
- Guide: [`CLAUDE.md`](../../CLAUDE.md), the Documentation table and the convention on nested `CLAUDE.md` files; [`frontend/src/utils/analysis/CLAUDE.md`](../../frontend/src/utils/analysis/CLAUDE.md)

## Context

`frontend/src/utils/CLAUDE.md` measured 144,548 characters on 2026-12-11 on `main` at 264b01db, 96% of the 150,000-character limit [0047](0047-guide-split-by-directory.md) split the guides for. [0231](0231-utils-families-in-folders.md) says a guide that nears the limit splits along a family again.

## Decision

- Eight modules move into `frontend/src/utils/analysis/` with their tests: `analysisFailure.ts`, `analysisPipeline.ts`, `analysisSnapshot.ts`, `analysisSpend.ts`, `analyzeGate.ts`, `analyzeOverlay.ts`, `analyzeRequest.ts` and `clientAnalyze.ts`. They are the modules that plan, gate, run, price and report one analysis.
- Every file keeps its name, no folder gets an `index.ts`, and each bullet moves into the new guide with only its path changed, as 0231 set.
- Every import, `vi.mock` path and `?raw` import names the new path, and so do the linter checks in `frontend/tools/eslint/checks/data.js` that name a moved file.
- The Documentation table lists the new guide, and the root guide counts seven family folders.

## Evidence

Measured with `wc -c` on 2026-12-11:

| Guide | On `main` at 264b01db | After this change |
|---|---|---|
| `frontend/src/utils/CLAUDE.md` | 144,548 | 129,036 |
| `frontend/src/utils/analysis/CLAUDE.md` | none | 15,007 |

The eight bullets came to about 15,800 characters before [0354](0354-guides-say-what-is-true-now.md) trimmed their history. A family of hazard modules (wildfires, fire activity, closures, smoke and their proximity checks) was about the same size, but its seven modules had about 127 importers against about 73 for these eight, so this family cost fewer edits.

## Alternatives rejected

- **Leaving the guide as it was**: the next few bullets would have pushed it over the limit, in a pull request about something else.
- **The hazard family**: the same saving for nearly twice the import edits.
- **Leaving `clientAnalyze.ts` behind** (it alone has 38 importers): the guide's bullet for `analysisPipeline.ts` is written around it, and the family would read as split down the middle.

## Consequences

A new module that plans, gates, runs or prices an analysis gets its bullet in `frontend/src/utils/analysis/CLAUDE.md`. The record index's Guide column still says `utils/` guide for records linked from the moved bullets, as it did after 0231. Nothing enforces the size limit.
