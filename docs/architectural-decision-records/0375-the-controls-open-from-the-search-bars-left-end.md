# 0375. A desk's controls open from the search bar's left end

- Status: Accepted; amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the card's way back is the bar's left end, not a chip); amended by the magnifier beside the button, record [0378](0378-a-desks-search-pill-is-392px-with-a-magnifier.md). Amended by [0433](0433-a-phones-map-buttons-stand-over-analyze.md) (a phone's controls open from there too); amended by [0452](0452-the-controls-button-keeps-one-width.md) (the button is one width)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: of three mockups (the controls chip after Legend and Layers, a ☰ alone in the search bar, and the summary as the bar's left segment), the third, with the placeholder on one line, and `Controls` as the button's name while it is folded to ☰
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapRows.tsx` and `SearchBox.tsx`; [`docs/USAGE.md`](../USAGE.md)

## Context

With a desk's controls card shut, the chip that opened it again stood first in the chip row, `☰ Dec 9 to 13 NOAA GFS`, then Legend and Layers. The legend's card, open by default, hung from the Legend chip, so it stood a chip's width in from the map's left edge with empty map under the summary chip. Giving the chip a row of its own put the legend at the edge, but left empty space beside the chip and spent a second row.

Putting the chip after Legend and Layers fixed both, but then a button at the right of the row opened a card at the map's left edge, under the bar. TJ found that hacky.

## Decision

- **At a desk the summary is the search bar's left end**: ☰, the window and the model, then a rule, then the field. The card drops from the same left edge, under the bar, so the button and its card share one edge. Legend leads the chip row under the bar, and its card hangs at the map's left edge whenever the controls are shut.
- **It stands whether the card is open or shut**, opens and shuts the card, and lights while it is open, as every trigger does (record 0251). Lit, its fill reaches the pill's outer edge, the whole 32px a lit chip is, and runs to the rule between the halves, which goes unseen and keeps its place, so the halves meet at one edge lit or not and the field never moves; taken out, the rule slid the field 17px left each time the card opened, and a fill that stopped short of it left the rule's place a gap (TJ, 2026-12-11).
- **While the field has the keyboard or its list is out, it folds to ☰**, named `Controls`, so the search has the bar's width. Leaving the field brings the words back.
- **A phone keeps its chip row**: the summary chip first, then Legend and Layers. Its controls rise as a sheet from the foot, so no card hangs from the chip.

### Claude's choices

- The field keeps room for its whole placeholder, `Search for a destination` (134.9px in Inter at 12px, measured 2026-12-11), so the placeholder never cuts and the window gives way first, as it does on a phone's chip. The search glyph is left out beside the button: its 24px would cut the commonest summary, `Dec 12 to 13 NOAA GFS` (133.2px), and the placeholder says what the field is for.
- The button keeps the keyboard when it opens the card, as a disclosure does. The chip it replaces unmounted as the card opened, which sent the keyboard to the card's close button.
- The button is a new trigger shape, `MENU_TRIGGER.lead`: it reaches the bar's round end through the bar's padding and fills the height inside its edge, so it lights as a half pill.

## Evidence

- Widths measured in the preview on 2026-12-11 with the app's font: the placeholder 134.9px, `Dec 12 to 13` 68.1px, `Dec 30 to Jan 2` 90px, `NOAA GFS` 61.7px, `UK Met Office` 79.9px, `Meteo-France ARPEGE` 130.7px.
- `MapRows.test.tsx` holds the button in the pill, its toggle, its lit state and its fold. `panelMotion.spec.ts` holds the button inside the bar's edge and Legend at the map's inset under it. `keyboardFocus.spec.ts` holds the keyboard on the button as the card opens.

## Consequences

- The bar's field has about 136px beside the summary, and the summary's window cuts on a long window with a long model name, `Dec 30 to Jan 2 UK Met Office` among them.
