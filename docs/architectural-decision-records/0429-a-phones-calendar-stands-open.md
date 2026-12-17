# 0429. A phone's calendar stands open in the Forecast tab

- Status: Accepted; amends [0129](0129-calendar-as-a-field-and-popover.md) and [0136](0136-phone-menus-are-bottom-sheets.md) (a phone's calendar is in its tab, with no field and no sheet)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on the mockup, with When and Hours kept above the calendar as a desk has them
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0429
- Guide: [`docs/USAGE.md`](../USAGE.md), When; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `ForecastCalendar.tsx`, `ForecastSection.tsx`

## Context

The calendar was a field that opened a second sheet, titled When, over the Controls sheet. Picking a weekend took a press on the field, two on the days and one on Done, in a sheet over a sheet. With the sections on tabs (record 0427) the Forecast tab had the room for the calendar itself.

## Decision

- On a phone the calendar is always open in the Forecast tab, with When, Hours, Start and End over it in the order a desk's popover has them. There is no field to press and no sheet to close.
- The calendar is there under **Current** too. Pressing a day chooses **Dates**, and Hours greys until one is picked, since there is no day for it to narrow.
- Shutting the sheet with **Dates** chosen and no day picked goes back to **Current**, as shutting a desk's popover does.
- It scrolls with the tab and has no scroll of its own.
- A desk keeps its field and popover, because its card has the other two sections to show.

## Consequences

- A change to the window applies as it is made, as it did in the sheet. Analyze still spends.
