# 0437. A tap on the map that dismisses something does nothing else

- Status: Accepted
- Date: 2026-12-15
- Decider: the maintainer (TJ), testing PR #1085 on a phone: "First tap should always dismiss something"
- Issues and PRs: PR #1085
- Cited in code as: record 0437
- Guide: [`frontend/src/utils/`](../../frontend/src/utils/CLAUDE.md) guide: `spentPress.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

The search results, the phone's credits, the Layers card and every menu shut on the press itself. The click that press ends in still reached the map, so one tap shut the list and opened a card for the spot under the finger. On a phone Layers was already right, because its sheet covers the map.

## Decision

- A press on the map that shuts one of these does only that (`spendPress` in `utils/spentPress.ts`). The next tap is the map's.
- It holds at a desk and on a phone alike.
- The search field counts while it has the keyboard, with or without results under it: a press on the map leaves the field and opens no card (TJ, 2026-12-15).
- A press on a button keeps its click, so going from one menu to the next is still one press.
- The legend stays open under a tap on the map. It is opened to be read beside the map, so nothing dismisses it but its own button.

## Consequences

- A menu that shuts on an outside press calls `spendPress` with the event. One built on `usePopover` already does.
