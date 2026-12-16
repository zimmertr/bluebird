# 0432. The map's credits read as one set: a line at a desk, a card on a phone, each with its mark

- Status: Accepted; supersedes [0268](0268-the-corner-credits-the-basemap-in-each-providers-words.md) (which credits wear the mark, and the pipe between them); amends [0405](0405-the-apps-mark-leads-the-credit-line.md) (the mark's type and place) and [0174](0174-desk-map-rows.md) (the credits run the map's width); amended by [0445](0445-a-desks-credits-fold-behind-the-i.md) (a desk's credits fold behind the (i) too) and [0453](0453-every-credit-on-the-credits-card.md) (a © only where a provider asks for one)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on two mockups of the strip. On the marks: "If not, we should add it to all of them so everything stays uniform"
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0432
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome; [`docs/DATA.md`](../DATA.md), Map tiles; [`map/`](../../frontend/src/map/CLAUDE.md) guide: `controls.ts`, `creditCard.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide: `basemapCredit.ts`, `openStreetMap.ts`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `MapCorner.tsx`, `WelcomeModal.tsx`

## Context

The credits were a box in a desk's bottom-right corner with one rounded corner, parted by pipes, three of the six with a © and three without. On a phone the (i) folded the same line out in front of the Analyze button, where it wrapped and cut words in half.

## Decision

- At a desk the credits are one line in the map's bottom right corner, with the scale after them, on a band of the floating fill you can see the map through (40%). The first version of this record gave them a strip along the map's whole foot with the app's logo and name at its left. Standing right over the results bar, in the same fill and at nearly the same height, it read as the table's header (the maintainer, 2026-12-15: "It almost feels like a results table header and it shouldn't"). The app's name is at the top of the controls, so the line does without it.
- At 40% the band alone would leave the words at about 2.5:1 over the light map in the dark theme. Each word therefore has a halo of the same fill, the way the map's own labels do.
- On a phone the (i) opens a card: the same logo and name on the cards' head band, then one credit a line. A press outside it, Escape or a drag of the map shuts it. Under 412px of width it stands over the Analyze button, and beside it on a wider phone.
- Space parts the credits. The pipe is still in the library's markup, and `map.css` draws nothing for it.
- All six wear the mark: `© MapLibre`, `© Open-Meteo.com`, `© Mapterhorn`, `© OpenFreeMap`, `© OpenMapTiles`, `© OpenStreetMap contributors`. No provider asks for the line without one, and three ask for the words with it.
- The credits stay folded on a phone when the page loads. OpenStreetMap's guideline lets a small screen carry its credit on a first screen instead, so the welcome message carries `© OpenStreetMap contributors`, linked to the copyright page, under its two buttons.

## Evidence

Read 2026-12-14: the OpenStreetMap Foundation's attribution guideline allows a collapsed credit on a small screen when it was shown first, or on a splash screen. MapLibre's licence is BSD and asks for nothing on the map. Open-Meteo asks for a link. Mapterhorn and OpenMapTiles ask for their names with the mark.

## Alternatives rejected

- Marks only where a provider asks, as record 0268 had it. It was right about the licences, and on screen six names in two styles read as a mistake.
- The credits open on a phone's first load: they cover the Analyze button a first visit is looking for.

## Consequences

- The imagery layers' own credits, `© USGS` and `© EOX Sentinel-2 cloudless`, join the six while their layer is on and wear the mark with them (the maintainer, 2026-12-15). USGS's photographs are public domain and it asks for a credit, so the mark there is for the line's look. The full lines both ask for are in `NOTICES.md`.
- The line is 24px tall and stands on the map, which has the strip's 27px back. The desk's controls card and legend stop 24px higher, clear of it.
