# 0423. The theme button ends the footer at both widths

- Status: Accepted; amends [0416](0416-one-card-anatomy-for-the-controls-and-the-map.md) (where a desk's theme button stands) and [0421](0421-the-corner-button-stands-over-the-fold-marks.md) (which buttons stand in a card's corner)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: the button sat in the branding area, which did not feel right, and was not centred there. He asked where map apps put theirs, then agreed to the footer
- Issues and PRs: PR #1048
- Cited in code as: record 0423
- Guide: [`docs/STYLES.md`](../STYLES.md), `CARD` and Two themes; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PanelFooter.tsx`, `ThemeButton.tsx`

## Context

Record 0416 moved a desk's theme button from the footer to the card's head, where a map card's × stands. So it stood beside the app's name, about 11px above the middle of a 56px head. The spot also said the two buttons were alike, and they are not: the × closes its card, and this one changes the whole app.

Six map apps with a theme control were opened on 2026-12-15. One has it on the map (MeshCore, where a press redraws the map itself in the theme), one in a row of icons in its header (Overture Explorer), one at the foot of its side menu beside the language and source links (OsmAPP), and three in a settings panel (Electricity Maps, World Monitor, ADSB.lol). It is a small sample, chosen by hand.

## Decision

- The theme button is the last thing in the panel's footer, after `Tutorial`, `Scoring`, `Privacy` and `Terms`, at a desk as on a phone. The row centres it on the links.
- The footer keeps the card's 16px sides, so at a desk the button lines up with the sections' fold marks.
- The card's head holds the logo, the name and the line under it, and no button.
- The map was the other candidate. This app's map looks the same in both themes, so a button there would change nothing it stands on.

## Consequences

- The button stands in one place at every width.
- `CARD` loses `corner`, which nothing in the app's own markup wore after the move. A map card's × keeps its place from `map.css`.
