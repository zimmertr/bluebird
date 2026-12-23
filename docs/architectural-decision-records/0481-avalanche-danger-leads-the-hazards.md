# 0481. Avalanche danger leads the Hazards, in the Layers menu and the legend

- Status: Accepted; amends [0249](0249-layers-in-three-groups.md) (the order of the Hazards rows)
- Date: 2026-12-18
- Decider: the maintainer (TJ): "Any reason to keep Avalanche Danger as 4 instead of moving it to 1?"
- Issues and PRs: PR #1114
- Cited in code as: not cited
- Guide: [`USAGE.md`](../USAGE.md), Map layers

## Context

Avalanche danger joined the Hazards group between the fires and the closures (record [0469](0469-avalanche-danger-behind-an-agreement.md)), where it parted no pair. Nothing else held it fourth.

## Decision

The Hazards read Avalanche danger, Active wildfires, Fire activity, Smoke, Area closures, Trail closures. It is the hazard a mountaineer most needs in winter, and the fires and the closures each still stand together. The legend follows the menu, so its section moves too.

A marker's card and a Summary card's labels keep their own order, the one a press on the map finds its layers in (`MAP_TARGETS`).

## Consequences

In summer most zones have no rating, so the first hazard in the list then has little to show.
