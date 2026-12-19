# 0482. A phone shows one Summary card at a time, turned by a swipe or an arrow

- Status: Accepted; amends [0480](0480-a-summary-card-leads-with-the-ranked-number.md) (a narrow screen stacked five cards)
- Date: 2026-12-19
- Decider: the maintainer (TJ), on the preview of PR #1114: "On mobile we stack the 5 destinations or whatever. It looks a bit weird/dense. What if we just showed one at a time that the user swiped left/right and/or tapped left/right on arrows to navigate through?"
- Issues and PRs: #956, PR #1114
- Cited in code as: record 0482
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `ResultsSummary.tsx` and `PickSet.tsx`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide, `usePageSwipe.ts`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `pageSwipe.ts`; [`USAGE.md`](../USAGE.md), Viewing the results

## Context

Where the results are too narrow for cards side by side, five stood one under another, about 370px each, with the arrows to the next five at the foot of them all.

## Decision

- **One card**, under 896px of results. It turns by one, on a swipe or an arrow.
- **The card follows the finger**, with the next one drawn beside it, and goes on when it is let go past a quarter of its width or on a flick. Past either end it gives a little and comes back. A finger that goes more down than across scrolls, as before.
- **The arrows stand either side of the number**, where the card has room, and stay put while the cards turn, so a thumb can press one again.
- **A line under the name says where the card stands**, `3 of 18`, since one card gives no other sign of how many there are.
- **The bars share one scale across the whole report**, where a set side by side shares its own, so a taller bar is still a higher number from card to card.

## Alternatives rejected

- **The browser's own sideways scrolling**, snapping to each card: it needs every card drawn, up to the results limit, or cards added and dropped under a moving finger.
- **Two or three cards side by side on a tablet held upright**: not asked for, and one card reads well at that width.

## Consequences

`pageSwipe.test.ts` holds the rule for a turn, `ResultsSummary.test.tsx` the gesture and the arrows, and `summary.spec.ts` swipes with a touch in a browser at 360px.
