# 0369. Every icon button is framed or a dismiss

- Status: Accepted; supersedes the one close in 0222; amends 0257 (the panel header's buttons wear the frame again); amended by the corner button stands over the fold marks, record [0421](0421-the-corner-button-stands-over-the-fold-marks.md)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 plan signed off on 2026-12-09 (feedback item 16): two icon-button roles, which buttons take which, a 16px glyph in a framed button and 12px in a dismiss, each glyph drawn once, a press of at least 24px, the three exceptions, and a lint rule. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048
- Cited in code as: PR 1048, task 9
- Guide: [`docs/STYLES.md`](../STYLES.md), `ICON_FRAMED`, `ICON_DISMISS`; [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `styles.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `icons.tsx`

## Context

A read of the code found the × drawn at 10, 12 and 16px in eleven looks: bare in the tutorial and the search, a framed square on the pinned chart card, an unframed square in the panel header, a field segment in the chart picker, a faint disc in a message, and the chip's own box. Record 0222 had tried to settle it with one rule, a bare × inside a card or a field and a round button in a header, and the looks had kept multiplying around it.

## Decision

**An icon button is one of two roles.**

- **Framed** (`ICON_FRAMED`): a button that stands by itself, in a raised square with a frame and a 16px glyph. A card's close, the chart's + and its pinned card's close, the results' collapse chevron, and the panel header's close. The chart's layout trigger and the header's theme trigger wear the same face as menu triggers.
- **Dismiss** (`ICON_DISMISS`): a bare 12px × inside the thing it removes. A chip's, a chart panel's metric, the search's text, a message's, the tutorial card's.

Each glyph is drawn once, in `components/icons.tsx`, at the step its role names. Both roles press at least 24px. Three buttons stay out on purpose: the × on a table row, shown on hover only; the map's round buttons, which are their own family; and the player's round play button. The linter's `icon-button-role` check fails a button around a close, plus or chevron glyph that names neither role.

### Claude's choices

- The framed square is 22px at a desk, a field's height, so the chart's + stands level with the picker beside it. In the panel header it is 32px (`ICON_FRAMED.header`), where it lines up with the logo. Both are 32px under a finger (record 0223).
- The 24px press comes from an invisible square centred on the glyph rather than a bigger box, so a 22px square and a chip's 20px × keep their layout.
- A dismiss names its ink, the soft ink with the accent under a pointer. The call site adds only the box its host needs (`CHIP.remove`, `CHART_PICKER.remove`, `NOTICE_DISMISS.button`), and the × in the chart picker is the role's `segment`, its focus ring drawn inside the field.
- The marker popup's × is MapLibre's button and its glyph is the font's ×. `map.css` gives it the framed face at 22px; drawing the cross ourselves would mean replacing MapLibre's close control.
- The panel header's two buttons take the frame back, which TJ had taken off on 2026-10-30. The plan names them as framed.

## Evidence

- `styles.test.ts`: both roles press 24px at a desk and 32 under a finger; the framed role is a raised square with a frame, 22px; the dismiss role has no fill, edge or corner; the glyph steps are 16 and 12.
- `frontend/tools/eslint/checks/styles.js`, `icon-button-role`, with its fixture.

## Consequences

- The header's buttons, the chart's +, the results' chevron and the score card's × all look alike.
- A message's × is 12px where it was 10, and a chip's is the soft ink.
- A new icon button that picks neither role fails the linter.
