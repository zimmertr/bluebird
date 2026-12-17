# 0438. The welcome message shrinks to fit the window

- Status: Accepted; amends [0432](0432-the-credits-read-as-one-set.md) (where the credit stands in the welcome message)
- Date: 2026-12-15
- Decider: the maintainer (TJ): "It cannot scroll, I want people to read it in entirety on first load"
- Issues and PRs: PR #1085
- Cited in code as: record 0438
- Guide: [`docs/STYLES.md`](../STYLES.md), Welcome dialog height; [`frontend/src/hooks/`](../../frontend/src/hooks/CLAUDE.md) guide: `useFitZoom.ts`

## Context

The credit record 0432 added under the two buttons made the message taller than a phone's window, and the line it pushed out of view was the last one, `Ready to find your Bluebird day?`.

## Decision

- The header and the body are drawn at the largest size that stands whole in the window, from full size down to three quarters of it (`useFitZoom`). Type, gaps and line breaks shrink together.
- The two buttons stand side by side, at full size, which gives the message a button's height back.
- The padding is the app's cards' 16px.
- No word of the message changed.

## Evidence

Measured 2026-12-15 in Chrome on the PR's preview, the card held at each window's size and its buttons at a finger's 44px. The body copy is 14px at full size.

| Window | Body copy |
|---|---|
| 412 x 783 | 13.4px |
| 412 x 732 | 12.5px |
| 393 x 727 | 12.3px |
| 390 x 664 | 11.6px |
| 360 x 640 | 10.8px |
| 1389 x 725 | 13.4px |
| 768 x 900 | 14px |

## Consequences

- A window under about 620px tall on a phone's width, an iPhone SE in Safari or any phone on its side, still scrolls, at the smallest size.
- New copy is paid for in type size on every phone, so re-measure when the message changes.
