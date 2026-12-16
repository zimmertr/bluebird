# 0445. A desk's credits fold behind the (i), as a phone's do

- Status: Accepted; amends [0432](0432-the-credits-read-as-one-set.md) (the desk's line goes; the card serves both widths) and [0174](0174-desk-map-rows.md) (the buttons' column stands in the corner with nothing under it, and the scale moves to the bottom left); amended by [0448](0448-a-phones-analyze-ends-the-chip-row.md) (the (i) stands before the scale) and [0453](0453-every-credit-on-the-credits-card.md) (the card opens over the (i) and leaves it and the scale in place)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on the preview of #1085: "Why don't we just bring the mobile design to desktop? Map scale on bottom left with (i) next to it that opens to attribution menu when clicked? And is automatically dismissed when you click elsewhere in the app?"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0445
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; [`map/`](../../frontend/src/map/CLAUDE.md) guide: `controls.ts`, `creditCard.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapCorner.tsx`

## Context

Record 0432 drew a desk's credits as one line on the map, on a 40% band, with a halo round each word so 11px type could be read over any ground. The halo made the line the sharpest thing on the map. The maintainer's words for it were "extremely high contrast and hurts my eyes".

## Decision

- The scale stands at the map's bottom left at every width, with the (i) beside it. The (i) opens the card a phone already had: the logo and the name on the head band, then one credit a line.
- A press anywhere else, Escape or a drag of the map folds the card. A press on the map does only that (record [0437](0437-a-tap-that-dismisses-does-nothing-else.md)).
- The compass, 3D, locate and zoom buttons stand in the bottom right corner, 12px in, with their foot level with the scale.
- A desk's controls card and legend stop 44px over the map's foot: the scale's 22px, the 10px under it and the map's 12px inset. They stopped at 36 and 24.

## Evidence

Read 2026-12-15: the OpenStreetMap Foundation's attribution guideline, last edited 2026-09-10, lets an interactive map fold its credit behind an (i) once the reader has dismissed it, moved the map or had it up for five seconds, and lets a splash or start-up screen carry the credit in place of the map, on any device. The welcome message carries `© OpenStreetMap contributors` (record 0432).

## Alternatives rejected

- The line with a softer halo, or none. Without one the words read about 2.5:1 over the light map in the dark theme, so the choice was between hard to read and hard to look at.

## Consequences

- One attribution control, added once. `MapView` no longer adds a second one when the window crosses 1024px.
- Someone who arrives on a share link sees no welcome message, so their first sight of the credits is the (i).
