# 0489. Unhealthy air wears the warning triangle, from an AQI over 150

- Status: Accepted
- Date: 2026-12-22
- Decider: the maintainer (TJ), on 2026-12-22 (the boundary and the three surfaces) and 2026-12-23 (the hidden category word)
- Issues and PRs: #1134, PR #1149
- Cited in code as: #1134, record 0489
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `airQuality.ts`; [`frontend/src/utils/results/CLAUDE.md`](../../frontend/src/utils/results/CLAUDE.md), `pickDangers.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTableRow.tsx`, `MapCardGrid.tsx` and `PickWarning.tsx`; [`docs/USAGE.md`](../USAGE.md), The Results Table and Viewing the Results

## Context

A wildfire within 10 miles, a closure and avalanche danger from Considerable up each put a warning triangle beside a destination. Air that is unhealthy to breathe did not. An AQI of 250 coloured its cell and cost the score 85 points, and a reader who ranked by anything else, or never opened the score, saw no flag (#1134).

## Decision

- **A window warns when its worst hour of air, `aqi_max`, is over 150** (`AQI_WARN_ABOVE` and `aqiWarns` in `frontend/src/utils/airQuality.ts`). Past 150 the EPA's category is Unhealthy for everyone, so the triangle means what a fire's does. The worst hour, as the AQI bounds read it, because an average hides a bad afternoon.
- **No AQI is no warning, and is never read as clear.** Past the air quality horizon, or after a failed fetch, nothing was checked.
- **The table draws `IconWarning` before one AQI number**: Max in a report of several hours, and the one AQI column in a report of a single hour. No other column takes it, so a reader who hides Max sees none.
- **A marker's card draws the same triangle before the same number** in its forecast grid. Nothing new opens or unfolds, and the card's forecast is not a warning section in `hazardSections.ts`.
- **A Summary card gains a label, `AQI 162`**, the metric's name and the worst hour's number, after its other labels. It opens a popup headed `AQI: 162` over one line that names the EPA's category, and is a section of the sheet on a phone. Its card wears the amber edge at every level. The red edge stays avalanche danger's alone.
- **The category words are `Unhealthy` (151 to 200), `Very unhealthy` (201 to 300) and `Hazardous` (over 300).** The same word is hidden text after a warned number in the table and on a card, because the triangle there stands before a bare number.
- **No smoke rule and no other metric.** It fetches nothing and never touches `commitNeeded`: the report already holds the number.

## Evidence

The boundary is the EPA's, not a measurement of ours. In the table the triangle widened `Max` under AQI from 55.4px to 63.3px on a row that warns (Chrome on macOS, 2026-12-23).

## Alternatives rejected

- **Unhealthy for Sensitive Groups, over 100**: the triangle would mean a danger to some readers and not others.
- **Smoke plumes as well**: a plume is a satellite trace of the whole air column, often high above the ground, so it would warn where the air at the trailhead is fine.
- **A threshold for every metric**: each is a judgment to defend, and the more triangles, the less each means. Avalanche danger stopped marking every level for that reason.
- **The triangle on whichever AQI column is showing**: with Max hidden it would stand before a number that is not the worst hour's.
- **Opening the card's forecast as a warning section**: the maintainer chose the triangle in the grid and nothing more.

## Consequences

`airQuality.test.ts` holds the boundary on both sides, the null case, the three categories and the one column. `ResultsTableRow.test.tsx`, `popupRows.test.ts`, `MapCardGrid.test.tsx`, `pickDangers.test.ts` and `ResultsSummary.test.tsx` hold each surface, and `frontend/e2e/accessibility.spec.ts` runs axe over all three in each theme.

A row that warns is about 22px wider in its `Max` column. Air quality is forecast about five days out, so a later window has nothing to warn on.
