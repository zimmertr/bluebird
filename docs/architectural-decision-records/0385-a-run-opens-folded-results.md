# 0385. A run the reader starts opens folded results

- Status: Accepted
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from the round two plan page
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useResultsLayout.ts`

## Context

Results folded before a run stayed folded after it, and the way back was the small chevron at the bar's right end, which a reader who folded them a while ago may not remember.

## Decision

When a run the reader started begins, folded results open at the height they had, at either width. Nothing else reopens them, so a fold made during a run stands.

## Evidence

Map apps raise their results for a new search (Google Maps and Apple Maps both do). A pulse on the chevron was considered and declined, as motion that repeats until someone notices it.
