# 0363. The controls stand as a card over a desk's map, with sections that open on their own

- Status: Accepted; supersedes the desk half of [0202](0202-panel-and-panes-move-at-one-speed.md) (the controls no longer push the map's edge) and the layers [0216](0216-desk-moves-paint-less.md) gave the panel's move; amends [0360](0360-inter-in-every-channel-and-the-visual-pass.md) (the card draws one rule between its sections, where the docked panel drew none); amended by [0364](0364-search-on-the-map-finds-lists-and-prefers-the-view.md) (the card stands under the map's search bar); amended by [0375](0375-the-controls-open-from-the-search-bars-left-end.md) (the card's way back is the search bar's left end); amended by the card's width: 392px, record [0378](0378-a-desks-search-pill-is-392px-with-a-magnifier.md); amended by the chips' second condition, record [0381](0381-chips-stand-beside-the-card-unless-half-the-layers-menu-fits.md); amended by the chips beside the open card at every height and the card 4px under the bar, record [0389](0389-the-chips-move-only-when-the-card-opens-or-shuts.md); amended by the card shutting from its button with no ×, record [0401](0401-the-controls-card-shuts-from-its-button.md); amended by the card fading in and out like a menu, record [0403](0403-the-controls-card-moves-like-a-menu.md); amended by the section headings on bands run edge to edge, 8px apart in place of its rule, record [0404](0404-the-cards-section-headings-stand-on-the-band.md); amended by the browser remembering each section, record [0424](0424-the-browser-remembers-the-controls-sections.md)
- Date: 2026-12-09
- Decider: the maintainer (TJ). The card is PR #959's, which TJ kept from #825's first lab on 2026-11-16 ("Keep the search and controls card. Legend and Layers go to the left under it. Results span the width as today, not floating. The phone stays as it is."). On 2026-12-09, reviewing PR #1048, TJ chose to bring it into that PR, with Destinations and Forecast open on arrival, Metrics collapsed, sections that open independently, and the summary lines in the PR's strings table. The way the Destinations line shortens, the window's short form and the chip's quieter model are Claude's readings of those strings, listed in the PR for review
- Issues and PRs: #825, PR #959 (ported by hand, not merged), PR #1048
- Cited in code as: #825; record 0363
- Guide: [`CLAUDE.md`](../../CLAUDE.md), Rules for every change, "A control sits beside its label"; [`frontend/src/components/CLAUDE.md`](../../frontend/src/components/CLAUDE.md), `AppDrawer.tsx`, `ControlPanel.tsx`, `PanelSection.tsx` and `MapRows.tsx`; [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useCardSections.ts`, `useCardChips.ts` and `useLayoutMotion.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `controlsSummary.ts`; [`docs/USAGE.md`](../USAGE.md), At a desk

## Context

At a desk the controls were a 360px column docked beside the map. #825 measured what that costs: the panel takes 25.9% of a 1389x868 window and 35.2% of 1024x768, and after a run the map is left with 32.6% and 40.6% (production at 23e94d2c, 2026-11-16). Each time the column slid in or out the map was resized, which cost a slow machine about 400 ms.

PR #959 built the controls as a card over the map. PR #1048 had meanwhile made the docked panel close after every run (record [0356](0356-the-desk-panel-closes-on-a-finished-run.md)) and put destinations into chips (record [0355](0355-destinations-are-chips-with-several-areas-and-lists.md)). The two branches differ in 117 files, so the card was ported into PR #1048 commit by commit rather than merged.

## Decision

- **A card over the map's top left.** At a desk the controls are a card one inset in from the map's top and left, in the map's own stack of rows (`MapRows`), over a map that keeps the window's width. The results dock under the map across the whole window. A phone keeps the Controls sheet (record [0141](0141-phone-controls-sheet.md)).
- **361px wide.** The docked panel was 360px with one edge, so its content was 359px. The card draws an edge on every side, so it is 361px and its content is the same 359px: every control keeps the width `styles.test.ts` measured it at.
- **A header, three sections, Analyze, the footer.** The header carries the logo, `Bluebird Forecast`, `Weather Window Finder`, the theme button and the close button. The search stays in the Destinations field (record 0355).
- **Sections open on their own.** Destinations, Forecast and Metrics each have a heading row with a chevron that opens the section and collapses it again, and opening one never collapses another. Destinations and Forecast are open on arrival, where every analysis starts; Metrics waits collapsed. With two open the card is about 620px tall and fits a laptop; with all three it scrolls inside itself. A collapsed section's controls stay mounted, hidden, so a field keeps what was typed in it.
- **One rule between sections.** A heading is a 40px row with a rule between sections (`CARD_SECTION`), where record 0360 had parted the docked panel's sections by room alone. In a card whose sections collapse to one row each, the rule is what tells one row from the next.
- **The card closes after every finished run**, as the docked panel did (record 0356), and the chip that opens it again reads the window and the model. Reopening shows each section as it was left. A refusal or a failed run leaves the card where it is, or opens it (`useOpenOnFailure`).
- **The summary lines**, from the PR's strings table:
  - Destinations: `None yet`, then the names of what was added, joined with a comma, in the chips' order. Once they no longer fit the row, the first name and a count, `The Bulger List and 2 more`; a first name too long to fit is cut with an ellipsis and `and N more` stays whole. Fitting is measured on a hidden copy of the whole line.
  - Forecast: the window and the model, `Dec 9 to 13, NOAA GFS`; `Current, NOAA GFS` for the current hour.
  - Metrics: the results title's words without the count, `Highest Bluebird score` (`rankingTitle`).
- **The controls chip** reads the window, then the model in the caption's quieter ink: `Dec 9 to 13` `NOAA GFS`, `Current` for the current hour, `Dec 12, 9 AM` for one chosen hour (`shortWindow`). It is the same on a phone.
- **Legend and Layers stand under an open card wherever the legend has room there, and beside it where it has not** (the maintainer, 2026-11-17, on PR #959's first build). The row is under the card while the legend's card then has 120px of the map under its chip (`LEGEND_UNDER_CARD_MIN_PX`, `cardChips`), and beside the card otherwise. An open chip wears the accent fill with its chevron up, as a selected switch does.
- **The card is never taller than the map** less one inset over and under it; past that its body scrolls, with the header and Analyze fixed.
- **A framing move leaves the card's width clear.** A list fitted to the map, a searched place and a restored ring are framed into the map less the open card's reach on the left (`framePadding`).
- **Opening or closing the controls moves no edge.** The map is not resized and the table and the chart are not laid out again, so the holds that kept them to one width while the panel slid are gone. `useLayoutMotion` reports the results panes alone.
- **The tutorial opens what it lights.** A step whose target stands in the card opens the card, and a step that lights a section shows that section open for the length of the step, then gives the reader's own back.

## Evidence

PR #959's measurements of the card's heights, in its preview at 1400x857 in Chrome on macOS on 2026-11-17 (commit 21fe9ecd), where the map is 825px tall before a run:

| The card | Height |
|---|---|
| Every section collapsed | 335px |
| Forecast open | 407px |
| Destinations open | 535px |
| Metrics open | 723px |

Destinations and Forecast open together are about 620px, which stands whole over a laptop's map before a run. After a run the card is shut, so its height does not compete with the results.

## Alternatives rejected

- One section open at a time, as PR #959 built it: TJ chose sections that open on their own, so the two sections every analysis starts from are both in view.
- Collapsing every section when a report commits, as PR #959 did: the card closes after a run instead (record 0356), so the map and the results have the whole window, and the sections are as the reader left them when it opens.
- The search field as the card's own row under the header, as PR #959 drew it: the search stays in the Destinations field for now; where it stands at every width is the next task in PR #1048.
- Merging PR #959's branch: 117 files differ from PR #1048's, many of them rewritten by both; the card's commits were ported one by one and adapted.
