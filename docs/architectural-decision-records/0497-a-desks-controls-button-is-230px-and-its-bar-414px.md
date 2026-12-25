# 0497. A desk's controls button is 230px, and the search bar and the controls card are 414px

- Status: Accepted; amends [0378](0378-a-desks-search-pill-is-392px-with-a-magnifier.md) (the pill and the card were 392px) and [0452](0452-the-controls-button-keeps-one-width.md) (the button was 208px, Legend and Layers 99.75px each and the legend card 205.5px)
- Date: 2026-12-23
- Decider: the maintainer (TJ), on 2026-12-23 in PR #1149, from two screenshots of a desk: "Can we also increase the size of the buttons such that Dec 23-26 · NOAA GFS ^ can be seen in entirety? Remember buttons should align when control panel is collapsed. This should be enforced". Asked how much wider, TJ picked "22px wider": the button 230px, the bar and the card 414px. Shown the same day that a range across New Year was still cut, TJ picked "Drop the years on the button"
- Issues and PRs: PR #1149
- Cited in code as: record 0497; TJ, 2026-12-23
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome, `DESK_CARD` and `CHIP_CARD_W`; `MAP_ROWS`, `MAP_PILL_ROOM` and `DESK_CARD` in `frontend/src/styles.ts`; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `SearchBox.tsx` and `AppDrawer.tsx`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide: `resultsSheet.ts`

## Context

[0378](0378-a-desks-search-pill-is-392px-with-a-magnifier.md) made the search pill and the controls card 392px so the controls summary had 155px, which held every single day and same-month range with every model but Meteo-France ARPEGE. [0401](0401-the-controls-card-shuts-from-its-button.md) gave a desk's controls button a chevron, and [0452](0452-the-controls-button-keeps-one-width.md) fixed the button at 208px.

Measured on 2026-12-23 in the browser suite's Chromium, in the app's Inter at 12px, the 208px held 13px and 18px of padding, the 16px ☰, the 16px chevron and a 6px gap after each glyph. That left the words 133px, 22px less than the 155px of 0378: the chevron and its gap. `Dec 23–26 · NOAA GFS` needs 136px (60, the dot's 3, 61 and two 6px gaps), so the model's name was cut by 3px, and the maintainer's screenshots showed `Dec 23–26 · NOAA …`.

## Decision

- **A desk's controls button is 230px.** Its words have 155px again.
- **The search pill and the controls card under it are 414px.** The field beside the button keeps its whole placeholder, so the 22px is added to the pill, and the card stays the pill's width so the two are one column.
- **The two rows keep both edges.** The chip row still ends 2.5px short of the button, so Legend and Layers are 110.75px each, the 6px between Layers and Analyze is still centred on the pill's rule, and Analyze still takes the rest of the pill's width, 180.5px.
- **A desk's legend card follows the chip row to 227.5px.**
- **A browser spec holds the edges.** `frontend/e2e/deskRows.spec.ts` reads the laid-out boxes at a desk. With the card shut, Legend starts where the bar does, Analyze ends where it does, and the gap between Layers and Analyze is centred on the rule, each within half a pixel. With the card open, the bar and the card share both edges. And no part of the button's words is cut for the page as it opens, for `Sep 16–20 · UK Met Office` and for `Aug 28–Sep 3 · NOAA GFS`.
- **A range across the New Year nearest today says neither year on the button.** `shortWindow` in `frontend/src/utils/calendar/calendarPhrases.ts` writes `Dec 28–Jan 3` where it wrote `Dec 28 2026–Jan 3 2027`. The collapsed Forecast heading shares the wording. A window wholly in another year keeps its year, and the results bar still states every window in full. The option the maintainer picked read: "When a range starts in one year and ends in the next, the button reads 'Dec 28–Jan 3 · NOAA GFS'". It was built narrower than those words: the years go only when the New Year the range crosses is within 183 days of today, because the archive reaches last New Year's, and `Dec 28–Jan 3` for that one would read as the coming one. The maintainer had not seen that limit when this was written.
- A phone's rows do not change.

## Evidence

Measured on 2026-12-23 at 1440px by 900px, the dev build in the browser suite's Chromium, the forecasts stubbed. Before is `main` at 20e7e7b8.

| | Before | After |
|---|---|---|
| Controls button | 208px | 230px |
| Search pill, and the card under it | 392px | 414px |
| Legend, and Layers | 99.75px | 110.75px |
| Analyze with its count | 180.5px | 180.5px |
| Card shut: Legend's left edge less the pill's | 0px | 0px |
| Card shut: Analyze's right edge less the pill's | 0px | 0px |
| Card shut: the middle of the gap less the middle of the rule | 0px | 0px |
| Card open: the card's edges less the pill's | 0px and 0px | 0px and 0px |
| Card open at 1024px wide: map right of Analyze | 222px | 178px |

What each summary needs, and whether its model's name was cut:

| Summary | Needs | In 133px (before) | In 155px (after) |
|---|---|---|---|
| `Current · NOAA GFS` | 120px | whole | whole |
| `Dec 23–26 · NOAA GFS` | 136px | cut | whole |
| `Sep 16–20 · UK Met Office` | 152px | cut | whole |
| `Aug 28–Sep 3 · NOAA GFS` | 153px | cut | whole |
| `Dec 22–28 · UK Met Office` | 154px | cut | whole |
| `Dec 23–26 · NOAA GFS +1` | 155px | cut | whole |
| `Dec 28 2026–Jan 3 2027 · NOAA GFS`, as a range across New Year was spelt | 217px | cut | not spelt so now |
| `Dec 28–Jan 3 · NOAA GFS`, as it is spelt now | 153px | not spelt so then | whole |

The parts, each a span's own width: `Dec 23–26` and `Dec 22–28` 60px, `Sep 16–20` 58px, `Aug 28–Sep 3` 77px, `Dec 28 2026–Jan 3 2027` 141px, `Current` 44px, the dot 3px, `NOAA GFS` 61px, `UK Met Office` 79px, `+1` 13px. The other names, measured alone: ECCC GEM 64px, ECMWF IFS 67px, NOAA HRRR 70px, DWD ICON 63px, JMA GSM 57px, Meteo-France ARPEGE 132px.

## Consequences

- A window that carries a year is still cut: a range across an older New Year (`Dec 28 2026–Jan 3 2027` measured 141px spelt that way) leaves the model's name no room. So is a range across a month's end with UK Met Office (77 + 3 + 79 and two gaps, 171px), and every range with Meteo-France ARPEGE. The window stays whole and the model's name gives way, as [0382](0382-the-summarys-model-gives-way-and-shares-the-windows-ink.md) set.
- The card's content is 22px wider. No control's width moves: each is measured at a phone's 327px, and the labels take the room.
- Every desk layout that reads `DESK_CARD_W_PX` or `LEGEND_CARD_W_PX` moves with them: a framing move keeps 426px clear beside an open card, and the legend card stops above the player on a map narrower than 983px, or 1823px while the chip row stands beside an open card (939px and 1735px before).
- `styles.test.ts` holds the button to the pill less what the field needs, and the words' 155px to the button less its padding, glyphs and gaps, and checks the measured summaries against it. A new model's name, or a change to how a window is spelt, needs the widths measured again.
