# 0462. The forecast player starts off on every device, and stands lower at a desk

- Status: Accepted. Amends [0016](0016-overlays-not-knobs.md) and [0285](0285-link-carries-no-browser-habit.md) (the player's default was the device's: on at a desk, off on a phone), and [0261](0261-legend-clears-the-player-only-where-they-meet.md) (the band a desk's legend card clears is 36px shorter)
- Date: 2026-12-17
- Decider: the maintainer (TJ), on issue #1079, 2026-12-17, choosing the player off by default, the bar lower at a desk, and a compact player, from four proposals
- Issues and PRs: #1079, PR #1096, #864, #1068
- Cited in code as: #1079
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Architecture, the bullet "A map overlay is never a knob at all"; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), the `useMapOverlays.ts` bullet; [`frontend/src/utils/results/CLAUDE.md`](../../frontend/src/utils/results/CLAUDE.md), the `resultsSheet.ts` bullet; [`docs/USAGE.md`](../USAGE.md), the Forecast player paragraph

## Context

Record 0285 kept the player's switch in the browser and left its default to the device: on at a desktop width, off on a phone. On a desk the bar then stood over every report that spans two hours or more, and over the rain radar, as a band across the bottom centre of the map.

Every marker card keeps clear of that band. `TimelineTransport.tsx` marks the bar `data-map-overlay`, and `openingBodyCap` and `placePopup` in `utils/popup/popupFit.ts` cap a card's body, flip it, or pan the map so it never hangs over the bar. The band was the bar's 50.5px at a desk (68px with two axes under a finger) and the 48px gap under it. That gap is the scale's and the (i)'s. On a phone the centred bar reaches over them. At a desk both stand in the bottom-left corner since record 0445, so the gap under the bar held nothing. A card only shrinks where no column of the map has room for it. That happens most often on a desk with the results docked under a short map, where the bar closes the last full-height column, in the middle.

The maintainer reported on 2026-12-15 that the player took too much of a desk's map and that cards shrank and scrolled because of it. Nobody measured how often.

## Decision

- **The player is off until the reader turns it on**, at a desk and on a phone. The **Forecast player** row in the Layers popover turns it on, and the browser keeps that choice under `bluebird_forecast_view`, as record 0285 has it. A reader who had already turned it on or off keeps their choice.
- **A desk's bar stands 12px up, the map's own inset, on the scale's line** (`transportBottomPx`), where it stood 48px up. A phone's keeps the 48px. A desk's legend card clears the shorter band where the two meet (`DESK_TRANSPORT_BAND_PX`).
- **The results keep the height they had** (`FOOT_RESERVE_PX`), so the 36px goes to the map and its cards.
- `useMapOverlays` no longer takes the desktop width. A null switch means no decision, and no decision means off.

## Consequences

- A new reader at a desk sees no bar, and the markers keep the window colour they rank by. A marker and its open card then agree, which shrinks the mismatch #1068 describes.
- Playback and animated radar are one row in the Layers popover away, where a desk reader used to find them already on the map.
- With the player on, a desk's one-axis bar takes 62.5px of the map's foot, where it took 98.5px. Record [0463](0463-the-forecast-player-is-one-line.md) then makes it one line.
- One default for both devices, where there were two.
- The browser suite's specs that read the bar turn it on through storage first (`playerOn` in `e2e/fixtures.ts`).

## Alternatives rejected

- **Let a card cover the bar.** A card would get the map's whole height, but play and scrub would be hidden under it.
