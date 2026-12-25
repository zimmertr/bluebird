# 0467. A phone's Chart and Both rise to just under the chips, over the scale and the attribution

- Status: Accepted; amended by [0490](0490-a-phones-table-rests-with-the-other-views-over-a-report.md) (Table rests at the full stop too, once there is a report); amends [0155](0155-phone-chart-rests-at-the-full-stop.md), [0259](0259-phone-results-sheet-drags-to-full-screen.md), [0371](0371-the-safe-area-through-one-property.md) and [0448](0448-a-phones-analyze-ends-the-chip-row.md)
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the preview of PR #1101 on a phone. On Both: "On the both view, you can't really use the chart or table, it's useless." On Chart's height: "the map is essentially unsable at that point, so no point in preserving the attribution/map scale. I notice if I try and drag it higher, it snaps back down. can we grow the chart and both view to cover the attribution and sit below the leggend/layers button and snap to that point instead?" Then, over a screenshot of Chart cropped to the chips: "chart and both should use this much space and show these buttons, but not the attribution/scale". The even split, the camera and dropping the full-screen lift for two charts are Claude's, for review on the PR
- Issues and PRs: PR #1101, #837, #696
- Cited in code as: record 0467
- Guide: [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `useResultsLayout.ts`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `resultsSheet.ts`; [`STYLES.md`](../STYLES.md), the layers; [`USAGE.md`](../USAGE.md), the results on a phone

## Context

A phone's sheet had a full stop 146px down the map: the two rows, 98px, and the 48px band the scale and the (i) stand in. A drag let go above it fell back to it. Chart rested there and Both did not: Both opened at the sheet's rest, which is sized for the table alone, so the chart and the table each came out at or near their 120px floor. With two charts or more Both opened at full screen instead, over the chips.

## Decision

- **The full stop is one 6px gap under the chips**, 104px down (`DRAGGED_MAP_PX`). It is one stop for every view, so a drag let go between it and the top snaps there.
- **The scale and the (i) go under the sheet.** They rise with it as far as they did, one band under the rows (`FOOT_MAP_PX`), and a higher sheet covers them. They are back as soon as it is lowered. The attribution is a licence term, and what it credits is the map: at this stop 6px of map shows between the chips and the sheet, and full screen already covered both (record 0259).
- **Both rests at the stop as Chart does**, whether it is pressed or saved from an earlier visit. The chart and the table take half each of what the stop leaves, and the divider trades between them.
- **Both opens there with any number of charts.** Record 0371 lifted it to full screen with two, because two charts need about 236px and a resting sheet could not give it. The stop can, and it keeps the chips in reach.
- **Each view keeps its own height**, as at a desk (record [0465](0465-each-desk-view-has-its-own-height.md)): a drag in Chart or Both leaves Table's alone, and that view comes back where the drag left it. A phone forgot a drag on Chart when Chart was left (record 0155), and did so for Both in this PR's first cut: "Why are these not behaving the same? Desktop is the preferred logic" (TJ, 2026-12-18). A sheet let go at the stop rests there again, whatever the screen's height becomes.
- **A double press on the map's grip in Both puts the sheet back at the stop**, with both halves as they opened. At a desk it still puts the chart back alone.
- **The camera frames for Table's rest in every view.** It framed above the full stop for Chart, which left a 48px strip to frame in and would now leave 6px.
- **With the forecast player on, the stop is lower**, as it was: the scale's band and the player's room over it stay clear, so a chart and its playhead are on screen together. The player is off until the reader turns it on (record [0462](0462-the-forecast-player-starts-off-on-every-device.md)).

## Evidence

Computed from the layout constants, 2026-12-18, on a map 844px tall. The stop leaves Both 605px, 302 for the chart and 303 for the table, where the rest left 135 and 120. Chart alone goes from 587px to 629.

## Alternatives rejected

- **Raising the scale and the (i) with the sheet**: they would stand on the chips.
- **Both at the old stop, 146px down**: it fixes Both, but keeps a strip of map for a scale with nothing to measure, and a drag above it still snaps down.
- **Both at full screen**: it covers the chips.

## Consequences

A place searched for while Chart or Both is up is framed behind the sheet, and shows when the sheet is lowered or Table is picked. `useResultsLayout.test.tsx` holds the split, each view's height and the reset, `resultsSheet.test.ts` the stop and the foot under it, and `chartTap.spec.ts` the sheet's top against the chips and what covers the scale and the (i) in a browser.
