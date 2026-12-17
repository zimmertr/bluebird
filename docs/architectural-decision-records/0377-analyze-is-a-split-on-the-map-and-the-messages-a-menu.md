# 0377. Analyze is a split on the map, and the messages are a menu

- Status: Accepted; amends [0028](0028-notices-below-analyze.md) (the list hangs from Analyze on the map, not the panel), [0208](0208-analyze-button-counts-the-messages.md) (the count is the split's second half, not a badge at the button's corner), [0210](0210-blockers-are-errors.md) (a blocker's red is its mark, not a filled disc) and [0233](0233-a-failed-run-opens-its-messages.md) (a desk's panel no longer opens again on a failure); amended by no line between a group's rows, record [0378](0378-a-desks-search-pill-is-392px-with-a-magnifier.md); amended by one edge for both halves, record [0426](0426-a-two-part-button-wears-one-edge.md). Amended by [0448](0448-a-phones-analyze-ends-the-chip-row.md) (a phone's split ends the chip row too)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: "Option A with the split button" for Analyze at the end of a desk's chip row, and "This seems like a good change. Build it and we can iterate from there." for the list, with its group headings and change labels approved in the PR's strings table
- Issues and PRs: PR #1048
- Cited in code as: PR 1048, record 0377
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `AnalyzeSplit.tsx`, `MessageList.tsx`, `MapRows.tsx`, `MapStage.tsx`, `PhoneFoot.tsx` and `PanelFooter.tsx`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useOpenOnFailure.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `notices.ts`, `panelMessages.ts` and `tourSteps.ts`; [`docs/USAGE.md`](../USAGE.md); [`docs/STYLES.md`](../STYLES.md)

## Context

PR #1048 moved the map's chrome onto chips and a search bar, and the message list no longer sat right beside them. Each message was a tinted box with a border in its severity's colour, stacked under the panel's Analyze button with a filled badge at the button's corner. At a desk Analyze lived at the foot of the controls card, so a shut card hid both the button and its count, and a failed run opened the card again to show the list. Every other menu on the map is a card of plain rows under a heading.

## Decision

- **Analyze is one split control on the map at both widths.** At a desk it is the last chip in the Legend and Layers row; on a phone it stands where the floating Analyze stood. The run half is the accent fill, greyed while a blocker holds it. The count half shows the worst message's mark and the count, and opens the list. With no message the count half is not drawn.
- **The controls card carries no Analyze.** Its foot keeps the four links.
- **The list is a menu.** Messages are grouped under **Blockers**, **Failures** (failed runs, checks, lists and layers), **Changes** and **Notes**, one word each so the four read alike (the maintainer, 2026-12-11). Each row is a mark, the words and an × for anything but a blocker. A desk's card hangs under the split at 340px; a phone's is a sheet headed Messages.
- **A change since the last analysis lists under a short label**: Forecast range, Forecast model, Search area, Destination types or Destinations. Its sentence stays in the live region, so a screen reader still hears why.
- **A kind is told by shape as well as colour.** An error is a disc with a bang, a warning a triangle, a note a ringed i, a change a dot in a halo in the accent's ink.

### Claude's choices

- A change is its own severity, `pending`, ranked under a warning and over a note, because a change is a reason to run rather than a fault, and it wears the accent the map's pending dots wear.
- The arrival animation (#834) moved from the badge to the mark on the count.
- A failed run opens the list from the split at either width; a desk's card stays as the reader left it.
- The tour's Analyze and Messages steps light the split on the map and open no card at a desk.
- The score card's link became a sentence while the list was rebuilt: `More on the Scoring page.`, its last words the link (the maintainer, 2026-12-11, record 0366).

## Evidence

- `AnalyzeSplit.test.tsx` holds the two halves, the blocked press, the count, the failure opening and the live region; `MessageList.test.tsx` holds the groups, the labels, the marks and the ×; `notices.test.ts` holds the grouping; `styles.test.ts` holds the split's shapes, the marks' inks and their 3:1 on the count and the menu in both themes.
- The browser suite's `messages.spec.ts` and `failureOpens.spec.ts` drive the split and the list at a desk and on a phone.

## Consequences

- A greyed Analyze no longer reads as a red disc; the red is the mark beside the count.
- The lint checks that guarded the old boxes (`style-analyze-badge`, the `NOTICE` bans) are replaced by `style-analyze-split`, `style-message-list`, `style-notice-once` and `style-live-region` over the split and the list.
