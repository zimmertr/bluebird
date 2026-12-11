# 0354. A guide says what is true now, and the history lives in the records

- Status: Accepted. Extends [0274](0274-records-in-architectural-decision-records.md)'s rule that the guide says what to do and the record keeps why, when and who decided.
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11, choosing "Trim history everywhere" after a prompt audit of the guides
- Issues and PRs: #1065
- Cited in code as: none
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Rules for every change: "A design decision gets a record"

## Context

Claude Code loads the `CLAUDE.md` files into every session that touches their folders, and a session acts on what they say. An audit on 2026-12-11 found two kinds of text in them that no longer told a session what to do. Some sentences described an earlier state ("The list used to stand as one block under the button"). Others named symbols the code no longer has (`firePopupText`, `shouldAutoAnalyze`, `LEAST_BODY_PX`), so a session that searched for them found nothing. The same audit found four names that had simply gone stale (`layerRow`, `onSheetPx`, `dismissesPopups`, `IconEyeOff`).

## Decision

- A guide states the rule as it holds today, and the reason for it in present terms: what would go wrong without it. "A row that left the popover would move every row under it" stays. "It used to leave the popover outright" goes.
- A guide does not describe an earlier state, a value something used to have, code that was removed, or a name that was retired. That history belongs in the record, which already keeps it with its dates.
- Issue numbers, PR numbers and record links stay as provenance, so a search for `#832` still finds the guide and the record together.
- A prohibition keeps the story that justifies it when the story is the reason, as in "Indenting the layer rows under a heading was tried and reverted before that move; do not reach for it again."

## Evidence

On 2026-12-11, searching all 16 guides for then-versus-now wording ("used to", "no longer", "until #N", "went with", "was reversed", "is gone", "retired" and similar) found 94 sentences, about 20 of them describing behaviour that happens today ("no longer than the time left"). Of the rest, 82 passages in 13 guides were rewritten. One was kept: `CONTROLS_MAP_PX` in the results guide, whose value is explained by the notice band it replaced. Every guide's size before and after is in the pull request; the trim saved about 2,900 characters across all of them, so it makes the guides accurate and barely makes them shorter.

## Alternatives rejected

- **Leaving the history in place**: it tells a session about code it will never see, and a retired name reads as a symbol to search for.
- **Deleting issue numbers too**: they are the link from a rule to its record and its review, and they cost a few characters each.

## Consequences

Nothing enforces this; review does, as it does every rule about the guides. A pull request that changes a rule rewrites the guide sentence to the new rule and puts the old one in a record, rather than adding "until #N" beside it.
