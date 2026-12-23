# 0434. A row in the table and its marker on the map light each other

- Status: Accepted
- Date: 2026-12-15
- Decider: the maintainer (TJ), taking one idea from PR #965: "Agree with Row and marker link, lets include that in this next PR. That's a good feature."
- Issues and PRs: #1070, PR #1085, #956, PR #1114
- Cited in code as: record 0434
- Guide: [`docs/USAGE.md`](../USAGE.md), Results Table; [`docs/STYLES.md`](../STYLES.md), `TABLE.row`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useHoverLink.ts`; [`map/`](../../frontend/src/map/CLAUDE.md) guide: `resultsLayer.ts`

## Context

The table and the map show the same places, and to find a row's marker a reader pressed the row, which moves the map, or read labels until one matched.

## Decision

- While the pointer is on a row, its marker wears a blue ring. While it is on a marker, its row is tinted the same blue, the accent at 20%. The grey a row takes under the pointer was too faint to find from the map (seen on the preview, 2026-12-15).
- The chart and the summary do the same (the maintainer, 2026-12-18, PR #1114: "Hovering over a destination in the table activates its corresponding map marker. I think that this should happen on the Chart and Summary too."). The nearest line to the pointer rings its marker, and so does its chip under the chart, a name in the summary's paragraph and a pick under it. A marker tints its chip and underlines its name in the summary. It lights no line, since the chart would redraw for every marker the pointer crossed.
- Neither moves anything: the map does not pan and the table does not scroll. A press still does that.
- Only a mouse or a pen sets it. A finger has no hover, and a tap would leave the ring behind.
- The ring is 3px of `#0ea5e9` outside the marker's white stroke, one value for both themes because the map's ground ignores the theme.
- Both halves write to the page without React: a feature-state on the map and a `data-hot` attribute on the row. The table is memoized (record [0041](0041-heavy-components-memoized.md)), and a key held in state would render every row for each marker the pointer crossed.

## Consequences

- A marker's feature and a table's row are known by one key, `geoKey`. A row drawn without it would not light.
- A marker whose row is scrolled out of sight lights a row nobody sees.
