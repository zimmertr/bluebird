# 0477. A card's link stands beside its section's lines, and every warning triangle is one size

- Status: Accepted; amends [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (a section's link leaves its heading, and the warning mark is drawn)
- Date: 2026-12-18
- Decider: the maintainer (TJ), from mockups, 2026-12-18
- Issues and PRs: #1120; follows #1062 and PR #1115
- Cited in code as: #1120
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapCard.tsx`, `Card.tsx` and `icons.tsx`; [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `iconPaths.ts`; `STYLES.md`; `USAGE.md`

## Context

A section about a wildfire, a closure or avalanche danger linked to that thing's page from a 14px glyph on its heading, 8px from the fold's chevron. The fold takes a press anywhere else on the heading, so a press that missed the glyph folded the section. The maintainer found it tricky to click and harder to tap.

The warning marks were two sizes. A wildfire and a closure opened on `⚠️`, which each device draws in its own font's size, and avalanche danger on a drawn triangle in a 20 by 18px box. The results table showed both.

## Decision

- The link is a framed 24px button at the right of the section's lines, centred on them, its right edge on the fold's. Its press area is 40px, undrawn.
- A section's heading holds no link. A press anywhere on it folds the section.
- A wildfire's and a closure's mark is the avalanche triangle in yellow with an exclamation mark, in the same box, on a card and in the table.
- The link beside the place's name, in the card's title row, stays where it is.

## Evidence

Measured 2026-12-18 in the card's font at 12px, over 440 zone, center, forest and route names in production's data. The text has 361px on a desk's widest card and 350px on a 390px phone.

| Button and gap | Desk lines that newly wrap | 390px phone lines that newly wrap |
|---|---|---|
| 24px and 6px | none | 1, at 330px |
| 36px and 12px | 3 | not counted |

One center's line is 423px and wraps with no button.

The exclamation mark reads 11.84:1 on the yellow.

## Alternatives rejected

- A 36px button. The maintainer turned it down because it made lines wrap.
- A larger press area on the heading. It would take the space from the fold, and the two would still sit side by side.

## Consequences

- On a folded section the reader opens it to reach its link.
- A screen reader hears a warned section by its name alone, where the character was read as "warning".
