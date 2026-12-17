# 0458. A desk's lists menu ticks as a phone's page does

- Status: Accepted; amends [0281](0281-coordinate-lists-in-a-manifest-and-a-browsing-menu.md) (a press on a list adds it and shuts the menu) and [0451](0451-area-draws-and-a-phones-list-opens-a-page.md) (the ticked rows are a phone's alone)
- Date: 2026-12-16
- Decider: the maintainer (TJ), on the preview of #1085: "The one primary remaining difference between mobile/desktop now is how we show the lists menu. Can we do anything to make these more consistent between platforms?", choosing the same contents at both widths over leaving it or giving the phone the desk's
- Issues and PRs: #1070, PR #1085
- Cited in code as: record 0458
- Guide: [`docs/USAGE.md`](../USAGE.md), Search by list; [`docs/STYLES.md`](../STYLES.md), `MENU_BROWSE`; [`components/`](../../frontend/src/components/CLAUDE.md) guide: `Menu.tsx`, `BrowseList.tsx`

## Context

A phone's List button opens a page of the Controls sheet where each list is a checkbox: a tick adds a list, an untick takes it away, Shift ticks a range, and the page stays (record 0451). Its search is the magnifier and the field in one frame. A desk's opened a card where a press on a list added it and shut the card, nothing could be taken away there, and the search was a bare field. One menu worked two ways.

## Decision

- A desk's lists menu holds the phone's rows: a checkbox each, a tick adds a list, an untick takes it away, Shift reaches a range, and the card stays open over several. Escape, a press outside or the List button shut it.
- Its search is the magnifier and the field in one field's frame, which takes the mark while the field has the keyboard, as the phone's does.
- What differs is what every menu differs in: a card under its button at a desk and a page of the Controls sheet on a phone, the phone's rows a finger's height in a field's frame since no card frames them.

## Consequences

- `BrowseList` takes `ticked` at both widths and `framed` on the phone's page; the press that picked a row, `onPick`, and `MENU_BROWSE.pick` are gone, and the row is `MENU_BROWSE.tick`.
- `MenuBrowse` takes `ticked` and a plain `sheet` flag.
