# 0371. The safe area through one property, and a phone's sheets that make room

- Status: Accepted; extends 0262 (Android also zeroes the insets). Amended by [0467](0467-a-phones-chart-and-both-rise-to-the-chips.md) (Both opens just under the chips with any number of charts, rather than at full screen with two)
- Date: 2026-12-10
- Decider: the maintainer (TJ), in the PR #1048 plan signed off on 2026-12-09 (feedback items 23c, 23d, 23f, 23g and 23h): every inset read through one property that Android zeroes, a lint rule against any other read, the four tests and a WebKit project, Both lifting the sheet with two charts, the list's sheet above the keyboard, and Controls back after Done or Cancel on an area. Claude chose the details below the line marked as such
- Issues and PRs: PR #1048, #837
- Cited in code as: PR 1048, task 11
- Guide: [`frontend/src/CLAUDE.md`](../../frontend/src/CLAUDE.md), `public/viewport.js`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useResultsLayout.ts`, `useKeyboardRoom.ts`, `useDrawMode.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `keyboardInset.ts`; [`docs/DEVELOPMENT.md`](../DEVELOPMENT.md), The browser suite

## Context

TJ's Pixel in Firefox still showed a band over its navigation buttons after record 0262 took `viewport-fit=cover` off on Android. Firefox for Android 150 and later reports its navigation bar, about 48px, as `env(safe-area-inset-bottom)` although the page already ends above that bar (Mozilla bugs 2057232 and 2073972), so dropping `cover` did not zero it. The inset was read in five places, each of which would have needed its own fix.

Three more things got in the way on a phone. Two stacked charts need about 236px before the table gets a row, which a half-height sheet in Both cannot give. Search by list's matches sat behind the keyboard, because neither Safari nor Chrome shrinks the screen a sheet is fixed to. And Search by area shut the Controls sheet so points could be placed, and nothing opened it again.

TJ has no iPhone, so tests stand in for one.

## Decision

- **One home for the safe area.** `index.css` reads the four insets once, as `--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left`, and everything that keeps clear of a band reads those. On Android, `public/viewport.js` sets all four to 0, with the bug numbers beside it, and still drops `cover`. The linter's `safe-area-one-home` fails an `env(safe-area-inset-*)` read anywhere else in the TypeScript, and `styles.test.ts` holds the stylesheets to four.
- **Four tests.** Chromium told through DevTools (`Emulation.setSafeAreaInsetsOverride`) to report an iPhone's 34px band: the Analyze button over the map, the results sheet's foot and the Controls sheet's scroller keep clear by exactly that, and the controls chip does not move. The same screens with no band draw none. Firefox for Android's user agent reporting 48px draws none. A WebKit project runs the test that needs no DevTools on Safari's engine, an analysis included. The suite blocks the page's service worker for it: on WebKit a page the worker controls sends its requests past Playwright's routes, so the image answered discovery with real peaks and the stubbed forecasts never began. `docs/DEVELOPMENT.md` says none of these is an iPhone and that Safari's moving toolbar can only be checked on a device.
- **Both lifts the sheet.** On a phone, Both with two chart panels or more opens the results sheet at full screen. A drag back down returns it to the height it had and to Table or Chart, whichever was showing. With one chart or none, Both behaves as before.
- **The list's sheet stands above the keyboard.** A menu sheet is lifted by what the keyboard covers and held to the screen left above it, read off the visual viewport.
- **Controls come back after an area.** Done or Cancel on an area opens the Controls sheet again when Search by area shut it, with the new area's chip in Destinations and Peaks ticked (the first area already ticks Peaks).

### Claude's choices

- Android keeps dropping `cover` as well as zeroing the insets, so a phone with a screen cutout in landscape is not drawn under it with nothing keeping clear.
- The keyboard lift is on every menu sheet, not the list's alone: with no keyboard up it does nothing, and the other menu sheets have no text field to bring one up. The Controls sheet is left alone, since the panel scrolls a focused field into view.
- An Analyze that ends a drawing leaves the Controls sheet shut: the reader is going to the results, not back to the panel.
- The Both lift is undone only by a drag on the map's grip that is let go short of the top. A press on another mode forgets it.

## Evidence

- `Emulation.setSafeAreaInsetsOverride` measured in the pinned Playwright image's Chromium (1.65.2) on 2026-12-10: a box as tall as `env(safe-area-inset-bottom)` read 34px under a 34px override. WebKit launched in the same image.
- `safeArea.spec.ts`, `viewport.test.ts`, `styles.test.ts` (the safe area), `useResultsLayout.test.tsx` (Both lifts the sheet), `BottomSheet.test.tsx` and `keyboardInset.test.ts` (the keyboard), and `useDrawMode.test.tsx` (Controls after an area).

## Consequences

- A new surface that keeps clear of a band reads `var(--safe-bottom)` and the rest, and the linter fails a raw `env()`.
- The browser suite runs a third invocation, on WebKit, and CI installs WebKit and its system packages.
- Whether the band is gone on TJ's phone is known only once TJ looks.
