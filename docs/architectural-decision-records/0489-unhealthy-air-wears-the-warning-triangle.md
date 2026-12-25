# 0489. Unhealthy air wears the warning triangle, from an AQI over 150, on a Summary card alone

- Status: Accepted; amended by [0499](0499-one-hazards-column-in-the-results-table.md) (unhealthy air is labelled in the table too)
- Date: 2026-12-23
- Decider: the maintainer (TJ), on 2026-12-22 (the boundary, and three surfaces: the table, a marker's card and the Summary) and on 2026-12-23, after seeing the triangle built in the table, that it stands in neither the table nor a marker's card
- Issues and PRs: #1134, PR #1149
- Cited in code as: #1134, record 0489
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `airQuality.ts`; [`frontend/src/utils/results/CLAUDE.md`](../../frontend/src/utils/results/CLAUDE.md), `pickDangers.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PickWarning.tsx`, `ResultsTableRow.tsx` and `MapCardGrid.tsx`; [`docs/USAGE.md`](../USAGE.md), Viewing the Results

## Context

A wildfire within 10 miles, a closure and avalanche danger from Considerable up each put a warning triangle beside a destination. Air that is unhealthy to breathe did not. An AQI of 250 coloured its cell and cost the score 85 points, and a reader who ranked by anything else, or never opened the score, saw no flag (#1134).

## Decision

- **A window warns when its worst hour of air, `aqi_max`, is over 150** (`AQI_WARN_ABOVE` and `aqiWarns` in `frontend/src/utils/airQuality.ts`). Past 150 the EPA's category is Unhealthy for everyone, so the triangle means what a fire's does. The worst hour, as the AQI bounds read it, because an average hides a bad afternoon.
- **No AQI is no warning, and is never read as clear.** Past the air quality horizon, or after a failed fetch, nothing was checked.
- **A Summary card gains a label, `AQI 162`**, the triangle, the metric's name and the worst hour's number, after its other labels. It opens a popup headed `AQI: 162` over one line that names the EPA's category, and is a section of the sheet on a phone. Its card wears the amber edge at every level. The red edge stays avalanche danger's alone.
- **The category words are `Unhealthy` (151 to 200), `Very unhealthy` (201 to 300) and `Hazardous` (over 300).**
- **The table and a marker's card draw no triangle.** An AQI cell in the table, and an AQI number in the card's forecast grid, is its number in its colour, as on `main`. The Summary's label is the one place unhealthy air is flagged.
- **No smoke rule and no other metric.** It fetches nothing and never touches `commitNeeded`: the report already holds the number.

## Evidence

The boundary is the EPA's, not a measurement of ours.

## What the review showed

The first build of this PR also drew `IconWarning` before one AQI number in the table (Max in a report of several hours, the one AQI column in a report of a single hour) and before the same number in a marker card's forecast grid, with the EPA's category after it as hidden text (the maintainer, 2026-12-23). In the table that widened `Max` under AQI from 55.4px to 63.3px on a row that warns (Chrome on macOS, 2026-12-23).

On 2026-12-23 the maintainer saw the table's cell, a triangle before `162` in a cell already coloured for it, and wrote: "This seems like a busy place to put a triangle. What if avg/min/max is all warning? We'll have millions of triangles. I don't think we need a triangle in the table, the color coding already indicates severity". Asked whether the same triangle in the marker card's forecast grid should go too, the maintainer picked "Remove it there too", an option that read: "No triangle in the table and none in the marker card's grid. Both already colour the number. Unhealthy air is then flagged in one place: the Summary card's label." Both were taken out in this PR, so neither shipped.

## Alternatives rejected

- **Unhealthy for Sensitive Groups, over 100**: the triangle would mean a danger to some readers and not others.
- **Smoke plumes as well**: a plume is a satellite trace of the whole air column, often high above the ground, so it would warn where the air at the trailhead is fine.
- **A threshold for every metric**: each is a judgment to defend, and the more triangles, the less each means. Avalanche danger stopped marking every level for that reason.
- **A triangle before the worst hour's number in the table and on a marker's card**: built and taken out, as the section above says. The number's colour already says how bad it is.
- **Opening the card's forecast as a warning section**: the maintainer chose the triangle in the grid and nothing more, and then no triangle there either.

## Consequences

`airQuality.test.ts` holds the boundary on both sides, the null case and the three categories. `pickDangers.test.ts` and `ResultsSummary.test.tsx` hold the Summary's label. `ResultsTableRow.test.tsx` and `MapCardGrid.test.tsx` hold that an unhealthy AQI draws no mark in the table or the card's grid, and `frontend/e2e/accessibility.spec.ts` checks the same in a browser and runs axe over the Summary's label and its popup in each theme.

A reader who never opens Summary sees unhealthy air as the cell's colour and in the score, as before #1134. Air quality is forecast about five days out, so a later window has nothing to warn on.
