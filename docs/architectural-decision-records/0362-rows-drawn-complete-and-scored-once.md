# 0362. A row is drawn once, with everything its score reads, and the forecast asks for the cloud in the weather's request

- Status: Accepted; supersedes 0350 (the cloud column can no longer fail on its own) and the hold record 0359 put on arriving rows under a score ranking
- Date: 2026-12-09
- Decider: the maintainer (TJ), 2026-12-09, in review of PR #1048: "The score must never pop from one number to another, never read N/A because a provider was slow, and never sit empty for a minute", and the measurement made with real Open-Meteo requests, capped at 3,000 weighted calls. The request shape, the ten-second air-quality wait and the removal of the cloud failure path were Claude's, chosen from that measurement while the maintainer was away, and are listed in the PR for review
- Issues and PRs: PR #1048
- Cited in code as: record 0362
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `openMeteo.ts`, `clientAnalyze.ts`, `analysisSpend.ts`, `analyzeOverlay.ts`, `panelMessages.ts`, `forecastReuse.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useAnalyze.ts`, `usePresentedReport.ts`; [`frontend/src/utils/score/CLAUDE.md`](../../frontend/src/utils/score/CLAUDE.md); the root guide, the bullet "The cloud column is fetched with the weather" and mirrors row 27; [`docs/USAGE.md`](../USAGE.md), What happens when you analyze

## Context

A browser analysis fetched the weather first and showed rows as each batch of it landed. The cloud column and air quality were joined only when the run committed, so a row on screen had no score until then, and its AQI, its cloud deck and its score all changed at the end. Record 0359 answered that by holding the whole table back while the score ranked the report, which left a large run's table empty for as long as the run took.

The cloud column was a second request per batch on the forecast host, beside the weather's. The host serves four open requests at a time (record 0203), and the run queued four weather batches, then four cloud batches behind them, so a row's two columns landed at least one round apart.

## Decision

**A row is drawn once.** `runClientAnalysis` draws a destination when its forecast has landed and its air quality has answered, or has had `AQI_WAIT_MS` (10 s) from the moment the forecast landed. A drawn row is never changed or replaced for the rest of the run, `onPartial` announces the drawn rows under every ranking, and the report commits exactly those rows with the snow depth laid on. The presented report scores arriving rows as it scores a committed field, through a cache keyed on the row object, so each row is scored once.

**Air quality gets a wait, not a veto.** A row whose air quality misses the wait is drawn without it, reads N/A in its AQI cells and on its card, and is flagged in `aqiFailed`, so the next run asks again. The answer that comes later is cached and not drawn.

**One request a batch.** An analysis asks the weather's 16 variables and the cloud's 9 in one request (`fetchForecast`), priced at 2.5 weighted calls a place where the two requests were 2.6. `fetchWeather` and `fetchCloud` stay for the forecast grid and the compared models, as the same loop asking for one part. A window wholly in the archive asks for the weather alone. The pod's routes still ask the cloud column in a request of its own; the variable lists, which are what the mirror holds, are unchanged.

**The cloud column no longer fails on its own.** It shares the weather's request, so a failed batch is a weather failure and fails the run as before. Record 0350's N/A column, its message `Cloud data unavailable. Try again later.`, and its refusal to reuse a field are removed with the separate request, and so is the `Retrieving cloud data…` tail label: air quality is the only thing a run still waits on once the forecasts are in.

**A row waiting on its elevation lookup** shows the loading dots in its score cell, as in every other cell read at the destination's height, then one score.

## Evidence

Measured 2026-12-09 from a Node container against Open-Meteo, 100 places over the Cascades (a 10 x 10 grid from 46.5°N, 122.0°W), a five-day window, `gfs_seamless`, two batches of 50, with air quality beside each. Three runs of each shape, alternating which went first, each run's coordinates moved by about 100 m so no cache answered. 2,130 weighted calls spent in total.

| Shape | Run | Forecast requests (ms) | First batch's forecast in (ms) | Last forecast in (ms) | Air quality in (ms) | First complete row (ms) | Last complete row (ms) |
|---|---|---|---|---|---|---|---|
| Two requests | 1 (cold) | 1,305, 3,020, 2,935, 2,704 | 2,987 | 3,069 | 806, 1,334 | 2,987 | 3,069 |
| One request | 2 | 283, 552 | 293 | 563 | 726, 1,226 | 726 | 1,226 |
| One request | 3 | 389, 678 | 398 | 690 | 717, 1,234 | 717 | 1,234 |
| Two requests | 4 | 311, 388, 518, 379 | 395 | 528 | 733, 1,245 | 733 | 1,245 |
| Two requests | 5 | 266, 342, 407, 332 | 348 | 416 | 730, 1,266 | 730 | 1,266 |
| One request | 6 | 312, 606 | 320 | 616 | 715, 1,248 | 715 | 1,248 |

- The first run met the server's cold files, whichever shape went first; the warm runs are the comparison.
- Warm, a 25-variable request took 283 to 678 ms (mean 470) and a 16- or 9-variable one 266 to 518 ms (mean 368). At 100 places every request fits in the host's four slots at once, so the two shapes land level, and air quality, at 0.72 to 1.27 s, decides when a row is complete.
- At the analysis cap of 1,500 places a run is 30 batches: 60 requests through four slots in the old shape, 15 rounds at about 368 ms, and 30 in the new, 7.5 rounds at about 470 ms. That is about 5.5 s against 3.5 s for the forecasts. This is arithmetic from the per-request times above, not a measurement at the cap, which would have spent 3,750 weighted calls a run.
- The ten-second wait is several times the slowest air-quality answer measured (1.33 s) and under the forecast's own per-request deadline of 12 s (`REQUEST_DEADLINE_MS`).
- `clientAnalyze.test.ts` holds a row back until its air quality is in, draws it without air quality when the wait runs out, and checks that every announced row is the object the run commits; `openMeteo.test.ts` checks the one request and its parameters; `usePresentedReport.test.tsx` checks that a drawn row is scored once.

## Alternatives rejected

- Keeping two requests and drawing a row when both have landed: it works, and it halves nothing. At scale it draws a row a round later than one request does.
- Holding the table until the run commits under a score ranking (record 0359): an empty table for the whole run.
- Waiting on air quality as long as it takes: a slow air-quality host would hold every row, which record 0345 already ruled out for the finished table.
- Asking the forecast grid's lattice the same way: it is an overlay drawn after the report, so its two requests cost no row its score. Left as it is.

## Open

The pod's analyze routes still ask the cloud column apart. Folding it there too would save the same 0.1 calls a place on the pod's budget and change nothing a reader sees.
