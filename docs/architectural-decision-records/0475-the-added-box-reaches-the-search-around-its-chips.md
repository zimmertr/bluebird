# 0475. The Added box reaches the search around its chips, at a desk

- Status: Accepted; amends [0451](0451-area-draws-and-a-phones-list-opens-a-page.md) (the press that reached the search went with the empty box)
- Date: 2026-12-18
- Decider: the maintainer (TJ), 2026-12-18: "should we preserve the search box activation since we basically teach the user they can get there this way?", choosing a desk only
- Issues and PRs: PR #1116
- Cited in code as: record 0475
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`; [`docs/STYLES.md`](../STYLES.md), Roles; [`docs/USAGE.md`](../USAGE.md), Destinations

## Context

A press on the empty `Added` box puts the keyboard in the map's search bar. The first thing added replaced that box with a frame that looked the same and did nothing when pressed, so the box stopped doing what it had just taught.

## Decision

- At a desk, a press on the space around the chips puts the keyboard in the search bar, and that space shows the text pointer. The chips, their × and the coordinates inside the box keep their own presses.
- On a phone that space does nothing. The search bar shuts the Controls sheet as it takes the keyboard, so a finger just off a × would lose the panel.
- The hint does not come back, and hovering the space does not glow the map's places: the glow would come and go as the pointer crossed the chips.
- The space is no button and no Tab stop. The keyboard already reaches the search bar.

## Alternatives rejected

- Both widths, for the phone's reason above.
- Leaving the filled box inert.

## Consequences

- A press that just misses a × at a desk puts the caret in the search bar and folds the controls button to its ☰ until the next press. The chips do not move, and the next press on the × works.
