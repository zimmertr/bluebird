# 0382. The summary's model gives way first and shares the window's ink

- Status: Accepted; amends [0378](0378-a-desks-search-pill-is-392px-with-a-magnifier.md) (the summary's inks and what it cuts)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from the round two plan page: "Same ink, date kept"
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `controlsSummary.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapRows.tsx`

## Context

A desk's controls button reads `Dec 11–13 · NOAA GFS` in about 155px of the 392px pill. The window was the part set to shrink and the model never shrank, so `Meteo-France ARPEGE +1` pushed the whole window out and left a bare dot. The model also stood in the quieter ink, a ranking nobody had argued for once the two parts were values of equal standing. The collapsed Forecast heading said the same words with a comma.

## Decision

The window and the model take one ink and only the dot steps back. When the words run out of room the model's name gives way first (`shrink-[1000]`), the window stays whole until the name is gone, and the compared count (`+1`) is a part of its own that never shrinks. The collapsed Forecast heading uses the bar's dot, `Dec 11–13 · NOAA GFS +1`.

## Evidence

The window is what a reader changes for each trip and what every result describes; the model is a default most readers never touch, and the Forecast section shows it in full.

## Consequences

`ControlsSummary` carries `more` beside `model`, and `modelWords` joins them wherever the two are said together.
