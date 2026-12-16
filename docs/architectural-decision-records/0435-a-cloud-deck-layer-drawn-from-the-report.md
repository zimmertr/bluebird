# 0435. A Cloud deck layer draws the report's own cloud on the ground

- Status: Accepted; relates to [0016](0016-overlays-not-knobs.md) (a layer, never a knob), [0113](0113-cloud-deck.md) and [0357](0357-cloud-top-on-the-hourly-series.md) (the base and the top it draws). Amended by [0441](0441-a-forecast-layer-can-be-switched-on-first.md) (its row can be ticked before a report, and it draws the first hour without the player); amended by [0446](0446-the-weather-pictures-carry-an-opacity-slider.md) (the cloud draws at its slider's level)
- Date: 2026-12-15
- Decider: the maintainer (TJ), taking one idea from PR #965: "Agree with cloud deck layer, but it should ship as a layer feature that is default-off"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0435
- Guide: [`docs/USAGE.md`](../USAGE.md), Map layers; [`docs/DATA.md`](../DATA.md), Cloud deck; [`utils/`](../../frontend/src/utils/CLAUDE.md), [`map/`](../../frontend/src/map/CLAUDE.md) and [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guides: `cloudSea.ts`, `useCloudDeck.ts`

## Context

The table says how high the deck's base is at each summit. Whether that puts a summit over a valley of fog or inside it takes the ground's height as well, which a number cannot show.

## Decision

- A `Cloud deck` row in Layers, under Forecast, off until it is ticked. A link carries it as `cloudlayer=1`, since `clouddeck` is the metric's own key.
- Every analysis already holds the deck's base and top for each destination and hour. The layer interpolates them between destinations and compares them with the ground's height under each pixel: ground inside the deck is drawn as fog, ground under it wears a light veil, and ground over its top is left clear.
- A destination speaks for 30km round it, and nothing is drawn further out. Where most of the nearby destinations are dry the deck fades.
- It draws the hour the forecast player stands on, or the window's middle hour while the player is off.
- It asks Open-Meteo for nothing. It fetches Mapterhorn's elevation tiles, which the 3D button and the relief also read, and only under the field.
- Its row greys until a report has a cloud reading, so over an archive window too.
- The legend gives it one row, `Cloud deck`, with both tones in the swatch.

## Alternatives rejected

- Two legend rows, inside the deck and under it: new words on the legend for a difference the shading shows.
- Open-Meteo's cloud cover on a grid: a fetch of its own for each view, at a pitch coarser than the valleys.

## Consequences

- The shading is a picture between points, and two destinations 30km apart may have nothing between them that resembles it. `docs/DATA.md` says so.
- The elevation host has no tile over open sea, so a missing one is read as sea level. Any other failure draws nothing there, since a guess would put cloud on a summit that stands over it.
- Layers has fourteen rows. The tutorial's card stands between the Layers button and the sheet, so the sheet opens shorter while the tutorial holds it and its list scrolls.
