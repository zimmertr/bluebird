# 0444. Remove is red and Add is blue

- Status: Accepted; amends [0266](0266-every-card-is-a-stack-of-foldable-layer-sections.md) (the card's button has a colour for each word)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on a page of mockups: "Does it make sense to have both the `Add` and `Remove` buttons be blue? Should Add be blue and remove be red?"
- Issues and PRs: PR #1085
- Cited in code as: record 0444
- Guide: [`docs/STYLES.md`](../STYLES.md), Roles and the tokens table; [`utils/popup/`](../../frontend/src/utils/popup/CLAUDE.md) guide: `popupChrome.ts`

## Context

A marker's card has one button, **Add** or **Remove**, the same size in the same blue. A press on one turns it into the other, so the only sign of which way it now goes was the word.

## Decision

- **Remove** is solid red and **Add** stays the accent. Nothing else about the button changes, so a press still moves nothing.
- The red is a token of its own, `danger-fill`, the first fill in that family. The `danger` ink is a text colour, and in the dark theme it is too light to hold a white label.

## Evidence

Measured 2026-12-15. The white label reads 6.47:1 on the fill in both themes, and 8.31:1 and 9.35:1 on its hover, dark and light. The fill reads 1.9:1 off the dark card's header band, so the button keeps its edge, in the `danger` ink: 4.3:1 dark and 7.05:1 light.

## Consequences

- A red fill means "this takes something away". The messages' reds stay inks and marks, so the two do not read as one thing.
