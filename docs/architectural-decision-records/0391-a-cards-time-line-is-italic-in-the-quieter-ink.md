# 0391. A card's time line is italic in the quieter ink, its key alone semibold

- Status: Accepted; amends [0383](0383-every-key-and-value-follows-one-rule.md) (the time line's value is not semibold)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, round four item 6
- Issues and PRs: PR #1048
- Cited in code as: PR 1048 (`updatedLine`)
- Guide: [`frontend/src/utils/popup/CLAUDE.md`](../../frontend/src/utils/popup/CLAUDE.md), `popupChrome.ts`

## Context

The line that says when a card's data was fetched (`Analyzed: Sat 8:14 AM`, a feed's `Updated:`) read in the card's body ink at its body weight, as loud as the forecast it dates.

## Decision

- The line is italic, in the quieter ink the card's fine print wears (`FINE_COLOR`).
- Its key (`Analyzed:`, `Updated:` or the feed's name) is semibold, and the time after it is not.

## Consequences

- A reader's eye passes over the line to the forecast, and still finds the key when it looks for one.
