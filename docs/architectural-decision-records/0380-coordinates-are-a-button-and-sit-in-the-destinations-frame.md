# 0380. Coordinates are a button, and their box sits in the Destinations frame

- Status: Accepted; amends [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (three add buttons, and no chip for the reader's own coordinates) and [0263](0263-coordinate-search-loads-preset-lists.md) (the lists' menu holds lists alone); amended by [0451](0451-area-and-coordinates-open-a-part-of-the-section.md) (the coordinates have a part of their own and one chip)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from a lab page of twelve permutations: "A third button, short labels" (`List`, `Area`, `Coordinates`), the box "Inside the chips frame", and the search left as it is. The question was his: a single coordinate pair is no list, so why does it start under Search by list, in two clicks, in a second box?
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `DestinationsSection.tsx`, `CoordinateBox.tsx`, `Menu.tsx` and `icons.tsx`; [`docs/USAGE.md`](../USAGE.md); [`docs/STYLES.md`](../STYLES.md)

## Context

The reader's own coordinates started as the last row of the Search by list menu, `Custom coordinates`. Picking it added a chip and opened a second box under the chips' box. A reader with one pair went through a menu of lists to reach it, and the panel stood two boxes where one held everything else.

## Decision

- **Three add buttons, `List`, `Area` and `Coordinates`**, each named for a screen reader by what it does (`Search by list`, `Search by area`, `Coordinates`), the name holding the word on its face. `List` and `Area` share the row's room; `Coordinates` keeps its own 114.7px, which a third of a phone's row could not hold. `Coordinates` opens the box and hands it the keyboard, or hands an open box the keyboard.
- **The box sits in the Destinations field's frame**, under the chips, named `Custom coordinates` over it with a × that empties and shuts it. It has no chip; the frame's edge lights while the box has the keyboard.
- **The lists' menu holds lists alone.** Its `other` row went with the only caller that had one.
- **The search is unchanged**: a pair and Enter open that point's card, whose Add adds it.

## Consequences

The section summary and Clear all still count the coordinates as one thing added. `List` and `Area` are new face words for two buttons whose names a screen reader hears unchanged.
