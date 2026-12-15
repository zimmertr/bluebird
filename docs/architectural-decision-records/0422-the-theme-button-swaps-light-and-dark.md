# 0422. The theme button swaps light and dark

- Status: Accepted; supersedes [0303](0303-the-theme-follows-the-device-until-the-reader-picks.md) in part: its menu, System as a choice and System's glyph
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: the button should change the theme when pressed instead of opening a menu, its icon should still change, and `system` should go as an option, with the app defaulting to light or dark by the system setting
- Issues and PRs: PR #1048, #843
- Cited in code as: record 0422
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Rules for every change; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `ThemeButton.tsx`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useTheme.ts`; [`docs/STYLES.md`](../STYLES.md), Two themes; [`docs/USAGE.md`](../USAGE.md)

## Context

Record 0303 made the app follow the device and put System, Light and Dark in a menu behind the theme button. So changing the theme took two presses, and one of the three rows usually painted what was already on screen.

## Decision

- **A press swaps the two themes.** No menu opens, at a desk or on a phone.
- **The device decides until the first press.** That part of record 0303 stands: an open app repaints when the device changes, and a first visit opens in the device's theme.
- **A press that lands on the device's own theme stores nothing**, so the app follows the device again. With no System row, the first press would otherwise be the last time the device had a say. The other theme is stored by name in `bluebird_forecast_theme`, as before.
- **The glyph is the theme on screen**, a sun in light and a moon in dark. The split sun and moon went with System.
- **The name is what a press does**, `Switch to dark theme` or `Switch to light theme`, the strings the button had before record 0303. They are heard by a screen reader and drawn nowhere.

## Consequences

- A reader who wants the app to stay dark on a device that is dark now and turns light later has no way to say so while the device is dark. The press that would say it is the one that hands the theme back to the device.
- A browser that stored `light` or `dark` under the menu keeps it. The button starts from that theme.
- `MenuSelect` loses its `header` shape and its rows' glyphs, which had no other caller.
