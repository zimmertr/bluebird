# 0485. A popup with a heading stands in one shell

- Status: Accepted
- Date: 2026-12-20
- Decider: the maintainer (TJ)
- Issues and PRs: #956, PR #1114
- Cited in code as: record 0485
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `PopupCard.tsx`, `ScoreInfo.tsx` and `PickWarning.tsx`; [`STYLES.md`](../STYLES.md), `POPUP_CARD` and the enforcers table

## Context

The Bluebird score's explanation opens as a card with a head band, its name and a ×. The popup a Summary card's warning opens at a desk had neither: its section's band stood at the card's top like a heading, with no way out but a press outside. The maintainer, comparing the two: "Should this little popup have a heading area ... Should it have an [x] button? ... Bluebird Score popup, for example, has both. We should probably use this format across the entire app where possible. And find a way to enforce it."

## Decision

- **`PopupCard` is the one shell of a popup with a heading**: the marker card's head band, the popup's name, a framed × and a padded body. The name may have a mark before it and a reading after it, and a warning's band wears the amber edge.
- **The score's explanation and a Summary card's warning stand in it** at a desk. The warning's heading is its mark, its layer and its reading, `Avalanche danger: Considerable`, and its lines stand under it.
- **A phone's sheet is unchanged.** It has its own heading and Done, so each caller hands a sheet its body alone.
- **The linter's `style-popup-shell` check keeps the shell's roles (`POPUP_CARD`) to `PopupCard.tsx`**, so nothing else builds that head band or its ×.

## Alternatives rejected

- **A × added to the warning's popup alone**, which would have been a second hand-built heading beside the score's.
- **Converting every popup in this PR.** Which of the app's other menus lack a heading or a × has not been audited; they move to the shell in a change of their own.

## Consequences

`PopupCard.test.tsx` holds the shell, `ScoreInfo.test.tsx` and `ResultsSummary.test.tsx` its × in each popup, and the linter's self-test the check. The check cannot see a heading built from roles of its own, which review still has to catch.
