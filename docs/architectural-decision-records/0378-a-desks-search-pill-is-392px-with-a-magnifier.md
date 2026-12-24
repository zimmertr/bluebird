# 0378. A desk's search pill is 392px, with a magnifier and a shorter summary

- Status: Accepted; amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the card is 392px, not 361px), [0375](0375-the-controls-open-from-the-search-bars-left-end.md) (the magnifier stands beside the controls button) and [0377](0377-analyze-is-a-split-on-the-map-and-the-messages-a-menu.md) (no line between the rows of a message group); amended by the summary's inks and what it cuts, record [0382](0382-the-summarys-model-gives-way-and-shares-the-windows-ink.md), and by [0497](0497-a-desks-controls-button-is-230px-and-its-bar-414px.md) (the pill and the card are 414px)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from a mockups page: the magnifier with the summary cutting "when needed, but cutting should be rare"; the window spelt `Dec 12–13` with a dot before the model rather than a pipe; a 392px pill with the card widened to match; and no line between the rows of a message group, which "looks strange now that the sections are partitioned"
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapRows.tsx`, `SearchBox.tsx`, `AppDrawer.tsx` and `MessageList.tsx`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `controlsSummary.ts`; [`docs/STYLES.md`](../STYLES.md)

## Context

Record 0375 made the controls button the search pill's left end at a desk and left the magnifier out, because its 24px would cut the commonest summary, `Dec 12 to 13 NOAA GFS` (133.2px). Without it the pill's right half read as a plain label. The pill and the card under it were 361px.

## Decision

- **The magnifier stands between the controls button and the field.**
- **The summary is shorter.** The window takes an en dash, `Dec 12–13`, `Dec 30–Jan 2`, and a middle dot in the model's ink stands before the model: `Dec 12–13 · NOAA GFS`. The dot is hidden from a screen reader, which hears the button's name. Model names stay whole.
- **The pill and the card are 392px.** The summary then has 155px, which holds every single day and same-month range with every model but Meteo-France ARPEGE. A month-crossing range with UK Met Office or ARPEGE, and a window carrying a year, cut.
- **No line between the rows of one message group.** The rule between groups stays.

## Evidence

Widths measured on the PR preview on 2026-12-11 in the app's Inter at 12px: the placeholder 134.9px; `Dec 22–28 · UK Met Office`, the widest same-month summary, 151.3px; `Nov 30–Dec 3 · UK Met Office` 170.5px; the ARPEGE summaries 172 to 290px. The spellings compared: `to` with full names needed up to 173.1px, an en dash saved 5 to 12px, a pipe or dot costs 7.3px, and short model names (`GFS`) would have saved about 40px; TJ kept the full names.

## Consequences

The card's content is 358px, over the 327px a phone's every control is measured at, so no control's width moves; the labels take the room. Every desk layout reading `DESK_CARD_W_PX` (the legend's breakpoints, the framing padding) moves with it.
