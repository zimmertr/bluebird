# 0395. Every metric reads Avg, Min, Max, Total

- Status: Accepted
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 14
- Issues and PRs: PR #1048
- Cited in code as: record 0395
- Guide: [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `tableColumns.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

The aggregates had no one order: AQI read Avg, Min, Max, temperature Min, Max, Avg, and precipitation led with its Total. Nothing chose that; each family kept the order it was added in.

## Decision

- Every family's columns run Avg, Min, Max, then Total where it has one (`COLUMNS`).
- The table, the cards' Forecast grid, the CSV and the Columns picker all read that one list, so they follow it together.

## Consequences

- A reader who learns where the average stands in one family finds it there in every family.
- A CSV's column order changes; the columns' names do not.
