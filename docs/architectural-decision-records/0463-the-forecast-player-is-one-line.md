# 0463. The forecast player is one line, with one button for its axis

- Status: Accepted. Amends [0223](0223-finger-controls-draw-32.md) (the player under a finger is 40px, where two axes made it 68), [0261](0261-legend-clears-the-player-only-where-they-meet.md) (the line the legend's card clears it under moves with its width) and [0459](0459-a-phone-reads-a-step-larger.md) (the player keeps a desk's type sizes on a phone)
- Date: 2026-12-18
- Decider: the maintainer (TJ), on the mockups for issue #1079, 2026-12-18: the one-line bar over two folding ones, one button over a two-part switch, drawn as the legend's grid style is ("we have a precedent for a control like this that includes a switcheroo icon"), and named for what the press does
- Issues and PRs: #1079, PR #1096, #687, #832
- Cited in code as: record 0463
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `TimelineTransport.tsx` and `SwapButton.tsx`; [`utils/results/`](../../frontend/src/utils/results/CLAUDE.md) guide, `resultsSheet.ts`; [`STYLES.md`](../STYLES.md), Map timeline; [`USAGE.md`](../USAGE.md), The timeline

## Context

The player stood two lines tall: the slider over its day marks, beside the metric's name or the Radar switch over the hour. Every marker card keeps clear of it, so its height comes off the cards (record [0462](0462-the-forecast-player-starts-off-on-every-device.md)).

On one line the switch does not fit. With `Radar` beside `Freezing level` it takes 163px, which leaves about 9px of slider in a 368px bar.

## Decision

- **One line at every width**: play, speed, the slider, the axis and the hour. 36px tall under a mouse and 40px under a finger.
- **480px wide at a desk**, where it was 368, and out to the map's 12px inset on a phone, where it stopped 32px short of each side.
- **A phone writes the hour inside the slider**, as the Layers menu's sliders write their levels, and a desk keeps it beside the slider, where there is room.
- **One button names the axis playing and swaps it**, in the legend's look: the accent's ink on its wash, the ⇄, and the width of the longer name. Its accessible name is `Switch to Radar` or `Switch to {metric}`. With one axis the name is a caption and there is no button.
- **The day marks under the slider go**, with `forecastScaleMarks`, `endMarks` and `markPlacement`.
- **The hour reads `Wed 2 PM`, and `Dec 23, 2 PM` where the window reaches a weekday a second time** (`repeatsAWeekday`), so it always names one day.
- **The player keeps a desk's type sizes on a phone** (`TYPE_DESK`), as the map's rows do.
- **The results keep the height they had** (`FOOT_RESERVE_PX`), so the room goes to the map and its cards.

## Evidence

Widths measured in Inter on the live site in Chrome, 2026-12-18, at 12px: `Radar` 33.0, `Freezing level` 78.2, `Bluebird score` 81.7, `Wed 12 PM` 66.1 and `Mon 10 AM` 66.3. The widest date, `May 23, 12 PM`, is 88 (Chromium in the Playwright image, the same day). With the hour beside it, two axes and `Freezing level`, the slider was 74px long on a 390px phone and 44px on a 360px one, and 53 and 23 in a window that states the date (measured on the PR's preview).

## Consequences

- With the player on, a desk's bar takes 48px of the map's foot under a mouse, where it took 98.5px before this and record 0462. A phone's takes 88px, where it took 116px with two axes.
- The slider names no day. The readout beside it carries the weekday, or the date in a longer window.
- On a phone the slider's handle passes over the hour as it moves.
- The button shows the axis playing and its accessible name says the other, so a reader who speaks to their device has to say `Switch to Radar` rather than the word on the button.

## Alternatives rejected

- A phone's player on the scale's line, as a desk's is. The scale grows to 120px as the map zooms, so with the scale and the named button both there the slider is 51px at 390 and 21px at 360, and the date needs about 92. The maintainer kept the scale and the name (2026-12-18).
- A pill that folds away the slider, opening into two lines or one. One more press to reach the hour.
- The two-part switch on a wider bar, with a second line on a phone while radar is on.
- One line at a desk alone, which leaves a phone's slider about 21px long with radar on.
