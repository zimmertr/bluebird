# 0450. A menu opened in the Controls sheet is a page of it

- Status: Accepted; amends [0136](0136-phone-menus-are-bottom-sheets.md) and [0252](0252-every-trigger-is-one-component.md) (a menu opened inside a sheet is no sheet of its own). Amended by [0457](0457-every-phone-sheet-wears-one-head.md) (every sheet wears the page's head)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on an interactive mockup: "I also don't like how List and Model dropdowns are shown to the user as drowndown menus, but when you click on them they don't drop down. Instead, they pull a menu up from the bottom."
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0450
- Guide: [`docs/STYLES.md`](../STYLES.md), Menus; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `SheetPage.tsx`, `BottomSheet.tsx`, `Menu.tsx`

## Context

The model field and each Metrics row's aggregate opened a second bottom sheet over the Controls sheet. The field wore a dropdown's chevron, pointing down, at a list that came up from the screen's edge.

## Decision

- Inside the Controls sheet, a menu takes the sheet over as a page. Its title stands where the tabs were, behind an arrow that goes back to them, and **Done** still shuts the sheet.
- The field's chevron points right, at what a press opens.
- The sheet keeps its height, so nothing but its contents changes.
- Picking a row goes back to the tab. In the model list, the boxes that compare models leave the page open, as they leave a desk's menu.
- Escape goes back one step before it shuts the sheet.

## Consequences

- The choice is made in `Menu.tsx` from a context the Controls sheet provides, so no caller knows which of the three shapes it opens in. The results bar's and the chart's menus are still bottom sheets, since no sheet holds them.
