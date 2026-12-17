# 0442. A phone's Destinations tab shows its fields

- Status: Superseded by [0449](0449-a-phones-lists-stand-in-the-destinations-tab.md) (the lists fill the tab, and the coordinates box waits for its button). Amended [0428](0428-a-phones-destinations-are-rows-under-pills.md) (the three buttons are fields, and the tab is what scrolls)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on a page of mockups: "the Destinations tab is way too empty. Maybe we should show the list picker, coordinates box, etc by default to fill the space?"
- Issues and PRs: PR #1085
- Cited in code as: record 0442
- Guide: [`docs/STYLES.md`](../STYLES.md), Roles; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `DestinationsSection.tsx`

## Context

The tab opened on a row of three buttons and one line of text, with most of the sheet blank under them. The coordinates box, which takes a paste, was behind one of the buttons.

## Decision

- On a phone each way to add stands as a field under its name: **List**, a field reading `Select a list`; **Area**, a button reading `Draw on the map`; and **Custom coordinates**, the box itself, which takes the height left.
- The kinds an area finds stand under Area, then the rows of what is added, then the box.
- The box is part of the tab, so it has no ×, until it holds text, when the × empties it.
- The tab scrolls as one. The rows scrolled in a box of their own, and with the coordinates box under them a finger would have two small lists to tell apart.
- The line `Search by name, or select a destination from the map.` stays until something is added.
- A desk keeps its three buttons and its chips, since its card is short.

## Consequences

- With ten places added the coordinates box is below the fold, and a scroll reaches it.
