# 0469. Avalanche danger is a layer behind an agreement, a column beside it, and no part of the score

- Status: Accepted
- Date: 2026-12-18
- Decider: the maintainer (TJ), on #1062, 2026-12-18: the layer and a warning on each card and row, no points from the score, no email to avalanche.org, and a notice the reader agrees to in place of a disclaimer beside every rating. The notice's words are TJ's
- Issues and PRs: #1062, PR #1109
- Cited in code as: #1062, record 0469
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Architecture, the bullet "A map overlay is never a knob at all"; [`backend/CLAUDE.md`](../../backend/CLAUDE.md): `avalanche.py`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `AvalancheNotice.tsx`; [`hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useMapOverlays.ts`, `useAvalancheRatings.ts`; [`utils/`](../../frontend/src/utils/CLAUDE.md) guide: `avalanche.ts`; [`docs/DATA.md`](../DATA.md), Avalanche danger; [`docs/USAGE.md`](../USAGE.md), Map layers

## Context

The app ranks mountains by their weather, and a clear, calm day after a storm scores near 100. That is often the day avalanche danger is highest. The app said so in one line on the score card and showed no rating anywhere.

The avalanche centers of the United States publish a danger rating a day for each of their zones, and avalanche.org gathers them behind one keyless endpoint. A rating is a forecaster's judgment about a whole zone for about a day. Shown alone it can be read as permission.

## Decision

- **An Avalanche danger row under Hazards** draws every zone in the danger scale's own colours. Each card names the rating of the zone its point stands in, and an **Avalanche danger** column stands in the results table ahead of Closure. One switch shows or hides all three.
- **A notice stands in front of the layer, and nothing is shown until the reader agrees to it.** Cancel, Escape, Enter on the card and a press beside it all decline. The agreement is kept in the browser for 30 days with the version of the wording it was given to (`AVALANCHE_TERMS`), so new wording asks again.
- **A link carries that the layer was asked for, never that the notice was agreed to.** `avalanche=1` opens the notice for whoever opens the link, after the welcome dialog on a first visit.
- **The full forecast is one press away.** The rating on a card and in the table links to the center's forecast for that zone, and the card's fine print and the map's credits link to avalanche.org.
- **A rating comes down when it ends.** Every surface asks `levelAt`, which answers null past the rating's end, and the page asks for the next one then.
- **No rating is never Low.** The zone is grey on the map, and `No rating` on the card and in the table, where a place no center forecasts reads `No coverage`.
- **The table gives each rating one badge, its number in the scale's colour, and the warning starts at Considerable** (`dangerWarns`): the badge turns from a square into a triangle, and a card's heading wears the amber band (the maintainer, 2026-12-18). A card's heading carries the same badge, in place of the ⚠️ the other warnings wear. The first build put the ⚠️ on every level so that Low would not read as safe, which told no two rows apart.
- **A card opens the section from Considerable up**, where [0393](0393-a-ranked-cards-forecast-starts-folded.md) folds every other layer once an analysis has been run (the maintainer, 2026-12-18). The rating is in the heading either way; open, the card also shows when it ends and the link to the center's forecast. Low, Moderate and `No rating` start folded, and a fold the reader makes holds on every card as it does for any section.
- **A row is rated only where the rating covers some of the forecast window.** Today's number beside next weekend's weather would read as next weekend's. A rating that ends inside the window is shown with a `‡`, a window that misses the rating in effect reads `N/A§`, so that `No rating` is only ever a center with none out, and each points at a line of its own under the table (`RATING_WINDOW_NOTE`, `RATING_MISSED_NOTE`), the way a model that ends early wears a `*` ([0058](0058-compare-reach-and-mark.md)). Its end time in the cell was turned down for widening the column.
- **The score takes no points for danger**, nothing ranks by it, and nothing bounds on it.
- **The CSV does not carry the column.** A rating is good for about a day, and nothing can take one down from a file.
- **avalanche.org was not asked for written permission first.** The issue had made that answer a condition. The maintainer dropped it and asked instead that the app say plainly it is not for safety decisions and point to better sources.

## Evidence

Measured 2026-12-18 on `https://api.avalanche.org/v2/public/products/map-layer`: 93 zones from 29 centers: 10 at Low, 33 at Moderate, 24 at Considerable, 2 at High, none at Extreme and 24 with no rating. The answer is 313 KB at four decimals and 78 KB gzipped. Twelve zones carried no end, all of them unrated.

The National Avalanche Center documents the endpoint for public use at <https://github.com/NationalAvalancheCenter/Avalanche.org-Public-API-Docs>. It asks that a reader not change the product's intent, understanding or accuracy, that expired ratings come down, and that the map be styled as its own: a dark outline, a thick red one at Extreme, and grey under a blue outline where there is no rating. This is a reading of that page, not legal advice.

The endpoint behind each center's forecast, which rates the alpine, treeline and below treeline apart, is undocumented, and 60 of the 93 zones carried numbers in it that day. It is not used.

## Alternatives rejected

- Points off the score for danger, which the maintainer had chosen on 2026-12-11. A score that blends a zone's danger with a summit's wind hides the one number that should stand alone.
- An amber disclaimer on every card, in the legend and over the table. It costs a line on every surface, and a line that is always there stops being read.
- Asking on every load. A reader who meets the same box daily learns to dismiss it.
- The agreement in the link. The person agreeing has to be the person reading.
- Avalanche Canada, whose service is a separate one. It can join later.

## Consequences

- Production answers `/api/avalanche` only once the chart's `ingress.publicApiPrefixes` lists it.
- A change to the notice's wording raises `AVALANCHE_TERMS` in the same edit.
