# 0412. The chips glide with the controls card

- Status: Accepted, amended by [0455](0455-the-draw-bar-on-the-map-at-both-widths.md) (the glide carries the chip column, the draw bar included); amends [0389](0389-the-chips-move-only-when-the-card-opens-or-shuts.md) (how the chips move when the card opens or shuts)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, who asked why Legend, Layers and Analyze waited for the card to go before moving, and whether they should move at the same time and animate
- Issues and PRs: PR #1048
- Cited in code as: record 0412
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useGlide.ts`; [`docs/STYLES.md`](../STYLES.md)

## Context

At a desk, Legend, Layers and Analyze stand beside the controls card while it is open and under the search bar while it is shut (record 0389). The card fades in and out over the menus' 150ms. The chips did not move with it. Opening, they jumped beside the card before it had faded in. Shutting, they held their place until the card had gone and then jumped under the bar, a wait added so they were never drawn under a card still fading. A flex row turning into a column cannot be carried by a CSS transition, so the jump was the only motion there was.

## Decision

- The chip row moves the moment the card opens or shuts. It no longer waits for the fade.
- A shutting card stands out of the column while it fades, where it stood under the bar (`DESK_CARD.card` while `data-state="closing"`), so the row lands under the bar at once.
- The row glides from its old place to its new one over the fade's own 150ms (`MENU_MS`), drawn back where it stood and eased to where it lands (`useGlide`, the FLIP technique). The legend's card hangs from its chip inside the row, so it travels with it.
- Under a reduced-motion setting the row simply stands at its new place.

## Consequences

- The card's fade and the chips' move are one motion, in both directions.
- While the card fades out, the chips cross over it on their way under the bar.
- A press that reverses the card part way through restarts the glide from the row's last resting place.
- A menu that opens from a chip while it glides, the messages list a failed run opens included, lands the glide first (`finishGlide`, called by `usePopover`), so the menu stands under the chip's new place rather than where it was part way. The browser suite found the list 404px off its button before this.
