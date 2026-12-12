# 0383. Every key and value follows one rule

- Status: Accepted; amended by the time line's value set in the quieter ink, italic, with only its key semibold, record [0391](0391-a-cards-time-line-is-italic-in-the-quieter-ink.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from the round two plan page, choosing the rule the marker card's rows set on 2026-11-03
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`docs/STYLES.md`](../STYLES.md)

## Context

The line over the results table read `Best windows mostly: Sat, 8 AM to 4 PM` with a quiet key and a strong value, the day after it was built, while the results bar beside it set its title strong and its window quiet. The marker card's `Best window` over its date did the same as the line. The marker card's rows had settled the question on 2026-11-03 (`row` in `utils/popup/popupChrome.ts`): a grey key over a dark value read as inverted.

## Decision

A key and its value step one way everywhere: the key semibold in the ink, the value regular in the quieter ink. The best-windows line and the marker card's best-window head flip to it. A number that stands out by its size and colour (the score's badge, the legend's scale) is no key or value and keeps its look.

## Evidence

An audit on 2026-12-11 found the card's rows, its grid, the results bar, the panel's section headings, the destination chips and the player already on the rule, and the two lines above the only ones against it. Forms and data tables commonly set the key in bold (the GOV.UK summary list); dashboards set a big value under a muted label where the number is the headline.

## Consequences

A new key and value reads `SHARED_WINDOW.key`'s shape or the card's `row`; a quiet key over a strong value is the exception to argue for.
