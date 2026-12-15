# 0404. The controls card's section headings stand on the band

- Status: Superseded by [0411](0411-the-cards-section-headings-wear-the-marker-cards.md); amended [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the heading row's fill, the rule between sections and the room under them)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 17: option B, banded headings with Metrics shut; the band drawn as the marker card's, in the same day's review
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PanelSection.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

The card's three sections read as one list: a heading row was the card's own fill with a rule over it, so a reader could not tell at a glance there were three, or which were open.

The first build put the band on the heading button inside the body's 16px sides. It stopped right at the fold and the first letter, with square ends in the middle of the card. The maintainer pointed at the marker card's sections, whose bands run edge to edge with the text inside them.

## Decision

- Each heading row stands on the band the marker card's and chart card's heads wear (`CARD_SECTION.head`), and the controls start 10px under it (`pt-2.5`).
- The band runs from the card's edge to its edge, as `cardSection` draws the marker card's: the heading reaches over the body's 16px sides (`CARD_SECTION.bleed`) and keeps them inside it, so the name and the fold stand over the controls.
- 8px of the card's surface parts one band from the next (`CARD_SECTION.stack`), with the same 8px over the first and under the last (`DESK_CARD.body`). The rule between sections is gone, as it went from the marker card.
- An open section keeps 8px under its controls (`pb-2`), which with the 8px before the next band is the panel stack's 16px.
- Metrics starts folded, as it already did.
- Measured on the band: the name 12.39:1 dark and 14.42:1 light, the summary and fold 4.71:1 and 7.89:1, `Clear all` 5.69:1 and 5.43:1.

## Consequences

- Three folded sections measure 152px, where the ruled ones measured 122px, and the whole card grows by the same 30px.
