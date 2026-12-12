# 0405. The app's mark stands in a desk map's bottom-left corner

- Status: Accepted; amends [0174](0174-desk-map-rows.md) (a desk's bottom-left corner holds the mark)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 26: "Mark in a map corner". Claude chose the corner and a desk alone
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapStage.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

With the controls card shut, nothing on a desk's screen said Bluebird Forecast. Google Maps and Windy keep a small mark in a map corner.

## Decision

- A desk's map stands the logo and `Bluebird Forecast` in its bottom-left corner, the credit line's twin across the map: flush, frosted, rounded on its free corner and lifted with it (`MAP_BRAND`). It takes no press and is hidden from a screen reader.
- A phone has none: its bottom-left corner holds the scale and the credit, and its sheet never carried the name.

## Consequences

- The name stays on screen at a desk whatever the card does.
- Whether a phone should carry it is open for the maintainer.
