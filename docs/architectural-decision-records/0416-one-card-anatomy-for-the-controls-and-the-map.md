# 0416. One card anatomy for the controls and the map

- Status: Accepted; amends [0407](0407-the-theme-button-sits-with-the-footer-links.md) (where a desk's theme button stands), [0222](0222-one-card-one-close-one-type-ramp.md) and [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (a map card's sides, section headings and foot); amended by a map card's section says what it holds while folded, record [0417](0417-a-map-card-section-says-what-it-holds-while-folded.md); amended by a card's section heading says it presses, record [0420](0420-a-cards-section-heading-says-it-presses.md); amended by the corner button stands over the fold marks, record [0421](0421-the-corner-button-stands-over-the-fold-marks.md); amended by the theme button ending the footer at both widths, record [0423](0423-the-theme-button-ends-the-footer-at-both-widths.md); completed by one React component drawing both cards, record [0476](0476-one-react-card.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: the controls card and a marker's card "are close, but not the same", which read as careless. Bring the marker card's header background and edging to the controls card's header, keep the controls card's larger bold title and its subtitle, move the theme button to where a marker card's × stands, bring the controls card's section heading decisions (record 0411) to the marker cards, 16px sides and 12px corners on both, a ruled foot on both, and one interface in code. Asked whether a single React component was the better design, he chose one style object now and the React component later
- Issues and PRs: PR #1048
- Cited in code as: record 0416
- Guide: [`docs/STYLES.md`](../STYLES.md), `CARD`; [`frontend/src/utils/popup/CLAUDE.md`](../../frontend/src/utils/popup/CLAUDE.md)

## Context

A desk's controls card is React that composes the roles in `styles.ts`. A card on the map is markup that `utils/popup/popupChrome.ts` writes as text, most of its look in inline styles of its own. Each had been tuned against the other by eye, so they drifted. The marker card's head was the band with a rule and a shade under it, with a 22px framed × in its corner; the controls card's head was the panel's fill over an edge line. The marker card's sides were 10px and its corners 8px; the controls card's 16px and 12px. The marker card's section headings were 24px rows at semibold; the controls card's 32px at bold (record 0411). The marker card's `Analyzed:` line stood under its last section; the controls card's links stood on a rule.

## Decision

- One object in `styles.ts`, `CARD`, names a card's frame, head, the head's corner, sides and foot. The controls card composes it, and `popupCard` and `cardSection` write the same classes into a map card's markup. `CARD_SECTION` stays the one source for section headings, and a map card's heading wears its `row` and `name`. Neither card spells its own value for a part these name.
- The controls card's head is the head band. Its title stays the app's name, large and bold, over `Weather Window Finder`. A desk's theme button stands in the head's top right corner, where a map card's × stands, in the ×'s face: 22px framed, 32px under a finger, a 16px glyph. On a phone the button stays at the end of the Controls sheet's footer, since the sheet's head holds `Done`.
- Both cards have 16px sides and 12px corners, the edge as a 1px ring outside the box, and the overlay step's shadow. On a map under 412px, where a ranked card is the map less 10px a side, a map card keeps 10px sides, so its grid still fits a two-digit total on a 360px phone.
- A map card's section heading is the controls card's: a 32px row on the heading band, the layer 12px bold in the strongest ink, the name after its colon in the caption's ink, 12px above and below an open section's body, 8px between sections.
- Both cards end on a foot on a rule: the controls card's links, a ranked map card's italic `Analyzed:` line, now outside the body's scroll.
- The ranked card's ceiling rises from 381px to 393px and a bare popup's from 280px to 292px, the 12px the wider sides take.
- A single React component for both cards is the better design and remains the next step: one component, nothing for two renderers to disagree on. It means rewriting the map cards' markup pipeline, so it was left for an issue of its own.

## Consequences

- The two cards read as one family, and a change to a part `CARD` names reaches both.
- The chart's hover card and the score's info card wear the same head band, on the heading band, so they show in light too.
- Map cards are 12px wider at a desk, and on a phone their content has the same 10px sides it had.
- Until the React component lands, the card's layout is still written twice, in JSX and in `popupChrome.ts`'s markup.
