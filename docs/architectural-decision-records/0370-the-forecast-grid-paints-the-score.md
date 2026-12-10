# 0370. The forecast grid paints the score

- Status: Accepted; supersedes the grid in 0359's map item
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 plan signed off on 2026-12-09 (feedback item 1d): each cell scored by the rule a destination is, at the ground's height, on the same ramp; the hour under the playhead with the player on; the legend's ramp with the grid's line under it; nothing fetched for the switch; the wind arrows wind's alone. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048, #1054 (whether the arrows stay at all)
- Cited in code as: PR 1048, task 10
- Guide: [`frontend/src/utils/forecastGrid/CLAUDE.md`](../../frontend/src/utils/forecastGrid/CLAUDE.md), `forecastGridScore.ts`, `forecastGridRaster.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useGridLayer.ts`; [`docs/USAGE.md`](../USAGE.md), The forecast grid

## Context

Record 0359 left the grid blank under the score, because a cell had no cloud deck to score. Since every analysis fetches the cloud column for the grid's cells too, a cell holds everything the score reads: the weather, the cloud column, the air quality and the ground's height Open-Meteo resolved for it. The score is the ranking a report opens on, so the grid was blank for most readers.

## Decision

**Under the score each cell is scored as a destination is** and painted on the score's ramp. A cell names no destination, so its sky is judged at the ground's height; a marker is judged at its destination's, and over a summit the two can differ, as the wind and the temperature already do. With the player on, cells and markers show the score of the hour under the playhead. The legend keys the score's ramp from 0 to 100 with the grid's line under it.

**The switch fetches nothing.** The fetch stays keyed on the report and never on the ranking (record 0016), so switching to the score or from it recolours the held cells.

**The wind arrows stay wind's alone**, and go under the score as the markers' do.

### Claude's choices

- The cells are scored in `useGridLayer` with `scoreRows` itself (`scoreCells`), so a cell and a destination cannot be scored by two rules, and the trip length a reader picked sets a cell's best stretch as it sets a row's.
- The grid keeps its own score cache, so a field filling in chunk by chunk scores each cell once, and a switch back to the score finds them scored.
- A cell a destination seeds (`seedCells`) is that destination's forecast, so it is judged at the destination's height.
- The grid is offered under the score whenever the field has hours, since every hour with any reading has a score.

## Evidence

- `forecastGridScore.test.ts`: a cell above a deck scores 100 where the same forecast in the deck scores less; a held cell is scored once; a cell's colour is the colour a marker with its score wears, over the window and at an hour.
- `useGridLayer.test.tsx`: switching to the score changes nothing the fetch is keyed on.
- `forecastGrid.test.ts`: the switch redraws the field and not the arrows, and the arrows go under the score.

## Consequences

- The grid paints under the default ranking.
- A score ranking scores every cell in the browser once per report and trip length.
