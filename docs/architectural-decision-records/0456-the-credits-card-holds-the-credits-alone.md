# 0456. The credits card holds the credits alone

- Status: Accepted; supersedes [0405](0405-the-apps-mark-leads-the-credit-line.md) (the app's mark heads the credits)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "I think we can move the Bluebird Forecast header from the attribution menu. The reason we added that before was to add branding to the web app when the control panel is closed but now the attribution menu is closed most of the time", then choosing no header over a plain word in its place
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0456
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; [`map/`](../../frontend/src/map/CLAUDE.md) guide: `controls.ts`

## Context

The logo and `Bluebird Forecast` joined the credits so the app's name stood on screen while the controls were shut (record 0405). Since records 0445 and 0453 the credits fold behind the (i) at both widths and open only when pressed, so the name stood on screen only while a reader looked at the credits. The controls card opens under its own header with the logo, the name and `Weather Window Finder`, and the browser tab carries the name too.

## Decision

- The card the (i) opens holds the credits, one a line, and nothing over them at both widths.
- No heading takes the mark's place. The (i) that opens the card says what it holds.
- A screen reader hears what it did: the mark was hidden from it, and the (i) keeps the library's own name.

## Consequences

- The card is a head band shorter.
- `creditMark` and `MAP_CREDIT`'s `mark`, `logo` and `word` are gone, and `styles.test.ts` holds `MAP_CREDIT` to the button and the card.
