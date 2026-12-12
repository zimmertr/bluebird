# 0396. Every column header keeps its unit on its name's line

- Status: Accepted; amends [0388](0388-a-metric-run-keeps-its-units-inline-and-draws-its-edges.md) (it held for a metric's run only) and [0304](0304-the-refreshed-look-and-a-denser-table.md) (no header splits its unit onto a second line)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four items 12 and 21
- Issues and PRs: PR #1048
- Cited in code as: record 0396
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ResultsTableHeader.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

Record 0388 put a metric run's units beside their names, and the columns that stand alone (`Elevation (ft)`, `Wildfire (mi)`, `Closure (mi)`, and every metric of a single-hour report) kept theirs on a second line. TJ asked for one rule.

## Decision

- Every header sets its unit beside its name, in the micro step at the normal weight (`TABLE.headUnit`), and `headUnitInline` is gone.

## Consequences

- Headers are one line, and a phone's narrow columns are a little wider for it.
