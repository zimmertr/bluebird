# 0421. The corner button stands over the fold marks

- Status: Accepted; amends [0416](0416-one-card-anatomy-for-the-controls-and-the-map.md) (where a card's corner button stands), [0369](0369-two-icon-button-roles.md) (the framed button's ink) and [0420](0420-a-cards-section-heading-says-it-presses.md); amended by the theme button ending the footer at both widths, record [0423](0423-the-theme-button-ends-the-footer-at-both-widths.md)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: the theme button did not line up with the fold arrows under it. Asked how to fix it, he chose to move the corner in, with the arrows' size, colour and ink
- Issues and PRs: PR #1048
- Cited in code as: record 0421
- Guide: [`docs/STYLES.md`](../STYLES.md), `CARD` and `ICON_FRAMED`

## Context

Record 0420 put each section's fold arrow in the 22px framed square that the theme button and a map card's × wear. Measured in the PR preview on 2026-12-15, the corner button stood 6px from the card's right edge and the arrows 16px, on both cards. While the arrows had no frame the corner read as a corner. With one, the same square stood in two columns 10px apart.

The two were not quite the same square either. The corner's glyph was the soft ink and the arrow's the strongest. A map card's × was a typed character, so its weight was the font's.

## Decision

- The corner button stands 16px from the card's edge, the side everything in the card keeps, so the squares and the fields share one right edge. On a map under 412px, where a map card's sides are 10px, its × stands 10px in.
- Every framed button is drawn in the strongest ink: the theme button, a map card's ×, the results' collapse arrow, the chart's + and its pinned card's ×, the score card's ×. One role, one look.
- A map card's × is drawn with `IconClose`'s two strokes at 16px, the arrows' own weight, in place of the character.
- A bare popup, the remove-point button on an area's corner, has no sides and keeps its × in the corner.

Moving the arrows out to 6px was the other way to line them up. They would have stood 10px past the fields below them.

## Consequences

- A map card's title gives up 10px at a desk and 4px on a narrow map.
- On a touch screen the corner button stays 32px for a finger while the arrows stay 22px, since their whole row presses. The phone layout is issue #1070's.
