# 0424. The browser remembers the controls' sections

- Status: Accepted; amends [0363](0363-the-controls-stand-as-a-card-over-a-desks-map.md) (which sections open on arrival)
- Date: 2026-12-15
- Decider: the maintainer (TJ), on 2026-12-15 in PR #1048: a section he opens should stay open the next time he opens the app, rather than every visit starting with Destinations and Forecast open and Metrics folded. He approved the plan and the privacy page's wording the same day
- Issues and PRs: PR #1048
- Cited in code as: record 0424
- Guide: [`frontend/src/hooks/CLAUDE.md`](../../frontend/src/hooks/CLAUDE.md), `useCardSections.ts`; [`frontend/src/utils/CLAUDE.md`](../../frontend/src/utils/CLAUDE.md), `viewPrefs.ts`; [`docs/USAGE.md`](../USAGE.md)

## Context

Record 0363 opened Destinations and Forecast on every visit and kept Metrics folded. The folds held while the tab was open and went back to that on a reload. The legend's fold, the table's columns, the chart's layout and the theme were already kept in this browser.

## Decision

- Each press on a section's heading is written to `bluebird_forecast_view` as `sectionsOpen`, and the next visit opens the same way. It is read before the first render, so no section moves as the page opens.
- Only the sections a reader has pressed are stored. One nobody pressed follows the default, Destinations and Forecast open and Metrics folded, so a later change to the default reaches it.
- It is a habit of one browser, so no link carries it (record [0285](0285-link-carries-no-browser-habit.md)).
- A section the tutorial lights, or Destinations while an area is drawn, is held open and stores nothing. A press on it while it is held does nothing, where it used to flip the reader's own answer out of sight.

## Consequences

- A reader who folded Destinations finds it folded next time, with its heading saying what it holds.
- A phone's Controls sheet has no folds, so nothing changes there.
- The privacy page names the folds beside the legend's.
