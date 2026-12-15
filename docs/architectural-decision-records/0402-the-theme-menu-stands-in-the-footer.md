# 0402. The theme menu stands in the panel's footer

- Status: Accepted; amends [0303](0303-the-theme-follows-the-device-until-the-reader-picks.md) (where the menu stands); amended by the button's 24px face, 14px glyph and the links' ink, record [0407](0407-the-theme-button-sits-with-the-footer-links.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 24: "Card footer"
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PanelFooter.tsx`, `ThemeMenu.tsx`, `AppDrawer.tsx`

## Context

The theme menu stood in the card's header beside the × at a desk, and beside Done in a phone's Controls sheet. With the × gone (record 0401) it stood alone in the header, a set-once preference in the place a reader looks first.

## Decision

- The menu stands at the end of the footer's row, after Tutorial, Scoring, Privacy and Terms, at both widths (`ControlPanel`'s `theme` prop).
- A phone's Controls sheet carries no title-row actions; its rows still open in a sheet headed Theme.

## Consequences

- The header is the name alone, and the footer holds everything a reader sets once or reads beside the app.
