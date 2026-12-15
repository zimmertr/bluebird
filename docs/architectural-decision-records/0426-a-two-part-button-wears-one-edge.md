# 0426. A two-part button wears one edge

- Status: Accepted; amends [0377](0377-analyze-is-a-split-on-the-map-and-the-messages-a-menu.md) (the count half's edge)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: the search pill and the Analyze split looked as if their two halves were different sizes until they were pressed. Told why, he chose one blue edge for both
- Issues and PRs: PR #1048
- Cited in code as: record 0426
- Guide: [`docs/STYLES.md`](../STYLES.md), `ANALYZE_SPLIT` and the phone map's rows

## Context

Both buttons have a half in the accent fill and a dark half, and both halves are 32px tall with a 1px edge. The accent half's edge is its own fill's colour, since the maintainer asked on 2026-12-11 for a lit half to be blue to its full height. The dark half's edge stayed the chips' grey, which is close to nothing against the pale map. So the blue read as 32px and the dark as 30px. Focusing the field or opening the messages turned that edge blue too, and the halves matched.

## Decision

- While one half is in the accent fill, the whole button's edge is that fill's colour.
- The search pill's edge is the accent while its controls button is lit and the chips' grey while it is not.
- The pill's edge is drawn over its contents rather than as its border, so the controls button is exactly the pill's box at any zoom. It had reached over a 1px border with a -1px margin, and a zoomed browser draws a border in whole device pixels but not a margin: at 125% the blue half stood 0.25px past the pill at the top and at the foot (measured 2026-12-15).
- Typing in the search field still turns the edge to the brighter accent ink. It is keyed on the field itself now, so pressing the controls button beside it no longer lights the edge as if the reader were typing.
- The count half's edge is always the accent, since it only stands beside Analyze. While Analyze is greyed it fades to the same 40%.
- The hairline between Analyze and the count stays, so the two part when both are blue, and stands inside the edge. It was a 1px gap between the halves, which cut the edge at the top and at the foot.

A grey edge around both halves would match as well, and is the look the maintainer had asked to remove. No edge on the dark half would leave a white half on a pale map in the light theme.

## Consequences

- The edge that says the field has the keyboard is a step brighter than the one that says the controls are open, where it used to be blue against grey. The caret, and the controls button folding to its ☰, say it too.
