# 0478. A column choice is kept in a window's columns

- Status: Accepted
- Date: 2026-12-18
- Decider: the maintainer (TJ), on 2026-12-18, after a **Current** report opened without five of its metrics and **Reset all** brought them back
- Issues and PRs: PR [#1122](https://github.com/zimmertr/bluebird/pull/1122)
- Cited in code as: record 0478
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useTableView.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

A report over a window has up to four columns a metric: an average, a minimum, a maximum and, for precipitation and snowfall, a total. A report over a single hour has one, drawn under the average's key because every aggregate is the same number there. The Columns picker's choice and the dragged order were stored as whatever keys the report on screen listed, and read back by key. Read in the code on 2026-12-18, that lost columns in three ways:

- A reader who kept `Wind · Max` and hid `Wind · Avg` had no wind at all over a single hour.
- A reader at the default who unticked one column over a single hour stored the averages alone, so the next window report had no minimum, maximum or total.
- A first drag over a single hour stored an order naming the averages alone, so the next window report stood each average apart from its own minimum and maximum.

## Decision

- The choice and the order are always kept in a window's columns.
- Over a single hour a metric is shown, and its box ticked, when any of its columns is chosen.
- Ticking or unticking a metric over a single hour ticks or unticks all of its columns. A metric whose box was not pressed keeps the columns it had.

## Consequences

- A choice stored before this change is read as it stands. One that already holds the averages alone can't be told from a deliberate one, so **Reset all** is what puts it right.
- Hiding a metric over a single hour and showing it again shows all of its columns over a window, whichever of them were chosen before.

## Alternatives declined

- Two stored choices, one for a single hour and one for a window. A reader who hides AQI wants it hidden in both, and would have to hide it twice.
