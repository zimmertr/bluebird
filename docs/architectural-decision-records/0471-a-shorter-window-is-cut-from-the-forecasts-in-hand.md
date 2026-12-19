# 0471. A shorter window is cut from the forecasts in hand

- Status: Accepted; amends [0003](0003-analyze-is-spend-boundary.md) (a re-analysis reused forecasts only for the identical window)
- Date: 2026-12-18
- Decider: the maintainer (TJ): "we should wait for the user to push Analyze. But I think pushing analyze should be near-instantaneous and avoid asking data providers again and just reuse existing data. Unless it's been 15 minutes"
- Issues and PRs: PR #1111
- Cited in code as: record 0471
- Guide: [`CLAUDE.md`](../../CLAUDE.md), "The interaction model"; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `forecastNarrow.ts`, `forecastStore.ts`, `forecastReuse.ts` and `openMeteo.ts`; [`ARCHITECTURE.md`](../ARCHITECTURE.md); [`USAGE.md`](../USAGE.md), Forecast window

## Context

An analysis of 18 to 25 December followed by one of 18 to 24 December fetched every forecast again, although the browser held every hour of the second. The held field and the per-location cache were both keyed on the exact start and end.

## Decision

- **Analyze still decides.** A changed window raises its message as before, and the report moves only at the press.
- **The per-location cache answers any window inside one it holds**, for the same place, elevation, model and endpoint. The hours are cut out and reduced again by the functions that reduce a fetch (`forecastNarrow.ts`).
- **It is the cache that does this, not the analysis**, because the forecast grid and the compared models fetch after every Analyze and read the same cache.
- **The 15 minutes run from the fetch.** A cut answer is never cached again, and the held field's clock starts at the oldest forecast the cache gave the run.
- **A place with no elevation is fetched again only while a lookup may still place it.** Its raw column is needed then, and the cache has none. A lake or a trailhead with no recorded height is read from the cache like the rest.

## Evidence

- Open-Meteo prices a request by its variables and by days over 14, so one day costs the same weighted calls as fourteen. Fetching a shorter window again saved nothing.
- The cut is held to the aggregation's own answer for the shorter window in `forecastNarrow.test.ts`, and `clientAnalyze.test.ts` counts the requests: none to Open-Meteo.
- Measured 2026-12-18 in Node 26 over an eight-day window cut to seven, with stubbed answers: 200 destinations took 8 requests before and 0 after, with 11 ms spent on the cut (median of 7); 1,500 took 60 and 0, with 84 ms.

## Consequences

- The cached hours are already rounded, so an average can differ from a fresh fetch's in its last digit. Minimums and maximums are the same.
- Snow depth, and the fire and closure checks, are still asked of the pod.
- A window the archive answers is never cut from one the forecast endpoint answered, or from one that spans the two. It is fetched.
- The cache holds 5,000 entries and an analysis leaves three a destination. A very large analysis with the forecast grid on can push its own oldest entries out, and those places are fetched again.

## Alternatives rejected

- Moving the report as the dates change, with no press. The maintainer kept Analyze as the one thing that moves the report.
- Fetching only the added days of a longer window. It costs the same weighted calls as the whole window.
- Fetching 14 days whatever was asked, so a longer window would be in hand too. It costs no more quota, but the larger download and memory were not measured.
