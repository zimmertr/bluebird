# 0405. The app's mark leads the credit line

- Status: Superseded by [0456](0456-the-credits-card-holds-the-credits-alone.md); amended [0174](0174-desk-map-rows.md) (the credit line opens with the mark). Amended by [0432](0432-the-credits-read-as-one-set.md) (the mark heads a phone's credit card, a section heading's size, and a desk's line has none).
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 26: "Lead the credit bar", and on a phone "Only when attribution is shown"
- Issues and PRs: PR #1048
- Cited in code as: PR 1048; the maintainer, 2026-12-11
- Guide: [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `controls.ts`; [`docs/STYLES.md`](../STYLES.md)

## Context

With the controls card shut, nothing on a desk's screen said Bluebird Forecast. The first build stood the logo and the name in a box of their own in the map's bottom-left corner, a twin of the credit line across the map. The maintainer asked for the mark to join the credit line instead, at its left end and set apart from the providers.

## Decision

- The logo and `Bluebird Forecast` lead the map's credit line, inside the library's attribution control and before its credits (`creditMark` in `map/controls.ts`, `MAP_CREDIT.mark`). The library rewrites the credits whenever a source's credit changes, so the mark stands before them rather than in them.
- The name wears the subheading's type, 12px semibold in the body ink, where the credits are 11px in the middle ink and underlined, and a rule parts it from them. It stands on the line's 20px, so the line keeps its height.
- On a phone the mark folds with the line behind the (i), which is shut until pressed, so it shows only while the credits do (`map.css`).
- It takes no press and is hidden from a screen reader, which hears the name from the page's title and the card's heading.

## Consequences

- The bottom-left corner of a desk's map is map again.
- The credit line is about 120px longer at a desk.
