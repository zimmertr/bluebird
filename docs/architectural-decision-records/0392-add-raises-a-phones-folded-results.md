# 0392. On a phone, Add raises the folded results and keeps the card open

- Status: Accepted; amends [0143](0143-row-opens-its-popup.md) (an Add on a phone raises the sheet before the card is fitted over it)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 20: "Add opens it, card stays"
- Issues and PRs: PR #1048
- Cited in code as: record 0392
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useRowFocus.ts`, `useResultsLayout.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapStage.tsx`, `MapView.tsx`

## Context

Since 2026-11-04 a map tap lowers a phone's results sheet. So a reader who tapped a peak and pressed Add saw the sheet folded, and the pending row they had just added stayed out of sight until they raised it by hand.

## Decision

- Add on a phone raises a folded results sheet (`raiseSheetThen` in `useRowFocus`, through `useResultsLayout.expand`).
- The card stays open, and once the sheet is up the map fits the open cards above it again (`refitCards`).
- A desk, or a sheet already up, changes nothing.

## Consequences

- The pending row is on screen the moment it is added, and Analyze, which record 0385 already opens folded results for, finds it there.
