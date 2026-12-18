# 0470. Metrics stands in two areas, Limit by and Rank by, and the first bounds elevation

- Status: Accepted; amends [0038](0038-metrics-table-two-blocks.md) (nothing was drawn between the two blocks, and one pair of headings served both), [0039](0039-elevation-band-removed.md) (the panel had no elevation filter) and [0454](0454-the-controls-sheet-stops-at-what-metrics-needs.md) (`CONTROLS_FIT_PX` and `CONTROLS_MAP_PX`)
- Date: 2026-12-18
- Decider: the maintainer (TJ), over rounds of mockups in both themes: the bound applies in the browser (2026-12-17), it tests the estimated height too, the link keys, two areas with a line between them, their order, their names and their own Min and Max headings, the check circle, and the panel's heading and label inks
- Issues and PRs: #1095, PR #1107, #341
- Cited in code as: #1095, record 0470
- Guide: [`CLAUDE.md`](../../CLAUDE.md), "The app sends no elevation band, and bounds elevation in the browser"; [`components/`](../../frontend/src/components/CLAUDE.md) guide, `MetricsTable.tsx`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide, `constraints.ts`; [`STYLES.md`](../STYLES.md), `METRIC_RULE`, `CHOICE_RADIO`, `TEXT.part` and `TEXT.label`; [`USAGE.md`](../USAGE.md), Metrics and Bounds

## Context

A reader who wants only summits above 8,000 ft had no way to ask. The band #341 removed chose what was fetched, so widening it needed a new Analyze. Every row already carries a height, so a bound over the rows in hand fetches nothing.

Elevation ranks nothing. Put among the metrics, its row read as one that had lost its radio.

## Decision

- **The bound is live and the browser's alone.** `minElevationFt` and `maxElevationFt` join `Constraints` and stay out of `constraintFields`, so no request carries them. A link writes `minelevation` and `maxelevation`. `minel` and `maxel` still parse to nothing.
- **It reads the height the Elevation cell shows**, the terrain estimate under a dagger included. A row showing no height passes, as every missing value does.
- **The section is two areas with a line between them** (`METRIC_RULE`). Limit by holds Elevation and Max results, which rank nothing. Rank by holds the direction, on its heading's line, and the metrics. Each area has its own Min and Max headings, and Limit by stands on its pair's line, so it adds no height.
- **The metric that ranks wears a check in a filled circle** (`CHOICE_RADIO`). It is still a radio to the keyboard and a screen reader.
- **Limit by comes first**, so Rank by stands directly over what it ranks by.
- **One heading style inside the three sections** (`TEXT.part`): Added, Area, Limit by, Rank by and the calendar's month are bold in the heading ink. In the dark theme the old sub-heading was its labels' own colour and size.
- **A phone's Controls sheet grows until Metrics fits**, leaving 160px of map at least (the maintainer, on the preview: "it's slightly too small and it starts in scroll mode. Can we expand this slightly?").
- **The names beside controls stand one ink step down** (`TEXT.label`), in all three sections and both themes: less glare on the dark panel. What is typed, picked or pressed keeps its ink.

## Evidence

Measured 2026-12-18 in Chromium on an emulated touch phone: the Metrics tab needs 557px at 390px and 412px wide, where it needed 482px. `CONTROLS_FIT_PX` goes from 597px to 672px. The sheet also left 194px of map over it, so Metrics stood whole only on a map of 866px or more: the maintainer's phone, under a preview's banner, cut off Clear filters. `CONTROLS_MAP_PX` goes from 194px to 160px, and Metrics stands whole from 832px. A shorter map still scrolls it, under a sheet 34px taller. Held sideways, a 390px map opens the sheet at 230px, where it was 196px, and record [0292](0292-controls-sheet-opens-at-half-the-map-at-least.md)'s half now binds under 320px.

At a desk the section is 535px tall, measured 2026-12-18 on the PR's preview. The card gives it 494px in a window 720px tall, 534px at 760 and 674px at 900, so under about 761px it scrolls.

A label reads 9.83:1 on the dark panel, where it read 11.86, and 11.51:1 on the light one, where it read 15.25.

`Freezing level` keeps 97px of label at a desk for its 79px, with the circle at 16px where the radio was 14.

## Alternatives rejected

- **Elevation as a row among the metrics**, first, second or last: a row with no radio in a column of them.
- **A Constraints section**: too few constraints to fill one, and a fourth tab pushed Done off a 360px phone.
- **`min ft` and `max ft` inside the boxes**, over a Min and Max heading: the words twice, two ways.
- **Pressing a metric's name to rank by it**, as the results table's headers do: the maintainer found it did not say how to use it.
- **A list whose rows open their controls**: it adds a press to everything.
- **Dropping the aggregate menus** to make each metric one button: no improvement on the panel it replaced.
- **Rank by beside Max results and Elevation**, over the metrics or under them: the heading stood apart from the metrics it ranks, or under them.
- **A heading on a line of its own**: 22px to 44px taller for the same words.
- **The headings a pixel larger**: on a phone they stood larger than the tab that names the section.
- **A highlighted row in place of the circle**: nothing said the other names could be pressed.
- **Raised or outlined areas**: the raised fill is close to the section headings' band, and both stand taller than the line.

## Consequences

- The section is taller. On a 390 by 844 phone the Controls sheet opens 75px higher and shows that much less map: 172px, where the chips' two rows take 98.
- A bound on elevation does not shrink an area that is over the destination cap.
- A second filter that ranks nothing has a place to go: Limit by.
- `TEXT.subheading` still heads the results table's columns, the chart's cards and the model list.
