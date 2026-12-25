# 0500. A hazard heading keeps its reading, and an open section's heading wraps to a second line

- Status: Accepted
- Date: 2026-12-25
- Decider: the maintainer (TJ), on #1155, 2026-12-25, from a comparison of three heading rules: "Lets build "Today" but word wrap long titles to a second line in the header. Maybe only when unfurled."
- Issues and PRs: #1155
- Cited in code as: TJ 2026-12-25
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide: `Card.tsx`, `PopupCard.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

Every hazard section opens on its layer's word and a reading: a wildfire's distance and bearing (`9.9 mi E`, record 0473), a closure's name, an avalanche zone's level. A closure's name is long, so on a marker card and in the popup a Summary label opens at a desk it was cut to one line with an ellipsis, and the name a reader came for was the part cut. The sheet a phone's Summary label opens already wrapped its heading, up to three lines, through a rule in `map.css`.

Three rules were compared on 2026-12-24, every hazard drawn under each: the headings as they stood, the kind alone with the reading moved into the card's lines, and the kind with one short word. The maintainer kept the headings as they stood and asked for the long ones to wrap.

## Decision

- **Each hazard keeps its heading as it stands**: the layer's word, then the distance, the name or the level.
- **An open section's heading wraps onto a second line, and is cut there.** The band is 36px for one line and grows to hold two (`CARD_SECTION.rowOpen`, `CARD_SECTION.readingOpen`).
- **A folded section keeps one line and its ellipsis** (`CARD_SECTION.row`, `CARD_SECTION.reading`), so a stack of folded sections stays one band each.
- **The popup a Summary label opens at a desk wraps the same way** (`POPUP_CARD.heading`): it cannot fold, so it always stands open.
- **The sheet a phone's Summary label opens draws an open section**, so it takes the same two lines. Its three-line rule in `map.css` is gone, so every heading follows one rule.

## Evidence

The comparison artifact drew all seven hazards (active wildfire, fire activity, area closure, trail closure, avalanche danger, unhealthy air, heavy smoke) under each rule at a marker card's width. Only the two closure headings ran past one line as they stood.

## Alternatives

- **The kind alone, the reading in the card's lines.** Every heading fits, at the cost of a new line in each card and a label (`Level`, `Category`, `Max`, `Density`) for what the heading said.
- **Wrapping folded headings too.** A folded closure would stand two bands tall in a stack of one-line sections.
- **Three lines in the sheet.** Kept one rule instead; a name past two lines is cut in all three places.

## Consequences

- A heading's height changes the moment its section opens or folds, while the body slides.
- A closure name past two lines is cut with an ellipsis; its order's page is linked from the card.
