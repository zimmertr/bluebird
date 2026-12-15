# 0436. The tutorial lights a whole button, a whole column and a whole tab

- Status: Accepted; amends [0151](0151-spotlight-pads-rounded-targets.md) (what a section's and a column's light covers)
- Date: 2026-12-15
- Decider: the maintainer (TJ), reviewing the tutorial
- Issues and PRs: #1070, PR #1085
- Cited in code as: TJ, 2026-12-15
- Guide: [`docs/USAGE.md`](../USAGE.md), Tutorial; [`frontend/src/`](../../frontend/src/CLAUDE.md) guide: the tutorial's bullet

## Context

Three steps lit part of what they described: the Analyze step stopped short of the message count, the Bluebird score step lit the column's heading alone, and on a phone a section's light had more room under it than over it.

## Decision

- The Analyze step lights the whole button, its message count included. The Messages step after it lights the count alone, since that is what it describes.
- The Bluebird score step lights the column from its heading to the last row in view.
- A section's light runs the panel's full width and leaves the same room above the section as below it.
