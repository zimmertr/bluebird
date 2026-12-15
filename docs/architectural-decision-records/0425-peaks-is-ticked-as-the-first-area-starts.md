# 0425. Peaks is ticked as the first area starts

- Status: Accepted; amends [0364](0364-search-on-the-map-finds-lists-and-prefers-the-view.md) (when Peaks ticks itself)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: the messages showed an error while he drew a first area, because Peaks was ticked only when he saved it. He asked for it to be ticked beforehand
- Issues and PRs: PR #1048
- Cited in code as: record 0425
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useDestinationInputs.ts`, `useUrlSync.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

Record 0364 ticked Peaks when the first area was finished with no kind ticked. Analyze can be pressed before Done, though, so from the third point until Done it was held up by `Select at least one destination type for the polygon search.`, an error about a box the app was about to tick itself.

## Decision

- Peaks is ticked when the first area is started, which is also when the boxes first show, so a reader never sees them all empty.
- Done ticks nothing. A reader who unticks Peaks while drawing keeps it unticked, where Done used to tick it again.
- Only a start with no area and no kind ticked does it, as before. A kind ticked earlier is kept.
- The address bar leaves out Peaks while it is the only kind and no area is finished (`useUrlSync`). Otherwise starting an area and cancelling it would turn a fresh page into a link that says only `type=peak`. Nothing is lost on a reload, since the next area started ticks it again.

Ticking Peaks from the moment the app opens was the other way. The boxes do not show until an area is started, so nobody would see a difference, and a kind would have been chosen before there was anything to look in.

## Consequences

- A first area that is cancelled leaves Peaks ticked for the next one.
