# 0483. Every destination stands on a line under the Summary's paragraph, and a long name in a map card wraps

- Status: Accepted; amends [0482](0482-a-phone-shows-one-summary-card-at-a-time.md) (its tint and its `Overall:` tag)
- Date: 2026-12-20
- Decider: the maintainer (TJ), from the in-app Summary labs (branches `lab/956-summary-designs`, `lab/956-summary-layouts` and `lab/956-summary-combined`) and four answers the same day
- Issues and PRs: #956, PR #1114
- Cited in code as: record 0483
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `ResultsSummary.tsx`, `SummarySpread.tsx` and `MapCard.tsx`; [`map/`](../../frontend/src/map/CLAUDE.md) guide, `mapPopups.ts`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `resultsSummary.ts` and `pickBars.ts`; [`STYLES.md`](../STYLES.md), `SUMMARY` and `CARD_TITLE_NAME`; [`USAGE.md`](../USAGE.md), Viewing the results

## Context

The cards show as many destinations as the width has room for, one on a phone, so the rest of a report is a run of arrow presses away. The paragraph stood on the accent's tint, opening on `Overall:` as a solid tag. The maintainer: "The dark blue and light blue doesn't quite look right to me, it feels out of place. And the dark block highlight on the light mode looks strange on the theme."

The maintainer compared fifteen whole layouts and sixteen paragraph designs in the labs and kept today's cards under the design that draws every destination on one line ("Where everyone lands"): "right now the summary only lets you see a handful of cards at once ... If we add a 0-100 bar like this, we could plot every destination along it, while simultaneously only showing x cards."

A map card cut its name to one line, so "Grand Rapids" read "Grand Rapi..." beside its button: "We should definitely be able to read 'Grand Rapids' here. Both on mobile and desktop."

## Decision

- **The paragraph stands on the floating chips' ground** (`bg-floating`), at 16px on a phone and 17 at a desk, with no tag. The ground sets it apart from the cards' recessed well without a hue. Measured 2026-12-20: a name reads 6.71:1 on it in dark and 6.13:1 in light.
- **Under it, every displayed destination is a dot on one line**, in its card's badge colour: the score's 0 to 100, or a metric's lowest to its highest. The dots of the cards on show are larger and ringed, so the rings move as the cards turn, and nothing is named at rest: the best stayed ringed when the cards had turned past it, and a name over the first card's dot said what the card under it already did, so the maintainer asked whether it was redundant and agreed to drop it (2026-12-20). A touch screen keeps no room for a name it never shows, 16px back on a phone. The two ends are printed beside the line, an equal gap either side: "Padding should be equal on either side." The line is a hairline of the edge ink, 3.07:1 on the ground in dark and 4.24:1 in light, its dots 10px and the named one 14px. The maintainer picked that from six sizes the same day ("Ends beside + smaller dots + hairline seems like a good idea"), which also stops the line scrolling a desk's Summary, where 2px with 14px dots and the ends under it ran 37px past the results at 1380 by 900. The name is 12px, the type ramp's step under the 13px the sizes were tried at.
- **The line runs the way the cards do**, the end the ranking puts first on the left, so a report ranked by the highest score reads 100 to 0. Run from 0 to 100, the first card stood on the left and its dot on the right: "Ruth Mountain sits on both the right and left side." The cards keep the ranking's order, which the arrows and the `3 of 18` count follow.
- **A mouse on a dot rings it and names it over it**, its number in a badge of its card's colours, and nothing else: "mousing over any of the markers on the 0-100 bar would need to show the name and score". The maintainer asked for it, which is what a hover label here needs. Bare, "Ruth Mountain 73" read as one name.
- **A press turns the cards to that destination's set**, the one the arrows reach it in, so it shows beside the destinations ranked next to it, and the slide is one set's width however far it goes.
- **A touch takes the nearest dot wherever it lands on the line**, since a 14px dot is no target, and its card then says the name and the number, so a phone needs no label.
- **A phone opens on Summary once an analysis commits**, where a desk widens to Split, unless the reader has pressed a view, which still sticks (the maintainer, 2026-12-20). The table is too wide to read on a phone. Summary rests at the sheet's full stop, so a phone's first report shows less map than Table's did.
- **The line is hidden from a screen reader.** The cards and the arrows say everything it does, and two hundred dots would be two hundred stops.
- **The cards stand apart as cards** (the maintainer, 2026-12-20: "Can we polish this up a bit so it's not just a stack of rectangles? It looks especially rough when there are warnings and the headers are colored."): each on the panel's ground, rounded and ruled, 8px apart on the recessed well, 12px across at a desk. Every header is one colour, and a warning is a 3px edge along the card's top in its ink, amber or red, where the whole header took the band's colour. The name is the strong ink, the accent under a pointer, so the score leads; the score is a pill; the × is plain; the warning labels are pills; the sentence and the strip's labels step down one ink. The room round the cards comes out of a desk's bars, which stood at 80px or more on the browser suite's desk and now keep their row's 60px floor.
- **A warning section's heading keeps the plain band and wears a 3px amber edge down its left**, on a map card and in the menu or sheet a Summary card's warning opens, as the Summary card's header wears one along its top (the maintainer, 2026-12-20). The amber laid over the whole band (15% in dark, 30% in light, 2026-11-03) read as a muddy olive beside the polished cards. The edge reads 3:1 or more on the band in both themes. In a phone's sheet the band stands 12px under the sheet's heading, where it stood against its rule.
- **No link-out button for a page a line already links to.** The avalanche section's button opened the forecast its Forecast line links to, so it said the same thing twice, small and floating halfway down the lines on a phone. A fire's and a closure's keep theirs, since no line of theirs links. The fine print stays one italic line with its source semibold, the maintainer's pick on PR 1048 (record [0391](0391-a-cards-time-line-is-italic-in-the-quieter-ink.md)).
- **A map card's name takes a second line, then an ellipsis.** Its first line, the link, the button and the × share the row's centre line, and the button keeps its words. A card grows to its name up to its 393px ceiling before the name wraps.
- **A card is held at its exact width, rounded up.** It was held at `offsetWidth`, which rounds to the nearest pixel, so a card could stand a fraction narrower than the name it had just fitted and wrap it: "Grand Rapids" broke onto two lines in a card with room for both words but a fraction of a pixel.

## Alternatives rejected

- **The other layouts**: Top pick, which the maintainer thought "risks turning into Table 2.0"; Good, fair, poor, which does not point at a destination and leaves an empty box when none is good; Weather app and Tiles, which are close to the table; Skyline, kept in mind for ranking by activity.
- **Quiet grey**, which blends into the results bar, and **Bluebird blue** and **Open page**, which the maintainer liked but did not pick.
- **Pinning the pressed card first** while the rest keep turning beside it.
- **A tap that names a dot and a second that turns to it** on a phone.
- **A map card's button on its own row**, which makes every card a row taller, and **+ and − in place of its words**, where a bare − reads as zoom out or delete.

## Consequences

`resultsSummary.test.ts` holds where the dots stand and what the ends say, `ResultsSummary.test.tsx` holds the mouse, the press and the touch, and `styles.test.ts` the ratios above. `useResultsLayout.test.tsx` holds a phone opening on Summary. `MapCard.test.tsx` holds the warning's edge, the button a line makes redundant and the two-line name, the browser suite the edge on a real card, and `mapPopups.test.ts` the width rounded up.
