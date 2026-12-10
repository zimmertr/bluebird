# 0360. Inter in every channel, a warm Analyze button, section headings without rules, and rows without rules

- Status: Accepted for the four items and the typeface; the exact sizes, gaps and weights are Claude's, shown to the maintainer in PR #1048's screenshots; amended by [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (the desk's card draws one rule between its sections); the warm Analyze button is superseded by [0368](0368-analyze-wears-the-accent-and-no-glyph-separates-words.md) (Analyze wears the accent)
- Date: 2026-12-08
- Decider: the maintainer (TJ), 2026-12-08, who said `main` "looks like an old school UI. A spreadsheet", picked `Results rows`, `Panel headings` and `Warm Analyze button` for a visual pass, chose Inter over Archivo ("Lets keep Inter and make sure it is used comprehensively throughout the entire app"), and picked the three places that were not Inter: `Popup numbers`, `Coordinates box` and `Labels drawn on the map`
- Issues and PRs: #825, PR #965 (where the warm fill was first measured), PR #1048
- Cited in code as: record 0360
- Amends: [0304](0304-the-refreshed-look-and-a-denser-table.md) (the coordinate box and the popup's numbers leave monospace; the section heading is a step larger); [0257](0257-one-table-look-and-button-shape-by-place.md) (the results table drops the hairline between rows that the popup's grid and the chart's card keep)
- Guide: [`docs/STYLES.md`](../STYLES.md), The alpenglow fill, The two weights of rule, One typeface; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `labelFonts.ts`; [`frontend/src/utils/popup/CLAUDE.md`](../../frontend/src/utils/popup/CLAUDE.md), `popupChrome.ts`

## Context

The maintainer compared `main` with the two #825 layouts on 2026-12-08 and kept `main`'s layout. What he wanted from PR #965 was its look: "it just feels more modern and like a cohesive product rather than a spreadsheet slapped on a map". This record is the part of that look that fits `main` without moving anything.

Three things on screen were not in the app's typeface. A marker card set its numbers in the system monospace, the coordinates box and its gutter were monospace, and every word MapLibre drew on the map, the basemap's labels and the app's own marker names, was Noto Sans from the basemap's glyph server.

## Decision

**One typeface.**

- **Popup numbers** are the card's own face with tabular figures (`VALUE_FACE` in `popupChrome.ts`), as the results table's have been since 0304. Each number is a little narrower than it was, so every width the card was measured at stands as a ceiling.
- **The coordinates box** and its gutter drop the monospace; the gutter's line numbers take tabular figures so they stand in a column.
- **Map labels** are drawn from Inter's own files. A MapLibre style may declare a font file per font name (`font-faces`), and the map then draws every codepoint that file covers in the browser. `utils/labelFonts.ts` declares Inter under the three names OpenFreeMap's style sets labels in, `Noto Sans Regular`, `Noto Sans Bold` and `Noto Sans Italic`, a file per script with the range the package gives it. The names stay Noto's because a codepoint Inter lacks is still fetched from the glyph server under that name, and OpenFreeMap serves each font alone and no stack of two. The regular and italic are the variable package's files, which rest at 400; the bold is the static 700 from `@fontsource/inter`, a new dependency for that file alone, since MapLibre draws a declared file at the weight it holds.
- The `/docs` page keeps Swagger's own type. The maintainer did not pick it.

**A warm Analyze button.** The panel's Analyze button and a phone's map button wear a warm fill under a dark label (`ACT`, `BUTTON_ANALYZE`, `MAP_FAB`), the tokens `act`, `act-hover` and `on-act`. It is the one fill that is not the sky accent, on the one press that spends a forecast. The welcome dialog's button and the error page's keep the accent, since neither spends anything.

**Section headings by size.** `Destinations`, `Forecast` and `Metrics` are 16px, a step over the 14px they were, and the rule the panel drew between sections is gone: 28px of room parts them (`PANEL_SECTIONS`). The panel's two structural edges, under the title and over Analyze, are the only lines across it.

**Rows without rules.** A results row draws no line above it and stands 32px tall where it stood 28. The name is the strong ink at 600 and the score is 600 on its tint; every other number keeps the table's ink at 400. The marker popup's grid and the chart's card keep their hairlines: their rows stand 21px apart, too close to part by height. That is a difference from the one table look of 0257, and it is Claude's call for the maintainer to confirm or reverse from the screenshots.

## Evidence

- The warm fill, measured by `styles.test.ts` in both themes. Dark: the label 7.37:1 on the fill and 8.88:1 on its hover, the fill 6.05:1 on the panel. Light: the label 4.71:1 and 5.33:1, the fill 3.37:1 on the panel and 3.6:1 on the page, and its hover 2.98:1 on the panel, the one state under 3:1.
- Popup numbers in Inter's tabular figures at 12px, computed from the font file's advances on 2026-12-08: a digit is 7.78px and a comma or a point 3.22px, so `10,600` is 42.13px where the monospace drew 43.35px, and a five-decimal coordinate pair 137.39px against 144.5px.
- Screenshots of both themes at a desk and on a phone, before and after, taken in the browser suite's container on 2026-12-08 against stubbed providers.
- The browser suite checks that a report's markers load the declared font files (`analyze.spec.ts`).

## Alternatives rejected

- Archivo for headings: the maintainer preferred Inter, "friendlier and more modern" (2026-12-08).
- Rendering Inter into glyph files and serving them from the pod: a build step, a route and a copy of every other script's glyphs, where the style's `font-faces` needs none of the three.
- Layers that name Inter first and Noto second: the glyph server answers no stack of two.
- The warm fill on every primary button: it would stop saying which press spends.
