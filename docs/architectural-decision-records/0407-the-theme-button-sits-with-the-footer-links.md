# 0407. The theme button sits with the footer's links

- Status: Accepted; amends [0402](0402-the-theme-menu-stands-in-the-footer.md) (the button's size, glyph and ink); amended by one card anatomy for the controls and the map, record [0416](0416-one-card-anatomy-for-the-controls-and-the-map.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 24, from the round five lab's export: footer's far right, framed 24px, 14px glyph, the links' ink
- Issues and PRs: PR #1048
- Cited in code as: record 0407
- Guide: [`docs/STYLES.md`](../STYLES.md); [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ThemeMenu.tsx`

## Context

At the end of the card's footer the theme button was the framed face at 32px with a 16px glyph in the soft ink. The maintainer found it much larger than the links beside it and asked for it more subtle and blended. A lab offered four placements, its old place at the header's top right among them, four shapes, four glyph sizes and three inks.

## Decision

- The button keeps its place at the footer's far right.
- It is the framed face at 24px (`MENU_TRIGGER.header`), with the 14px glyph of a mark in a line (`ICON.inline`) in the links' ink, `ink-mid`.
- Its press stays 24px on a mouse and 32 under a finger (`PRESS_24`), as the framed role's is.

## Consequences

- The footer reads as one line of links with a small control at its end.
