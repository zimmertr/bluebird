# 0476. One React component draws the controls card and every card on the map

- Status: Accepted; completes [0416](0416-one-card-anatomy-for-the-controls-and-the-map.md), which named it as the next step; amends [0112](0112-colour-values-have-owners.md) (a map card is no longer a channel the stylesheet never reaches), [0161](0161-every-popup-is-the-card.md) (the card is a component rather than `popupCard`'s string) and [0215](0215-popup-is-the-panel.md) (the same)
- Date: 2026-12-18
- Decider: the maintainer (TJ), who filed the issue and approved the plan on 2026-12-18: one PR, a React root a card, the layers answering with plain data, the same look and words, and the cost of fifty open cards measured before and after
- Issues and PRs: #1067, PR #1115
- Cited in code as: #1067
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `Card.tsx`, `MapCard.tsx`; [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `cardRoot.ts`; [`docs/STYLES.md`](../STYLES.md), `CARD`, `CARD_TEXT`

## Context

Record 0416 gave the controls card and the map's cards one set of roles, and left the layout written twice: JSX for the controls card, and strings of HTML for the map's, which MapLibre took through `setHTML`. A string meant escaping every value by hand, finding each button again after every redraw, a focus and a scroll to restore because a redraw replaced the elements, glyphs spelled a second time as markup, and lint rules of their own to hold all of that to the app's design.

## Decision

- `components/Card.tsx` draws a card: its head, body and foot, and a section's heading with its fold. `ControlPanel` and `MapCard` each hand it what they hold.
- MapLibre is handed an element (`setDOMContent`), and a React root of its own draws what is in it (`map/cardRoot.ts`). A root a card rather than one for them all, so nothing on a card is a child of `App`, and no card re-renders `MapView`.
- A draw is flushed, because a card is measured and placed in the moment it is drawn. React refuses to flush inside its own effects, which is where the map hears of a new ranking or a layer switched on, so those draws wait for React to finish and run before the next paint.
- What a card says is plain data (`cardModel`, `PointSection`), so a test asks it with no page, and a card whose data reads the same is not drawn again.
- A closed card's root is taken down once the card has faded.
- A card's colours keep their `--popup-*` names, since `map.css` swaps them under a pointer. Its type and spacing are classes.
- `style-one-card` keeps a card's head, foot and section heading to `Card.tsx`, and `map-popups-owned` fails a `setHTML`.

## Evidence

Fifty destinations, each card pinned beside the rest, from `frontend/e2e/perf/mapCards.spec.ts` on one machine, 2026-12-18, `main` at `10048956` against the branch at `62cb8b69`. Two runs each, alternating, every number a run's median in milliseconds except the last row, which is a total. The phone runs at a quarter of the processor's speed.

| | `main`, desk | Branch, desk | `main`, phone | Branch, phone |
|---|---|---|---|---|
| Folding a section, on all fifty | 270, 247 | 182, 175 | 809, 705 | 424, 405 |
| Turning the ranking over | 285, 248 | 203, 210 | 512, 483 | 196, 192 |
| Closing all fifty | 134, 101 | 93, 117 | 270, 241 | 228, 211 |
| Opening one card | 42, 41 | 45, 43 | 53, 48 | 58, 48 |
| Opening all fifty | 2238, 2162 | 2339, 2295 | 3066, 2693 | 3058, 2655 |

- Folding and re-ranking touch every open card, and cost a third less at a desk and half or less on a phone, since only what changed is drawn.
- Opening a card at a desk costs about 2 ms more, 4 to 5% over the fifty. On a phone the two are level.
- Closing came out slower at first, by about a fifth on a phone. A profile put most of a close in one layout, of the copies left to fade, on `main` as well. A copy now leaves out what its folded sections hold, which nobody sees (`leaveOnRemove` in `map/popupMotion.ts`).

## Alternatives rejected

- One root for every card, through portals. A change to one card would ask React about all of them, and the root would need a home inside or beside `App`. It stays the fallback if a root a card ever measures slower.
- React drawing the markup to a string for `setHTML`. It keeps one layout, and every cost of a string.
- Waiting on React's own schedule for a draw. The fit would measure the card as it was.

## Consequences

- A redraw keeps the elements that did not change, so the reader keeps their place in a scrolled card and the button they are on. After **Add** is pressed, the keyboard stays on that button, which now reads **Remove**.
- A name from OpenStreetMap or a federal feed is text and nothing else, since React escapes it.
- The rules that held the strings to the design are gone: `value-inline-style`, `style-popup-card`, `style-popup-glyph` and `markup-glyph-hidden`.
- The app's pages refuse a style written as markup (`style-src 'self'`), which the strings had needed. The maintainer approved it on 2026-12-18. `/docs` keeps the allowance, being Swagger's own bundle (`docs/TRAFFIC.md`).
