# 0399. The radii are three roles, and the phone's floating Analyze is a pill

- Status: Accepted
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 22: "Keep roles, fix stray"
- Issues and PRs: PR #1048
- Cited in code as: record 0399
- Guide: [`docs/STYLES.md`](../STYLES.md)

## Context

TJ asked whether the corners were consistent. They are three deliberate roles: a pill for what stands on the map and presses (chips, map buttons, the search pill), 12px for a surface (cards, menus), and 6px for a control inside one. The one stray was the phone's floating Analyze at 16px, a Material extended button's corner.

## Decision

- Keep the three roles.
- The phone's floating Analyze and its count wear the pill (`ANALYZE_SPLIT.fab`, `runFab`, `countFab`).

## Consequences

- Every floating control on a phone's map is a pill.
