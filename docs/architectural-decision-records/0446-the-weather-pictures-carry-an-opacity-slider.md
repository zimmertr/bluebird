# 0446. Rain radar, Snow depth and Cloud deck carry an opacity slider

- Status: Accepted; amends [0250](0250-layers-palette-and-base-map-opacity.md) (which rows carry a slider) and [0435](0435-a-cloud-deck-layer-drawn-from-the-report.md) (how strong the cloud is drawn)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on the preview of #1085: "Cloud Deck layer is 100% opacity. Same with Rain radar, and Snow Depth. These should probably have opacity sliders that default to 50% too, right?"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0446
- Guide: [`docs/STYLES.md`](../STYLES.md), `LAYER_ROW`; [`docs/USAGE.md`](../USAGE.md), Map layers; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide: `layerOpacity.ts`, `viewPrefs.ts`; [`map/`](../../frontend/src/map/CLAUDE.md) guide: `overlays/radar.ts`, `overlays/snow.ts`, `cloudSea.ts`

## Context

Record 0250 gave the four Base map rows a slider and left the rest at a fixed strength. These three cover the ground the way the imagery does: the radar drew at 65%, the snow at 55% and the cloud at 100%.

## Decision

- All three rows carry the Base map rows' slider, from 0 to 100% and starting at 50%. Dragging one switches its layer on, and a double click puts it back.
- The cloud is painted solid, so its slider alone says how much of the map shows through it and 100% shows none (TJ, 2026-12-16: "I can see through the Cloud Deck layer even when it's at 100% opacity"). Ground inside the cloud and ground under it are two colours. They were one colour at 72% and 28%, which capped the slider.
- The two colours are deep enough to read at the slider's middle, where the layer starts: 100, 122, 152 inside the cloud and 176, 192, 214 under it. Half of each over the basemap's ground is about what the first pair was at full strength. The first pair, 168, 184, 204 and 214, 221, 231, all but vanished at 50% over ground nearly as pale (TJ, 2026-12-16: "50% feels more like 25% opacity to me").
- A row greyed for being out of view greys its slider with it.
- The levels are kept with the others in this browser, under the same stored key, and ride no link (record [0285](0285-link-carries-no-browser-habit.md)).

## Evidence

In Firefox the cloud looked solid at 50% and at 100% alike (TJ, 2026-12-15). The slider worked. Firefox hands `createImageBitmap` an `ImageData`'s colours without multiplying them by their alpha, where Chromium and WebKit multiply, so the map added the cloud's colour at full strength and took only the alpha from the slider: ground of 229, 239, 214 came out white at 25%. The tiles now ask for `premultiplyAlpha: 'premultiply'`, and the three engines agree (Playwright 1.65.2's builds, 2026-12-15). Radar and snow arrive as PNGs, which all three multiply.

## Alternatives rejected

- Sliders on the hazards too. Their fills are light already, and a reader who turned a fire down to nothing would have a map that hides a danger while its box is checked.

## Consequences

- The deck's edge fades over a narrower band of neighbours, from 40 to 60% of them in cloud, so a field mostly in cloud is solid. It was 25 to 75%.
- The radar and the snow draw fainter than they did, by 15 and 5 points, until a reader moves the slider.
