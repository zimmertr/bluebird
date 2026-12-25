# Design System

Bluebird Forecast's frontend design lives in `frontend/src/styles.ts`, which exports the roles every component composes. This page documents what each role is for, what is enforced, and the measured numbers that keep the app consistent.

The app has two themes since #706, and since #843 it opens in the device's own setting until a reader presses the theme button. Every colour role paints a semantic token rather than a palette step (see [Two themes](#two-themes) below), so where a row on this page names a slate or sky step, that is the dark theme's value, and the light one is in that section's table.

## Roles

**Text ramp**

| Role | Purpose |
|---|---|
| `TEXT.appTitle` | Panel identity in the header |
| `TEXT.subheading` | A name over a few lines of a card or a table: a column, a plot, a model |
| `TEXT.part` | A heading inside one of the panel's three sections: Added, Area, Limit by, Rank by and the calendar's month. Bold in the heading ink, because weight alone did not set one apart from its labels on the dark panel (record [0470](architectural-decision-records/0470-metrics-in-two-areas-with-an-elevation-bound.md)) |
| `TEXT.label` | The name beside a control in those sections: Model, When, Hours, a metric, a kind of destination, at one weight (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)) and one ink step under what is typed or picked: 9.83:1 on the dark panel and 11.51:1 on the light one (record [0470](architectural-decision-records/0470-metrics-in-two-areas-with-an-elevation-bound.md)) |
| `TEXT.cta` | Single call-to-action text, step up from body |
| `TEXT.control` | Anything you read or type in a control: an input, a picker, a menu's rows |
| `TEXT.caption` | Secondary text: descriptions, notes |
| `TEXT.helper` | Italic prose explaining a control |
| `TEXT.overline` | Tiny labels in the micro step's semibold: the model list's group heads and columns, the player's axis. Sentence case since record [0304](architectural-decision-records/0304-the-refreshed-look-and-a-denser-table.md) |
| `TEXT.micro` | Attribution, timestamps, overflow counts. 11px, the floor for text that is read, and never on a button or a link a reader presses (see The type floor below) |
| `PROSE.title` | Dialog heading, at `TEXT.appTitle`'s 18px so a dialog and the panel name things at one size |
| `PROSE.subtitle` | Line under dialog heading |
| `PROSE.heading` | Heading inside body copy |
| `PROSE.body` | Reading-tier body copy, on the dialogs, the analysis overlay and the pages alone: the linter's `style-prose-reading-tier` fails `PROSE` anywhere else (record [0379](architectural-decision-records/0379-the-reading-size-is-for-reading-surfaces.md)) |
| `PROSE.strong` | Inline emphasis (no size, modifies its container) |
| `PROSE.note` | Same as `TEXT.caption`, shared between densities |
| `SCORE_RULE` | The score's rule in its two places: `page`, the Scoring page's reading tier, and `card`, the (i)'s card on the map at a menu's 12px, with its name a named sub-block's (record 0379) |
| `SHARED_WINDOW` | The line over the results table, `Best windows mostly: Sat, 8 AM to 4 PM`: the key semibold in the ink, the window regular in the caption's quieter ink, as every key and value is (record 0383). `SharedWindowLine` draws it over the table's scroller, so it scrolls with neither the columns nor the rows (record [0418](architectural-decision-records/0418-the-shared-window-line-stands-outside-the-tables-scroller.md)) |
| `POPUP_CARD` | The one shell of a popup with a heading (`PopupCard`): the marker card's head band (`CARD_HEAD_BAND`, which `CHART_CARD.head` wears too) carrying the popup's name (`title`, `TEXT.subheading`) on up to two lines (`heading`, record [0500](architectural-decision-records/0500-an-open-section-heading-wraps-to-a-second-line.md)) and a framed ×, a warning's amber edge on the band, then a padded body. The score's explanation and a Summary card's warning stand in it (records 0386 and [0485](architectural-decision-records/0485-one-shell-for-a-popup-with-a-heading.md)) |
| `SCORE_INFO_CARD` | What the score's info card adds to the shell's body at a desk, and its rule alone in a phone's sheet (record 0386) |

**Links**

| Role | Purpose |
|---|---|
| `LINK` | Ambient link: data credits, provider lists, privacy dialog |
| `LINK_ACTION` | A command that stands as words: a menu's Reset all, Restore all and Remove all, a sheet's Done |
| `LINK_QUIET` | A link inside content, in its text's colour: the results table's names, linked values and footnote marks. Underlined on hover and focus at a desk, and faintly at rest on touch |

**Surfaces**

| Role | Purpose |
|---|---|
| `SURFACE_PAGE` | The ground a full page stands on: the app's root, the standalone pages' frame, and the error boundary's fallback, which replaces the tree it guards and so cannot borrow a ground from it |
| `ELEVATION` | The three shadows the app lifts a surface by: `none` for what stands on an edge, `raised` for what rests on the map, `overlay` for what opens above other chrome. Every surface below composes one (see The elevation scale below) |
| `SURFACE_CARD` | Opaque cards above a scrim: dialogs, analysis overlay |
| `SURFACE_FLOATING` | Boxes floating over the map: search field, chart tooltip, the forecast player's transport bar |
| `RECESSED_FILL` | The well every recessed surface composes: slate-900 fill, edged by a slate-500 border (`RECESSED_EDGE`; both private to `styles.ts`, because only roles compose them), which clears 3:1 against the panel. Fields, selects, segments and the legend all start here |
| `SURFACE_CHIP_CARD` | The card a desk's menus stand on: `key` for the legend card, and `menu` for the Layers menu and every other menu, the search list included. The legend wears the structural slate-500 edge (3.07:1 dark, 4.24:1 light) and the chips' colour opaque, at `raised`. A menu wears `menu`, a step lighter than the surface it opens over (record [0406](architectural-decision-records/0406-a-menu-stands-a-step-lighter.md)), the quieter `frame` outline, a 1px light line inside its top (`inset-shadow-menu`) and `overlay`, whose depth parts it from the legend card it opens across (record [0408](architectural-decision-records/0408-overlays-cast-a-shadow-that-shows-on-either-ground.md)). It also carries `MOTION.menu` |
| `SURFACE_SHEET` | The results on a phone, standing on the map's bottom edge: the docked panel's fill, the map's floating edge, the surface radius on the top corners only |
| `CALENDAR_FIELD` | The calendar's field under Dates: a field-shaped trigger that may wrap to two lines, the one panel control allowed to, because the longest window (an hourly one with a year) cannot fit its text room and an ellipsis cut off the end time. Top-aligned, with the chevron pinned to the first line, so one line looks like any other field (#687, record 0129) |
| `CALENDAR_GROUND` | The calendar's ground inside its menu card: the recessed slate-900 fill without a border, since the card draws the edge, so `DAY.range` keeps its 1.28:1 against the ground where slate-800 would leave it 1.05:1 (#687, record 0129). It scrolls with `SCROLL_BARS` when a short window caps the card |
| `CALENDAR_INLINE` | The same calendar on a phone, always open in the Forecast tab: the ground with a field's edge, since no card draws one round it, and `row`, the 32px of When, Hours, Start and End over it (record [0429](architectural-decision-records/0429-a-phones-calendar-stands-open.md)) |
| `SURFACE_DIVIDER` | The quiet rule between two blocks of one surface, where the panel's stack cannot draw it: a dialog header over its body, a menu's foot under its rows, the month bar under the calendar's Hours row. A bare colour, so the call site supplies the side |

**Buttons**

| Role | Purpose |
|---|---|
| `BUTTON_PRIMARY` | Full-width main action in the accent: the welcome dialog's button and the error page's |
| `BUTTON_SECONDARY` | Secondary action beside something else |
| `BUTTON_ACCENT` | Leading action in a pair: Done button in draw mode |
| `DESTINATION_ADD` | The Destinations section's three add buttons, `List`, `Area` and `Coordinates`, at both widths, `Coordinates` lit while its box stands and `Area` greyed while an area is drawn: one row in one face, the two short ones sharing the room and `Coordinates` at its own width (record [0380](architectural-decision-records/0380-coordinates-are-a-button-and-sit-in-the-destinations-frame.md)), `BUTTON_SECONDARY`'s fill, inset and type with a trigger's states. `pair` is a desk's Done and Cancel while an area is drawn, two halves of the section's width (record [0451](architectural-decision-records/0451-area-draws-and-a-phones-list-opens-a-page.md)) |
| `DESTINATION_PART` | A named part of the Destinations section at either width, `Added`, `Area`, `Coordinates` and a phone's `Lists`, in that order: the name with its command at the right (`Clear all`, or the point count and size while an area is drawn), `empty` for the line `Added` holds at one row's height before anything is added, and the elbow that stands `Unnamed peaks` under Peaks (record [0451](architectural-decision-records/0451-area-draws-and-a-phones-list-opens-a-page.md)) |
| `DESTINATION_PHONE_CHIP` / `KIND_PILL` | The Destinations tab on a phone: a desk's buttons, everything added as the desk's chips in the desk's box at a finger's size (36px tall, a 32px ×; record [0451](architectural-decision-records/0451-area-draws-and-a-phones-list-opens-a-page.md)), then the kinds under `Area`. The tab scrolls as one; each kind is a pill over a desk's own checkbox, filled with the accent and checked while it is on (records [0428](architectural-decision-records/0428-a-phones-destinations-are-rows-under-pills.md) and [0451](architectural-decision-records/0451-area-draws-and-a-phones-list-opens-a-page.md)) |
| `MENU_BROWSE` / `BROWSE_IN_PLACE` | The ready-made lists, searched and browsed by region: the rows of a desk's **List** menu with a checkbox each (record [0458](architectural-decision-records/0458-a-desks-lists-menu-ticks-as-a-phones-page-does.md)), and the same rows on a phone's Lists page, 36px tall in a field's frame, the search the frame's first row and stuck to the page's top (record [0451](architectural-decision-records/0451-area-draws-and-a-phones-list-opens-a-page.md)). At both widths a continent is a raised band that stays put, and the weight steps down under it (record [0472](architectural-decision-records/0472-the-lists-menu-steps-down-by-level.md)) |
| `SHEET_PAGE` | A menu opened inside a phone's Controls sheet, as a page over its tabs and panel: the title behind a back arrow on the head band where the tabs stood, with Done where it was (record [0450](architectural-decision-records/0450-a-menu-in-the-controls-sheet-is-a-page-of-it.md)) |
| `DESTINATION_FIELD` | The field every destination added stands in as a `CHIP`: a field's edge and fill around the chips; `text` is a chip's name that does nothing when pressed, a list's (record 0355); `blank` is the chips' row at a desk, grown over the box's inset with the text pointer, where a press around the chips goes to the search (record [0475](architectural-decision-records/0475-the-added-box-reaches-the-search-around-its-chips.md)) |
| `ACTION_GROUP` / `ACTION_ITEM` | The results bar's Columns, Models, Removed and Download CSV as one group in the mode switch's look: the same bordered well, the same half and height, the same idle fill, a divider between each two, and a 6px inset so a glyph alone is 28px wide and passes target spacing on a fine pointer. They were underlined links, then ghost buttons that wrapped to three rows on a phone. Under a finger each is 36 wide and 32 tall, and presses 44 tall (`TAP.bar`, `BAR_PRESS`; record [0474](architectural-decision-records/0474-the-results-have-a-summary-in-plain-words.md)) |
| `BAR_GROUP` / `BAR_ITEM` / `BAR_PRESS` | The results bar's two groups on a finger, `BAR_ITEM` being one half of the mode switch: a segment's well without its clip, and a pseudo-element 6px over and under each button so a 32px button presses 44, as a chip does. The end buttons round their own outer corners at 3px, the group's 4px less its edge (record [0223](architectural-decision-records/0223-finger-controls-draw-32.md)) |
| `BAR_LABEL` | Every word on the results bar, the switch's four and the buttons' four: shown only where the bar's content is 686px or wider, the measured line of both groups labelled with Removed showing; under it each control is its glyph, named by its word |
| `DIALOG_FOOT` | The welcome dialog's actions, in a foot that sticks to the card's bottom edge while the body scrolls. `secondary` is the tutorial button: the primary's 14px semibold label, padding and 8px corners in the secondary fill (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)) |
| `BUTTON_FLOATING` | Pressable floating box: the skip link's look since the map's buttons became chips (#714) |
| `SKIP_LINK` | The page's first Tab stop, the floating button shown only while it has the keyboard. Transparent and unpressable while idle rather than `sr-only`, because `sr-only` sets a position of its own (#576) |
| `BANNER_PREVIEW` | The preview-deployment banner, the one surface that is deliberately loud: white on red-600, 4.76:1 |

**Fields and controls**

| Role | Purpose |
|---|---|
| `FIELD` | Text input, recessed fill with border |
| `FIELD_NUMERIC` | Number input with browser spinners suppressed |
| `DISABLED` | The faded, unpressable look of a control that does not apply; composes over any button or field role and carries no color of its own |
| `MUTED` | The other half of that pair: a control that is not the one in force but still works. 60% against `DISABLED`'s 40%, unscoped, and no cursor change, because a press still does something. 60 rather than 50 because a working control's text owes 4.5:1: the slate-200 label measures 5.26:1 on the panel, 5.98:1 on an idle metric select and 5.41:1 on an unplotted chart chip, where 50% was 4.14, 4.61 and 4.23. The fade is the `--ui-muted` token, 65% in light, where 60% leaves the dark ink at 4.31, 4.50 and 4.38 and 65% measures 5.07, 5.34 and 5.10 (#706) |
| `SR_ONLY` | Text for assistive technology only: the twin of an approved tooltip, the one sentence a row's metric links are described by, and a live region that must exist before it speaks |
| `CHOICE_ROW` | Radio or checkbox and its label as one strip; a row marked `data-greyed` fades its box alone as far as a disabled row fades, its label at full ink, while its box stays live, for a Layers row still ticked where its layer cannot draw (#803); under the pointer an enabled row's label takes the accent ink (record [0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md)) |
| `CHOICE_ROW_PANEL` | The same strip in the panel's sections, its words in `TEXT.label` |
| `CHOICE_INPUT` | The box itself inside a choice row |
| `SEGMENT` | Geometry of a panel segmented control (fixed to `CONTROL_W`) |
| `SEGMENT_FILL` | Segmented control sized by the box it is placed in, for a row whose column is not the panel's (the Metrics direction row) |
| `SEGMENT_IDLE` | Unchosen half of segmented control; under the pointer its label takes the accent ink, as every trigger's does (record [0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md)) |
| `SEGMENT_ITEM` | Individual segment half with padding and transitions |
| `SEGMENT_DIVIDER` | The rule between two segment halves |
| `CONTROL_SIZE` | The one type size every control reads at (`text-xs`); `SLIDER.value` and `SLIDER.wordmark` compose it |
| `SELECT_W_AGGREGATE` | The aggregate menu in a Metrics row: 64px (w-[4rem]), the widest aggregate word (`Total`, 27.54px) plus the field's 8px padding, the 24px the field trigger reserves for its chevron and its 2px of border, with 2.46px to spare. It was 72px until the chart toggle took 18px of the row's label, record [0290](architectural-decision-records/0290-metrics-rows-draw-chart-panels.md) |
| `CAPTION_LIFTED` | `TEXT.caption` re-derived for the slate-700 fills: the window caption on the results sheet's header bar, and a search result's description, which stood on slate-700 until the search list took the menu card. slate-300 (6.97:1) because slate-400 falls to 3.93:1 on that fill |
| `SEARCH_KIND` | A search result's kind beside its name: `CAPTION_LIFTED` at the heading weight, 600, so places with similar names read apart by what each one is (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)) |
| `SLIDER` | The parts of the two range inputs that are not the input itself, one object since #687: `overlay`, `value`, `wordmark` and `idle` are the coverage slider in the Layers popover (the transparent range input laid over the drawn track, the value readout at `CONTROL_SIZE`, the in-track wordmark at the same size in sentence case, and the idle tint), `well` is the recessed well that slider's layers stack in, and `track` is the rail the map timeline's scrubber slides on |
| `PANEL_EDGE` | The panel's own border tint: the rule under the header, the one over the footer, and since #697 the panel's right edge against the map and the results |
| `PANEL_HEADER` | The panel's header, 56px plus its rule: a 40px logo with 8px around it, and the title block at `py-2`. It was 81px (#687). Its round buttons are gone: the close button with the card's × (record [0401](architectural-decision-records/0401-the-controls-card-shuts-from-its-button.md)) and the theme button to the footer (record [0402](architectural-decision-records/0402-the-theme-menu-stands-in-the-footer.md)). `title` starts the name and the tagline together at the left: the maintainer tried them centred, with the tagline in italics, and had both put back (record [0229](architectural-decision-records/0229-header-left-upright-no-the.md)) |
| `SCROLL_BARS` | The one scroll bar every dark surface wears: the panel body, the results table, the chart legend, the calendar's popover. The rules live in `index.css` as `.surface-scrollbars`, in the `edge` and `panel` tokens (slate-500 on slate-800 in dark); the root's `color-scheme` turns every bar it does not reach to the theme too (#697, record 0128) |
| `SCROLL_SHADOW` | A slate-950 shade at 70% (in light, the ink at 12%) over 12px under a fixed edge, shown only while content continues past it: `start`, `end`, `both`, and `head` for the results table, whose top shade hangs under its sticky header. CSS scroll timelines where the browser has them, `useScrollShadows`'s two data attributes where it does not (#697, record 0128) |
| `METRIC_LABEL_PITCH` | 5px above and below each metric's radio label on a fine pointer, which sets the Metrics rows 32px apart so the radio and the boxes pass WCAG 2.2's 24px target spacing without growing; nothing under touch, where the grid's own gap keeps the 32px (record [0430](architectural-decision-records/0430-a-phones-forecast-and-metrics-tabs-are-dense.md)) (#687, record 0130, record [0223](architectural-decision-records/0223-finger-controls-draw-32.md)) |
| `METRIC_INFO_IN_LINE` | 4px off above and below the score row's (i) in the Metrics grid, so its press lays out in the label's line and the score's row is as tall as every metric's: 24px in 16 on a fine pointer, 32px in 24 under a finger (record [0410](architectural-decision-records/0410-the-score-row-sits-like-every-metric-row.md)) |
| `MOTION` | Movement that answers an action and stops under a reduced-motion setting, at two speeds (#714): `menu` at 150ms for a menu or a card, a fade and a 4px slide from its trigger's side and back, with a closed card kept for its exit by `useExit`, and at 300ms `slide` for the phone's Controls sheet and `pane` for a results pane on the collapse chevron, each naming the one property it moves. `room`, at 160ms (`ROOM_MS`), is the results sliding to the height of the view pressed, which is in place at once (record [0479](architectural-decision-records/0479-a-results-view-is-there-at-the-press.md)). `progress` is the analysis card's bar (#687). `PANEL_MS` is the slower speed in numbers, for script that waits out a move. The tutorial wears no transition: at a desk its light and card glide in script (`glide` in `tour/place.ts`), and on a phone it cuts from card to card and stands every transition in the app down while it runs (`data-touring="cut"`, record [0214](architectural-decision-records/0214-phone-tour-cuts-desk-tour-glides.md)) |
| `DESK_CARD` | The controls at a desk (#825): a card over the map's top left, in the map's own stack of rows, 414px, the search pill's width over it, so the controls summary stays whole beside the magnifier for every same-month window (record [0378](architectural-decision-records/0378-a-desks-search-pill-is-392px-with-a-magnifier.md), record [0497](architectural-decision-records/0497-a-desks-controls-button-is-230px-and-its-bar-414px.md)), the panel's fill in a map card's frame (`CARD.frame`: its ring, its 12px corners and the overlay step, record [0416](architectural-decision-records/0416-one-card-anatomy-for-the-controls-and-the-map.md)), and never taller than the map less an inset over and under it. The card hangs 6px under the search bar (`MAP_ROWS.lead`), as a chip's card hangs under its chip, and while it is open `stackOpen` stands the chip row beside it whatever its height, so the chips move only when the card opens or shuts (record [0389](architectural-decision-records/0389-the-chips-move-only-when-the-card-opens-or-shuts.md)); `body` is the panel's scrolling body with no padding of its own. It has no × of its own: the search bar's left end opens and shuts it (record [0401](architectural-decision-records/0401-the-controls-card-shuts-from-its-button.md)), and it fades and slides in and out with every menu (`MENU_MOTION`, record [0403](architectural-decision-records/0403-the-controls-card-moves-like-a-menu.md)). Shut, the card is hidden While it fades out it stands out of the column where it stood, so the chip row turns under the bar at once and glides there over the same 150ms (`MENU_MS`, `useGlide`; record [0412](architectural-decision-records/0412-the-chips-glide-with-the-controls-card.md)). |
| `CARD` | One card's anatomy, worn by a desk's controls card and every card on the map, so the two are built from one object (record [0416](architectural-decision-records/0416-one-card-anatomy-for-the-controls-and-the-map.md)) and drawn by one component, `components/Card.tsx` (record [0476](architectural-decision-records/0476-one-react-card.md)): `frame` (a 1px ring in the edge ink, 12px corners, the overlay step), `head` (the head band from edge to edge on the heading band, its rule and shade, its corners the card's), `headAlone` (the band of a card with nothing under it, rounded at every corner, with no rule or shade), `side` (16px, which a map card's × and the controls card's theme button keep too, so each lines up with the fold marks, records [0421](architectural-decision-records/0421-the-corner-button-stands-over-the-fold-marks.md) and [0423](architectural-decision-records/0423-the-theme-button-ends-the-footer-at-both-widths.md)), `narrow` and `narrowBleed` (a map card's 10px sides on a map under 412px, where 16px would scroll a ranked card's grid on a 360px phone) and `foot` (a rule above, the foot's line at the sides). Only content differs: the controls card's title and links, a map card's place and its italic `Analyzed:` line |
| `CARD_SECTION` | A section in that card, its heading drawn as a marker card's section heading (record [0411](architectural-decision-records/0411-the-cards-section-headings-wear-the-marker-cards.md)): `head`, a 36px button on the `heading-band` token that opens it and collapses it, each section on its own, and takes a 12% tint and the hand under a pointer, `name`, the section's name 14px bold in the strongest ink, followed by a colon while folded, `bleed`, which runs the band from the card's edge to its edge with the 16px sides inside it, `stack`, the 8px of card between one band and the next, so three collapsed sections are 140px with the body's 8px over and under, `summary`, a collapsed section's line after its name, `row`, `rowOpen`, `reading` and `readingOpen`, a map card's heading row, 36px with its reading on one line and cut while folded, and growing to hold a second line while open (record [0500](architectural-decision-records/0500-an-open-section-heading-wraps-to-a-second-line.md)), `names`, `first`, `more` and `measure`, a line of names that shortens to the first and `and N more` once it no longer fits, measured on an invisible copy inside it, `mark`, a 16px chevron in the ×'s 22px frame at the row's end, down while folded and up while open as every dropdown's reads, `held`, `press` and `over`, a map card's heading, whose fold covers the row and takes every press on it while the (i) and the link stand over it, `frame`, `open`, `shut`, `slide`, `clip` and `unseen`, the body's 150ms slide, on only for a press (record [0420](architectural-decision-records/0420-a-cards-section-heading-says-it-presses.md)), `body`, the 12px over and under an open section's controls, and `anchor`, `peer` and `action`, a command such as `Clear all` centred on an open section's heading row 8px left of the mark, so it costs no line, with `SECTION_HEAD_ROW` the same row on a phone (record [0363](architectural-decision-records/0363-the-controls-stand-as-a-card-over-a-desks-map.md)) |
| `CARD_TEXT` | A map card's type, on one 1.5 leading: the place's name at 13px (`title`), the body at 12 (`body`), a reading's source and date at 11 (`small`, and `fine` in italic), the card's one bold (`bold`, 600), every number in tabular figures (`value`), and the small parts sized with them, the score's badge, a share of its bar and a layer's swatch. In pixels because the card's grid is measured at them, and under `TYPE_DESK`, so a phone reads a desk's sizes there. It names no colour: those are the `--popup-*` values (record [0476](architectural-decision-records/0476-one-react-card.md)) |
| `RESULTS_PANE` | A results pane at a desk, the chart or the table with its grip: a one-row grid frame, `1fr` open and `0fr` shut, around a body mounted at the press at the height it will stand at and kept, inert, while the pane is shut (#786), held to the results bar (`top`, the chart) or to the column's foot (`foot`, the table) (#714). |
| `SUMMARY` | The results in plain words (#956): the paragraph across the whole width at 17px, and 16 where the results are under 576px wide, on the floating chips' ground so it reads apart from the cards, with every destination as a 10px dot on a hairline under it in its badge's colour, the first card on show ringed at 14px and named, and the one under the mouse ringed and named, the name centred over its dot (`spreadName`), the two ends beside the line an equal gap from it (`spread`, `spreadDot`, `spreadMarked`, `spreadName`, the line `spreadRule` on the edge ink, record [0483](architectural-decision-records/0483-every-destination-on-a-line-under-the-summary.md)), as many of the top rows as fit at 280px each past 896px of results, as equal columns with their parts level across them on rows they share, and one at a time under it, turned from a row at the foot of the results (`pager`: a 40px `ICON_FRAMED.thumb` arrow at each end and the card's place between them, record [0482](architectural-decision-records/0482-a-phone-shows-one-summary-card-at-a-time.md)), each a card of its own on the panel's ground, ruled and rounded (`pick`), with a header in the raised step ruled off from it (`head`, `plain`), the name centred in it at 18px (16 on a card under 340px wide) in the strong ink, its warnings' labels as pills under it (`labels`, no room taken where no card on show has one) and a plain × in its corner, a 3px edge along the card's top in `warn` (`warning`), or `danger` for High or Extreme avalanche danger (`grave`), the ranked number at 36px in its colour (`ranked`, 30px for every card where one runs past eight characters), the hours in bold under a small `Best window` or `Right now` (`covers`, `when`), and bars that take the height the rest leaves, the hours outside the best window at 35% (`strip`), on a ground recessed under the paragraph and ruled off from it (`well`, the chart legend's `page` at half), with an `ICON_FRAMED` arrow halfway down either side at a desk where there are more rows than cards (`turn`), a name in the strong ink that takes the accent under the pointer and is underlined while the pointer is on its marker (`cardName`), and the notes under a rule. A phone reads it at the reading sizes (`TYPE_READ`) inside a sheet that keeps the desk's. Record: [0474](architectural-decision-records/0474-the-results-have-a-summary-in-plain-words.md) Record: [0480](architectural-decision-records/0480-a-summary-card-leads-with-the-ranked-number.md) |
| `CHART_LEGEND` | The chart-only legend: one chip per charted line, two rows of chips at most, then it scrolls. At a desk it is a results pane of its own between the chart's and the table's, held to the foot, so Chart to Split shuts it as the table opens; on a phone it stands in the chart's box. Its tallest strip fits inside the table's floor (#795). At a desk it is measured, and comes out of the height Chart stands at (record [0465](architectural-decision-records/0465-each-desk-view-has-its-own-height.md)) |
| `LAYOUT_HOLD` | What keeps one size while a desk's results change height (#714): the map's box at the window's height, centred on its column, which clips it (`clip`). `rest` is the map's box the rest of the time. The controls move no edge since #825, so the holds for the panel's slide are gone |
| `BADGE_STEP` | The step-number badge in the welcome modal, derived from `ACCENT.fill` |
| `SWATCH_CHIP` | A legend swatch that carries a letter: the smoke section's three density chips, side by side so the opacity ramp reads against itself. 16px square around a 10px letter, the one size under the type floor (`GLYPH_SIZE`, private to `styles.ts`), which the strip's numerals in `SWATCH_RAMP_TICK` share |
| `SWATCH_LEVELS` | The avalanche danger scale's swatch: five numbered cells joined into one 70px strip, as wide as a desk's legend card leaves beside the layer's name, and `badge`, the box `IconDangerLevel` fills with one level before its name in the results table, a square up to Moderate and a warning triangle from Considerable, and `IconWarning` with a wildfire's or a closure's yellow triangle, so the three columns' marks are one size (record [0477](architectural-decision-records/0477-a-cards-link-stands-beside-its-lines.md)). `badgeAlone` is the same box on a card's heading. Each one's ink comes with its fill, because two of the scale's colours are too dark for `SWATCH_CHIP`'s (`dangerSwatch` in `utils/avalanche.ts`) |
| `SWATCH_TWO_TONE` | The Cloud deck layer's swatch, the ground inside the cloud beside the ground under it: two 14px squares' width, in the two solid colours the layer paints (record [0435](architectural-decision-records/0435-a-cloud-deck-layer-drawn-from-the-report.md)) |
| `SWATCH_STAR` | The box of a legend swatch that is an icon: the fire activity section's three age icons, the hours `12`, `24` and `48` drawn on them, on one line like the smoke chips (#799). 16px, `SWATCH_CHIP`'s box, and no type, because the digits are paths in `IconFireAge`: the band's fill on the layer's ink at 5.66, 7.73 and 13.27:1, the icon's edge its rim on the dark card (4.73, 6.46 and 11.09:1) and its ink body on the light card (16.64:1). Its colours come from `utils/fireActivity.ts` |
| `SWATCH_RAMP` / `SWATCH_RAMP_SCRIM` / `SWATCH_RAMP_TICK` / `SWATCH_EDGE` | A legend key that is a SCALE rather than one colour, drawn as a strip across the box: every metric's scale and the snow depth layer (#454). ONE line whatever the band count, where a row per band was seven lines and eleven. The numbers stand INSIDE the strip on the band boundaries they name, which is a grid over the strip rather than a row under it, so a five-band key costs a label and 20px. `SWATCH_RAMP_SCRIM` is the slate-900/70 band they stand on and `SWATCH_RAMP_TICK` the slate-200 they are drawn in; see the contrast rule below for why the scrim is not optional. `SWATCH_EDGE` is the slate-600 every swatch is edged with, a VALUE rather than a class because the fill beside it is inline and two colour utilities resolve by stylesheet order |

**Accent and intent**

| Role | Purpose |
|---|---|
| `ACCENT.fill` | Solid block with label: segment, button, selected calendar day |
| `ACCENT.fillHover` | Hover state for fill buttons |
| `ACCENT.mark` | Bare graphic with nothing on it: progress bar fill |
| `ACCENT.input` | Native checkbox/radio tint and sizing |
| `CHOICE_RADIO` | The Metrics rows' radio: the native input with its own drawing off, a 16px ring that fills with the accent and wears a check on the metric that ranks (record [0470](architectural-decision-records/0470-metrics-in-two-areas-with-an-elevation-bound.md)) |
| `ACCENT.text` | Resting accent text: table detail-sort arrow |
| `ACCENT.hoverText` | The one hover: a control's label or glyph takes the accent ink under the pointer, unless it is disabled or open. Nothing spells another (`style-hover-accent-only`, record [0252](architectural-decision-records/0252-every-trigger-is-one-component.md)) |
| `COLUMN_GRIP` | A results header's resize grip: a 2px line drawn by its `before`, the edge ink at rest and the accent under the pointer (record [0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md)) |
| `RESIZE_GRIP` | The bar between two results panels, which a drag resizes and a double press resets: its pill lights in the accent under the pointer, as a column's grip does, where the bar filled grey until record [0252](architectural-decision-records/0252-every-trigger-is-one-component.md) |
| `ACCENT.edgeFocus` | Border on a box while its text field holds focus |
| `FOCUS_RING` | Visible keyboard-focus outline |
| `FOCUS_RING_INSET` | The same outline drawn inside the edge: the results table's sticky headers, where an outer ring is clipped by the scroll box and lands on the first row (sky-400 is 4.75:1 on the slate-700 bar) |
| `BADGE_ACCENT` | Word marking a row: "Recommended" badge |
| `CHIP.rest` | A selected member of a set that is not the one in force: a compared forecast model |
| `CHIP.active` | The member in force, on `ACCENT.fill`; the remove x is the second channel carrying that state |
| `CHIP.label` | The chip's label, which is also the control that puts that member in force |
| `CHIP.remove` | The x that deselects it: a 20x24 box, widened to WCAG 2.5.8's 24x24 target on a coarse pointer, with the four pixels taken back out of the layout |

**Status**

| Role | Purpose |
|---|---|
| `STATUS.ok` | Polygon closed, ready state |
| `STATUS.warn` | Survivable but worth knowing about |
| `STATUS.error` | Blocking failure |
| `STATUS.info` | Neutral fact about the data |
| `MESSAGE_MARK` | A message's mark in its kind's ink, before its words in the list and on the Analyze split's count: `STATUS`'s three inks, and the accent's ink for a change since the last analysis; also the arrival's swell and ring |
| `MESSAGE_LIST` | The list the Analyze split's count opens, as the Layers menu is built: a 340px card at a desk, a sheet on a phone, a heading per group, a rule between groups and none between the rows of one (record 0378), and each row a mark, the words and the dismiss × (absent from a blocker's row) |
| `ANALYZE_SPLIT` | Analyze and the message count as one split under one outline: a chip at the end of the map's chip row, 32px tall at a desk and 40px on a phone (record [0448](architectural-decision-records/0448-a-phones-analyze-ends-the-chip-row.md)); the run half in the accent fill under its white label (record 0368), reading `Try again` after a failed run (record 0169), and the count half lit as a trigger while its list is out. Both halves are edged in the run half's fill, greyed with it, so neither looks smaller (record [0426](architectural-decision-records/0426-a-two-part-button-wears-one-edge.md)) |

**Spacing and sizing**

| Role | Purpose |
|---|---|
| `RADIUS.control` | Form controls, small buttons, inline chips |
| `RADIUS.surface` | Floating cards, dropdowns |
| `RADIUS.pill` | Pills, dots, spinners, progress bars, and everything that stands on the map and presses: the chips, the map buttons, the search pill, Analyze. The three roles are the whole scale (record [0399](architectural-decision-records/0399-one-radius-scale.md)) |
| `TAP.action` | Button-shaped tap target: 32px tall and 44 wide on coarse pointers (record [0223](architectural-decision-records/0223-finger-controls-draw-32.md)) |
| `TAP.row` | Left-aligned tap target: 32px height on coarse pointers |
| `TAP.height` | Height-only tap target for already-laid-out content. All three read their 32px from `--tap`, which `CONTROLS_SHEET.dense` sets to 24px for a phone's Forecast and Metrics tabs, whose rows stay 32px apart (record [0430](architectural-decision-records/0430-a-phones-forecast-and-metrics-tabs-are-dense.md)) |
| `TAP.grip` | Full-width drag handle: 24px height (AA floor, not a finger's 32) |
| `CONTROL_W` | Single stacked panel control width: 118px, which is 2 x `METRIC_BOX_W` plus the Metrics grid gap, so the whole panel stands on the bound boxes' edges |
| `CHART_METRIC_W` | The chart's metric menu, 152px (w-38). The one control that borrowed `CONTROL_W` from outside the panel and cannot follow it down: its labels carry an hour's unit, and `Precipitation (in/hr)` is 109.03px (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)) |
| `CHIP_CARD_W` | Widths of the two chip cards at a desk, keyed like `SURFACE_CHIP_CARD`. `key`, the legend card: the chip row's width (`--map-row`), 227.5px, so its right edge is Layers' (record [0452](architectural-decision-records/0452-the-controls-button-keeps-one-width.md), record [0497](architectural-decision-records/0497-a-desks-controls-button-is-230px-and-its-bar-414px.md)); 224px from #799 until its lines lost their providers. The fire activity key's one line needs 189.4px with the card's padding, the legend's wait line 176.8px. `menu`, the Layers menu: as wide as its widest row and never narrower than its chip (`w-max min-w-full`), as every other menu is; 246.7px since its base-map rows carry a slider (record [0250](architectural-decision-records/0250-layers-palette-and-base-map-opacity.md)), 128.7px before. The two shared one width until 2026-10-29 (the maintainer, on #799) |
| `MAP_CHIP_MENU` | Where a chip's menu stands at a desk: a whole card from the chip's left edge, 6px under it, at its own `CHIP_CARD_W` width: the one gap the map's buttons keep, between the two rows, between the chips and under every button, so the cluster reads as one even piece (TJ, 2026-12-16; record [0455](architectural-decision-records/0455-the-draw-bar-on-the-map-at-both-widths.md)). Not joined: the chip keeps its pill and is lit while the card is out. The caller picks the surface: `SURFACE_CHIP_CARD.menu` for the Layers menu, `.key` for the legend card. Every other desk menu copies this card |
| `TRIGGER_STATE` | Every state a trigger has, in one string every shape ends in: `ACCENT.hoverText`, the accent fill, ink and edge while open, `DISABLED` and `FOCUS_RING`. No focus edge and no pressed fill (record [0252](architectural-decision-records/0252-every-trigger-is-one-component.md)) |
| `MENU_TRIGGER` | The trigger shapes, on purpose: `chip` for a pill on the map, `field` for a field in the panel or over the chart, `bar` for a button in the results bar's group, `tile` for Search by list, which wears `DESTINATION_ADD.tile` beside Search by area (record 0355), and `warning` for each warning's label under a Summary card's name, on the cards' own ground over the header's colour and 20px tall (#956). Each is a surface, a size and a resting ink ending in `TRIGGER_STATE`, so they differ in nothing a pointer, a keyboard or an open menu can see (record [0252](architectural-decision-records/0252-every-trigger-is-one-component.md)). `MenuButton` in `components/Menu.tsx` is the only wearer |
| `MENU_CHEVRON` | Where each shape's chevron stands: `IconChevron` after the label, down while the menu is shut and up while it is open. The chip's is pulled 4px into its padding and the bar button's 2px, so each sits as far from the right edge as the label does from the left; the field's stands at the right of the room the field reserves. Each takes its trigger's ink. A phone's chips and bar buttons have none, because their sheets rise from below, and a field in the Controls sheet points right, at the page it opens (record [0450](architectural-decision-records/0450-a-menu-in-the-controls-sheet-is-a-page-of-it.md)) |
| `MENU` | The parts of the one menu: `card` (the chip card's `menu` surface on `LAYER.popover`), `foot` (a foot ruled off by `SURFACE_DIVIDER`; a menu has no header, its trigger names it, record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)), `list` (the scrolling rows on `SCROLL_BARS`), `row` and `option` (the Layers menu's 10px inset, `option` adding the control size and the touch row for a list you pick from), `cardRow` (a Layers row's inset, pulled out so its fill starts where a list row's does, 20px apart like every menu's rows), `active` (the raised fill under the pointer or the keyboard), `hover` (the same fill on every enabled checkbox row), `current` (the value a field shows, in semibold, with no check mark), `description` (the sentence under a row's name that says what the row is, italic at the 11px step in the caption's soft ink in every menu, 5.56:1 on the dark card and 8.91:1 on the light: a model's summary and a coordinate list's description alike, record [0283](architectural-decision-records/0283-a-menu-rows-description-is-italic.md)) and `heading` (a word over a group of rows, read and never pressed: the caption step in semibold, sentence case, 5.56:1 dark and 8.91:1 light on the card; the Layers menu's Base map, Hazards and Forecast, record [0249](architectural-decision-records/0249-layers-in-three-groups.md)) |
| `MENU_GROUP` | A group of the Layers menu's rows under its `MENU.heading` (record [0249](architectural-decision-records/0249-layers-in-three-groups.md)). At a desk `card` sets each group 6px under the one over it, the first none, and `cardHeading` keeps 2px under the heading, the gap a row keeps, with no rule. On a phone's sheet `sheet` draws the sheet's own rule between the heading and each row, `sheetHeading` stands 6px under the rule over it and 2px over the next, 25px tall to a row's 33, and `sheetRow` is a row's 32px |
| `MENU_BROWSE` | The parts of the menu a reader searches and browses, the Search by list menu's (#848, record [0281](architectural-decision-records/0281-coordinate-lists-in-a-manifest-and-a-browsing-menu.md)): `top` (the strip the search box stands in, over a hairline), `field` (the search box: the magnifier and the field in one field's frame that takes the mark while the field has the keyboard, as the phone's does, 28px at a desk and 32 on touch, record 0458), `input` (the bare field inside it, at the Coordinate list field's inset), `list` (`MENU.list` with nothing over its first row and a band's height kept clear when the keyboard scrolls a row into view), `band` (a continent's heading, the starred rows' and a search's: the raised fill across the card, 28px at a desk and 36 on a phone, stuck to the top while its rows are on screen, record [0472](architectural-decision-records/0472-the-lists-menu-steps-down-by-level.md)), `bandName` (`TEXT.part`, 12px bold), `bandCount` and `bandFold` (`ink-mid`, 6.97:1 dark and 10.31:1 light on the band, where the soft ink would read 3.94:1 in dark), `bandPress` (a folding band's hover, `raised-hover`, and its ring), `country` and `state` (the headings under a band: the control type, semibold and then at a list's own weight), `line` (the hairline from either one's name to its count), `fold` (the fold mark's soft ink), `count` (a list or peak count in the caption's ink and tabular figures, 12px because it stands inside a pressed row), `nest` (what stands under a heading, 8px in at each level: the headings under it, then its rows, #892), `row` (one list: star, name and count, info button, with the raised fill under the pointer), `tick` (the checkbox, name and count, the press that adds the list or takes it away, at both widths), `mark` (the star and the info button: a 14px glyph in a box 22px wide, 32 under a finger), `markOff` and `markOn` (the faint glyph, and the accent ink a starred star and an open info button hold; two roles because two colour utilities on one element resolve by stylesheet order), `description` (what a list is, under its row: `MENU.description`, wrapping, set in 22px under the name), `empty` (the line a search with no match leaves) and `other` (`Custom coordinates`, an option under the rule) |
| `LAYER_ROW` | A row of the Layers menu (record [0250](architectural-decision-records/0250-layers-palette-and-base-map-opacity.md)): the menu's checkbox (`CHOICE_ROW`, `CHOICE_INPUT`), the name, and an opacity slider at the right of the four Base map rows, **Rain radar**, **Snow depth** and **Cloud deck** (record [0446](architectural-decision-records/0446-the-weather-pictures-carry-an-opacity-slider.md)), which the forecast grid's coverage slider shares the size and the column of. A greyed row's slider is faded with it. The record first drew the box as an eye, which the maintainer took back the same day. `slider` is the well at a desk, 120 by 20, and `sliderSheet` on a phone, half the row and 32 tall, the phone's control height: at the lab's 96 the thumb at 50% stood on the wordmark. An off layer's slider looks the same as an on one's, because a drag on it checks the box. `cardRows` rules a group's rows at a desk the sheet's way, and `cardRow` makes each 28px |
| `LEGEND_GRID_STYLE` | The grid's style in its legend line, the button that switches it: the word and a swap mark in the accent's ink on a faint accent wash, no edge, so the line keeps its height |
| `SWAP_WORDS` | A swap button's word, held at its widest name's width: the names stand in one grid cell, the ones not shown invisible, so the button keeps one size as it switches. `SwapButton` draws it for the legend's grid style and the player's axis |
| `SHEET_ASIDE` | A phone sheet stepping aside while a finger drags one of its sliders: `dim` lifts the scrim, `card` hides the card and every row in it, and `keep` brings back the one row being dragged on the sheet's fill with its edge and shadow (record [0250](architectural-decision-records/0250-layers-palette-and-base-map-opacity.md)). Only the Layers sheet does it |
| `MODEL_ROW` | A row of the model list: the box first, a hairline (`SURFACE_DIVIDER`) between rows with 8px over and under each, every name semibold (`name`). The fill follows a mouse (`MENU.hover`) and the keyboard while the list shows its ring (`keys`, through `list`'s `group/list`), never a finger (record [0225](architectural-decision-records/0225-model-rows-box-first-ruled.md)) |
| `DRAW_BAR` | The draw bar: the area's name field on a line of its own (`DRAW_BAR_NAME`, record 0384), then the polygon readout, Done and Cancel on the map while a ring is drawn, a floating box under the chip row at its width and none of its own, at both widths (`MAP_ROWS.chipColumn`, record [0455](architectural-decision-records/0455-the-draw-bar-on-the-map-at-both-widths.md)) |
| `MAP_EDGE` | How far anything floating on the map stands off its edge: 12px, published once as `--map-edge-inset` on the map wrapper and read by the map's rows and MapLibre's own control stack; `left` and `right` are the inset as utilities. The same publisher carries `--map-credit-size` at the ramp's smallest step, so `map.css` can size the library's credits from the ramp |
| `MICRO_SIZE` | The ramp's smallest step as a utility, 11px since #687. `MAP_EDGE.publish` spells the same 11px a second time as a custom property, and `CHART_TICK_PX` a third as the number Recharts takes, because Tailwind compiles no interpolated class and the library's credit line has no call site; `styles.test.ts` holds the two to one number |
| `METRICS_GRID` | The Metrics table: label, aggregate menu, Min box, Max box; the control columns are `auto`, sized by the roles their controls wear |
| `METRIC_BOX_W` | One bound box in the Metrics table: 56px (w-14), the widest the metric row's label budget allows. The results cap spans both box columns instead, so it wears `w-full` off the same shape |
| `METRIC_BOX_INSET` | A Metrics box's inset either side of its number: 8px at a desk, 4px on a phone, where 12000 at 14px did not fit inside 8, record [0461](architectural-decision-records/0461-the-ranked-chart-is-held-and-metrics-rows-draw-no-chart.md) |
| `METRIC_RULE` | The line between the Metrics grid's two areas, across the panel and 12px from the rows either side: Limit by over it, Rank by under it (record [0470](architectural-decision-records/0470-metrics-in-two-areas-with-an-elevation-bound.md)) |

**Moving a column**

One `DRAG` object for both surfaces that reorder columns (five exports until #687), the table header and the Columns picker, so a gesture that means "this moves" looks the same in either.

| Role | Purpose |
|---|---|
| `DRAG.grip` | The handle itself. `cursor-grab` is the standing signal; `touch-none` is load-bearing, because without it the browser claims the gesture for scrolling and the drag never gets a second pointer event on a phone |
| `DRAG.gripActive` | The grip while its own column is the one being carried |
| `DRAG.carried` | The column where it used to be, while the ghost is under the pointer. `DISABLED`'s 40 percent without its cursor, because that column still sorts the moment the drag ends, and not `MUTED`'s 60, because it is faded for where it is rather than for what it does |
| `DRAG.ghost` | The column riding under the pointer. Portalled to the body and positioned in viewport coordinates, so it carries `LAYER.popover` itself rather than asking the call site for it, and the `ELEVATION.overlay` shadow every opened surface wears; `pointer-events-none` is load-bearing, or the ghost is what every hit test finds |
| `DRAG.insert` | The bar marking the gap the column will drop into. The accent's fill without its label color, since the bar carries no text, and the same layer as the ghost |

**Map timeline**

| Role | Purpose |
|---|---|
| `SCRUBBER` | The timeline's `<input type="range">`: suppresses the platform slider on every engine that draws one, and draws the thumb |
| `SLIDER.track` | The rail behind it, on the same recessed surface as every other well. It was `SCRUBBER_TRACK` until #687 grouped the slider parts |
| `TRANSPORT_AXIS_SWITCH` | The player's axis, Radar or the ranked metric, on the one button that swaps it: the legend's swap look at the play button's height (record [0463](architectural-decision-records/0463-the-forecast-player-is-one-line.md)) |
| `TRANSPORT_READOUT` | The hour under the playhead, held at the widest hour's width so the slider keeps one length as the bar plays |
| `TRANSPORT_READOUT_DATED` | The same held at the widest date's, where the window reaches a weekday twice and the readout states the date (record [0463](architectural-decision-records/0463-the-forecast-player-is-one-line.md)) |
| `TRANSPORT_PLAY` | The player's play button: 28px square on a fine pointer and a finger's 32 on touch, square on both, where `TAP.action` would stretch it to 44 wide (record [0223](architectural-decision-records/0223-finger-controls-draw-32.md)) |

**Layers**

| Role | Purpose |
|---|---|
| `LAYER.base` | Map chrome, sticky header, docked panels |
| `LAYER.sheet` | The phone results sheet: over the map chrome it covers, under the drawer's scrim |
| `LAYER.mapControls` | The map's top-left cluster and what it opens: over the sheet and the map chrome the Layers popover hangs across |
| `LAYER.overlay` | Analysis overlay card |
| `LAYER.scrim` | The Controls sheet's dim: over the map, its chrome and the results sheet |
| `LAYER.liveRows` | The map's rows while a phone's Controls sheet is up: over its dim, under the sheet (record [0448](architectural-decision-records/0448-a-phones-analyze-ends-the-chip-row.md)) |
| `LAYER.drawer` | The panel: a phone's Controls sheet |
| `LAYER.popover` | Every menu `Menu.tsx` draws, and every phone bottom sheet (above the panel, below modal) |
| `LAYER.modal` | Modal dialogs |

**Calendar days**

| Role | Purpose |
|---|---|
| `DAY.cell` | Calendar day cell box: 28px on a fine pointer, 32px under touch (#687, record [0223](architectural-decision-records/0223-finger-controls-draw-32.md)) |
| `DAY.head` | The weekday initials over the grid, kept at the 36px the day rows had, on either pointer |
| `DAY.full` | Full data available (weather and AQI) |
| `DAY.partial` | Weather only (past air-quality horizon) |
| `DAY.unservable` | Outside servable band, inactive |
| `DAY.range` | Fill for days between selected ends |
| `DAY.selected` | Accent fill for selected ends and single picks |
| `DAY.today` | Ring marking today (can stack with other states) |

**Icons and tables**

| Role | Purpose |
|---|---|
| `ICON` | How big a drawn glyph is, in four steps: `control` 16 (in or beside a control, the search magnifier and a framed button's glyph included), `inline` 14 (a mark inside a line of text), `chip` 12 (a dismiss ×), `micro` 10 (inside the player's round button). Read by `components/icons.tsx`, which draws every icon in the app; every step carries the measurement that chose it |
| `ICON_FRAMED` | An icon button that stands by itself: a raised square with a frame and a 16px glyph in the strongest ink (record [0421](architectural-decision-records/0421-the-corner-button-stands-over-the-fold-marks.md)), 22px at a desk (`button`), a field's height, and 32px under a finger. `link` is a map card's link out of a section, at the right of its lines: 24px at both widths, so the lines keep their room, with a 40px press (record [0477](architectural-decision-records/0477-a-cards-link-stands-beside-its-lines.md)). A card's close, the chart's + and its pinned card's close, the results' collapse chevron, and the face of the chart's layout trigger (`MENU_TRIGGER.square`). An invisible square centred on the glyph gives it a 24px press at a desk (record [0369](architectural-decision-records/0369-two-icon-button-roles.md)) |
| `ICON_DISMISS` | A bare × inside the thing it removes, 12px, in the soft ink with the accent under a pointer: a chip's, a chart panel's metric (`segment`, its focus ring inside), the search's text, a message's, the tutorial card's. The call site adds the box its host needs (`CHIP.remove`, `CHART_PICKER.remove`, `MESSAGE_LIST.dismiss`); the role's invisible square makes the press 24px at a desk and 32 under a finger. The linter's `icon-button-role` check fails a button around a close, plus or chevron glyph that names neither role; the table row's hover ×, a map card's fold, whose button is the whole heading row, the map's round buttons and the player's play button are the exceptions (record [0369](architectural-decision-records/0369-two-icon-button-roles.md)) |
| `INFO_BUTTON` | The (i) beside a name, on a card on the map and in the app: a 24px box, 32px under a finger, with the control radius for its focus ring. It names no colour: on a map card its ink is the popup's glyph grey, set by the card, and it takes the accent under the pointer through `data-popup-glyph` in `map.css`, as the band's link-out glyph does (record [0366](architectural-decision-records/0366-the-card-explains-the-score-and-a-scoring-page-has-the-rule.md)) |
| `CARD_RESIZE` | The handle in a card's bottom-right corner that a pointer or a finger drags to size the card (#832): a 16px box with the grip 2px in from both edges, 32px under a finger, a phone control's size. No focus ring, since it is pointer-only and never focused. Like `CARD_FOLD` it names no colour: its grip wears the popup's glyph grey and takes the accent under the pointer through `data-popup-glyph`, 5.56:1 and 6.71:1 on the dark card, 8.34:1 and 5.74:1 on the light (record [0270](architectural-decision-records/0270-a-card-body-between-a-quarter-and-three-quarters-and-a-resize-handle.md)) |
| `CARD_ACTION` | A card's one button, **Add** or **Remove**, in its title row left of the × (2026-11-04): `BUTTON_ACCENT`'s fill, label, type, corners, hover and ring at the ×'s 22px, 32px under a finger. One width, 64px, for both words: `Remove` measures 44.95px at 12px on a Mac, plus 8px a side and the edge, so a press that turns **Add** into **Remove** moves nothing. It stands 8px off the × at a desk and under a finger, the results bar's gap between its groups: `map.css`'s `--popup-action-clear` takes 8px back out of the touch lane's wider air. The accent fill reads 2.72:1 off the dark header band and 3.43:1 off the light one, so it wears a 1px edge in the accent ink, 5.69:1 and 4.85:1. `add` is that look and `remove` is the same button in `danger-fill`, its white label 6.47:1 in both themes and its edge the `danger` ink, 4.3:1 and 7.05:1 on the band (record [0444](architectural-decision-records/0444-remove-is-red.md)) (record [0266](architectural-decision-records/0266-every-card-is-a-stack-of-foldable-layer-sections.md)) |
| `CARD_TITLE_ROW` | A card's title row, at least the ×'s height, 22px at a desk and 32px under a finger, so the title, the button and the × share a centre line |
| `CARD_TITLE_NAME` | The name in that row, on up to two lines and then cut, its first line on the row's centre line with the link, the button and the ×, which each keep the row's height (record [0483](architectural-decision-records/0483-every-destination-on-a-line-under-the-summary.md)) |
| `CARD_BODY_END` | The bottom padding of a card's body: the grip's 16px at a desk and under a finger. At a desk the handle stands under the last section and never over a folded heading's chevron; under a finger `CARD_RESIZE`'s 32px box rises 16px over the body's last corner, the grip staying in the card's corner, where a 32px end read as an empty section under a folded heading. The last heading's chevron gives up the bottom 16px of its box across its right 22px to the handle there (2026-11-04, record [0270](architectural-decision-records/0270-a-card-body-between-a-quarter-and-three-quarters-and-a-resize-handle.md)) |
| `ICON_ACTION` | Icon that acts on hover |
| `SPINNER` | Indeterminate spinner |
| `TABLE.cell` | Results table cell inset |
| `TABLE.row` | One data row: the rule above it and what it does under a pointer. Both the pending destinations and the ranked results wear it. `data-hot` tints it with the accent at 20% while the pointer is on its marker (record [0434](architectural-decision-records/0434-a-row-and-its-marker-light-each-other.md)) |
| `TABLE.head` | Results table header cell |
| `TABLE.number` / `TABLE.headNumber` | A number column's cell and header, right-aligned so the digits and the label end on one edge: elevation and every metric. Type is a word and stays in the sans (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)) |
| `TABLE.sortLabel` / `TABLE.sortSlot` | A sortable header's label and the slot beside it for the sort's arrow: in the flow, 4px off the label, before a number column's label and after every other, and hidden with its room kept on a header that is not sorted, so the arrow stands inside its own cell and no column moves with the sort (record [0488](architectural-decision-records/0488-a-mixed-run-names-its-hourly-unit-once-and-the-sort-arrow-keeps-its-slot.md)) |
| `TABLE.rankStack` | Rank cell: number and remove × in one grid cell, so the column never changes width on hover |
| `TABLE.rankFace` | One face of that stack, pinned to the shared cell |
| `TABLE.hazards` | The Hazards cell (#1155, record [0499](architectural-decision-records/0499-one-hazards-column-in-the-results-table.md)): the row's Summary labels side by side on one line, at the card's own 2px gap (`SUMMARY.labels`), centred on the row's line as the score's badge is |
| `TABLE.source` | The Source cell: the first source, cut at 240px with an ellipsis, and the count of the rest, which never shrinks. A column the reader sized shows one plain line instead |
| `TABLE.rankIdleFace` / `TABLE.removeFace` | Which face shows: the number gives way on row hover and while the × has keyboard focus. The × idles at no opacity rather than `invisible`, because a hidden element cannot take focus (#576) |

### Shapes and tables

A button's shape says where it stands. A circle floats on the map with nothing behind it; every control inside the panel, a sheet, a card or a popup is a rounded rectangle, and an icon-only one that stands by itself is `ICON_FRAMED`, a raised square with a frame. The results table, the marker popup and the chart's card share one table look: the table's heads, the table's tint under the pointer, digits grouped in thousands, and the ranked family in `cellStyle`'s colours. Record: [0257](architectural-decision-records/0257-one-table-look-and-button-shape-by-place.md) The popup and the chart's card keep a hairline between their rows, which stand 21px apart; the results table draws none since record [0360](architectural-decision-records/0360-inter-in-every-channel-and-the-visual-pass.md), where a taller row parts itself from the next.

The results table spends its width on numbers, and since record [0360](architectural-decision-records/0360-inter-in-every-channel-and-the-visual-pass.md) a row reads name first, then score, then the figures behind it: the name is the strong ink at 600 (`TABLE.name`), the score 600 on its tint (`TABLE.score`), and every other number the table's ink at 400, in rows 32px tall with no rule between them. A column that stands alone has a two-line header, its name over its unit (`TABLE.headUnit`), top aligned so every name shares the first line, and tight, about 36px for the pair. Inside a metric's run the unit stays on its name's line (`TABLE.headUnitInline`): `Cloud deck (ft)` over the run, `Total (in)` under Precipitation, so the header is two lines in all. Each run's heading has a rule of its own that stops 8px short of each end (`TABLE.groupRule`), and a line in the edge ink runs down the run's edges through every row (`TABLE.groupEdge`), so a `Min` reads as its own metric's (record [0388](architectural-decision-records/0388-a-metric-run-keeps-its-units-inline-and-draws-its-edges.md)). The numbers wear tabular figures (`FIGURES`) rather than a monospace face, and print as the popup's and the chart card's do. Every corner is `RADIUS.control`'s 6px or `RADIUS.surface`'s 12px, and the app's one face is Inter, bundled with the app so every reader's widths are the ones `styles.test.ts` measured. Record: [0304](architectural-decision-records/0304-the-refreshed-look-and-a-denser-table.md) Since record [0360](architectural-decision-records/0360-inter-in-every-channel-and-the-visual-pass.md) that holds off the stylesheet too: a popup's numbers are the card's face with tabular figures, the coordinates box and its gutter are no longer monospace, and the map's labels are drawn from Inter's own files, which `utils/labelFonts.ts` declares to MapLibre under the three font names the basemap's style uses. A codepoint Inter has no glyph for still comes from the basemap's glyph server, in Noto Sans. The `/docs` page keeps Swagger's type.

### Keys and Values

Every key and its value step one way, on the map's cards and in the panel alike: the key semibold in the ink, then the value regular in the quieter ink. For example - `Wind: 12 mph` on a marker's card, and `Best windows mostly: Sat, 8 AM to 4 PM` over the results table. A quiet key over a strong value reads as inverted, which is how the best-windows line read for a day. A number that stands out by its size and colour, like the score's badge or the legend's scale, isn't a key or a value and keeps its own look (record [0383](architectural-decision-records/0383-every-key-and-value-follows-one-rule.md)).

## Two themes

The app follows the device's light or dark setting until a reader presses the
theme button, which swaps the two (#843). The two are one set of names with two
sets of values, so no role is spelled twice.
Records: [0303](architectural-decision-records/0303-the-theme-follows-the-device-until-the-reader-picks.md), [0422](architectural-decision-records/0422-the-theme-button-swaps-light-and-dark.md)

**How it is built.** `frontend/src/index.css` registers each token in an
`@theme inline` block as `--color-<token>: var(--ui-<token>)`, which gives it a
Tailwind utility (`bg-panel`, `text-ink-soft`, `border-edge`) that compiles to
the variable rather than to a value. `:root` sets every `--ui-*` to the Tailwind
step the dark theme always painted, and `:root[data-theme="light"]` sets them to
the light palette. It has to be `inline`: a plain `@theme` entry pointing at
another variable resolves once on the root, and an override on the same root
would never reach it. Opacity modifiers still work (`bg-floating/95`), because
v4 compiles them to a `color-mix` over the variable. Three values are not
utilities and ride the same block as plain variables: the accent ring's glow
(`--ui-accent-glow`), a legend swatch's inline edge (`--ui-swatch-edge`, which
`SWATCH_EDGE` hands to a `style`), and `MUTED`'s fade (`--ui-muted`).

| Token | Dark | Light | Roles that paint it |
|---|---|---|---|
| `page` | slate-900 | `#f8f9ff` | `SURFACE_PAGE` |
| `panel` | slate-800 | `#eef2f9` | the panel, `SURFACE_SHEET`, `SURFACE_CARD`, the chart and table body |
| `raised` / `raised-hover` | slate-700 / slate-600 | `#e1e6ee` / `#d4dae3` | `MENU.active`, the results bar, the table head, `BUTTON_SECONDARY`, `CHIP.rest`, `ICON_FRAMED` |
| `highlight` | slate-600 at 50% | `#d4dae3` | a search result under the keyboard |
| `floating` | slate-800 | `#f8f9ff` | `SURFACE_FLOATING` at 95%, and `SURFACE_CHIP_CARD.key` opaque |
| `menu` | halfway from slate-800 to slate-700 | `#f8f9ff` | `SURFACE_CHIP_CARD.menu`: a step over the panel in dark, where on raised the soft ink would read under 4.5:1, and the floating fill in light, already over its panel (record [0406](architectural-decision-records/0406-a-menu-stands-a-step-lighter.md)) |
| `recessed` | slate-900 | `#ffffff` | `RECESSED_FILL` and every well that composes it |
| `rule` | slate-700 | `#c2c8d1` | `SURFACE_DIVIDER` |
| `frame` | slate-600 | `#9aa0a8` | a phone sheet's top rule, the results sheet's strip, a popup's inner rules (`--popup-rule`). No floating card wears it: 1.93:1 dark and 2.51:1 light on a card's own fill, under the 3:1 a boundary owes (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)) |
| `edge` / `edge-lifted` | slate-500 / slate-400 | `#72787f` / `#72787f` | `PANEL_EDGE`, `RECESSED_EDGE`, `SEGMENT_DIVIDER`, `SURFACE_CHIP_CARD`, `SURFACE_FLOATING`, `SURFACE_CARD`, the chips, the map's buttons, `POPUP_FACE`, the scroll thumb; the marker popup's scroll thumb |
| `ink-strong` / `ink` | white / slate-200 | `#181c21` / `#181c21` | headings and the primary text |
| `ink-mid` | slate-300 | `#2d3238` | `LINK`, `TEXT.micro`, `CAPTION_LIFTED` |
| `ink-soft` | slate-400 | `#42474e` | captions, `SEGMENT_IDLE`, placeholders |
| `ink-faint` / `ink-ghost` | slate-500 / slate-600 | `#6c727a` / `#a0a6ae` | `ICON_ACTION` at rest; `DAY.unservable` |
| `accent` / `accent-hover` | sky-650 / sky-600 | sky-650 / `#00639b` | `ACCENT.fill`, `BUTTON_PRIMARY`, `BADGE_STEP` |
| `accent-ink` / `accent-ink-hover` | sky-400 / sky-300 | `#00639b` / `#004a75` | `LINK_ACTION`, `ACCENT.text`, `FOCUS_RING` |
| `mark` | sky-500 | sky-650 | `ACCENT.input`, `ACCENT.mark` |
| `range` / `range-hover` | sky-950 / sky-900 | `#cfe5ff` / `#bcdafc` | `DAY.range` |
| `on-fill` | white | `#ffffff` | the label on any accent fill |
| `ok`, `warn`, `danger`, `info` | green-400, amber-300, red-400, sky-300 | `#1d6b33`, `#973c00`, `#93000a`, `#0b4a73` | `STATUS`, `MESSAGE_MARK` |
| `danger-fill` / `danger-fill-hover` | `#b91c1c` / `#991b1b` | `#b91c1c` / `#93000a` | `CARD_ACTION.remove` |
| `lift`, `thumb`, `scrim` | white, white, black | `#181c21`, `#181c21`, black | a hovered row's tint, a range thumb, the dim under a modal |

The light values are the maintainer's palette from #706, the Material light
preset; the ones it left to derive (the middle and faint inks, `frame` halfway
between `rule` and `edge`, the range hover, the shade, the thumb) are measured
below. `SWATCH_CHIP` keeps `text-slate-900` in both themes on purpose: its
letter stands on the smoke key's own chip colour, which does not change.

**The button.** `ThemeButton` is the framed button (`ICON_FRAMED.button`: 22px,
32px under a finger, a 16px glyph), at the end of the panel's footer at either
width, after the four links (records
[0402](architectural-decision-records/0402-the-theme-menu-stands-in-the-footer.md) and [0423](architectural-decision-records/0423-the-theme-button-ends-the-footer-at-both-widths.md)). At a desk it stands under the sections' fold marks. It wears the glyph of the theme on
screen, a sun in light and a moon in dark, and a press swaps the two (record [0422](architectural-decision-records/0422-the-theme-button-swaps-light-and-dark.md)).
`useTheme` writes `data-theme` on the root, and the press to
`bluebird_forecast_theme` in localStorage (`viewPrefs.ts`): `light` or `dark` by
name, and nothing when the press lands on the device's own theme. While nothing
is stored the app follows `matchMedia('(prefers-color-scheme: light)')`,
so the open app repaints when the device does; CSS reads the attribute alone.
The theme is not in the URL: a link carries a session, not a browser's habit.
A page would paint dark for a frame before React read the key, so
`frontend/public/theme.js` (386 bytes, a classic script on the same origin,
which the CSP's `script-src 'self'` allows) sets the attribute from the head of
every HTML entry before the stylesheet, from the stored theme or, with none,
the device's; `theme.test.ts` holds its key to `THEME_KEY`, its query to
`LIGHT_QUERY` and its place in the four files. A switch lands in one frame:
`useTheme` holds every CSS transition off while the new tokens resolve
(`.theme-switching` in `index.css`), so no hover fade starts on every row at
once (record [0211](architectural-decision-records/0211-theme-switch-renders-nothing.md)).

**Ranked cells.** In dark a ranked cell is the band's colour as its text over
the same colour at 20%, exactly as before. In light that text fails, so the
tint stays and the text is the same hue's Tailwind 800 step, interpolated
between bands the way the tint is (`ink` on each `ColorScale` in `colors.ts`,
read by `cellInks`). `cellStyle` hands a cell both inks at once as
`light-dark()`, so the root's colour scheme picks one and a switch re-renders
no row (record [0211](architectural-decision-records/0211-theme-switch-renders-nothing.md)). The 700 steps measured 3.8 to 5.0:1,
which is why it is the 800s. `colors.test.ts` pins every band's ink on the light
panel over its tint: the verdict ramp 5.42 to 6.27:1, temperature 5.44 to
7.26:1, the freezing level 5.83 to 8.06:1, and the cloud deck and snowfall as
the reverses of the two they mirror.

**The chart.** `chartColors.ts` draws the lines in ColorBrewer Set1, twenty
shades a theme: Brewer's nine, a lighter shade of each, and a darker shade of
the first two, the set the maintainer chose in the Chart Palette Lab. Dark is
that set as the lab drew it. Light makes the darker shades first and lowers the
eight that fall under 3:1 on the panel, hue and chroma kept, until they clear
it. Nothing in a line's colour wears an edge: not the lines, the dots, the
readout's swatches, the legend's dots or a ticked chart box. The twenty repeat
past the twentieth line, and `LINE_DRAW` holds every line at full strength at
any count, 1.5px up to `CROWDED_PAST`'s thirty and 1px past it, so a crowd
reads as a weave rather than a wall (record
[0228](architectural-decision-records/0228-chart-lines-set1-twenty.md)). The allocator stores an
index rather than a colour, so a switch recolours every line, swatch and table
checkbox without reallocating which destination has which slot. Every colour
reaches the chart as `light-dark()` (`lineColor` and `CHROME`), so a switch
repaints it without re-rendering it (record
[0211](architectural-decision-records/0211-theme-switch-renders-nothing.md)). The chrome
follows the tokens: axis `ink-soft`, grid `rule`, surface `panel` and playhead
`accent-ink`.

**What does not change.** The map's ground does not follow the theme: it is
Liberty's light terrain unless the Satellite row puts imagery under it, which is
dark. The basemap, the markers, the ring, the labels and their halo, and every
overlay's fill and edge keep their values in `mapStyles.ts` and the overlay
modules, and the markers, their labels and the scale bar are built to read on
either ground: a marker wears a dark ring outside its white stroke, and the
scale's ends are a dark line and a light one (#799). Record:
[0243](architectural-decision-records/0243-map-reads-on-a-dark-ground.md) The
map's control buttons and its credit box are the app's chrome and
follow the theme like any floating box, which is why in light their glyphs keep
MapLibre's own dark drawing where `map.css` inverts them in dark, and the credit
line reads in `ink-mid`. Under the pointer a glyph fades to the accent over
150ms, as 3D's word and every label do, the same drawing at the same size in a
new colour: `map.css` lays the library's paths over the drawing as a mask in the
accent ink and fades it in, and the compass's north triangle alone turns from
red through violet to the accent, by its colour rather than a fade, because the
compass turns with the map and a turned layer shimmers as it fades (records
[0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md) and
[0252](architectural-decision-records/0252-every-trigger-is-one-component.md)).

**The popups follow the theme** (#740), **and are the panel's own surface** (#786). Every colour a card wears is a
`--popup-*` value that `map.css` declares once, each the app's `--ui-*` token
for the part it is, and `popupChrome.ts` names them for the card's components as
`var(--popup-label)` and the rest. The card is the panel: its surface `panel`,
its header band, section headings and grid columns halfway between `panel`
and `raised`, its ranked cell `raised`, its inks the panel's, its warning
the table's `warn`, its link-out glyph the
label grey, taking `accent-ink` on hover. The light
theme redefines the tokens, so the light card is the light panel, and its
`map.css` block says the colour scheme and one value more. The light band
halfway to `raised` read 1.06:1 on the light panel and all but vanished, so
the light card's band sits halfway between `raised` and `raised-hover`,
which reads the dark band's 1.18:1, and its ranked cell is `raised-hover`, a
step past it as in dark. A section's
heading stands on the band, edge to edge: the layer's word and its colon
semibold, the name regular, both in the ink, `Area closure: Probe Fire Closure`.
Its rows set the key semibold in the ink and the value regular in the label
grey, in tabular figures, and a gap of the card's surface parts one section from the next
(record [0266](architectural-decision-records/0266-every-card-is-a-stack-of-foldable-layer-sections.md)). The forecast
grid splits the same way: its heads semibold in the ink, its values regular
in the label grey, in tabular figures, but for the ranked family, which wears its scale's
inks, and a ranked number with no scale colour, which keeps the ink on its
cell, where the grey reads 3.94:1 in dark. A link in a
card is in the colour of the text around it, the way the results table's are:
a grid number in its cell's colour, the coordinates in the facts line's grey. It
underlines on hover and keyboard focus at a desk, and on a touch screen it
wears a thin underline at rest in the label grey (`[data-popup-link]` in
`map.css`), as the table's links do (`LINK_QUIET`, record [0212](architectural-decision-records/0212-links-underline-on-hover-and-touch.md)).
A bare popup's one action, ✕ Remove point, is `BUTTON_ACCENT` itself, worn as
its class list: a popup is in the same document as the panel, and Tailwind
emits a class for any name in the source. A card's one action, **Add** or
**Remove**, stands in its title row left of the × and wears `CARD_ACTION`,
the same label, type, corners, hover and ring at the ×'s height, one
width for both words, with a 1px edge in the accent ink so it reads off the
dark header band. Its name for a screen reader is the whole phrase, Add to
analysis or Remove from analysis (record [0266](architectural-decision-records/0266-every-card-is-a-stack-of-foldable-layer-sections.md)).
`styles.test.ts` fails a `--popup-*` value that is not a token and measures
every pair in both themes; `popupParity.spec.ts` reads the rendered card and
button against the panel's in a browser. Record: [0163](architectural-decision-records/0163-popups-follow-the-theme.md) Record: [0215](architectural-decision-records/0215-popup-is-the-panel.md)

## What is enforced

| What | Where | How |
|---|---|---|
| Every text role is unique, and no recipe sets two competing colours | `styles.test.ts` | Uniqueness over `TEXT` and `PROSE`; a resting-colour count over every exported role |
| No component invents a size | `eslint.config.js` | Ban a ramp step or an arbitrary size in a string or template in component sources |
| No component names a hue | `eslint.config.js` | Pattern match on non-slate color utilities, built from alternation so an unlisted one still fails, and on the theme's hue tokens (`accent`, `warn`, `danger-tint` and the rest), which are the same hues in another spelling (#706). Component sources are `App.tsx`, `components/` and `map/`, and the self-test lints one hue at a path in each of the last two to prove the glob reaches them |
| No component sizes a tap target | `eslint.config.js` | Ban `touch:` utilities in component sources |
| No component sizes radio/checkbox | `eslint.config.js` | Covered by the hue ban, which reaches `accent-*` |
| No component re-widths a segment | `checks/styles.js` | `style-call-site-classes`: a `w-*` in the template that composes `SEGMENT` |
| No component sets the panel's text ink | `eslint.config.js` | The ink tokens below `ink-strong` are the surface system's, already covered by `TEXT`, `SURFACE_*` and `FIELD` |
| No component spells a slate, white or black step | `eslint.config.js` | Each paints the dark value in both themes, so it is the one spelling that cannot follow the switch; take the role, or the token it reads (#706) |
| No component restates a shared recipe | `eslint.config.js` | Ban the three class lists a role already composes |
| The panel sizes by pointer, not by viewport | `eslint.config.js` | Ban a breakpoint variant on padding, gap or height in `ControlPanel.tsx` and the section files it renders (`PANEL_FILES`) |
| A panel heading takes a role | `eslint.config.js` | Ban a quoted class list on an `h1`-`h3` in the same files |
| The map's edges are one inset | `checks/styles.js`, `styles.test.ts` | `style-map-chrome` bans a top or left inset at the map's chrome in `App.tsx` and the four map components (`MapLegend`, `LayersPopover`, `MapRows`, `AnalysisOverlay`); the test does the same for `map.css`, which ESLint does not read |
| No component dims a placeholder | `eslint.config.js` | Ban placeholder utilities below AA contrast |
| Every radio/checkbox uses the shared recipe | `styles.test.ts`, `checks/styles.js` | The test checks `CHOICE_INPUT` composition and counts one per `CHOICE_ROW` in each panel file, or `RankRadio` in the Metrics table; `style-call-site-classes` bans a size after `ACCENT.input` |
| Every focus-able control has focus ring | `styles.test.ts` | List per control type |
| Segmented controls are built one way | `styles.test.ts` | Check `SEGMENT` / `SEGMENT_IDLE` / `SEGMENT_ITEM` composition |
| One trigger: every control that opens a menu has the same states | `styles.test.ts`, `Menu.test.tsx`, `checks/styles.js` | Every `MENU_TRIGGER` shape's state variants are exactly `TRIGGER_STATE`'s and none has a `focus:` state; every chevron takes its trigger's ink; a button with `aria-expanded` outside `MenuButton` fails (`style-menu-trigger`; a card section's heading in `PanelSection.tsx` is the one exemption, a disclosure that opens no menu, record 0363), and so does a colour, a state or a state role handed to a `MenuButton` or `MenuSelect` or set inside one (`style-trigger-no-look`); a native `<select>` fails anywhere (`style-one-menu`); the Analyze split's count half lights as a trigger while open, its mark turning the fill's label colour (records [0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md), [0252](architectural-decision-records/0252-every-trigger-is-one-component.md)) |
| One hover: a control's label or glyph takes the accent, and no edge lights | `checks/styles.js`, `styles.test.ts` | `style-hover-no-edge` bans a `hover:` border, outline or ring in any class string, and `style-hover-accent-only` a `hover:text-` in any colour but the accent ink; the test holds `map.css` to it (only a colour or a glyph's mask changes under the pointer, 3D's solid fill aside), every map glyph under the pointer to its own drawing in the accent, and the compass's to its drawing at rest with the north triangle alone refilled in each theme's accent ink (record [0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md)) |
| Metric names are centralized | `eslint.config.js` | Ban the six abbreviations in strings and templates across twelve consumer files |
| Precipitation precision is centralized | `metrics.test.ts` | Ban a `toFixed` on a precipitation value in the same twelve files, read as text; `formatPrecipTotal` / `formatPrecipRate` decide |
| Tooltips match the approved list, count for count | `styles.test.ts` | `title=` occurrences per component file |
| No separator glyph | `checks/data.js` | `no-separator-glyph` fails a `·` or a spaced `\|` in any string the app draws; `basemapCredit.ts` writes MapLibre's bar between sources, which `map.css` draws at no size, and `fireProximity.ts` and the preview banner are exempt (record [0368](architectural-decision-records/0368-analyze-wears-the-accent-and-no-glyph-separates-words.md)) |
| An icon button names its role | `checks/styles.js` | `icon-button-role` fails a button around a close, plus or chevron glyph whose opening tag names neither `ICON_FRAMED` nor `ICON_DISMISS` (record [0369](architectural-decision-records/0369-two-icon-button-roles.md)) |
| One home for the safe area | `checks/styles.js`, `styles.test.ts` | `safe-area-one-home` fails an `env(safe-area-inset-*)` outside `index.css`, which reads each inset once (record [0371](architectural-decision-records/0371-the-safe-area-through-one-property.md)) |
| No unsafe error message patterns | `checks/data.js` | `open-meteo-copy` bans `failed: ${...}` and the retired phrases; `open-meteo-throw-tail` holds every thrown Open-Meteo message to the standing tail |
| Every full page stands on one ground | `checks/styles.js` | No component or `App.tsx` spells the bare page fill, and `App.tsx`, `PageShell.tsx` and `ErrorBoundary.tsx` each wear `SURFACE_PAGE` |
| Every radius is on the scale | `styles.test.ts` | Any `rounded*` in a component source must be a `RADIUS` value |
| A popup's heading and × are built once | `checks/styles.js` | `style-popup-shell` bans a `POPUP_CARD` role outside `components/PopupCard.tsx`, so the head band, the name and the × are the shell's. It cannot see a heading built from other roles, which review still has to catch |
| Every message is in the one list the Analyze button opens | `checks/styles.js` | Only `MessageList` builds a row (`MessageRow`) and only it and `AnalyzeSplit` wear a `MESSAGE_MARK`, and the list stands on the one menu (`style-message-list`, `style-notice-once`); the one live region is `MessageRegion` inside the split (`style-live-region`, `style-panel-no-status`); the split renders the region once and the list at both widths, and a blocker greys the run half with `aria-disabled` rather than `disabled` (`style-analyze-split`); the polygon block is the one bare `STATUS` use outside the list, pinned by count: two in `DestinationsSection.tsx` and the point count's four in `DrawReadout.tsx` (`style-draw-counter`, `style-draw-readout`), which the panel and the phone's draw bar both render; the coordinates box's gutter flags a dropped line through `COORD_BOX.flagged`, once, with no bare `STATUS`, box or live region in `CoordinateBox.tsx` (`style-coord-gutter`) |
| A disabled control's reason has a hidden twin | `checks/accessibility.js` | Every `aria-describedby` in `LayersPopover.tsx`, `ResultsTableHeader.tsx`, `ResultsTableRow.tsx`, `ForecastCalendar.tsx`, `MapLegend.tsx` and `ColumnsPicker.tsx` matches a `SR_ONLY` element |
| A metric cell link is named by its value | `checks/accessibility.js` | `new-tab-anchors-named` fails an `aria-label` on the anchor built from `windyCellUrl`, and requires its `aria-describedby` and the Windy sentence |
| The Layers rows stand in three groups | `styles.test.ts` | The headings read Base map, Hazards and Forecast, the thirteen row labels stand in the order the maintainer chose, one Shift order runs across the groups, and `MENU.heading` is the caption step in semibold at its measured ratios |
| The legend is one box, in the Layers menu's order | `styles.test.ts` | One `SURFACE_CHIP_CARD.key` in the block, every section built by `legendSection`, and the sections written in the menu's order with the metric key first and no sort |
| A tick on a strip clears AA | `styles.test.ts` | `RAMP_INK` pins three measurements: white and slate-900 straight onto the ramps, which both fail, and slate-200 on the scrim, which is the one that passes |
| The chip cards hang one way, the legend at its width and the Layers menu at its content's | `styles.test.ts`, `checks/styles.js` | `MAP_CHIP_MENU` and `CHIP_CARD_W.key` worn once by the legend card, `MAP_CHIP_MENU` and `CHIP_CARD_W.menu` once by the Layers menu; `style-map-chrome` fails a width, offset or chip height spelled beside the roles |
| The map's rows and a phone's sheets are built from one sum, and every target is 32 on a finger, 44 around the chips | `styles.test.ts` | `MAP_ROWS`' 82px at a desk and 98px on a phone and every anchor under it, the chips', pill's and locate button's hit areas, `ANALYZE_SPLIT`'s 40px on a phone and 32px at a desk, its reserved width, `BOTTOM_SHEET`'s 32px rows, the chips at the control size, `SAFE_AREA` under every sheet, `CONTROLS_SHEET` and the sticky Name column |
| The control column is derived, not chosen | `styles.test.ts` | `CONTROL_W` equals two `METRIC_BOX_W` plus the grid gap; the picker, chart-select, metric-label and segment-half budgets are summed from measured words |
| No bottom offset is spelled in a component | `checks/app.js` | Ban `bottom-*` in `App.tsx`, `MapLegend.tsx` and `TimelineTransport.tsx`, and `justify-end` / auto margins on the legend card |
| The accent ratios are pinned | `styles.test.ts` | 4.56, 3.20, 3.04, 3.91 and the 4.02 hover are literals a change must re-measure, and in light 4.56, 4.06, 3.54, 3.17, 4.56 and the 6.45 hover |
| Every light value is measured where it lands | `styles.test.ts`, `colors.test.ts`, `chartColors.test.ts` | The test parses both token blocks out of `index.css`, reads each dark token back to the slate or sky step it always was, and pins the light theme's ratios role by role (see The light theme below); the cell inks and chart lines per theme |
| Only `useTheme` asks the device | `checks/styles.js`, `styles.test.ts` | `style-no-os-theme` bans a `dark:` variant and `prefers-color-scheme` in any string or template under `src/`, tests and `hooks/useTheme.ts` aside, because either paints by the device under a menu that may say the opposite; `useTheme` answers the device by writing `data-theme`, which every colour reads; the test holds `index.css` and `map.css` to the same, since ESLint does not read CSS (#706, #843) |
| The right theme paints before React does | `theme.test.ts` | `public/theme.js` reads `THEME_KEY`, asks `LIGHT_QUERY` only with no choice stored, stays under 400 bytes, and is in the head of all four HTML entries before the module script, with no inline script anywhere |
| No component draws its own glyph | `checks/styles.js` | Ban a literal SVG opening tag everywhere under `components/` and `map/` and in `App.tsx`, except `icons.tsx` |
| One component draws every card | `checks/styles.js`, `checks/map.js` | `style-one-card` bans a card's head, foot and section heading roles (`CARD`, `CARD_SECTION`) everywhere but `Card.tsx`; `style-one-card-worn` holds `ControlPanel.tsx` and `MapCard.tsx` to one `Card` each; `map-popups-owned` bans `setHTML` and an `innerHTML` write in the map's modules, so a card is React or it is not there |
| No call site sizes an icon | `checks/styles.js`, `styles.test.ts` | `style-call-site-classes` bans a height or width utility on any `<Icon…>` element; the test pins the four `ICON` steps by measured pixels, and the key set too |
| Every glyph is hidden from assistive technology | `checks/accessibility.js` | Every SVG in `icons.tsx` carries `aria-hidden` |
| No component positions its own menu | `checks/styles.js` | `style-own-menu` bans a fixed-position style object and the menu card everywhere under `components/` and `map/` and in `App.tsx`, except `Menu.tsx`; `style-menu-shell` holds `Menu.tsx` to the card, the portal, the trigger role and the one chevron |
| One place decides where a panel goes | `checks/styles.js` | `popoverBox` has exactly one caller, the `usePopover` hook |
| A menu row's sentence is one italic in every menu | `styles.test.ts`, `checks/styles.js` | The test holds `MODEL_ROW.description` and `MENU_BROWSE.description` to `MENU.description`, 11px italic in the soft ink, with no weight of their own; `style-menu-description` fails `Menu.tsx` or `ModelPicker.tsx` when it sets a sentence in `TEXT.helper` itself or drops its row role's `description` |
| Every desk menu is the one menu | `checks/styles.js`, `styles.test.ts` | `style-one-menu` fails a `placement` handed to `usePopover`, a `role="listbox"` outside the card `Menu.tsx` draws (`SearchBox.tsx` aside), and a native `<select>` outside a phone's branch; `style-no-unfurl` fails the old join's roles, its attribute and its placements anywhere the app ships; `style-menu-trigger` fails a plain button with `aria-expanded` where a `MenuButton` belongs; `style-menu-field` and the chip and results bar checks require each trigger's shape; the test pins the 4px gap, the 10px inset, the three shapes, the chevrons and the motion |
| No component spells the third divider weight | `styles.test.ts` | Ban the slate-700 border utility, and since #706 the `rule` token's, everywhere under `components/` and `map/` and in `App.tsx`, and check every `SURFACE_DIVIDER` use carries a side |
| No component fades by a number of its own | `styles.test.ts` | Ban any `opacity-` utility everywhere under `components/` and `map/` and in `App.tsx`; `DISABLED`, `MUTED` and `DRAG.carried` are the three fades |
| Nothing pressed reads at the micro step | `checks/styles.js` | `style-micro-not-pressed` bans `TEXT.micro` in the class of any `button` or `a` in the app's sources; `styles.test.ts` holds `MICRO_SIZE` at 11px and `GLYPH_SIZE` to the two swatch roles |
| Every shadow is a step of one scale | `styles.test.ts` | Every surface role's shadow is an `ELEVATION` value, the sheet and the banner wear `none`, and no component spells a `shadow-` utility |
| Every exported role is rendered by something | `styles.test.ts` | Each `export const` in `styles.ts` appears in some non-test file's import list under `src/`, or in a `TEST_ONLY` list that carries its reason and is itself checked for a real importer |
| No call site names a colour value | `checks/styles.js` | `value-hex` bans a hex triplet, sextet or colour function (`rgb()`, `hsl()`, `oklch()` and the rest) in any string or template under `src/`, tests aside, outside the modules that own a colour (`styles.ts`, `colors.ts`, `chartColors.ts`, `resultFeatures.ts`, `map/mapStyles.ts`, `map/basemap.ts`, `map/terrain.ts`, the four overlay modules, `slopeAngle.ts`, `radar.ts`, `iconPaths.ts`, `logo.ts`). This is the hue ban's reach into the three channels a Tailwind class never touches: MapLibre paint, canvas drawing and Recharts props (#365) |
| The app's own layers read their paint from one module | `checks/styles.js` | `map-paint-named` bans a numeric literal under a `circle-`, `line-`, `fill-`, `text-` or `icon-` key in `map/*.ts` outside `mapStyles.ts`, `basemap.ts` and `terrain.ts`; the result and pending markers and the ring's handles spread one recipe each |

**NOT enforced:** custom spacing between components (only recessed surface and controls are architected), component-specific layouts, and the numbers inside an overlay's own paint (a fire outline's width, a smoke fill's opacity), which each overlay's pure module owns beside its popup and its legend swatch. These are decided per feature.

### The three channels the stylesheet never sees

Every rule in the table reads a Tailwind class or a React element, except the
last two, and a Tailwind class is not the only way pixels reach the screen.
Three channels bypass the stylesheet, and each has one module that owns its
values (#365):

| Channel | Owner | What it holds |
|---|---|---|
| MapLibre `paint` and `layout` | `map/mapStyles.ts` for the app's own objects (markers, labels, the ring and its handles, the camera's durations and padding); `map/basemap.ts` for the terrain-matched label and trail colours; `map/terrain.ts` for the shaded relief's shadow and light and the contours' ink and labels (#799), one value for both themes because the map stays light in both; each overlay's pure module (`utils/wildfires.ts`, `utils/smoke.ts`, `utils/avalanche.ts`, `utils/closures.ts`, `utils/snowDepth.ts`) for its fill, edge and legend swatch; `utils/slopeAngle.ts` for the slope angle's six bands and the half strength they paint at by default, read by the raster and the legend alike (#799); the row's opacity level moves the raster's opacity from there (record 0250) | Hex values named for the Tailwind step they match, because the GL renderer takes a string and not a class |
| Canvas 2D | `map/mapStyles.ts` (the wind arrow's two inks); `map/basemap.ts` (the POI glow); `utils/chart/chartColors.ts` for the chart's series lines, which `utils/chart/chartCanvas.ts` draws in the theme's half of each line's pair (record 0256) | The same |
| Recharts props | `utils/chart/chartColors.ts` | The axis, grid and playhead colours beside the line palette |

A card on the map is not one of them. It is React, drawn by the `Card` the
controls card wears (record [0476](architectural-decision-records/0476-one-react-card.md)),
so its type, spacing and corners are classes and the checks above read them.
Its colours are the one thing it sets in a `style`, by the names
`utils/popup/popupChrome.ts` gives them, each a `--popup-*` value that is an app
token in `map.css` (record 0215).

A colour in one of those channels, or on a map card, is measured against the
surface it actually lands on, which for a card is its own surface in each theme
rather than the panel; `popupChrome.ts` records each light measurement beside its
value, including the ones that sat under AA as shipped (`FINE_COLOR`,
`WARNING_COLOR`), which #365 named without recolouring. The warning became
the table's amber in #786 and the fine print the label's ink in #832, when
every card came to end on one and the browser suite's axe read it on the
ranked card at 3.07:1. A third, the overlays' sky-400 link, left with the
overlays' own shell in #738. A warning section, a fire, a hotspot or a
closure at the card's point, keeps the plain band for its heading and
draws that amber as a 3px edge down its left (`CARD_SECTION.warned`, record
[0483](architectural-decision-records/0483-every-destination-on-a-line-under-the-summary.md)),
as a Summary card's header wears one along its top. The amber laid over the
whole band, 15% in dark and 30% in light, read as a muddy olive beside the
Summary's cards.

### Two enforcers, split by what they know

`eslint.config.js` (in `frontend/tools/eslint/`, for the TypeScript-version
reason recorded there) carries the **syntactic** rules: the ones a pattern over
class names, string literals or the syntax tree can answer on its own. The
class bans live in the config itself; the per-file checks, which say what one
named file must or must not contain, live under `frontend/tools/eslint/checks/`
(`checks/styles.js` for the design system). `styles.test.ts` carries the
**measured** ones: a contrast ratio, a pixel sum, a width read off a role, a
count of approved tooltips, and any comparison between a source and a value the
role modules export. Nothing was dropped in either move (issues #379 and #408);
the rules read string literals, template chunks and nodes rather than a file's
bytes, so a class name written in a COMMENT is prose about the rule instead of
a violation of it, and a violation is underlined in the editor rather than
reported by `npm test`.

`npm run lint` in `frontend/` runs it, then runs the rules against
`frontend/tools/eslint/fixtures/`: one file per class ban, each of which must
report its own ban and no other, plus one file carrying `Precipitation`,
`Minimum` and `Maximum` that must report nothing; and, under
`fixtures/checks/`, one or more files per check that together must report every
message the check carries. A selector that matches nothing reports nothing,
which reads exactly like a clean tree; the self-test is what tells the two
apart. `docs/DEVELOPMENT.md` lists every check that is still a text test and
why. CI runs the same script in the `Frontend Typecheck & Tests` job.

## Measured numbers

### The accent fill custom shade

The accent fill answers four measured constraints at once and must pass WCAG AA on each. On a white-on-blue design, those constraints are tight.

- `--color-sky-650` is defined in `frontend/src/index.css` and used throughout as the custom token
- White on `sky-650` measures **4.56:1** against 4.5:1 WCAG 1.4.3 (text contrast)
- Against the slate-800 panel it reads **3.20:1** against 3:1 WCAG 1.4.11 (UI boundary)
- On `DAY.range` (sky-950 background) it measures **3.04:1** (the binding edge)
- On the segment track it measures **3.91:1**
- The hover state (`sky-600`, white label) is **4.02:1**, deliberate exception, documented below

**Why this shade?** No Tailwind scale step fits. The surviving window for both constraints is 0.0067 of relative luminance wide, and `sky-650` is the midpoint: sky-600 sits above it (white reads 4.02:1) and sky-700 below it (the fill drops to 2.37:1 on the range band, so the ends of a selected range sink into it). Two roads not taken: dark labels clear both constraints with far more room (rejected for brand reasons), and documenting 4.02:1 as a conformance exception was considered (rejected: 4.02 is below AA, and the resting state is the one a reader looks at, so the custom shade lifts it to 4.56 and leaves only the hover short). The hover at 4.02:1 is kept because with a white label every lightening costs contrast: a conformant hover would have to darken, making the app's primary action the only control that dims on pointer-over.

**Re-measure condition:** if `DAY.range` ever changes, re-derive this shade. The binding edge is `DAY.range` at 3.04:1, so the selected day must still be findable against the range band beside it.

### The Analyze fill

The Analyze button, in the panel and on a phone's map, wears the accent fill
under its white label, the same blue in both themes, as every other primary
button does (record
[0368](architectural-decision-records/0368-analyze-wears-the-accent-and-no-glyph-separates-words.md)).
Record 0360's warm fill, the alpenglow, and its three tokens are gone. The
measurements are the accent fill's, above.

### The light theme

The light accent is the dark theme's own sky-650, so the accent is one colour
in both themes. The theme first shipped `#00639b`, the Material primary, which
the maintainer found too dark on Analyze, the segments, the calendar's ends and
the checkboxes (PR #733). On the light grounds sky-650 has more room than it
has on the dark ones, and its hover darkens to `#00639b` rather than
lightening, which with a white label is the direction that gains contrast, so
no light accent state is under AA. The accent as text does not follow: sky-650
reads 4.06:1 on the light panel, under the 4.5 text owes, so links,
`ACCENT.text` and the focus ring keep `#00639b`. Measured 2026-10-15 in
`styles.test.ts`, against the token values it parses out of `index.css`:

| What | On | Light | Dark, for comparison |
|---|---|---|---|
| White label on the accent fill | the fill | **4.56:1** | 4.56 |
| The fill | the panel | **4.06:1** | 3.20 |
| The fill | `DAY.range` | **3.54:1** | 3.04 |
| The fill | the segment track | **4.56:1** | 3.91 |
| The fill | `DAY.range`'s hover | **3.17:1** | |
| White label on the hover | `#00639b` | **6.45:1** | 4.02 |

The 4.56 is taken on the hex the browser paints rather than on the oklch
value, in both themes, and it is every label on the fill: a button's, a lit map
chip's and its glyph, and the welcome dialog's step badge.

The rest of the theme, role by role, each pinned as a literal:

- **Text.** The lowest any text role reads on any surface it lands on is the
  soft ink on the raised fill, 7.47:1. The placeholder reads 9.36:1 on the
  well, the micro step 12.3, 10.31 and 11.51 on the floating, raised and panel
  fills, and the lifted caption 9.19 on a highlighted search result.
- **Icons and boundaries (3:1).** The faint ink, which an icon at rest wears,
  4.32, 3.87 and 4.85 on the panel, raised fill and well. The structural edge
  3.97 on the panel and 4.46 on the well, and 4.24 on the floating fill; the
  lifted edge 3.56 on the raised fill. The accent mark 4.06, 3.64 and 4.56 on
  the panel, raised fill and well, and the focus ring 5.14 to 6.45 on all four
  grounds. The adornment glyph 9.36.
- **Lines meant to be quiet.** The rule 1.50:1 on the panel (dark's is 1.41)
  and the outline 2.35, which is exactly halfway between the rule and the
  edge in RGB, the derivation the palette asked for.
- **Status inks.** Each on the panel: warn 6.31, error 8.33, info 8.35, and
  each mark at 3:1 or better on the count's and the menu's surfaces. The warning ink is amber-800 (`#973c00`) rather than the
  palette's `#6b4600`, a brown that did not read as a warning beside dark's
  amber (PR #733); it reads 5.66:1 or better on every surface a warning stands
  on, and its dismiss glyph 5.33 on the pill. `STATUS.ok` reads 5.84 on the panel, and the danger button's
  label 7.72 on its fill and 6.59 on the hover.
- **Fades.** `MUTED` at 65%: 5.07, 5.34 and 5.10 on the three places a muted
  label stands (60% left 4.31, 4.50 and 4.38).
- **Decoration.** `DAY.unservable` reads 2.45:1 on the well, as the dark
  theme's does under 3: a day nothing can be served for is not a control.
- **The legend strip's numbers** read 15.12 and 9.79 on the strip's lightest and darkest
  bands under the light scrim, where dark's read 6.48.
- **The slider thumb** is the ink rather than white, because a white thumb
  would vanish on the white well; it reads 3.75:1 on the mark beside the
  dark white thumb's 2.71 on its own.
- **The scroll shade** is the ink at 12%, 1.27:1 off the light panel, where
  dark's slate-950 at 70% stands 1.29:1 off its own.
- **Chart lines** read 3.01 to 7.21:1 on the light panel, every one of the
  twenty at or over 3:1, and 2.13 to 13.48 on slate-800, where four stand
  under 3:1 (the two darkest shades, purple and brown), which the maintainer
  accepted with Tableau's lead (#801). The axis reads 8.34 in light and 5.56
  in dark.

**Re-measure condition:** every one of these numbers is a literal in
`styles.test.ts`, `colors.test.ts` or `chartColors.test.ts`, so changing a
light token fails the suite until the number is taken again.
Record: [0158](architectural-decision-records/0158-light-theme-behind-semantic-tokens.md)

### The type floor

`MICRO_SIZE` is 11px, and that is the floor for text a reader reads (#687). It
was 10px, which read as a smudge on the calendar's weekday row and under the
player, and the audit found 10px at nine places with no rule about where it
could go. 12px (`TEXT.control`) is the floor for anything pressed, so no button
or link wears the micro step; the linter's `style-micro-not-pressed` check is
what enforces it. The Restore buttons in the Removed list were the one press at
10px and read at `CONTROL_SIZE` now. A credit is the one link that keeps the
step, because a credit is the step's own job: MapLibre's attribution on the
map, which carries the Open-Meteo credit since #687.

One size stays under the floor, `GLYPH_SIZE` at 10px, private to `styles.ts`: a
glyph inside a box whose size something else decides, the legend strip's
numerals in their scrim band, the smoke key's letters in their chips, which
grew to 16px squares to take them, and the danger scale's numbers in their
14px cells. None is prose, and each is measured against its box. The map's scale bar is at the floor: its label sits in a
bar whose width the distance decides, so the bar draws up to 120px rather
than the library's 100 (110 until Inter, record 0304), and `1000 km` at 11px fits its narrowest bar (record
[0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)).

Re-measured at 11px, 2026-10-13 against the built image: the calendar's weekday
row, the player's marks, the model picker's reach column (no option overflows),
and the chart's ticks, which take the step as `CHART_TICK_PX` and still fit the
44px `Y_AXIS_WIDTH`. `PROSE.title` moved to `TEXT.appTitle`'s 18px at the same
time, so a dialog heading and the panel's name are one size.
Record: [0131](architectural-decision-records/0131-type-scale-floor-and-elevation-scale.md)

A phone reads a step larger. Under 1024px `index.css` raises the ramp's
tokens, so 12px text reads 14px, the micro step 12px and 14px text 16px, the
map's words since record 0447. Every role follows, and no call site spells a
phone size, which is why `MICRO_SIZE` is the `--text-micro` token's class
rather than an arbitrary 11px. Controls grow with the words beside them: a
field, a segment, a calendar's days and a list's rows read 14px like the labels
they stand by. `TYPE_DESK` keeps a desk's sizes where a phone should not grow:
the map's rows, a phone sheet's title row, the results sheet and the marker
card. `TYPE_READ` hands the reading sizes back inside it, to a sheet head's
Done, which stands beside the tabs at their 14px. The map's credits and scale keep
11px through `MAP_EDGE.publish`. `styles.test.ts` holds the stylesheet's numbers
and the two roles to one set.
Record: [0459](architectural-decision-records/0459-a-phone-reads-a-step-larger.md)

### The elevation scale

Every shadow is one of three steps of `ELEVATION` (#687). The audit found five
shadow sizes on eight surfaces with nothing deciding which got which.

| Step | Utility | What wears it |
|---|---|---|
| `none` | `shadow-none` | What stands on an edge rather than floating: the phone's results sheet, the preview banner, the sliders' thumbs |
| `raised` | `shadow-lg` | What rests on the map and is read past: the search pill, the chips, the legend card, the player, the chart tooltip, the phone's draw bar |
| `overlay` | `shadow-overlay`, a theme token: a 40px blur at 60% black over a 12px one at 35% in dark, the same in slate at 28% and 12% in light (record [0408](architectural-decision-records/0408-overlays-cast-a-shadow-that-shows-on-either-ground.md)) | What opens above other chrome and is closed again: every menu (`SURFACE_CHIP_CARD.menu`), every card over a scrim (`SURFACE_CARD`), and a column being carried (`DRAG.ghost`) |

`2xl` rather than `xl` for the top step, measured on the search list: its
single 0.25-alpha blur is the one of the two that still reads over the dark
results sheet. The tutorial's spotlight is not on the scale, because it points at
something rather than lifts it.
Record: [0131](architectural-decision-records/0131-type-scale-floor-and-elevation-scale.md)

### The two weights of rule

Measured against the slate-800 panel and card, which is what both of them are
drawn on except the calendar's ground in its popover:

| Role | Colour | Contrast | Who places it |
|---|---|---|---|
| `PANEL_EDGE` | slate-500 | 3.07:1 | The call site |
| `SURFACE_DIVIDER` | slate-700 | 1.41:1 | The call site |

Only the first is meant to be seen as a boundary, and it is the one step that
clears the 3:1 a UI boundary owes. It closes the panel on three sides: under the
header, over the footer, and since #697 down the panel's right edge, where it
meets the map and the docked results. Since #795 the docked results bar wears it
along its top, where the results meet the map, so the map's column is edged the
same way on both sides, which the light theme's pale bar needs, and no rule at
its foot, where the grip under it draws one (record 0220). That edge was `SURFACE_DIVIDER` at 1.41:1,
which left the panel and the slate-800 results one L-shaped block; `PANEL_EDGE`
is 3.07:1 there and 3.74:1 on slate-900. An 8px slate-900 gutter was mocked
beside it and declined (record 0128).

`SURFACE_DIVIDER` is the quiet line a surface places itself, between two blocks
of one card. It was the literal `border-slate-700` at eleven call sites in
eight files before #390 named it.

There were three until record
[0360](architectural-decision-records/0360-inter-in-every-channel-and-the-visual-pass.md).
The panel's stack drew a rule between its sections, in `SURFACE_DIVIDER`'s
colour with 16px either side, and the results table drew one above every row
at half that colour's weight. Both went together: the panel's sections were
parted by 28px of room under a 16px heading, and a table row by its own 32px. Three ruled bands down a 360px panel read as
a form, and a rule drawn twenty times down a table read as a grid.

A desk's controls card parts its sections the way a marker card does: each
heading is a 36px band of the `heading-band` token from the card's edge to its
edge, with 8px of the card between one band and the next, because there a
section collapses to its heading row and three such rows with nothing between
them read as one block. The heading band is the plain `band` in dark and a step
darker in light, where the plain band read 1.06:1 on the panel and all but
vanished; the marker card's own band is the same token. A phone's Controls
sheet shows one section at a time, named by its tab. Records:
[0427](architectural-decision-records/0427-a-phones-controls-are-three-tabs.md),
[0363](architectural-decision-records/0363-the-controls-stand-as-a-card-over-a-desks-map.md),
[0411](architectural-decision-records/0411-the-cards-section-headings-wear-the-marker-cards.md),
[0420](architectural-decision-records/0420-a-cards-section-heading-says-it-presses.md)

### Copy length budget

The panel is 360px on desktop (100vw − 2rem capped at 360 on phones).

- Messages in the list: ~47 characters per line (a row's words column, about 278px)
- Assumption: English; other languages will be tighter

**Binding condition:** a 360px phone with English copy. If copy reaches ~47 chars without wrapping, it fits one line. Nothing pins the ~47 in a test.

**No indent:** the messages in the list the Analyze split opens are rows
separated by a 1px rule, never a bulleted list. Each row's mark (14px) and
its × (12px, with its 24px press drawn around it and taking no room) stand
in the row beside the words, with 8px between each. On a desk's 340px card
that leaves the words about 278px by the roles' own sums: the card's 4px
inset and the row's 6px each side, the mark, the ×, and the two gaps.

**The × costs the row no height:** its press is drawn by the dismiss role's
invisible square (`PRESS_24`, 32 under a finger), which overhangs the row,
so a row with an × stands as tall as a blocker's row without one (the
maintainer, 2026-10-21 on PR #789).

**Line allowance:** messages in the panel body hold to one line. The list
the Analyze split opens (blockers, commit cues, refusals, provider
errors, and the warnings that qualify a report) may run to two lines,
because that is where the app explains why it will not or could not act
and a truncated reason is worse than a second line.

### Results bar fold point

The results bar is one line when its container is 896px or wider, and two lines below that: the title row (ranking summary, window, collapse chevron) and the actions row (mode switch, Columns, Models, Removed, Download CSV). The actions row is two groups (#687, the maintainer on #709): the mode switch, and the buttons right-justified against the bar's right edge, at least 16px apart on the folded line (`gap-x-4`, which the 38px a 360px phone leaves between the two glyph groups can hold, each button being 36px wide there) and 24px on one line (`gap-x-6`). The bar's words show only where both groups fit on one line labelled, `BAR_LABEL`'s 686px of content, measured 2026-12-18: the labelled switch is 267.2px with Summary in it (#956), the labelled group with `Removed (1)` 387.4px, the gap 16px, and two more digits of a Removed count 15.1px. A desk's bar is the window's width since #825, the controls being a card over the map (record 0363): at 1024 wide it has 1000px and keeps its words, chevrons included. At a desk the three menu buttons carry them, the labelled group is 447.4px (measured 2026-12-18), and a three-digit Removed count fits the line, where it wrapped the group in the 640px the bar had beside the docked panel; every phone from 360 to 430 wide shows the switch and the glyphs on one line, Removed or not, and the sheet's header is 87px in every one of those states, its title row standing as tall as the 32px collapse chevron in it (`ICON_FRAMED.onBand`, record [0443](architectural-decision-records/0443-a-phones-results-fit-more.md)), which is `SHEET_HEADER_PX` in `frontend/src/utils/results/resultsSheet.ts`. Re-measure both together. At 1440x900 the bar is 35px, one line, the same as before the buttons; beside the docked panel at 1024x768 it was 59px, two lines, and at that width it is now the one line too, being past the 896px fold.

The four actions are one `ACTION_GROUP` of `ACTION_ITEM` buttons, the mode switch's sibling in look and height, each a glyph and a word (#687). They were underlined links, so the one bar carried four control styles; the linter's `style-results-bar` check now requires the four items, the one group and `BAR_LABEL` on all eight words, and fails a link anywhere in the bar. The Open-Meteo credit that stood at the end of the row is in the map's credits, beside MapLibre's and the basemap's, where a credit reads as one rather than as a fifth action, and where it stands in every results mode. Record: [0133](architectural-decision-records/0133-results-bar-buttons-and-footnote-credit.md)

The mode switch wears `BAR_GROUP`, not `SEGMENT`: the panel's segment role bakes in the sidebar's column, which three icon-plus-label halves cannot fit. That mismatch is how the switch once shipped clipped by its own `overflow-hidden`.

### Map chrome

The map carries two rows across its top at both widths, and one line of the
(i), the scale and the map's own buttons at its foot
(`MAP_ROWS`, `MAP_PILL`, `MAP_ROUND_BUTTON`, `MAP_CHIP`, `ANALYZE_SPLIT` in `styles.ts`).
The rows are four numbers, the map's 12px inset, the first row, 6px
between and the chip row. Each row is 32px at a desk and 40px on a phone, so
they end 82px down a desk's map and 98px down a phone's. The 6px is the one
gap the map's buttons keep, between the chips and under every button too, and
under a finger each row's press reaches 3px past it, half the gap, so the two
rows' presses meet (record [0455](architectural-decision-records/0455-the-draw-bar-on-the-map-at-both-widths.md)); the draw bar, the
bottom sheet's card and the results sheet's highest stop are all
built from the phone's sum, and
`styles.test.ts` holds each to it. The controls button is the pill's left end
at both widths, the window and the model in it, and folds to its ☰ while the
search has the keyboard (record [0433](architectural-decision-records/0433-a-phones-map-buttons-stand-over-analyze.md)).
While it is lit, the whole pill is edged in its fill (record [0426](architectural-decision-records/0426-a-two-part-button-wears-one-edge.md)).
The chips are 12px type at a desk and 14px on a phone,
the search pill's size (record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md)).
The controls button keeps one width whatever window and model it names, 230px at
a desk (record [0497](architectural-decision-records/0497-a-desks-controls-button-is-230px-and-its-bar-414px.md)) and up to 228px on a phone, and Legend and Layers are half of it each less
their 6px gap, so the two rows share an edge. Analyze and its count take the
rest of the pill's width, so the chip row ends where the pill does (record
[0452](architectural-decision-records/0452-the-controls-button-keeps-one-width.md)). A phone's step over a desk's is `PHONE_CHROME`, variants beside
each role's desk size, and `SEARCH_TYPE` takes the search's results up with
the field, a name to 14px and the line under it to 12px (record
[0447](architectural-decision-records/0447-a-phones-map-buttons-are-40px.md)).

At a desk the pill stands alone on the first row, 414px wide, the controls
card's width, and the rest of the map's top is the map's. A phone's pill runs
the width of the map. The map's buttons stand in its bottom-right corner instead, as
Google Maps stands its own (`MAP_CORNER`): the compass, 3D, the locate button
and the zoom pair, 12px in, 6px apart and 12px up, the inset every side of the map keeps. The column yields the gaps
between its buttons to the map. The credits' (i) stands at the map's
other corner with the scale 8px after it, at both widths (`MAP_CREDIT`, below;
record [0445](architectural-decision-records/0445-a-desks-credits-fold-behind-the-i.md)),
so a zoom that changes the scale's length leaves the (i) where it was. The
line's foot is level with the column's (`e2e/deskCorner.spec.ts`), and a desk's
controls card and legend stop 12px over it. The zoom pair is one
capsule (`MAP_ZOOM_PAIR`), whose halves light their glyph in the accent under
the pointer, as every map button does (record
[0251](architectural-decision-records/0251-controls-light-their-label-on-hover.md)). The chip row holds Legend, Layers and then
Analyze at both widths, so the legend card, open by default, hangs over the map's left edge. Their menus open as whole cards 6px under
the chip (`MAP_CHIP_MENU`), each chip carrying a chevron that points down while
its card is shut and up while it is open (`MENU_CHEVRON.chip`). A phone's chips
carry none, because a sheet rises from below. The two cards wear one surface,
the chips' colour made opaque, with the structural edge (`SURFACE_CHIP_CARD`), so the Layers
menu reads as the legend card's twin and its outline and deeper shadow part it
from the legend where it opens across it. The legend card scrolls inside the map's height under
the rows, read off the wrapper as `100cqh` (`legendMaxCss`), and clears the
forecast player's band only on a map narrower than `LEGEND_BESIDE_TRANSPORT_PX`,
read as `100cqw`, where the centred bar reaches under it (record
[0261](architectural-decision-records/0261-legend-clears-the-player-only-where-they-meet.md)). A phone draws no zoom pair, since a pinch zooms there, and nor
does any touch screen at desk width, whose capsule halves could not both take
a 44px press (record [0254](architectural-decision-records/0254-map-buttons-are-the-chips-height.md)).
Record: [0174](architectural-decision-records/0174-desk-map-rows.md)

Seen and pressed are two sizes. On a coarse pointer a chip is 40px seen on
a phone and 52 pressed, by a pseudo-element 7px above and below it measured from
inside its 1px border; the map's round buttons the same, by the same rim
`map.css` puts on the library's button; the pill the same by its field's 6px
either side (`MAP_PILL_FIELD`). A touch screen at a desk's width sees 32 and
presses 44. Each is the role's, never a `touch:` utility at a
call site.

A phone's rows stop at the wider of half the map and 448px and stand at the
map's left (`--map-cap` on `MAP_ROWS.stack`, #1131), so a phone held sideways
or an upright tablet keeps the rest of the map's top clear. The controls
button's width and Analyze's are worked out from the map's width up to that
cap and the two insets (`--map-span`), so Analyze still ends on the pill's
edge and the gap before it stays centred on the pill's rule. 448px is where
the controls button shows its dates and model whole: the rows need 436px.
Under 472px the cap is wider than the rows, so an upright phone is unchanged.
Record: [0493](architectural-decision-records/0493-a-phones-rows-stop-at-half-the-map.md)

Analyze ends the chip row at both widths, a pill as tall as the chips beside
it, in semibold on the accent fill (`ANALYZE_SPLIT`), with the message count as
its second half when there is one. It is the rest of the pill's width
(`--map-run`), whichever of its three words it reads (`Analyze`,
`Analyzing…`, `Try again`; record 0169), and the run half fills what the
count half leaves. A press shows by a state layer of the label's white at 12% while it is
held (`RUN_PRESSED`), on either pointer, and never a grey after a run. While a
phone's Controls sheet is up the rows stand over its dim (`LAYER.liveRows`), so
Analyze, its count and the search take a press, and Legend and Layers are drawn
at the dim's 60% and pass theirs to it (`MAP_ROWS.chipsUnderSheet`).
Record: [0448](architectural-decision-records/0448-a-phones-analyze-ends-the-chip-row.md)

The chart's pickers stand in one row above the panels at a desk, 8px apart;
on a phone each stands over its own panel's top left (`CHART_PICKER.bar`)
and the plot is inset under it (#499). The + after the last is a framed button (`ICON_FRAMED`), as tall as the
picker beside it. The × is the right segment of its picker's field
(`CHART_PICKER`): one outline, an `edge` divider, and a dismiss glyph
(`ICON_DISMISS.segment`) with its focus ring inside. Its twin on the left end is the grip that moves the panel, behind an `edge` divider too, and a drag shows where it lands with a 2px accent bar in the row's 8px gap. `CHART_LAYOUT` draws the Panel layout button's miniature of the arrangement inside the + square's chrome, and its menu of 34 by 26 squares, the current one in the accent ink and edge. `CHART_GUTTER` draws the gaps of a desk's grid of
three or four panels: a 1px `edge` line, 3:1 or better on the panel, that turns accent on hover and while
dragged, with a small three-dot grip at its middle on the panel's fill, and a 16px crossing that shows a dot, both rimmed in `edge` and one level quieter than the sheet's raised grip.
`CHART_PANEL_TITLE` names each desk panel while two or more are drawn: the
picker's option label in a 15px chip at the plot band's top left, the strong
`ink` on the `band` token at the micro step (10.05:1 dark, 14.42:1
light). Every title but the first takes a grab cursor and lights its words
in the accent ink under the pointer, as every control does
(`ACCENT.hoverText`), at 5.69:1 dark and 5.43:1 light on the band; a drag carries a
half-size ghost of the panel on the hover card's surface and stands the
picker row's 2px accent bar where it lands. In a titled panel the Now,
model-end and extreme labels move down under the chip
(record [0264](architectural-decision-records/0264-chart-panels-titled-and-dragged-by-title.md)).
The hover card is `CHART_CARD`, the marker popup's anatomy on the panel:
the hour as a 13px title on the `band` token, the rows in a body,
and `+N more` in a footer. The band is an app token now (`--ui-band`), and
map.css reads it for the dark popup, so in dark the two cards share one
band; the light popup's stands a step further (record
[0266](architectural-decision-records/0266-every-card-is-a-stack-of-foldable-layer-sections.md)). A pinned
card is the same card at the same size: its ✕ is pulled into the title's
line by its margins, it carries the hover card's heads, `Name` among them on
every card, its sort arrow stands outside its head, its rows carry no rule, and its body clips to the rows its height holds, the rest counted
in the same footer (record [0258](architectural-decision-records/0258-a-pinned-chart-card-is-the-hover-card.md)).
Every picker is the desk's `MenuSelect`, opening the one menu's sheet on a phone (record [0252](architectural-decision-records/0252-every-trigger-is-one-component.md)).
Record: [0255](architectural-decision-records/0255-chart-metrics-as-panels.md)

Every button the map library draws wears `MAP_ROUND_BUTTON`, at both widths:
the compass and the locate button, round in the pill's chrome and as tall as
the chips and the pill, 32px at a desk and 40 on a phone (records [0254](architectural-decision-records/0254-map-buttons-are-the-chips-height.md)
and [0447](architectural-decision-records/0447-a-phones-map-buttons-are-40px.md)), handed to
each by `map/controls.ts` because the library makes the markup, and a desk's
zoom pair the same chrome joined (`MAP_ZOOM_PAIR`). A desk stands them in its
corner (`MAP_CORNER`). A phone stands the compass, 3D and the locate button in a
column at the map's bottom right too (`MAP_SLOT`), in the same order and 12px
apart, 12px in, with its foot on the scale's line. The column rides the results
sheet with the (i) and the scale, stands on the player while that is up, and
goes where a sheet dragged high leaves no room for it (`mapButtonsFit`). Its zoom pair stays hidden in the library's
corner. While the map is north-up and flat the compass is disabled: greyed by
`DISABLED` at a desk, so the column keeps one shape, and gone on a phone, where
it tops the column (record [0433](architectural-decision-records/0433-a-phones-map-buttons-stand-over-analyze.md)). The 3D button (#799) is the one map button the
app draws itself, as a library control so it stands with the rest: the same
round chrome with the word `3D` at the control size in bold
(`MAP_TERRAIN_BUTTON`), under the compass at either width. While it is on,
`map.css` fills it with the accent and its label with `--ui-on-fill`, keyed on
`aria-pressed`, which is the accent fill `ACCENT.fill` paints (white 4.56:1 in
both themes). The credits' (i) is the same dark
round button at the library's 24px (`MAP_CREDIT.button`), and it opens a card
(`MAP_CREDIT.card`) of one credit a line, 26px each, with no heading over
them (record [0456](architectural-decision-records/0456-the-credits-card-holds-the-credits-alone.md)), a © only where its
provider asks for one. It stands 8px over the (i), its left edge on the (i)'s,
and over the player on a phone while that is up, leaving the (i) and the scale
where they are. A second press on the (i), a press outside it, Escape or a
drag of the map shuts it (records [0432](architectural-decision-records/0432-the-credits-read-as-one-set.md)
and [0453](architectural-decision-records/0453-every-credit-on-the-credits-card.md)). The compass needle is redrawn rather than inverted,
red-500 north and slate-50 south edged in slate-600, its north in the accent
under the pointer, and the (i)'s glyph is centred on its button's whole box. The scale bar is a ruler on the map, not a
control, so it wears none of that chrome.
Record: [0147](architectural-decision-records/0147-map-buttons-wear-the-app-chrome.md) It stands on
the legend ramp's scrim in the ramp's ink instead, so it follows the theme
(5.35:1 over a white map in the dark theme, its worst). Its ends are two
lines, dark outside and light inside in both themes, because the map under it
is Liberty's light ground or the satellite imagery's forest and snow: the dark
line clears 14.41:1 or better on snow and on Liberty, the light one 7.72:1 or
better on a forest, and the two stand 14.46:1 apart (record
[0243](architectural-decision-records/0243-map-reads-on-a-dark-ground.md)). Its label is 11px, the floor, on a bar that draws up
to 120px so `1000 km` stays inside its narrowest bar (`e2e/scaleBar.spec.ts`,
record [0222](architectural-decision-records/0222-one-card-one-close-one-type-ramp.md); 110 until Inter, record [0304](architectural-decision-records/0304-the-refreshed-look-and-a-denser-table.md)).
Record: [0162](architectural-decision-records/0162-scale-bar-on-the-theme-ground.md)

Analyze is a split (`ANALYZE_SPLIT`, record 0377): beside the run half, under
the same outline, a count half carries the worst message's mark
(`MESSAGE_MARK`) and the count, and is not drawn while there is nothing to
count. A press on it, or on the run half while a blocker greys it
(`BLOCKED`), opens the messages as a sheet headed Messages
(`MESSAGE_LIST.sheet`) on a phone, and at a desk as a card under itself
(`MESSAGE_LIST.card`).
Record: [0208](architectural-decision-records/0208-analyze-button-counts-the-messages.md)
Record: [0377](architectural-decision-records/0377-analyze-is-a-split-on-the-map-and-the-messages-a-menu.md)

A new message moves the count's mark once (`MESSAGE_MARK.arrivalOdd`/`arrivalEven`): the mark swells
and settles over 320ms while a ring in its own colour spreads from it and
fades over 700ms. The ring is the mark's `after:` box, filled with the mark's
own ink, so it follows the kind with no colour of its own. Two names
of the one animation take turns, because a new name is what restarts a CSS
animation, and the split never remounts under a keyboard. Under a
reduced-motion setting it does not move.
Record: [0260](architectural-decision-records/0260-messages-draw-the-eye-and-failures-open-the-list.md)

The controls button raises the panel as the Controls sheet (`CONTROLS_SHEET`),
the bottom sheet the menus below are, kept mounted: modal over the same dim,
slid below the map while shut, its height the map less 160px
(`CONTROLS_MAP_PX`) and no more than the 672px the whole Metrics tab needs
(`CONTROLS_FIT_PX`), with the home indicator's band on top
(records [0454](architectural-decision-records/0454-the-controls-sheet-stops-at-what-metrics-needs.md) and [0470](architectural-decision-records/0470-metrics-in-two-areas-with-an-elevation-bound.md)). Its top row is the sections' tabs (`CONTROLS_SHEET.tabs`) and Done, on the
cards' head band (`BOTTOM_SHEET.band`): a name in a section heading's 14px bold,
44px tall, in the strong ink over a 2px accent line while it is up and in the
soft ink while it is not (12.39:1 and 4.71:1 on the band in dark, 12.88:1 and
7.05:1 in light; the line 5.69:1 and 4.85:1). Its height is never
under half the map, so a phone held sideways opens it at half the screen
rather than as a strip (record
[0292](architectural-decision-records/0292-controls-sheet-opens-at-half-the-map-at-least.md)). Its dim
stands one layer under its card (`scrim` on `LAYER.scrim`). It pushes nothing.
The scale, the (i) and the map's buttons stay where they stood under the dim, as
under every phone sheet, and the map's rows stand over it (`LAYER.liveRows`). The controls button is lit while the sheet is up, its
words white on the accent fill. The sheet carries no messages and no count. Its
foot holds the document links and the theme button under every tab
(`CONTROLS_SHEET.foot`).
Record: [0427](architectural-decision-records/0427-a-phones-controls-are-three-tabs.md)
Record: [0207](architectural-decision-records/0207-phone-controls-sheet-is-modal.md)

Every inset is read through one of four properties, `--safe-top`,
`--safe-right`, `--safe-bottom` and `--safe-left`, which `index.css` sets once
from `env(safe-area-inset-*)`. On Android `public/viewport.js` sets all four to
0px, because Firefox for Android reports its navigation bar as an inset over a
page that already ends above it. The linter's `safe-area-one-home` fails an
`env()` read anywhere else, and `styles.test.ts` holds the stylesheets to the
four. Record: [0371](architectural-decision-records/0371-the-safe-area-through-one-property.md)

A phone's home indicator band (`SAFE_AREA`) is padded under the results sheet,
and the chrome placed in pixels stands on its top edge before there is a
sheet. A sheet that scrolls takes the band as padding at its scroller's end,
after its own rhythm (`BOTTOM_SHEET.body`), so its
content runs to the screen's edge and its last row clears the band once
scrolled to. The Controls sheet ends in a foot, so the foot takes the band
(`CONTROLS_SHEET.foot`). 0 on a desk.
Record: [0145](architectural-decision-records/0145-safe-area-bottom.md), [0152](architectural-decision-records/0152-sheets-end-above-the-home-indicator.md)

A phone's map rows and its map buttons stand above a resting results
sheet (`LAYER.mapControls`). For a whole drag and at full screen the sheet
takes `LAYER.sheetRaised`, one step over them and under the analysis overlay,
so it slides over them; at full screen they are `inert` under it. Short of
that it stops 6px under the chips, over the scale and the (i), and Chart and
Both open there.
Record: [0259](architectural-decision-records/0259-phone-results-sheet-drags-to-full-screen.md), [0467](architectural-decision-records/0467-a-phones-chart-and-both-rise-to-the-chips.md)

The results table's Name column sticks at the left edge on an opaque fill
(`TABLE.stickyNameCell`, `TABLE.stickyNameHead`), with the row's hover tint
laid over it as a gradient. At a desk the checkbox and rank columns
stick beside it on the same fill (`TABLE.stickyDesk`), each at the offset
`useStickyColumns` measures; on a phone Name sticks alone (record
[0397](architectural-decision-records/0397-sticky-columns-by-width.md)), and the
score column scrolls with the metrics (record
[0419](architectural-decision-records/0419-the-score-column-scrolls-with-the-metrics.md)).
The top shade's unlayered rule in `index.css` makes every other header cell
`relative`, so it gives a desk-only head (`lg:sticky`) its `sticky` back from
64rem up, or the head stands still under its stuck cells (record
[0413](architectural-decision-records/0413-desk-only-sticky-heads-stick.md)).
Every header sets its unit beside its name in the micro step
(`TABLE.headUnit`, record
[0396](architectural-decision-records/0396-every-header-keeps-its-unit-inline.md)).
A run whose columns differ in unit names its hourly unit once, in its heading
(`Precipitation (in/hr)` over `Avg`, `Min`, `Max` and `Total (in)`). Every
sortable header holds a slot for the sort's arrow beside its label
(`TABLE.sortSlot`), shown on the sorted header and hidden on the rest, so the
arrow stands inside its own cell and a header is one width whatever the sort
(record
[0488](architectural-decision-records/0488-a-mixed-run-names-its-hourly-unit-once-and-the-sort-arrow-keeps-its-slot.md)).
On a phone Name opens no wider than 30% of the
sheet (`TABLE.nameCap`), a longer name ends in an ellipsis (`TABLE.nameText`),
its link out is left to the card (`TABLE.nameLink`), and a cell has 6px over
and under, so a row stands 32px (record [0443](architectural-decision-records/0443-a-phones-results-fit-more.md)). A name, a number that
links to Windy and a footnote mark are links in their text's own colour
(`LINK_QUIET`): no underline at rest at a desk, one on hover and keyboard
focus, and a thin one at rest in the secondary ink on a touch screen, which
has no hover to show a link by (record [0212](architectural-decision-records/0212-links-underline-on-hover-and-touch.md)). The chart's plot leaves the browser only the
vertical pan (`CHART_PLOT_TOUCH`), so a sideways drag reads it.
Record: [0142](architectural-decision-records/0142-sticky-name-column.md) Record: [0144](architectural-decision-records/0144-chart-reads-a-finger.md)

Every other results row is banded on the `stripe` token, a step from the
panel toward the well, so the hover's lift toward `raised` still shows on a
banded row; the sticky Name cell follows the band (`group-even:bg-stripe`).
Every ink a row carries clears 4.5:1 on a plain, a banded and a hovered row
in both themes. A metric's heading spans its columns (`TABLE.headGroup`),
centred with a rule under it. The score cell is the card's badge
(`TABLE.scoreBadge`) and a strip of 2px bars (`TABLE.strip` and its parts),
each bar's colour the score's own, laid inline.
Record: [0367](architectural-decision-records/0367-the-results-table-groups-its-headings-bands-its-rows-and-names-the-best-window.md)

### Motion

Two speeds, each the same both ways (#714). A menu or a card fades and slides
in 150ms (`MOTION.menu`), and so does a card's section (`MOTION.section`). A sheet or a results pane moves in 300ms
(`MOTION.slide`, `MOTION.pane`), because it moves an edge the
whole screen is laid out against. Each recipe names the one property it
moves, so nothing a grip drags is ever animated, and each stops under a
reduced-motion setting. `PANEL_MS` is the slower speed in numbers, and
`styles.test.ts` holds each class to its speed. The one movement nobody's
press started is the message mark's, once per arrival, in `MESSAGE_MARK`
rather than here.

A desk's controls are a card over the map (`DESK_CARD`), so opening or closing
them moves no edge and resizes nothing: the map keeps the window's width.
Until #825 they were a column that pushed the map's edge over the same 300ms.
Record: [0363](architectural-decision-records/0363-the-controls-stand-as-a-card-over-a-desks-map.md)

Going from one results view to another at a desk is one movement, whichever
two they are: the view pressed is in place at once, and where the two differ
in height the results slide to the new one in 160ms with a soft start and stop
(`MOTION.room`, `ROOM_MS`). Nothing inside a view moves.
Record: [0479](architectural-decision-records/0479-a-results-view-is-there-at-the-press.md)

A results pane at a desk slides open and shut on the collapse chevron, and when
a first report brings its chart (`RESULTS_PANE`): one grid
row, `1fr` open and `0fr` shut, around a body that keeps its own height. A
body is mounted at the height it will stand at, so
the chart is drawn once and the data is on screen as the frame uncovers it.
A shut pane keeps its body, inert and drawing nothing new, so the next
press shows a body already drawn.

While the results change height, the map's box holds one size (`LAYOUT_HOLD`), so a
frame moves boxes instead of resizing the map.

At 167 destinations a pane press that mounts a body commits in 84 to 142ms,
and each move then runs 11 to 17 frames, the longest of them 20 to 45ms, with
the chart or the table in every frame the pane stands part open. The chevron
moves in 14 frames shut and 15 open. At 946 the mount takes 383 to 707ms, and
some presses then show only one or two frames of motion (medians,
2026-10-21).
Record: [0202](architectural-decision-records/0202-panel-and-panes-move-at-one-speed.md)

Since #786 a pane press opens a body already drawn rather than mounting one,
so Table to Split starts moving 54ms after the press rather than 120
(2026-10-22).
Record: [0216](architectural-decision-records/0216-desk-moves-paint-less.md)

The chart's legend at a desk is a pane of its own between the chart's and the
table's (`CHART_LEGEND`), so Chart to Split shuts it as the table opens and
neither takes height from the plot (#795).
Record: [0218](architectural-decision-records/0218-chart-legend-is-a-pane.md)

Table, Chart and Split each have a height of their own at a desk. A press
slides the results to the height its view was left at
(`MOTION.room`), and the map follows the results' top. Every view opens as tall as Split (`ALONE_HEIGHT_PX`), so the
map holds still between views nobody has resized.
Record: [0465](architectural-decision-records/0465-each-desk-view-has-its-own-height.md)
Record: [0480](architectural-decision-records/0480-a-summary-card-leads-with-the-ranked-number.md)

### Control width

Every stacked panel control composes `CONTROL_W = 'w-[118px]'` = 118px.

- The label takes the free space (flex-grow)
- The control takes `CONTROL_W`
- Both share a baseline in a flex row

118px is not a taste. It is 2 x `METRIC_BOX_W` + the Metrics grid's `gap-x-1.5`, so the Forecast section's model picker and its two segments stand on exactly the edges the bound boxes below them do. The panel is one column at 225 and 343, measured. It was 144px, set by the widest segment label, until the Metrics row's label budget forced the narrower boxes and left the two sections 26px apart. `styles.test.ts` derives the sum from the roles.

The Metrics table still sizes nothing by that token. Its row is the panel's widest: radio, label, aggregate menu (`SELECT_W_AGGREGATE`, 64px on a desk, 68px on a phone), Min box and Max box (`METRIC_BOX_W`, 56px each), and the label has to hold `Freezing level` at text-xs inside the panel's 327px of content, which is 317px beside the 10px scroll bar the body keeps room for since #697, and inside a phone's Controls sheet, 328px with no bar kept (#586), at 14px there. No chart button stands in the row since record 0461, and a name too long for its cell takes a second line, which on a 360px phone is `Bluebird score` alone, beside its (i). The direction segment above the rows spans the two box columns and wears `SEGMENT_FILL`, because a fixed width in a grid cell states a number the tracks already decide.

Four controls in that section share one pair of edges: the direction segment, the results cap box, the Clear filters button, and every bound pair, the elevation's included. The three wide ones span the two box columns rather than spelling their sum, so the width lives in `METRIC_BOX_W` alone. Clear filters is always drawn and disables when there is nothing to clear, so the section's last row never moves.

One line parts the section's two areas (`METRIC_RULE`, record [0470](architectural-decision-records/0470-metrics-in-two-areas-with-an-elevation-bound.md)). Over it is Limit by: Elevation, which has bounds and no radio, then Max results. Under it is Rank by: its heading with the direction on its line, then the metrics. Each area has its own Min and Max headings, the first pair on Limit by's line, so no box is read against a heading across the line.

**Segment arithmetic:** 118px less the 2px border and the 1px divider is 57.5px a half. The longest words are `Highest` at 43.69px and `Current` at 42.89px, both at text-xs, so `SEGMENT_ITEM` carries a 4px inset leaving 49.5px. An 8px inset leaves 41.5px and clips them both, which is why there is one inset for every segment in the panel rather than two. Checked in `styles.test.ts`.

**The chevron:** the field trigger reserves `pr-6` = 24px, which is the chevron's own box and nothing more: `ICON_ADORNMENT` puts a 16px glyph 8px from the edge. It reserved 32px until the column came down to 118px, where those 8px were the difference between `UK Met Office` (79.69px) fitting the model picker's 84px of label and truncating. `Meteo-France ARPEGE` at 130.03px fits no trigger the panel can offer and truncated at 144px too.

**Arithmetic:** `327 − 16 (radio) − 10 (label gap) − 3 × 6 (grid gaps) − 64 − 2 × 56 = 107px` for the label, and 97px with the 10px bar's room taken off. The noun's measured width is pinned beside that sum in `styles.test.ts`; re-measure before moving a width, the gap, or the nouns.

### Welcome dialog height

The welcome dialog is a `max-w-md` card, read whole on a first visit, so it never scrolls on a phone held upright or at a desk. `useFitZoom` draws its header and body (`WELCOME.part`) at the largest `zoom` that fits the window, between full size and `FIT_FLOOR` (0.75). The two actions in `DIALOG_FOOT` keep their size, side by side. Record: [0438](architectural-decision-records/0438-the-welcome-message-fits-the-window.md), which has the size it reaches in each window.

- A 412 x 732 phone reads the body copy at 12.5px and a 360 x 640 one at 10.8px, measured 2026-12-15 in Chrome
- Below about 620px of height at a phone's width the card scrolls at the floor, with the actions stuck to its foot

**Re-measure condition:** a new step, or copy that adds a line to any step. Every line is paid for in type size.

## Tailwind v4 facts

**Color resolution:** competing color utilities resolve by their order in the generated stylesheet, not their order in the class list. So a role's color cannot be overridden at a call site: the role always wins. This is why every hue is centralized: a component cannot brighten or dim a color it was handed.

**Raw text scanning:** the build step scans source files as raw text to find class names, so a class quoted in a comment or a test emits its CSS. For example, writing `// don't use rounded-xl` in a component file would add `rounded-xl` to the bundle even though it's commented out. The lints and role definitions avoid this by building patterns that don't form the literal class name: e.g., using regex alternation instead of quoting the exact string. The `content` list in `tailwind.config.js` is not the whole scanned set: v4 auto-detects sources beside it, and `frontend/tools/` was being scanned until `@source not "../tools"` went into `src/index.css`. Measured on 2026-09-15: without that line the ESLint fixtures emitted five real utilities into the text-page bundle, and a stray `.lowercase` had already been leaking from `tools/` before they existed. That exclusion is what lets the ESLint rules spell a class where `styles.test.ts` may not, and `styles.test.ts` pins the line.

## Copy rules

### Tooltips need permission

Knowledge belongs in labels, captions, empty states, or docs. A tooltip is the
last resort, and adding one is **not a call a contributor makes alone**: ask
the maintainer first. Recommending one is welcome; adding one unasked is not.

This was an absolute ban until 2026-08-04, enforced by a lint. The ban is now a
policy instead, because the lint could not tell an approved exception from a
lazy one and would have had to be deleted to ship the first approved exception,
which teaches people to delete lints.

What has not changed is *why* the rule exists. **A tooltip does not exist on
touch.** A phone has no hover, so anything a tooltip carries is simply gone for
those readers. That is a real cost every time, and it is why the answer is
usually to shorten the label, fix the control, or delete the sentence instead.

The ones in the tree today, each approved on its own:

- The Metrics table's *"Destinations with no air quality forecast are
  included."* rides as a `title` on the air-quality row (its label and both
  bound boxes, the one row whose value can genuinely be missing) rather than as
  a standing line under the table. That bought back the line of height that made
  the panel scroll, and the fact stays discoverable in the table (a dash) and in
  `docs/DATA.md`.
- The Max results row's *"Only limits how many destinations are added to the
  results. All destinations are still forecasted."*, on its label and its field,
  because the control reads as a cap on the work and is a cap on the rows.
- One disabled control says why it is disabled: the Forecast grid row over a
  report carrying archive hours (#123). A disabled control says that it cannot
  be used and never why, and the reason cannot be read off the panel. The model
  picker's reason over an archive window was a tooltip here until it moved into
  the panel's message block (2026-09-14), which is why `ModelPicker.tsx`'s
  approved count is pinned at zero.
- The freezing-level cell's *"Freezing level is only available from the NOAA
  GFS, NOAA HRRR and DWD ICON models."* answers a question only that cell raises:
  it reads `N/A` rather than a number, and without the note the reader cannot
  tell a model that does not carry the variable from an app that failed to
  fetch it. It is the same `N/A`-plus-`title` idiom the Hazards column
  uses for a row a check could not answer for, so the table has one spelling of "no
  answer here, and here is why" (TJ, 2026-09-12, asked for with the metric
  itself in #295). What keeps the touch cost bounded is that the mark itself
  is honest without the note, and `docs/DATA.md` carries the full explanation.
- The table's **Hazards** cell carries one (#1155): why an `N/A` reads
  `N/A`, the sentence the Wildfire (mi) and Closure cells carried for the same
  states (PR #275, #550), naming its first cause: the destination is outside
  the fire data's US coverage, NIFC is unreachable, or the Forest Service is.
  A cell with a label carries none: the label opens its card.
- The Hourly segment and the smoke legend's density chips, each documented
  where it is used.

Every one of them is counted in `styles.test.ts`, which fails an unapproved
addition and an accidental deletion alike.

**A tooltip that carries a reason carries it twice.** Where the sentence is the
only thing explaining a state, the same text is also mounted in a visually hidden
element that `aria-describedby` names (`SR_ONLY` in `styles.ts`), because the
touch argument above applies to a screen reader as well: a `title` is a pointer's
affordance and is not promised to anything else. The linter's
`disabled-reason-twin` check fails an `aria-describedby` in `LayersPopover.tsx`,
`ResultsTableHeader.tsx`, `ResultsTableRow.tsx`, `ForecastCalendar.tsx`,
`MapLegend.tsx` or `ColumnsPicker.tsx` with no `SR_ONLY` twin. A sentence on an element with no role
(the table's `N/A` reasons, the smoke legend's density letters) is mounted inside
that element's own cell or chip, because a screen reader reads a description only
on something it can focus, and reads content wherever it is (#576).

### Sentence case

All UI copy is sentence case (capitalize first word and proper nouns only). Acronyms keep capitals: "AQI", "OSM".

One exception: the name of a coordinate list in `frontend/src/coordinate-lists/lists.json` is title case, as the club or author who keeps the list writes it ("The Bulger List", "New Hampshire 52 With a View"). The region headings over the lists, their descriptions and every other string in the menu stay sentence case. Record [0282](architectural-decision-records/0282-list-names-are-title-case.md).

### No separator glyphs

Items on one line are set apart by space, a quieter ink or a comma, never by
a middle dot or a bar: the card's facts, the footer's links (`Tutorial`
`Scoring` `Privacy` `Terms`) and the progress line alike. The bar across a PR preview is the exception, its
three facts parted by bars (TJ, 2026-12-16).
The map's credits follow it since record [0432](architectural-decision-records/0432-the-credits-read-as-one-set.md): MapLibre
writes a bar between sources and `map.css` draws it at no size. Record: [0368](architectural-decision-records/0368-analyze-wears-the-accent-and-no-glyph-separates-words.md)

### Error messages and remedies

Errors end with period and a standing sentence: `Try again later.` This has two exceptions:

- Parse failures carry no remedy tail (e.g., "Invalid coordinate format.")
- Model coverage messages name the remedy (e.g., "{model} has no forecast coverage for this area. Switch to a different model and try again.")

Remedies only work where they work. A generic "try again" for a network error does not help if the network is down. Failing that test, omit the remedy and show only the state.

The over-cap refusal states the problem only ("This search covers N peaks. The analysis limit is M destinations."). Its machine-readable remedies live in the API's structured fields, never in the prose (TJ, 2026-08-22).

### Every message is a row in the list

Every line the Analyze split's count opens is a row of the one list
(`MessageList`): a mark, the words and, for anything but a blocker, an ×. The
rows group under Blockers, Failures, Changes and Notes, the way the Layers menu groups its rows, and the kind is
told by the mark's shape and ink. A change lists under its short label, its
sentence kept for the live region. The boxes the list used to stack, one
tinted box per severity, are gone, since every other menu on the map is a
card of plain rows.
Record: [0377](architectural-decision-records/0377-analyze-is-a-split-on-the-map-and-the-messages-a-menu.md)
The bare `STATUS` text left outside the list is a drawing's readout, which is
a field's own readout beside the field rather than a message about the
analysis. The panel keeps the large area's note (`style-draw-counter`), and the
draw bar the ring's size past the cap and the point count, which is
`DrawReadout` (`style-draw-bar`, `style-draw-readout`; record
[0455](architectural-decision-records/0455-the-draw-bar-on-the-map-at-both-widths.md)).
Record: [0208](architectural-decision-records/0208-analyze-button-counts-the-messages.md)
The coordinates box's gutter is the second bare `STATUS`, for the same reason:
it numbers a line the parse drops in the error ink, through `COORD_BOX.flagged`,
and the caption under the box says how many in words. `style-coord-gutter` pins
it to one use in `CoordinateBox.tsx`.
Record: [0265](architectural-decision-records/0265-coordinate-box-numbers-and-flags-its-lines.md)

### No raw exceptions or status

Never surface an exception type or HTTP status directly. Write a sentence instead.

### Where the data hues live

The no-hue lint is an ESLint rule and scans `components/`, `map/` and `App.tsx`. The app's data colours, the
band ramps a marker, a grid cell and the legend all read, are `METRIC_SCALE` in
`frontend/src/utils/colors.ts`, one scale per metric family, the freezing level
included since #295 was reversed (2026-09-14). That file is the one place
outside `styles.ts` allowed to name a hue, because a band's colour is what the
number means rather than what the surface is. `snowDepth.ts` is the same
exemption for the same reason: those bands are NOAA's, and the map draws NOAA's
rendered image.

The Bluebird score has a scale of its own, `SCORE_SCALE` beside them: the
verdict ramp's hues with the good end high, a deep red at 0, red at 20, orange at
40, yellow at 60 and green from 85 up, blended between, and without the
EPA's purple, which read as a seventh verdict on a score. Its anchors stand
where the score's arithmetic puts them: one serious problem leaves a 30, red
going orange. It is absolute like every scale here, and one ramp in both
themes. Every score's badge sets its number in black (`SCORE_INK`), so a 14
and a 16 side by side wear one ink, and the scale's floor is a deep red
(`SCORE_FLOOR`, `#e23b3b`) rather than the verdict ramp's maroon, which black
read at 2.53:1. Black clears 4.5:1 at every whole score, 4.92:1 at its worst,
the 0, which `colors.test.ts` holds score by score. Record: [0361](architectural-decision-records/0361-the-bluebird-score-as-points-lost.md) Record: [0484](architectural-decision-records/0484-every-score-number-is-black.md)

Neither of them decides how a scale is DRAWN. That is `utils/legendRamp.ts`,
which turns a band table into the legend's strip and the tick numbers on it, and
is shared by the metric key and the snow key so the map cannot carry two shapes
of scale. **Every strip blends**, mirroring `interpolateRgb`, which is what makes
a metric strip a picture of its own markers. The snow strip was hard-stopped
until #460, because NOAA's bands are a classification and a gradient shows
depths NOAA never assigned a colour to; that cost is accepted rather than
solved, because one box holding a strip of blocks beside a strip of gradient
reads as two systems (TJ, 2026-09-22). A blend makes a band an anchor at a
boundary rather than a block between two, so colour `i` lands at boundary
`i + 1` and a tick naming that band is placed there. The ticks are
the thresholds themselves, formatted (never a caption written beside them) and
they carry no unit: the section's label does, composed by `metricLabel` in
`metrics.ts` from the SCALE's own unit, so playback's swap to the hourly rate
relabels the strip with its bands.

**A tick stands on the strip, and that is what the scrim is for.** No single ink
clears AA over a ramp that runs the whole hue circle: white measures 1.45:1 on
the freezing level's cyan-300 and slate-900 measures 2.04:1 on its purple, and every
metric ramp and all eleven snow bands have an end like each of those. So the
numbers sit on a `bg-slate-900/70` band along the strip's bottom edge, where
slate-200 measures **6.48:1** against the worst band under it. A text shadow was
the alternative and is not measurable, which is the whole reason this one is
pinned in `styles.test.ts` as `RAMP_INK`: change the ramp colours or the scrim's
opacity and the number has to be taken again.

**The marker's rank digit stays white on its band, with no halo.** It lands on
every band colour every scale has, and white measures 1.05:1 to 3.96:1 on all but
the verdict ramp's maroon and the no-value grey. A 1.5px slate-900 halo would lift it to
17.85:1 and was built for #576; the maintainer declined it on sight as too heavy
(2026-10-01). The ratios are dated evidence in the record, so the next session
does not re-propose the same fix blind.
Record: [0091](architectural-decision-records/0091-rank-digit-stays-plain-white.md)

### Model coverage message

The one message mirrored between backend and frontend: "{label} has no forecast coverage for this area. Switch to a different model and try again." Defined in `backend/app/services/weather.py` (`_coverage_message`). The browser spells it once, in `frontend/src/utils/openMeteoErrors.ts`: `COVERAGE_PHRASE` is the first sentence and `COVERAGE_MESSAGE_TAIL` adds the remedy. `analysisFailure.ts` composes the tail with the picker's label, `useModelCompare.ts` composes the phrase alone, and neither types the words. The `OpenMeteoModelCoverage` error carries no message at all, because only a catch site knows the label (#391).

### Styling a native range input

A range input is worth taking over a hand-rolled track for what it arrives
knowing: arrow keys, Home and End, an announced value, and a drag a finger can
do. What it does not arrive with is a look: it paints from the *system*
palette, so a light-mode OS renders a pale track inside a dark map card, the
same trap `TRIGGER_FIELD` documents.

Suppressing that takes three declarations, not one, and missing any of them
ships a control that looks native on half the machines it runs on:
`appearance-none` on the input, `[&::-webkit-slider-thumb]:[appearance:none]`
for WebKit and Blink, and `[&::-moz-range-thumb]:[appearance:none]` for
Firefox. Each engine ignores the spelling it does not own. `styles.test.ts`
asserts all three.

The filled portion of the track is a third element behind the input rather than
a styled `::-webkit-slider-runnable-track`, because a pseudo-element cannot
carry another box on top of it, and it needs `pointer-events-none` so it does
not swallow the drag that belongs to the input above.

### Drawing an icon

Every glyph in the app is a component in `frontend/src/components/icons.tsx`,
and nothing else draws an SVG (#386). Before that module the nineteen inline
SVGs each answered the same three questions for themselves and had stopped
agreeing: the close cross existed six times at three sizes and two stroke
weights, two of the six reached a screen reader that the other four did not,
and the select arrow's path was typed out three times.

The split is:

- **The module owns the drawing.** Paths, stroke weight, viewBox, the size from
  the `ICON` ramp, and `aria-hidden` on every one of them. A glyph stands inside
  a control that already carries its own `aria-label`, so an icon that reaches
  the accessibility tree can only announce the label a second time.
- **The call site owns placement.** Where the glyph sits (`ICON_ADORNMENT`,
  `flex-shrink-0`) and what colour it reaches for (`ICON_ACTION`), passed as
  `className`. Never a size: a height or width handed to an icon fails the
  linter's `style-call-site-classes` check.

To add one, write the component in that file, give it a step from the `ICON`
ramp, and let it set `aria-hidden` itself. A step that does not exist yet is a
new role: add it to `ICON` with its rationale and pin its pixels in
`styles.test.ts`, the same way as below. The ramp is four steps and each one
states the number that chose it (#436), so a fifth arrives with a measurement
or not at all: the key set is pinned as well as the values.

**The shapes kept apart.** `frontend/src/iconPaths.ts` holds the geometry of the
glyphs more than one place draws: the link-out arrow (#435), the chevron
(`CHEVRON`, #832), the (i), the grip on a card's resize handle, the avalanche
danger badge (`DANGER_BADGE`, #1062) and the warning a wildfire or a closure
carries, which is that badge's triangle (`WARNING_BADGE`, #1120). `icons.tsx` is the one module that draws
them, on the results table, the menus and the cards on the map alike, so a
card's arrow is the table's arrow and takes its size from the same `ICON` step.

### Opening a menu

Every desk menu is one card on one hook (#714): `components/Menu.tsx` draws the
card and the trigger, and `hooks/usePopover.ts` places the card and closes it.
A component supplies its rows and nothing else.

`Menu` owns the card: the chip card's `menu` surface, `LAYER.popover`, the
fixed box, the portal to `document.body` and the motion
in and out (`MOTION.menu`; `hooks/useExit.ts` keeps a closed card for its
exit). The box is fixed and portalled because the control panel is an
`overflow-y-auto` column, which would clip a card inside it at the scroll
boundary and cut a low control's list in half. `MenuButton` owns the trigger.
`MenuSelect` is a trigger and its list, in place of a native select.

The linter fails a second `position: 'fixed'` or a second copy of the card
anywhere under `components/` (`style-own-menu`), and a second caller of
`popoverBox` (`style-one-placement`).

Every desk menu wears the Layers menu's card: 6px under its trigger, never
joined, whole corners, the opaque chip card fill and the overlay shadow. It is
never narrower than its trigger and otherwise as wide as its rows. It lines up
with the trigger's left edge, or its right edge where the left would run it off
the panel or the window. It opens above only when the room below is under three
44px rows and the room above is larger. Two menus take a set width: the model
list takes the Model row's, lined up with the field's right edge, and the
calendar takes its field's. Columns, Models and Removed each open under their
own button. The search results keep their place under the pill and take the
card's surface.
Record: [0201](architectural-decision-records/0201-one-menu-for-every-trigger.md)

Triggers come in a few shapes, on purpose (`MENU_TRIGGER`): a pill on the map,
a field in the panel or over the chart, a button in the results bar, and the
tile List wears beside Area and Coordinates (records 0355 and 0380). Each but the
tile carries the chips' chevron after its label, down while shut and up while
open. Download CSV opens nothing and has none. Under the pointer the label takes
the accent and no edge lights; while its menu is open every shape fills with
the accent, and nothing stays lit once it closes (`TRIGGER_STATE`, record
[0252](architectural-decision-records/0252-every-trigger-is-one-component.md)).
Record: [0201](architectural-decision-records/0201-one-menu-for-every-trigger.md)

At a desk the chart's metric and each Metrics row's aggregate are menus. A
native select opens the platform's own list, which no stylesheet reaches. The
arrow keys, Enter, Space and Escape work as on a select, and the keyboard
returns to the field when the list closes. On a phone the same menu opens as a
bottom sheet headed by the field's name, or inside the Controls sheet as a page
of it, as the model list does; the app has no native select.
Record: [0201](architectural-decision-records/0201-one-menu-for-every-trigger.md) Record: [0252](architectural-decision-records/0252-every-trigger-is-one-component.md)

The Layers chip's card is where the one menu came from. Squaring a 32px pill's
bottom corners left a dome, so the chip stays a whole pill, lit while its card
is out as a phone's is, and the card stands 6px under it from its left edge
(`MAP_CHIP_MENU`). An 8px gap, the same as the one between the pill and the
chip row, made the card read as a row of its own.
Record: [0174](architectural-decision-records/0174-desk-map-rows.md)

On a phone every menu is a sheet instead (`BottomSheet`, `BOTTOM_SHEET`): a
card from the bottom edge, as wide as the screen at every width under a
desk's, as the Controls sheet is (record [0493](architectural-decision-records/0493-a-phones-rows-stop-at-half-the-map.md)), over a dimmed map, with a grip, its heading and
Done on the cards' head band, the heading in a tab's 14px bold, 44px tall, the
same head a page of the Controls sheet wears, so a sheet reads the same
wherever it opens from (record [0457](architectural-decision-records/0457-every-phone-sheet-wears-one-head.md)), and rows a finger's 32px tall with a rule between them (record [0223](architectural-decision-records/0223-finger-controls-draw-32.md)). Layers and
Legend from the chip row, Messages from Analyze's count, and Columns, Models and
Removed from the results bar open in it. A menu opened inside the Controls sheet
is a page of that sheet instead (`SHEET_PAGE`): its title and a back arrow where
the tabs stood, the sheet at the height it had (record
[0450](architectural-decision-records/0450-a-menu-in-the-controls-sheet-is-a-page-of-it.md)). Either way the rows are
`Menu`'s, written once for both widths. The Legend sheet dims nothing and takes no press from the map
(`besideMap`), and its title row wears the cards' head band, as its card at a
desk does (record [0431](architectural-decision-records/0431-a-phones-legend-leaves-the-map-usable.md)). The Controls sheet is the same sheet, kept
mounted (above). The dim covers the whole screen, the search row and the chips
included, as a modal sheet's scrim does in Material. The grip and the title
row drag the sheet, to the top of the screen, shut, or anywhere between, and a
double tap on the grip puts it back at its own height, through the gesture
the results sheet's grips use. Every sheet, the Controls sheet too, shares that
ceiling: the screen less the status bar's band (`BOTTOM_SHEET.topBand`).
Record: [0291](architectural-decision-records/0291-every-phone-sheet-rises-to-the-top.md) Record: [0136](architectural-decision-records/0136-phone-menus-are-bottom-sheets.md) Record: [0146](architectural-decision-records/0146-sheet-grips-drag.md) Record: [0201](architectural-decision-records/0201-one-menu-for-every-trigger.md)

### Adding a new role

1. Write the role in `styles.ts` with a rationale comment explaining what it is for
2. Add an assertion in `styles.test.ts` that pins the role's properties (size, color, weight, etc.)
3. Ship both in the same PR

A ban on a call site is the other file: a rule that a pattern over class names
can decide belongs in `eslint.config.js`, not in a test.

The assertion is what makes a change to a role visible in code review rather than buried in a stylesheet.
