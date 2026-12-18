# 0459. A phone reads a step larger, its controls with it

- Status: Accepted; amends [0131](0131-type-scale-floor-and-elevation-scale.md) (11px is the floor at a desk; a phone's is 12px) [0447](0447-a-phones-map-buttons-are-40px.md) (the map's 14px words are now a phone's reading size too) and [0454](0454-the-controls-sheet-stops-at-what-metrics-needs.md) (the sheet's most is 597px). Amended by [0463](0463-the-forecast-player-is-one-line.md).
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "I feel like font should be bigger in some places and not others. Place where it oculd be increased: Control Panel (Destinations, Forecast, Metrics), Layers. But not results. And button text shouldn't change size.", then "Legend menu should also increase right? And the bluebird score menu. And the /foobar page text. Basiucally, I just don't want the results table to be even harder to use on mobile", choosing 14px; then, on this PR's preview, asking "What about the controls like the min/max input boxes on the metrics screen? The lowest/highest selector? The numbers in the calendar picker?" and choosing to grow them to 14px with the words, and to keep the map's credits at 11px
- Issues and PRs: #1070, PR #1090
- Cited in code as: record 0459
- Guide: [`docs/STYLES.md`](../STYLES.md), The type floor; `TYPE_DESK` and `TYPE_READ` in `frontend/src/styles.ts`; the phone block in `frontend/src/index.css`

## Context

Record 0447 brought a phone's map buttons to 40px and their words to 14px. Everything a reader reads on a phone stayed at a desk's sizes: 12px in the Controls tabs, Layers, the Legend and the score's explainer, 11px under it, and 14px on the Scoring, Privacy and Terms pages. Beside the map's 14px words the sheets read small.

## Decision

- Under 1024px the type ramp steps up once: 12px text reads 14px, the 11px notes 12px, and 14px text 16px. `index.css` sets it by raising the ramp's tokens (`--text-xs`, `--text-sm` and the new `--text-micro`), so every role in `styles.ts` follows and no call site spells a phone size.
- Controls grow with the words beside them. The first cut kept every button, input, select and textarea at a desk's sizes; on its preview the Metrics tab's 14px labels stood beside 12px boxes, a 12px Lowest and Highest and a calendar of 12px days, and the maintainer chose one size for both.
- `TYPE_DESK` keeps a desk's sizes on the map's rows (record 0447 sized them for a phone already), a phone sheet's title row (so the Layers title stands at the Controls tabs' 14px), the results sheet (its table, chart and bar) and the marker card (its grid is the table's numbers in small, measured at a desk's sizes).
- `TYPE_READ` hands the reading sizes back inside `TYPE_DESK`: a sheet head's Done, which stands beside the tabs at their 14px.

## Consequences

- `MICRO_SIZE` is the `--text-micro` token's class rather than `text-[11px]`, because an arbitrary size cannot read a variable. `MAP_EDGE.publish` still carries 11px for the map's credits and scale, which are map chrome.
- The numbers are written twice, in `index.css` and in the two roles, because Tailwind builds no class from a variable; `styles.test.ts` holds the two to one set.
- The base layer holds the block, so both roles, which are utilities, outrank it.
- The Metrics tab stands 26px taller on a phone, so `CONTROLS_FIT_PX` is 597px, where it was 571: the browser suite measured the tab needing 458px of the 456 it had at 390x844 with the words grown, then 482px of 458 with the controls grown too.
- A Metrics row's aggregate dropdown is 68px on a phone (`SELECT_W_AGGREGATE`), where it is 64px at a desk, so `Total` at 14px is not cut short.

## Alternatives rejected

- 13px. A step too small to tell from 12px beside the map's 14px words.
- Keeping what is pressed at a desk's sizes, the first cut. It left each row of the Controls tabs in two sizes.
- The map's credits at 12px with the notes. They are fine print beside the 10 km scale and stay out of the map's way.
- The results sheet at the larger sizes. Its table would only grow wider on a phone.
