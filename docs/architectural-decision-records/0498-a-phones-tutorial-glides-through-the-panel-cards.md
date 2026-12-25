# 0498. A phone's tutorial glides through the panel cards, and cuts from Results on

- Status: Accepted. Supersedes [0214](0214-phone-tour-cuts-desk-tour-glides.md) in part: a phone no longer cuts every card.
- Date: 2026-12-24
- Decider: the maintainer (TJ), on issue #800 after the measurement below: "Motion for the first four only", picked over keeping every card a cut and over motion on every card. TJ holds the change for a regression test on a phone before it merges. Then, on that test (2026-12-25): the light "grows" and keeps sliding after a card changes, turns from a square into a tiny circle on Analyze and grows back on Messages, and at Results, Summary and Markers one surface leaves before the next arrives; "We should be using the same transitions as the results are changes between table -> split and all".
- Issues and PRs: #800, #786, #789, PR #1156
- Cited in code as: #800
- Guide: [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), the `src/tour/` bullet; [`components/`](../../frontend/src/components/CLAUDE.md) guide, `resultsSheetChunk.ts` and `resultsSummaryChunk.ts`; [`map/`](../../frontend/src/map/CLAUDE.md) guide, `popupMotion.ts`; [`docs/STYLES.md`](../STYLES.md), `MOTION`

## Context

Record 0214 cut every step change on a phone. The light crawled behind a sliding sheet and then jumped, and a slide the reader did not make read as a glitch. Since then the light glides in script at a desk, reading its target's live end every frame, and the results panes do less work when they move. Nobody had measured a phone's tour with that glide and the sheets' own slides back on.

## Decision

- **On a phone the panel cards glide and slide as a desk's do.** Destinations, Forecast, Metrics, Analyze, Messages and Layers: the light glides from the last control, the panel scrolls smoothly, and the Controls sheet, the Messages list and the Layers menu open with their own motion.
- **The Results card and every card after it cut.** `cutsOnPhone` in `utils/tourSteps.ts` names them by their place in `TOUR_STEPS`. `Tour` takes `phone` (`!isDesktop`) and cuts where both hold: the panel's scroll jumps, the light stands on the control at once, and the root's `data-touring="cut"` turns every transition off while that card is open. The attribute is set in a layout effect, so a card that cuts has the transitions off in the commit that opens what it shows.
- **A reduced-motion setting still cuts every card on every device**, through `prefersReducedMotion()` as before.
- **A phone's glide is the results' own move** (`PHONE_GLIDE` in `tour/place.ts`): `MOTION.room`'s 160ms with a soft start and stop (record 0479), where a desk keeps its quarter second easing out (`DESK_GLIDE`). The desk's curve spent its last 70ms on its last few pixels, which read on a phone as the light growing on after the card had changed.
- **The light's corner is drawn as the browser draws it**, no rounder than half the light's shorter side (`drawnRadius`), at both ends of a glide, at every width. A pill's corner reads as `9999px`, and easing from a square toward that number drew a circle in the first frame.
- **A card that swaps one surface for the next changes in one frame**, as a phone's results views do (record 0479): Layers for the results on Results, the table for the Summary, the chart for a marker's card on Markers. What each waits on is drawn in the render that opens it once it is in hand: the demonstration report and the results chunk (`useResultsSheetChunk` reads the loaded module), the Summary through a settled thenable as the chart's chunk is (`resultsSummaryChunk.ts`), all four fetched by `start`. A phone's marker card opens before the paint that lowers the sheet, in a microtask after React's effects, because the map's size does not change under a phone's sheet; a desk still waits two frames for its map to grow. Where a target has yet to appear anyway, the light and the card keep the last frame's place rather than dimming the whole screen and dropping the card to the foot. Where the tour cuts, a map card stands at once rather than sliding its 4px (`popupMotion.ts`), since that slide carried the light along after the step had landed.

## Evidence

`frontend/e2e/perf/tourMotion.spec.ts`, 390x844, headless Chromium in Docker, main at `08c7f3e4`, 2026-12-24. Each walk ran three times. A is main (every card a cut); B is every card moving. A cell is the median settle time in ms, then the largest share of the light's path covered in one frame. 0214's desk band is 229 to 354 ms, at 15 to 34% a frame.

| Card | A, 1x | B, 1x | A, 4x CPU | B, 4x CPU |
|---|---|---|---|---|
| Forecast | 0 | 412, 20% | 0 | 305, 21% |
| Metrics | 0 | 255, 17% | 0 | 319, 22% |
| Analyze | 32, 100% | 292, 19% | 0 | 331, 24% |
| Messages | 0 | 303, 18% | 0 | 412, 33% |
| Results | 317, 100% | 1,271, 58% | 838, 100% | 3,123, 58% |
| Bluebird score | 0 | 1,072, 35% | 0 | 802, 35% |
| Summary | 0 | 526, 41% | 0 | 468, 23% |
| Chart | 0 | 1,002, 28% | 0 | 1,104, 35% |
| Panels | 0 | 550, 26% | 0 | 2,951, 32% |
| Markers | 364, 99% | 1,390, 35% | 881, 99% | 1,949, 35% |

The four panel cards that move on B settle at 255 to 412 ms, near the desk band. The cards from Results on take 0.47 to 3.1 s, and Results still covers 58% of its path in one frame. They mount the report and what it shows, which costs 300 to 900 ms even as a cut. A walk with a reduced-motion setting on B cut or held still on every card. Layers read 0 on both, since its light stays on the button while its menu opens.

The motion after TJ's test, measured 2026-12-25 on the dev server with the stubbed APIs at 390x844, headless Chromium, every frame read after its paint. Before: the light took 250ms and 14 frames to grow from Destinations to Forecast; its corner went from 0 to 805px in the first frame of Metrics to Analyze and stood at 33 million px for the rest; Layers to Results showed no light and no surface for 900ms (1.4s at 4x CPU) with the card at the foot; Panels to Markers showed neither for 140ms (490ms at 4x) and then the card slid 4px with the light following it for 250ms. After, at 1x and 4x: the four panel moves take 133 to 183ms over 7 to 9 frames, every edge of the light moving one way only; the corner eases 0, 1, 3, 8, 16, 22, 26, 27, 28 onto Analyze and 28 down to 8 onto Messages; on all three swaps no frame shows neither surface and no frame shows the new one without its light. `frontend/e2e/tutorial.spec.ts` holds the swaps to that.

## Consequences

- A phone reader sees the Controls sheet and the menus move during the first six cards, as at a desk. That is the move 0214 called a glitch; TJ judges it on a phone before this merges.
- A new step after Results cuts on a phone without a change here; one inserted before it moves.
- A card that swaps surfaces holds the last one on screen while the next is built, so Next can take a long frame to answer (the demonstration report mounting, about 210 ms on a phone) rather than showing an empty screen for it.
