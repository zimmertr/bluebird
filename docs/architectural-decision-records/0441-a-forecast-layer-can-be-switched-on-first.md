# 0441. A layer drawn from the report can be switched on before there is one

- Status: Accepted; amends [0237](0237-a-share-link-restores-what-it-can.md) (the grid's row no longer greys before a report) and [0435](0435-a-cloud-deck-layer-drawn-from-the-report.md) (nor does the cloud deck's, and it draws the first hour without the player)
- Date: 2026-12-15
- Decider: the maintainer (TJ): "why grey it out instead of just enable it but have it not show any data on the map until an analysis is performed", then "All three"
- Issues and PRs: PR #1085
- Cited in code as: record 0441
- Guide: [`docs/USAGE.md`](../USAGE.md), Map layers; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useCloudDeck.ts`, `useGridLayer.ts`, `useTimeline.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `LayersPopover.tsx`

## Context

Cloud deck, Forecast grid and Forecast player all read the report, so their rows were grey on every visit until the first analysis finished. A reader who wants fog on the map had to come back for it, and a grey row gives no reason.

## Decision

- All three can be ticked before any report. A tick fetches nothing and draws nothing, and the legend says nothing, until an analysis finishes; the grid then fetches its samples as it would for a tick made after.
- They still grey over a report that cannot serve them: an archive window for the grid, no cloud reading for the cloud deck, a single hour with no radar for the player, and a ranked metric with no number anywhere for the grid.
- With the player off, the cloud deck draws the window's first hour, which is where the player starts. It drew the middle hour, so switching the player on moved the picture.

## Consequences

- A tick with nothing under it looks, for a moment, like a layer that failed. The map has no markers either then, and the analysis is the next thing a reader does.
