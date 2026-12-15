# 0430. A phone's Forecast and Metrics controls draw 24px in rows 32px apart

- Status: Accepted; amends [0223](0223-finger-controls-draw-32.md) (the two tabs' controls)
- Date: 2026-12-15
- Decider: the maintainer (TJ), who asked for a layout made for a phone, and for more room over Clear filters at both widths
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0430
- Guide: [`docs/STYLES.md`](../STYLES.md), the touch targets row of the roles table; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MetricsTable.tsx`, `PanelSection.tsx`

## Context

Record 0223 drew every control a finger presses 32px tall, and the Metrics table's rows were 32px with 6px between them. Boxes that tall and that close read as one block, and the table ran past the foot of the sheet.

## Decision

- In the Forecast and Metrics tabs a control draws 24px, and the rows keep a 32px pitch. The 8px between two boxes is the spacing WCAG 2.2 SC 2.5.8 asks of a 24px target.
- The size is one variable, `--tap`, which `CONTROLS_SHEET.dense` sets for the two tabs. A menu opened from one of their controls is drawn on the page, outside that box, so its rows stay 32px.
- The Destinations tab keeps 32px: its controls are few and stand apart.
- `Clear filters` stands further from the last metric, on a phone and at a desk, so it reads as the table's own button and not as one more row.

## Consequences

- All of Metrics fits a 390 by 760 map under record 0427's 194px.
- A control added to either tab takes the 24px from its tap role. One that spells its own height would not.
