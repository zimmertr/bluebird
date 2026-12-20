# 0482. A phone shows one Summary card at a time, turned by a swipe or an arrow

- Status: Accepted; amends [0480](0480-a-summary-card-leads-with-the-ranked-number.md) (a narrow screen stacked five cards); its tint and its `Overall:` tag amended by [0483](0483-every-destination-on-a-line-under-the-summary.md)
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
- **The arrows have a row of their own at the foot of the results**, 40px each, where they stay put whatever the card's height, so a thumb can press one again. Either side of the number they sat against the header's colour: "it feels a little weird to have the left/right buttons sitting so close to the header background color. Should they have a separate section like desk?"
- **Between them the row says where the card stands**, `3 of 18`, since one card gives no other sign of how many there are.
- **A desk's arrows stand halfway down either side of the cards**, where level with each card's × they read as part of its header.
- **The card takes the room there is**: 20px over its number, and bars that grow from 80px into what is free, as a desk's do, since the parts stood together at the top of a tall screen over nothing.
- **The bars share one scale across the whole report**, where a set side by side shares its own, so a taller bar is still a higher number from card to card.

- **A phone's paragraph is 16px**, where it was 18, with closer lines, and the card's bars and sentence stand closer together: "can we prevent having to scroll like this on mobile?" (the maintainer, 2026-12-19). On that phone, 488px wide and 876 tall, a week's report ran 36px past the results. Sizes tried on the preview the same day took 46 to 70px off a report at 360 to 430px wide, which still scrolls where the screen is short.
- **The paragraph stands on the accent's tint**, at both widths: "the general summary does not differentiate itself enough from the destination cards". It shared the panel's ground with a plain card's header.
- **It opens on `Overall:`**, the maintainer's word over `General summary:`, as a solid tag "for emphasis". Bold alone, the info blue and amber were tried beside it: blue reads as a destination's link, and amber as a warning.

## Alternatives rejected

- **The browser's own sideways scrolling**, snapping to each card: it needs every card drawn, up to the results limit, or cards added and dropped under a moving finger.
- **A strip down either side of the card**, as a desk has: it takes about a quarter of a phone's width from the sentence and the bars.
- **The row between the paragraph and the card**: it scrolls away, and a thumb reaches it less easily.
- **Two or three cards side by side on a tablet held upright**: not asked for, and one card reads well at that width.

## Consequences

`pageSwipe.test.ts` holds the rule for a turn, `ResultsSummary.test.tsx` the gesture and the arrows, and `summary.spec.ts` swipes with a touch in a browser at 360px.
