# 0374. The forecast player has a speed button

- Status: Accepted
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048: a speed control on the forecast player with the speeds 0.5x, 1x, 2x and 4x, and 8x added the same day, one button right of play that steps through them, kept in this browser, and its strings (`0.5×`, `1×`, `2×`, `4×`, and `Playback speed 2×` as its name with the current speed)
- Issues and PRs: PR #1048, #121
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `TimelineTransport.tsx`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `timeline.ts`

## Context

The forecast player holds each hour for half a second (`FRAME_MS`). A two-day window plays in about 25 seconds, and a 16-day window in over three minutes, which is where the bar grew tedious. TJ asked whether the player should offer `0x|0.5x|1x|2x|4x`, and where the control would sit.

## Decision

- **Five speeds.** 0.5×, 1×, 2×, 4× and 8×, the last added by TJ the same day. No 0×, which is the pause the play button already is.
- **One button right of play.** Each press steps from 1× to 2×, 4×, 8×, 0.5× and back to 1×. Its face is the speed and its name is `Playback speed` with the speed.
- **The last frame keeps its beat.** Every frame's hold divides by the speed, except the 1.5 seconds the last frame rests, which is there to read the end by at any pace.
- **Kept in this browser.** The speed is stored with the player's own switch and goes in no link (record 0285). 1× is stored as nothing.

### Claude's choices

- The button is the secondary button's fill and ink at play's height, 36px wide on every key: the least that holds its widest face, so the bar does not shift as it steps. It shipped 52px wide first, and TJ asked why it stood larger than play (2026-12-11).
- A stored value the button does not offer is read as 1×.

## Evidence

- `FRAME_MS` is 500 ms and `LAST_FRAME_DWELL_MS` is 1,500 ms (`utils/timeline.ts`): 384 hourly frames at 1× take 193.5 s, at 4× 49.5 s and at 8× 25.5 s.

## Consequences

- `useTimeline` holds the speed, seeded from `viewPrefs.ts`'s `playbackSpeed`, and `cycleSpeed` steps and stores it.
- The bar gains 36px of control beside play. On a phone the scrubber gives up that width.
