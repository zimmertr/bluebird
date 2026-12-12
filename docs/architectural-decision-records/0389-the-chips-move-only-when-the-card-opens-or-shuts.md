# 0389. The chips move only when the controls card opens or shuts, and the card hangs 4px under the bar

- Status: Accepted; supersedes [0381](0381-chips-stand-beside-the-card-unless-half-the-layers-menu-fits.md); amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (where the chip row stands around an open card, and the card's gap under the bar); amended by the chips gliding with the card rather than jumping, record [0412](0412-the-chips-glide-with-the-controls-card.md)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: the chips stand beside the search bar whenever the card is open, and under it while it is shut, rather than in the bar's row at all times, which would leave the legend's card hanging in the middle of the map; and one gap under the bar and under a chip
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11; record 0389
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `MapRows.tsx`; [`frontend/src/utils/results/CLAUDE.md`](../../frontend/src/utils/results/CLAUDE.md), `resultsSheet.ts`; [`docs/STYLES.md`](../STYLES.md)

## Context

At a desk the Legend, Layers and Analyze chips stood under the open controls card where the legend and half the Layers menu had room, and beside it where they had not (records 0363 and 0381). Opening a section, or a run that shrank the map, sent them across the map. The card also stood 12px under the search bar, where the Legend and Layers cards hang 4px under their chips, though the bar's controls end opens the card since record 0375.

## Decision

- While the card is open the chips stand beside the bar and the card, as the map's first row, whatever the card's height. Shut, they stand under the bar at the map's left edge.
- The card hangs 4px under the bar, as every card hangs under the button that opens it.

## Consequences

- `useCardChips`, the measure behind the old choice, and its 120px and 228px floors are gone. The Layers menu has no height cap of its own beside the card.
- The card may be 8px taller before its body scrolls.
