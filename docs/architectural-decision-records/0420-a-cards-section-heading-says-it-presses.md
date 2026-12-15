# 0420. A card's section heading says it presses

- Status: Accepted; amends [0411](0411-the-cards-section-headings-wear-the-marker-cards.md), [0416](0416-one-card-anatomy-for-the-controls-and-the-map.md) (the heading's size and its mark) and [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (the chevron's direction and what presses); amended by the corner button stands over the fold marks, record [0421](0421-the-corner-button-stands-over-the-fold-marks.md)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: it was not obvious that Destinations, Forecast and Metrics fold, because the chevrons were subtle, two sections open on arrival beside one that is shut, and the headings were set like labels. He asked for ideas, and chose from an interactive lab: the framed mark, with a 14px name
- Issues and PRs: PR #1048
- Cited in code as: record 0420
- Guide: [`docs/STYLES.md`](../STYLES.md), `CARD_SECTION`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PanelSection.tsx`

## Context

Read from the code and the PR preview on 2026-12-15, a section's heading hid that it presses in more ways than the three the maintainer named:

- A chevron down on the Forecast heading meant open, and the chevron down on the model picker under it meant shut. A marker card's pointed the third way, down while open and up while folded.
- The whole heading pressed on the controls card. On a marker card only the 24px chevron did, and a press on the name did nothing.
- With the results up both cards are cut short and scroll. A marker card's Forecast opened its whole grid, 206px of it, below the cut, so only the chevron changed.
- Nothing answered the pointer, the body appeared at once, and the heading wore the fill of the card's own head, which does not press.

Nielsen Norman Group's test of accordion icons (<https://www.nngroup.com/articles/accordion-icons/>, read 2026-12-15) found a caret the clearest sign that a section opens in place. GOV.UK's accordion (<https://design-system.service.gov.uk/components/accordion/>, read the same day) makes the whole heading the button.

## Decision

- One heading for both cards, still from `CARD_SECTION`: 36px where it was 32px, the name 14px bold where it was 12px.
- The mark is a 16px chevron in the strongest ink, in the ×'s 22px frame, which readers already press. It points as every dropdown's does, down while shut and up while open, on both cards.
- The whole heading presses on both cards. A marker card's heading holds an (i) or a link, so it cannot be one button: its fold's button covers the row with a layer of its own, and the (i) and the link stand over that layer.
- Under a pointer the row takes a 12% tint and the hand. The tint would take the summary to 3.71:1 and `Clear all` to 3.91:1 in dark, so each steps to its brighter ink while the heading is hovered.
- The body slides over 150ms, the speed the card itself moves in, and not at all for a reader who asked for less motion. Only a press slides it: the tutorial scrolls to a section and lights it on the frame it opens one, so there the section stands whole at once.
- A section opened by a press is kept in view as it grows, its heading first where it is taller than the card. Only the card's own scroller moves, never the map around it.
- Destinations and Forecast still open on arrival and Metrics waits folded. With a mark that reads as a button, one shut section beside two open ones shows both states.

Three ideas in the lab were not taken: the arrow without a frame, each section as a bordered tile with one open at a time, and the words `Show` and `Hide` beside the arrow.

## Consequences

- Three folded sections stand 140px tall where they stood 128px.
- The controls card's open body is clipped only while it slides, because a menu opened in a section hangs past its foot (`useSlide`).
- A marker card slides after its markup is written and the card is fitted at its final size, so a slide cut short by a redraw leaves the card right (`map/sectionSlide.ts`).
- On a marker card the section names at 14px stand over a 13px title.
