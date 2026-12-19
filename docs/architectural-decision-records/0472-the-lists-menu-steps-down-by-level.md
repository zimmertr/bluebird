# 0472. The lists menu steps down by level, under continent bands that stay put

- Status: Accepted; amends [0281](0281-coordinate-lists-in-a-manifest-and-a-browsing-menu.md) (every heading was one semibold row) and [0451](0451-area-draws-and-a-phones-list-opens-a-page.md) (a rule stood over every row of a phone's Lists page)
- Date: 2026-12-18
- Decider: the maintainer (TJ), in an interactive lab over the real lists, in both themes at a desk and on a phone, by its exported settings: "I prefer Today over Sections/Card Sections/Drill in", then "it sort of feels like Continent, Country, State, and List name all have the same font/weight", then, on the preview of PR #1112, "Lets switch to Bold, semibold, normal, one size. I don't like how big the font is"
- Issues and PRs: #1069, PR #1112
- Cited in code as: #1069, record 0472
- Guide: [`components/`](../../frontend/src/components/CLAUDE.md) guide, `BrowseList.tsx`; [`STYLES.md`](../STYLES.md), `MENU_BROWSE`; [`USAGE.md`](../USAGE.md), Search by list

## Context

The menu behind **List** holds 147 lists under 29 headings, which stand up to three deep: North America, United States, Washington. Every heading was the same row, 12px semibold after a fold arrow, and only an 8px step set one level apart from the next. Continents, countries and states read as one run.

## Decision

- **A continent is a band**: the raised fill across the whole card, 28px tall at a desk, with nothing between one band and the next. It stays at the top of the list while anything under it is on screen. **Starred** and the headings over a search's matches are the same band, without a fold arrow.
- **The weight steps down with the depth, at one size.** A continent is bold in the heading ink, as Limit by and Rank by are (`TEXT.part`). A country is semibold. A state or region is normal weight, as a list's name is. All are 12px, and 14px on a phone.
- **A country and a state carry a hairline from the name to the count.** With the fold arrow, it tells a state from a list, which has a star and a checkbox.
- **No rule between rows on a phone.** The bands and the hairlines part them.
- **Every heading still folds, with its arrow before its name**, each level is still set in 8px, and a desk's rows are still 20px tall. A country with no regions under it (Canada) looks the same as one that has them.
- **A pressed heading is kept in view.** A band shut while it is stuck goes back to its own place, above the rows the reader had scrolled to, so the list follows it there.

## Evidence

Measured 2026-12-18 from the tokens. On the raised fill the soft ink the rows' counts wear reads 3.94:1 in the dark theme, under the 4.5:1 text owes, so a band's count and fold arrow wear `ink-mid`: 6.97:1 dark and 10.31:1 light.

The lab: https://claude.ai/artifact/GSmS1SnBApJXFahkAwvZba (private).

## Alternatives rejected

- **Sections**: countries under lighter subheadings, with the third level on one line (`United States, Washington`). Ten rows in a row began with the same two words.
- **United States as a label over its regions**: it read quieter than Canada beside it, which is the same level.
- **The controls card's heading band as the fill**: in the dark theme it is the menu's own colour.
- **Drilling in**, one continent to a page: ticking lists on two continents means going back and forth.
- **A continent at 14px**, the controls card's section name, with a country at 12px or 13px: picked in the lab and built, and too large on the preview.
- **Everything under the continent at normal weight**: only the indent tells a country from a state.

## Consequences

- `MENU_BROWSE.region` and `heading`, and `MENU.divider`, which only this menu used, are gone.
- Nothing about what a press does changed: search, stars, Shift ranges, the arrow keys and any number of open headings (record [0294](0294-list-menu-holds-many-groups-open.md)) work as before.
