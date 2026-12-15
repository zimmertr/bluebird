# 0356. The desk panel closes when a run finishes, and the results take the window's width

- Status: Accepted
- Date: 2026-12-08
- Decider: the maintainer (TJ), 2026-12-08, who named the panel's width after a run as a fault of the layout on `main` ("Sidebar takes up too much screen space post-analysis") and chose `Close on every run` over closing on the first run alone
- Issues and PRs: #825, PR #1048
- Cited in code as: record 0356
- Guide: [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `App.tsx`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapRows.tsx`; [`docs/USAGE.md`](../USAGE.md), Analyze

## Context

At a desk the panel is docked beside the map, 360px wide, and it stayed open after a run. The map and the results under it shared what was left, so on a 1389px window the table had 1029px and scrolled sideways through its columns while a panel the reader had finished with stood beside it. A phone never had the problem: its panel is a sheet, and a committed report has shut it since the sheet shipped (#696).

The maintainer compared `main` with the two #825 layouts (PR #959 and PR #965) on 2026-12-08. What #959 did better after a run was this alone: the controls got out of the way, the results spanned the window, and more columns showed. Its cost was that every change to a setting took more presses, because its controls lived in a floating card. So the maintainer kept `main`'s panel and asked for the one behaviour.

## Decision

- **A committed report closes the desk panel.** `App.tsx` closes it in the effect that already closed the phone's sheet, keyed on `analysisSeq`, which moves only when a run commits. Every committed run closes it, a first run and a re-run alike.
- **A run that does not commit leaves it open.** A cancel puts the previous report back and changes nothing (record 0093), the panel included. A failure opens the message list in the panel (record 0233), so the panel stays.
- **The summary chip on the map opens it again.** The chip that names the search (`MapRows`) has always reopened a shut panel. Its accessible name is now `Open controls: ` followed by the words it shows, so the name a voice-control user says starts with what the button does and holds the text on screen (WCAG 2.5.3).
- **The tour opens the panel for the steps that point into it.** `stepLayout` asks for the panel open on a panel step at a desk, since the tour's demonstration report would otherwise have closed it under the card that describes it.

## Evidence

- The results table at 1389px: 1029px beside the open panel, the full 1389px with it shut. Not re-measured in a browser for this record: the widths are the window's less the panel's 360px.
- Sixteen browser specs pressed a panel control after a run and failed when the panel shut. Each now opens the panel first through `openControls` in `e2e/fixtures.ts`, which is what a reader does.

## Alternatives rejected

- Closing on the first run alone: a reader who reopens the panel to change the window and runs again gets the same narrow table back (the maintainer, 2026-12-08).
- Narrowing the panel to a rail after a run: a third state of the panel to design and test, for the room a shut panel already gives.
- #959's floating card: more presses for every setting (the maintainer, 2026-12-08).
