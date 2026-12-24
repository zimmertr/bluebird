# 0493. A phone's rows stop at half the map, and its sheets keep the screen's width

- Status: Accepted; amends [0452](0452-the-controls-button-keeps-one-width.md) (a phone's rows no longer span a map wider than 472px, and Analyze takes the rest of a capped width)
- Date: 2026-12-22
- Decider: the maintainer (TJ), in an in-app lab on 2026-12-22: option A of #1131 for a phone held sideways and for an upright tablet, the rows at half the screen and never under 448px, at the left, and the sheets at 480px, centred. Option B (the results beside the map) and option C (the desk layout from 768px) were tried and not chosen. On 2026-12-23, with the capped sheet beside main's on a phone held sideways, the maintainer put the sheets back to the screen's width and kept the rows' cap: "I think this was better on main. lets leave the buttons on the top left, but make the control panel, layers, etc drawers fit the width again."
- Issues and PRs: #1131, PR #1149
- Cited in code as: #1131, record 0493
- Guide: [`docs/STYLES.md`](../STYLES.md), Map chrome and the phone's sheets; `MAP_ROWS` and `BOTTOM_SHEET` in `frontend/src/styles.ts`; [`docs/USAGE.md`](../USAGE.md), On a phone

## Context

The app picks its layout by width alone: 1024px or more is a desk, and anything narrower is a phone. The phone layout was drawn for an upright phone 360 to 430px wide, and its rows and sheets spanned the screen. On the maintainer's phone held sideways, about 960px by 386px, the search bar was about 935px wide and Analyze about 702px, and an upright tablet stretched the same way (#1131).

## Decision

- **A phone's two rows stop at the wider of half the map and 448px, and stand at its left** (`--map-cap` on `MAP_ROWS.stack`). The search bar, Legend, Layers and Analyze are that wide together.
- **448px is the floor because the controls button needs it.** The button is 228px where the rows have 436px or more, which holds a window and a model whole.
- **The controls button's width and Analyze's read the map's width up to the cap** (`--map-span`: the map's width, or the cap and its two 12px insets where that is less). So Analyze still ends on the search bar's edge, and the 6px between Layers and Analyze stays centred on the bar's rule (record 0452).
- **A phone's sheets keep the screen's width**, at every width under a desk's: Controls, Legend, Layers, Messages, Columns, Models and every menu that opens as a sheet. The cap is the rows' alone.
- **The results keep the whole width.** A table and a chart use it.
- **An upright phone and a desk are unchanged.** Under 472px the cap is wider than the rows.
- **No layout rule changes.** The line between a phone and a desk stays at 1024px, and no rule reads the height.
- **The player and the map's buttons keep their rules** (`transportFits`, `mapButtonsFit`). On a map 386px tall, with no banner, the player shows while the map's foot stands 188px up or lower, and the 3D and locate buttons while it stands 120px up or lower, or 32px with the player on. With no results both show. Over a report at its full stop neither has room: the results stood 214px tall at 960x386 and 258px at 844x390 (Chrome, 2026-12-23). A lower sheet is decided by its height: at 960x386 the pending rows, and the Table with the player on, stood 163px tall, so the player showed and the buttons did not, and at 844x390 the bar's second line made that sheet 203px and hid both. Over results folded to their bar the player shows, and the buttons only while the player is off.

## Evidence

Measured 2026-12-23 in Chrome on macOS, in frames with a mouse, on made-up weather:

| Map | Search bar | Controls button | Legend, Layers | Analyze |
|---|---|---|---|---|
| 960px | 480px | 228px | 109.8px each | 248.5px |
| 844px, 820px, 768px, 472px | 448px | 228px | 109.8px each | 216.5px |
| 430px | 406px | 198px | 94.8px each | 204.5px |

At every width Analyze ended on the search bar's right edge, and the controls button's words were whole from 472px up. Turning a frame from 820x1180 to 1180x820 and back, and from 960x386 to 386x960 and back, kept the chart view and the open sheet.

Measured 2026-12-24 in the browser suite's Chromium on a touch page, the dev build with made-up weather, `main` at 20e7e7b8 against this decision:

| Screen | Search bar, `main` | Search bar | Analyze, `main` | Analyze | Every sheet and the results, both |
|---|---|---|---|---|---|
| 960x386 | 936px | 480px | 704.5px | 248.5px | 960px from the left edge |
| 844x390 | 820px | 448px | 588.5px | 216.5px | 844px from the left edge |
| 820x1180 | 796px | 448px | 564.5px | 216.5px | 820px from the left edge |
| 768x1024 | 744px | 448px | 512.5px | 216.5px | 768px from the left edge |

The sheets read were Controls, Legend, Layers, Messages, Columns and Models, each with no edge down its sides. The search bar started 12px in and the controls button was 228px on both.

The lab measured the rows at half the screen with no floor on 2026-12-22: 480px at 960 wide with the button whole, 422px at 844 and 410px at 820, where it was cut.

## The sheets at 480px, tried and put back

The lab's option A also stopped every sheet at 480px, centred, with the card's edge down its sides where the screen was wider, and PR #1149's branch carried it that way. Measured 2026-12-23 in Chrome on macOS, the Controls and Layers sheets stood 480px wide, 240px in from the left of a 960px screen and 170px in from the left of an 820px one, with a 1px edge down each side, and at 390px they were 390px wide with none.

On 2026-12-23 the maintainer was asked about the tutorial's card over the narrower Controls sheet on a phone held sideways. The answers were first "Why would we do anything but full width? It lets you see more table/chart data?" and then, as the pick, "Keep 480px, centred always". Later the same day the before and after of that screen stood side by side, `main`'s sheet 960px wide and the branch's 480px and centred, and the maintainer chose `main`'s, in the words quoted under Decider. The cap came out of both sheet cards and nothing else changed.

## Alternatives rejected

- **The results beside the map on a short, wide screen**: a third layout to design, test and keep, and the sheet's heights, its grips and the tutorial assume results at the bottom.
- **The desk layout from 768px**: it gives a tablet used with a finger a desk's smaller controls, and a sideways phone the desk layout unless the rule reads height too.
- **Half the screen with no floor**: the controls button is cut under 448px.

## Consequences

`styles.test.ts` does the rows' sums at 360px to 1023px, holds the cap, and fails a sheet card that takes a width, a margin or a side edge of its own. `frontend/e2e/wideScreens.spec.ts` opens a sideways phone at 960x386 and 844x390 and an upright tablet at 820x1180 and 768x1024 on a touch page: the rows, the uncut button, every sheet across the screen, the results' width and a turn each way.

A sideways phone still has its results across the foot of a screen 386px tall, where Split has no room and the map's buttons step off. That is the layout the maintainer chose to keep.
