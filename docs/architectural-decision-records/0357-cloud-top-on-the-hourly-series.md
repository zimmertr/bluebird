# 0357. The hourly series carries the top of the deck's layer, from the same walk

- Status: Proposed in PR #965 for its cloud drawing; carried to PR #1048 for the score, and accepted when the maintainer merges it. Amends [0113](0113-cloud-deck.md) (the walk carries on past the deck)
- Date: 2026-11-17; carried over 2026-12-08
- Decider: the maintainer (TJ), who chose on 2026-11-17 to read cloud from the forecasts an analysis already fetched ("From fetched destinations"), and on 2026-12-08 to bring the score, which needs the top, to `main`
- Issues and PRs: #825, PR #965, PR #1048
- Cited in code as: the cloud top; record 0357
- Guide: [`CLAUDE.md`](../../CLAUDE.md), The Python and TypeScript mirrors, row 25 and the paragraph under the table that opens "The cloud deck detects saturation"; [`docs/DATA.md`](../DATA.md), Cloud top; [`docs/API.md`](../API.md), Cloud deck

## Context

The score (record 0359) asks one question of the sky each hour: is the summit in the cloud, under it, or above it? A deck base says where the layer starts and nothing about where it ends, so a summit 2,000 ft above a 4,000 ft base could be inside the cloud or standing clear over it, and those are the worst hour and the best. The humidity column that found the base already holds the answer, so the top costs no new variable and no new request.

PR #965 first built this for a sea of cloud drawn over the terrain. That drawing is not in PR #1048; the top is here for the score alone.

## Decision

`_cloud_top_ft` (`cloudTopFt` in the browser) continues the deck's walk over the same column, the 2 m point inserted at the destination's elevation. Saturated points and levels that answered null are passed over. The first answered point under `CLOUD_SATURATION_RH` above the last saturated one ends the layer, its height interpolated in humidity the way the base is. A column saturated to 300 hPa reads `CLOUD_DECK_CEILING_FT`, and so does a dry column, where top and base agree. A layer with only nulls above its last saturated point reads that point's height. A column with no level answered is null, as the deck is. Only the lowest layer is seen: a second deck above a dry gap is not this layer's top. The top rides `HourlySeries` as `cloud_top_ft`, aligned to `times`, with no aggregate column, no sort key and no bound, because nothing ranks on it; the score reads it hour by hour.

## Evidence

- The column's nine variables are unchanged, so the cloud request's weight stays 1 per location (0113).
- `weather_vectors.json` carries four new `cloud` cases, pinning the interpolated top, the saturated column, the null gap and the second layer for both suites.

## Alternatives rejected

- A second request per destination for a cloud fraction at each level: Open-Meteo's level cloud cover is a fixed function of the same humidity (0113), so it spends quota for no new information.
- The deck's base alone with a fixed layer depth: invents a number no model produced.
- Every layer's base and top: the score asks one question, whether the summit is above the cloud under it, and the lowest layer answers it.
