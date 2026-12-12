# 0384. Areas are named, labelled like destinations, and opened from the map

- Status: Accepted; amends [0355](0355-destinations-are-chips-with-several-areas-and-lists.md) (an area's label and its click)
- Date: 2026-12-11
- Decider: the maintainer (TJ), on 2026-12-11 in PR #1048, from the round two plan page: the outline and the label take the click, areas take a name, and the label wears the face of the destination names
- Issues and PRs: PR #1048
- Cited in code as: TJ, 2026-12-11
- Guide: [`frontend/src/map/CLAUDE.md`](../../frontend/src/map/CLAUDE.md), `areasLayer.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `drawGeometry.ts`, `mapClick.ts`, `urlParams.ts`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useDrawMode.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

A finished area showed a bare bold `1` on the map, which read as a stray mark beside the destination names around it. A click on an area went through it to the point under the cursor, so the only way to edit one was its chip, and an area could only ever be `Area 1`.

## Decision

- **Name:** while an area is open for editing, a field over Done and Cancel (in the panel, and on a phone's draw bar) names it. Its placeholder is the area's number, `Area 1`, and screen readers hear `Area name`. An empty name falls back to the number. The name rides the share link as `polyname=`, one field per ring `poly` writes, and a ring the link loses takes its name with it. Names hold 30 characters (`AREA_NAME_MAX`).
- **Label:** the map shows the area's name, or `Area 1`, in the destination names' face, size, ink and halo, at the area's pole of inaccessibility.
- **Click:** the outline (6px either side) and the label take a click, ranked under the markers, the dots and the basemap labels and over the hazard shapes (`area` in `MAP_TARGETS`). The click opens the area for editing as its chip does; at a desk it opens the controls card, and the Destinations section stands open while any area is drawn or edited. The outline widens under the pointer. The inside stays click-through, so whatever stands inside an area still opens its own card.

## Consequences

The draw bar on a phone is 86px tall with the name's line, and the map's own buttons start under it at 198px.
