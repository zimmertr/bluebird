# 0411. The controls card's section headings wear the marker card's

- Status: Accepted; supersedes [0404](0404-the-cards-section-headings-stand-on-the-band.md); amended by a map card's section says what it holds while folded, record [0417](0417-a-map-card-section-says-what-it-holds-while-folded.md); amended by a card's section heading says it presses, record [0420](0420-a-cards-section-heading-says-it-presses.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from the headings lab: 12px bold headings in the strongest ink on the marker card's band, 32px rows edge to edge, 8px apart with no rule, the folded summary after a colon, and 12px over and under an open section's controls
- Issues and PRs: PR #1048
- Cited in code as: record 0411
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `PanelSection.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

Record 0404 put the controls card's Destinations, Forecast and Metrics headings on 40px bands of `--ui-band`, the 16px section heading on each. The maintainer found them worse than what came before, and asked why they did not look like the marker card's section headings. In light they hardly showed at all. `--ui-band` reads 1.06:1 on the light panel, the same problem the marker card met on 2026-11-03 and fixed with a darker light band that only it wore.

## Decision

- One token, `heading-band` (`--ui-heading-band` in `index.css`), is the band under a section's heading on a marker card and on the controls card. It is the plain band in dark and half a step past the raised step in light, so it reads 1.18:1 on the panel in both themes. The popup's `--popup-band` names it, and its own light override is gone.
- A heading in the controls card is a 32px row on that band, from the card's edge to its edge, with the name and the fold 16px inside it (`CARD_SECTION.head`).
- The name is 12px bold in the strongest ink (`CARD_SECTION.name`). Folded, it ends in a colon and the summary follows in the caption's ink, as a marker card's `Smoke: Light` reads.
- 8px of the card stands between one band and the next and over the first and under the last, with no rule. An open section's controls have 12px above and below them.
- On the band the name reads 12.39:1 dark and 12.88:1 light, the summary and the fold 4.71:1 and 7.05:1, and `Clear all` 5.69:1 and 4.85:1.
- A phone's Controls sheet keeps its 16px headings and no band.

## Consequences

- The controls card and a marker card head their sections alike, and a change to the band reaches both.
- Three folded sections are 128px, down from 152px.
- A folded section's accessible name reads `Metrics: Highest Bluebird score`.
