# 0470. Metrics stands in two areas, and the first bounds elevation

- Status: Accepted; amends [0038](0038-metrics-table-two-blocks.md) (nothing was drawn between the two blocks, and one pair of headings served both), [0039](0039-elevation-band-removed.md) (the panel had no elevation filter) and [0454](0454-the-controls-sheet-stops-at-what-metrics-needs.md) (`CONTROLS_FIT_PX`)
- Date: 2026-12-18
- Decider: the maintainer (TJ), over eleven rounds of mockups: the bound applies in the browser (2026-12-17), it tests the estimated height too, the link keys, two distinct areas with their own Min and Max headings, the line between them, and the check circle. TJ was undecided on which area comes first; Claude chose
- Issues and PRs: #1095, PR #1107, #341
- Cited in code as: #1095, record 0470
- Guide: [`CLAUDE.md`](../../CLAUDE.md), "The app sends no elevation band, and bounds elevation in the browser"; [`components/`](../../frontend/src/components/CLAUDE.md) guide, `MetricsTable.tsx`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `constraints.ts`; [`STYLES.md`](../STYLES.md), `METRIC_RULE` and `CHOICE_RADIO`; [`USAGE.md`](../USAGE.md), Metrics and Bounds

## Context

A reader who wants only summits above 8,000 ft had no way to ask. The band #341 removed chose what was fetched, so widening it needed a new Analyze. Every row already carries a height, so a bound over the rows in hand fetches nothing.

Elevation ranks nothing. Put among the metrics, its row read as one that had lost its radio.

## Decision

- **The bound is live and the browser's alone.** `minElevationFt` and `maxElevationFt` join `Constraints` and stay out of `constraintFields`, so no request carries them. A link writes `minelevation` and `maxelevation`. `minel` and `maxel` still parse to nothing.
- **It reads the height the Elevation cell shows**, the terrain estimate under a dagger included. A row showing no height passes, as every missing value does.
- **The section is two areas with a line between them** (`METRIC_RULE`). Rank by, Max results and Elevation shape the whole list. The metrics are what it ranks by. Each area has its own Min and Max headings.
- **The metric that ranks wears a check in a filled circle** (`CHOICE_RADIO`). It is still a radio to the keyboard and a screen reader.
- **The area that shapes the list comes first** (Claude's choice). It is the order Rank by and Max results already had, and it keeps Elevation in view on a phone.

## Evidence

Measured 2026-12-18 in Chromium on an emulated touch phone: the Metrics tab needs 557px at 390px and 412px wide, where it needed 482px. `CONTROLS_FIT_PX` goes from 597px to 672px. A map under 866px tall gives the sheet less than that, so Metrics scrolls 22px at 390 by 844, where it stood whole.

`Freezing level` keeps 97px of label at a desk for its 79px, with the circle at 16px where the radio was 14.

## Alternatives rejected

- **Elevation as a row among the metrics**, first, second or last: a row with no radio in a column of them.
- **A Constraints section**: too few constraints to fill one, and a fourth tab pushed Done off a 360px phone.
- **`min ft` and `max ft` inside the boxes**, over a Min and Max heading: the words twice, two ways.
- **Pressing a metric's name to rank by it**, as the results table's headers do: the maintainer found it did not say how to use it.
- **A list whose rows open their controls**: it adds a press to everything.
- **Dropping the aggregate menus** to make each metric one button: no improvement on the panel it replaced.
- **A highlighted row in place of the circle**: nothing said the other names could be pressed.
- **Raised or outlined areas**: the raised fill is close to the section headings' band, and both stand taller than the line.

## Consequences

- The section is taller. On a 390 by 844 phone the Controls sheet opens 53px higher and shows that much less map.
- A bound on elevation does not shrink an area that is over the destination cap.
- A second filter that ranks nothing has a place to go: the first area.
