# 0415. A card on the map fades like a menu

- Status: Accepted
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: "Same animation fade/slide 150ms", after asking why a marker's card opened and closed so much faster than the controls card and its menus
- Issues and PRs: PR #1048
- Cited in code as: record 0415
- Guide: [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `popupMotion.ts`

## Context

Every menu and the controls card fade and slide 4px over 150ms (`MENU_MOTION`, record 0201). A card on the map had no motion at all: it appeared and went in one frame, so it read as much faster than everything around it. MapLibre takes a card off the page the moment it is removed, and the app acts on that removal at once: the board forgets the card, and the card controller lets it go.

## Decision

- A card fades in over 150ms (`MENU_MS`) from 4px off its place: down from above for a card below its point, up from below for one above it (`enterPopup`).
- A card that closes, by its × or by anything the app closes it for, is removed at once as before, and a copy left where it stood fades out the same way. The copy is inert, `aria-hidden`, takes no press, and is gone when the fade ends (`leaveOnRemove`).
- A card taken off to be built again on its other side is not closing, so it leaves no copy (`removeInstantly`).
- Under a reduced-motion setting, a card simply appears and goes.

## Consequences

- A card, a menu and the controls card come and go at one speed.
- For 150ms after a close, a page holds a copy of the card that closed. The browser specs find a card by `.maplibregl-popup:not([data-popup-leaving])`, so they never take the copy for one.
