# 0379. The reading size is for reading surfaces

- Status: Accepted; amends [0366](0366-the-card-explains-the-score-and-a-scoring-page-has-the-rule.md) (the score's card reads at a map menu's size) and [0367](0367-the-results-table-groups-its-headings-bands-its-rows-and-names-the-best-window.md) (the shared best window reads as a label and a value)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: asked whether the score card's larger text should be "the same and enforced via styles", and chose the card at the menus' size with a lint rule, and `Best windows mostly:` with its label quieter and its window stronger
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ScoreRule.tsx`, `ScoreInfo.tsx` and `ResultsTable.tsx`; [`docs/STYLES.md`](../STYLES.md)

## Context

The card the score's (i) opens on the map set its two paragraphs at 14px, `PROSE.body`, while its table, its link and every other map menu read at 12px. `ScoreRule` is one component for the card and the Scoring page, and it took the page's reading tier wherever it stood. Nothing said where `PROSE` may be used, so nothing caught it.

Over the results table, `Best windows mostly Sat, 8 AM to 4 PM` ran its label and its value together in one ink.

## Decision

- **`PROSE` is for reading surfaces alone**: the dialogs, the analysis overlay and the pages. The linter's `style-prose-reading-tier` fails it anywhere else under `src/`.
- **The score's rule takes its tier from its caller** (`SCORE_RULE`): the page's 14px on the Scoring page, the compact 12px in the card, its name a named sub-block's 12px semibold.
- **The shared best window reads `Best windows mostly: Sat, 8 AM to 4 PM`**, the label in the caption's quieter ink and the window in the strong ink (`SHARED_WINDOW`).

## Consequences

A new reading surface joins the check's list of files. A menu or card that wants a paragraph reads at `TEXT.control`.
