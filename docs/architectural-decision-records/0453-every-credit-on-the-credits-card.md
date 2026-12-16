# 0453. Every provider is credited on the credits card, which opens over the (i), with a © only where one is asked for

- Status: Accepted; amends [0432](0432-the-credits-read-as-one-set.md) (which credits wear the ©) and [0445](0445-a-desks-credits-fold-behind-the-i.md) (the card no longer stands where the (i) and the scale did)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "can we make it so the attribution popup draws above the `(i)` button instead of ontop of it?", "can we turn `Slope angle (Mapterhorn)` into `Slope angle` and move all of these attributions (where not already present) to the dedicated attribution menu?", pointing at CalTopo, which credits its layers at the foot of the map and not in its Layers menu, and "We should remove the copyright symbols unless they are explicitly required". On the next preview TJ asked what order the card drew in and chose alphabetical
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0453
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; [`docs/USAGE.md`](../USAGE.md), Map layers; [`docs/DATA.md`](../DATA.md); [`NOTICES.md`](../../NOTICES.md); [`map/`](../../frontend/src/map/CLAUDE.md) guide: `credit.ts`, `controls.ts`, `creditCard.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide: `creditLink.ts`, `basemapCredit.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapLegend.tsx`

## Context

The credits card opened where the (i) and the scale stood and hid both, so the pointer that opened it ended up on the card, and a second press there did nothing. The legend named a provider after eight of its layers, `Slope angle (Mapterhorn)` and `Smoke (NOAA)` among them, and with a few layers on it was more credits than key. Every credit on the card wore a ©, three of them because their providers ask for it and the rest for the look (record 0432). NASA's, NOAA's, the Forest Service's and USGS's data is the public's, so a © in front of them claims a copyright nobody holds.

## Decision

- The card stands 8px over the (i), its left edge on the (i)'s. The (i) and the scale stay where they are, so a second press on the (i) folds it, as a press anywhere else and Escape do.
- The legend names its layers and no provider. Each provider whose data a layer draws is credited on the card while that layer is on, by the name the sources list on the Privacy and Terms pages gives it: `NIFC`, `NASA FIRMS`, `NOAA HMS`, `US Forest Service`, `Iowa Environmental Mesonet` and `NOAA NOHRSC`. NOHRSC is credited while its snow depth colours the markers too. Mapterhorn was on the card already.
- A credit wears a © only where its provider asks for one: `© OpenStreetMap contributors`, `© OpenMapTiles` and `© Mapterhorn`. The rest are their names: `MapLibre`, `Open-Meteo.com`, `OpenFreeMap`, `USGS`, `EOX Sentinel-2 cloudless` and the six above.
- The credits stand in alphabetical order, the © set aside, so `© Mapterhorn` follows `MapLibre` (`keepCreditsSorted` in `map/creditCard.ts`). MapLibre orders them by the length of their markup and writes the line again whenever a layer's credit comes or goes, so the order is put back after each rewrite.
- MapLibre credits a source while any of its layers is visible, and an overlay's GeoJSON layers stay visible and empty while it is off. So each overlay's credit rides an empty source of its own under one empty layer, shown while the overlay is on (`map/credit.ts`), the way Mapterhorn's always has. The radar and the snow add and remove their own sources, which carry their credits.

## Evidence

The licences, read for PR #1085 and recorded in `NOTICES.md`: CC BY 3.0 (NIFC) lets the credit be given "in any reasonable manner", and where other credits appear asks that it be among them and as prominent, which the card is. FIRMS asks to be acknowledged, IEM asks to be credited, and NOAA, the Forest Service and USGS publish public-domain data. OpenStreetMap's guideline lets an interactive map keep its credits behind an (i), and asks for `© OpenStreetMap contributors`. OpenMapTiles asks for `© OpenMapTiles`, and Mapterhorn for `© Mapterhorn`. MapLibre, Open-Meteo, OpenFreeMap and EOX name no ©. CalTopo, checked by the maintainer on 2026-12-16, credits its layers in one line at the foot of the map. This is a reading of the licences, not legal advice.

## Alternatives rejected

- MapLibre's own order, the shortest markup first. It follows no rule a reader can see, and a credit moved when a layer switched.
- A © on every credit, as record 0432 had it. It reads as one set, and claims copyright for public-domain data.
- The legend's short names (`FIRMS`, `NOAA`, `USFS`, `IEM`) on the card. Beside the layer's row they were clear, but alone on the card they were not.
- Hiding an overlay's layers while it is off, so its own source could carry the credit. It changes how every overlay switches, for the sake of a line of text.

## Consequences

- With layers on, the card lists more credits, each on its line.
- The card stands 32px higher than it did, so its tallest height is 32px less.
- The legend's sections carry no links, and its card is narrower (record 0452).
