# 0373. The markers wear the window until the reader picks an hour

- Status: Accepted; amends [0016](0016-overlays-not-knobs.md) (what the forecast player shows before it is used)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: the markers wear the same numbers as the table until the reader scrubs or presses play, a new analysis puts them back, and the rule holds for every ranking
- Issues and PRs: PR #1048, #121
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useTimeline.ts`

## Context

With the forecast player on, which is the default at a desk, the markers wore the hour under the playhead from the moment a report landed. The playhead starts at the window's first hour, usually midnight. TJ ranked three peaks by the Bluebird score: Mount Si scored 88 and was green in the table, but its marker was yellow. The map was showing Saturday at 12 AM, a dark hour that scores low, and nothing on the screen said so. Every metric had the same mismatch: a precipitation ranking showed one hour's rate on the map beside the window's total in the table.

## Decision

- **The window first.** Until the reader picks an hour, the markers, the legend, the forecast grid and the chart wear the window's numbers, as the table does. The chart draws no playhead line.
- **What picks an hour.** Dragging or stepping the scrubber, pressing play or Space, or clicking the chart, while the bar is on the forecast axis. Radar's playhead picks no hour of the report.
- **A new report starts over.** A new analysis returns the playhead to its first hour and the markers to the window.
- **Every ranking.** The rule holds for the score and for every metric.

## Evidence

- TJ's screenshot of 2026-12-11: Mount Si / qʷəlbc̓ scored 88 (green) in the table and wore yellow on the map, under a legend running 0 to 85.
- `fillColor` in `utils/resultFeatures.ts` colours by `score_hours[hourIndex]` whenever an hour is given, and `useTimeline` gave one whenever the bar was on the forecast axis.

## Consequences

- `useTimeline` keeps whether an hour has been picked and hands `playbackIndex` as null until one has. Its `setFrameIndex`, `setPlaying`, Space and `movePlayheadTo` pick one. Nothing else changes: every reader of `playbackIndex` already treated null as the window.
- The bar's readout still names the first hour before anything is picked.
