# 0498. A phone's tutorial glides through the panel cards, and cuts from Results on

- Status: Accepted. Supersedes [0214](0214-phone-tour-cuts-desk-tour-glides.md) in part: a phone no longer cuts every card.
- Date: 2026-12-24
- Decider: the maintainer (TJ), on issue #800 after the measurement below: "Motion for the first four only", picked over keeping every card a cut and over motion on every card. TJ holds the change for a regression test on a phone before it merges.
- Issues and PRs: #800, #786, #789
- Cited in code as: #800
- Guide: [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), the `src/tour/` bullet; [`docs/STYLES.md`](../STYLES.md), `MOTION`

## Context

Record 0214 cut every step change on a phone. The light crawled behind a sliding sheet and then jumped, and a slide the reader did not make read as a glitch. Since then the light glides in script at a desk, reading its target's live end every frame, and the results panes do less work when they move. Nobody had measured a phone's tour with that glide and the sheets' own slides back on.

## Decision

- **On a phone the panel cards glide and slide as a desk's do.** Destinations, Forecast, Metrics, Analyze, Messages and Layers: the light glides from the last control, the panel scrolls smoothly, and the Controls sheet, the Messages list and the Layers menu open with their own motion.
- **The Results card and every card after it cut.** `cutsOnPhone` in `utils/tourSteps.ts` names them by their place in `TOUR_STEPS`. `Tour` takes `phone` (`!isDesktop`) and cuts where both hold: the panel's scroll jumps, the light stands on the control at once, and the root's `data-touring="cut"` turns every transition off while that card is open. The attribute is set in a layout effect, so a card that cuts has the transitions off in the commit that opens what it shows.
- **A reduced-motion setting still cuts every card on every device**, through `prefersReducedMotion()` as before.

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

## Consequences

- A phone reader sees the Controls sheet and the menus move during the first six cards, as at a desk. That is the move 0214 called a glitch; TJ judges it on a phone before this merges.
- A new step after Results cuts on a phone without a change here; one inserted before it moves.
