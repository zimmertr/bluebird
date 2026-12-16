# 0457. Every phone sheet wears one head

- Status: Accepted; amends [0431](0431-a-phones-legend-leaves-the-map-usable.md) (the head band is no longer the legend's alone) and [0450](0450-a-menu-in-the-controls-sheet-is-a-page-of-it.md) (a page and a sheet share their head)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085, comparing the score's explanation opened from a marker card with the same one opened from the Metrics tab: "Bluebird Score appears as a drawer menu from metric menu or a side menu from control panel/metrics section. This is inconsistent.", then choosing one head for every sheet over opening the explanation as its own sheet from Metrics too
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0457
- Guide: [`docs/STYLES.md`](../STYLES.md), Menus; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `BottomSheet.tsx`, `SheetPage.tsx`

## Context

On a phone a menu opened inside the Controls sheet is a page of it (record 0450): its title on the cards' head band in a tab's 14px bold, with a back arrow. A menu opened anywhere else is a sheet of its own, and those kept a plain top, the name in the subheading's type on the panel, unless the sheet was the legend's (record 0431). So the score's explanation, which opens from the Metrics tab and from a marker card, wore two heads.

## Decision

- Every phone sheet's grip and title row stand on the cards' head band, and its name wears a tab's height and type, as a page's title does: `BOTTOM_SHEET.head` and `BOTTOM_SHEET.title`, which `CONTROLS_SHEET.head` and `SHEET_PAGE.back` read.
- A page of the Controls sheet keeps its back arrow and its slide from the side, since it is one step into that sheet. A sheet of its own has no arrow, as nothing stands behind it.

## Alternatives rejected

- The explanation as a sheet of its own from Metrics too, over the Controls sheet. The model list and the aggregates open as pages there, so the explanation would have been the one menu in Controls that did not.
- Pages on the plain top. The band is what a desk's cards and the Controls sheet's tabs stand on.

## Consequences

- Layers, Messages, the results bar's menus, the chart's metric list and the score's explanation are a band taller at the top, about 8px.
- `styles.test.ts` holds the page's head and title to the sheet's, and `BottomSheet.test.tsx` holds a plain sheet to the band.
