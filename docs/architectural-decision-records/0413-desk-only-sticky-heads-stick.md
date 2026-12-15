# 0413. A desk-only stuck head sticks

- Status: Accepted; amends [0397](0397-sticky-columns-by-width.md) (how its heads stick)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, who found the table's checkbox, rank and score columns scrolling away under Name, and the score sliding over the columns after it
- Issues and PRs: PR #1048
- Cited in code as: record 0413
- Guide: [`docs/STYLES.md`](../STYLES.md)

## Context

Record 0397 keeps the chart box, the rank, the name and the score in place at a desk while the table scrolls sideways, and the name alone on a phone. Each stuck column stands at the summed widths of the stuck heads before it, which `useStickyColumns` measures from the header cells that are sticky at the current width.

The results table's top shade gives every header cell `position: relative` through an unlayered rule in `index.css`, which beats any Tailwind utility. It spared a cell with the `sticky` class, which is how Name's head sticks, but not one with `lg:sticky`, which is how the box's, the rank's and the score's do. So at a desk those three heads stood still while their body cells stuck, the measurement saw only Name, and Name stood at the left edge over the box and the rank. The score's cells stuck with no offset, so they slid over the columns after them.

## Decision

- From the desk's width up (64rem, Tailwind's `lg`), the rule gives a head with `lg:sticky` back its `sticky`, so every desk head sticks with its cells and the measurement counts all four.
- A browser test (`e2e/stuckColumns.spec.ts`) scrolls the table and checks that the stuck heads and cells stay put, side by side, at a desk and on a phone. A unit test cannot see the cascade that broke this.

## Consequences

- At a desk the box, the rank, the name and the score stay in place, each beside the last, and the metrics scroll under them.
- On a phone the name alone stays, at the left edge, as before.
- The rule spells the desk's width as 64rem, a second copy of Tailwind's `lg`, because a stylesheet rule outside the utilities cannot use the variant.
