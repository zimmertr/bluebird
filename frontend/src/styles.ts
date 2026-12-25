/**
 * One type ramp, at two densities.
 *
 * Bluebird Forecast has two kinds of surface. The working chrome — control panel,
 * results table, map legends, chart — is dense: you scan it while doing
 * something else. The reading surfaces — the welcome and privacy dialogs, and
 * the analysis overlay card — are wide, and you read them once, carefully.
 *
 * They are not two scales. The dialog title is the panel header's title, one
 * size for both since #687 (both are the name of the surface they head), and
 * the dialog subtitle is the caption step one size up, the same recipe the
 * tagline under the app title wears, and both say "Weather Window Finder"
 * (record 0222).
 * And the reading tier's small step lands exactly on the compact tier's base,
 * so the two share the 12px rung rather than running past each other. Naming
 * them as one ramp keeps a dialog from drifting into a second look.
 *
 * Within a tier, roles separate by weight and color, not only by size: two
 * sizes cover the whole compact tier because `subheading` and `control` share
 * both a size and a color and let weight alone distinguish "Added"
 * from "Peaks". Roles that stand in that relationship are composed from
 * a shared constant below rather than spelled out twice, so the relationship
 * is something a test can assert instead of a comment that rots.
 *
 * Status text is not in the ramp. Warnings, errors and progress lines use the
 * base size with a semantic color (amber, red, sky, green) because there the
 * color carries the meaning, not the hierarchy.
 *
 * Every colour utility in this file names a semantic token rather than a
 * palette step (#706; record 0158): `text-ink-soft` rather than the
 * slate-400 text it was, `bg-panel` rather than the slate-800 fill. `index.css` gives
 * each token two values, the dark theme's Tailwind step and the light theme's
 * measured hex, so a role is written once and paints both themes. Where a
 * comment below names a slate or sky step, it is the token's DARK value, and
 * the ratio beside it is the dark theme's; `styles.test.ts` measures the same
 * pairs for light off the values in `index.css`.
 */

/**
 * The 11px step, for chrome that must not compete with what it labels.
 *
 * This step lands on three background lightnesses — the slate-900/85 map
 * legends, the slate-800/95 chart tooltip, and the slate-700 table header bar
 * — and two of its sites are attributions a license requires people to be
 * able to read. slate-300 is the dimmest step clearing 4.5:1 on all three:
 * 6.97:1 on the header bar, the lightest, and 7.65 and 8.45 on the other two
 * even over white. slate-400, where these sites had drifted, manages only
 * 3.94:1 on the header bar.
 *
 * The color has to live here rather than at the call site. Tailwind resolves
 * two competing color utilities by their order in the generated stylesheet,
 * not by their order in the class list, so a site cannot reliably brighten a
 * role it was handed — which is also why LINK below shares this exact color.
 */
// Size and color split so the coverage slider's wordmark below can take the
// shape without the color: its line renders twice, muted on the well and white
// inside the accent fill, and a color baked into the shape would race the
// layer's by stylesheet order.
/**
 * The ramp's smallest step, as the class itself rather than as a number the
 * class is built from: Tailwind v4 scans this file as raw text, so an
 * interpolated utility emits no CSS and the size has to be spelled.
 *
 * That is why the one stylesheet needing the same size says it a second time —
 * `MAP_EDGE.publish` carries it as `--map-credit-size` for MapLibre's credit
 * line, which has no call site to hand a role to. `styles.test.ts` holds the
 * two spellings to one number, which is the only place that can be done, and
 * the chart's ticks a third time (`CHART_TICK_PX` in `utils/chart/chartColors.ts`),
 * since Recharts takes a number rather than a class.
 *
 * 11px since #687, which made this the floor for text that is read: it was
 * 10px, and 10px read as a smudge on the calendar's weekday row and under the
 * player. 12px is the floor for anything pressed, which is why no button or
 * link wears this step (the linter's `style-micro-not-pressed` check). The
 * exception is a credit, which is this step's own job: the map's attribution
 * line, Open-Meteo's link on it included, is links that sit
 * inside an attribution line rather than controls a reader goes looking for.
 * The one size left under the step is `GLYPH_SIZE` below, inside a box of
 * fixed size.
 * Re-measured at 11px: the calendar's weekday row, the player's marks and
 * the model picker's reach column (record 0131).
 */
export const MICRO_SIZE = 'text-micro'
const MICRO = `${MICRO_SIZE} text-ink-mid`

/**
 * The one size under the floor, for a glyph inside a box whose size is fixed
 * by something else: the legend strip's numerals in their 11px scrim band
 * (`SWATCH_RAMP_TICK`), the smoke key's letters in their chips
 * (`SWATCH_CHIP`) and the danger scale's numbers in their cells
 * (`SWATCH_LEVELS`). The fire key's hours are drawn into its icons rather than
 * set in type (`SWATCH_STAR`). Named so it reads as the exception it is rather than as a
 * step of the ramp (#687): nothing here is prose, and each is measured against
 * its box. Spelled for `MICRO_SIZE`'s reason.
 */
const GLYPH_SIZE = 'text-[10px]'

/**
 * The base size, stepped back: secondary text that is read, not scanned.
 *
 * This step lands on the slate-800 panel, cards and dialogs. slate-400 is the
 * dimmest step clearing 4.5:1 there (5.56, and 6.78 on slate-900 fields);
 * slate-500, where this tier sat through #159, managed 3.1:1 — receding on
 * purpose, but past what AA permits for text. Brightening it made the tagline
 * under the app title the same recipe, so what had been two roles is one, and
 * as with MICRO above, a call site cannot dim it back. (#165)
 */
const CAPTION = 'text-xs text-ink-soft'

/**
 * The desk's sizes kept on a phone (record 0459), where everything else reads
 * a step larger (`index.css`): on the map's rows, whose controls were sized
 * for a phone already (record 0447), on the sheet heads, whose titles stand
 * at a tab's 14px, on the results sheet, whose table would only grow wider,
 * and in the marker card, whose grid is that table's numbers in small. The
 * desk's own numbers, which `styles.test.ts` holds.
 */
export const TYPE_DESK =
  '[--text-xs:0.75rem] [--text-xs--line-height:1rem] [--text-sm:0.875rem] [--text-sm--line-height:1.25rem] [--text-micro:0.6875rem]'

/**
 * A phone's reading sizes handed back inside `TYPE_DESK` (record 0459): a
 * sheet head's Done, which stands beside the tabs at their 14px rather than
 * at the title's desk sizes.
 */
export const TYPE_READ =
  'max-lg:[--text-xs:0.875rem] max-lg:[--text-xs--line-height:1.25rem] max-lg:[--text-sm:1rem] max-lg:[--text-sm--line-height:1.5rem] max-lg:[--text-micro:0.75rem]'

/** The compact tier: panel, table, map chrome, chart. */
export const TEXT = {
  /** The single call to action, deliberately a step up from the panel body. */
  cta: 'text-sm font-semibold',
  /** Panel identity in the header. Outside the body ramp on purpose. */
  appTitle: 'text-lg font-bold text-ink-strong leading-tight',
  /** A name over a few lines of a card or a table: a column, a plot, a model. */
  subheading: 'text-xs font-semibold text-ink',
  /**
   * A heading inside one of the panel's three sections: Added and Area, Limit
   * by and Rank by, the calendar's month (#1095, record 0470). Bold in the
   * heading ink, because in one ink weight alone did not set a heading apart
   * from its labels on the dark panel.
   */
  part: 'text-xs font-bold text-ink-strong',
  /**
   * The name beside a control in those sections: Model, When, Hours, a
   * metric, a kind of destination. One weight for all of them, so none reads
   * as a heading over the others (record 0222), and one ink step under what
   * is typed or picked, which on the dark panel takes the glare off a column
   * of names (9.83:1 there and 11.51:1 on the light one; record 0470).
   */
  label: 'text-xs text-ink-mid',
  /** Anything you read or type in a control: inputs, pickers, a menu's rows. */
  control: 'text-xs text-ink',
  /** Secondary text: the app tagline, a place's description, a dialog's note. */
  caption: CAPTION,
  /** Prose that explains a control without being one. */
  helper: `${CAPTION} italic`,
  /**
   * Tiny labels: the model list's group heads and columns, the player's axis.
   * In sentence case since the refreshed look (#825; record 0304), for the
   * section heading's reason; the weight alone sets it above the micro step.
   */
  overline: `${MICRO} font-semibold`,
  /** Attribution, timestamps, overflow counts — present but never first. */
  micro: MICRO,
} as const

/**
 * Control-size text with NO color of its own, for spans whose color is a
 * separate role's to supply: the coverage slider's two-layer value, the grid
 * legend's value, which wears `STATUS.warn` while transient and `ACCENT.text`
 * once settled, and the two map buttons, whose label is white. `TEXT.control`
 * cannot serve these — its color is baked in, and a second color class beside
 * it would resolve by stylesheet order rather than by intent.
 *
 * It is declared up here with the ramp rather than beside the slider it was
 * written for, because `BUTTON_FLOATING` below needs it: a const used before
 * its declaration at module scope is a temporal-dead-zone throw, not a
 * hoisted value.
 */
export const CONTROL_SIZE = 'text-xs'

/**
 * Digits that line up down a column: the results table's numbers, the
 * player's hour and the analysis overlay's count (#825; record 0304). They
 * were set in the system monospace so a column of figures aligned; tabular
 * figures do the same in Inter, every digit one width, without dropping the
 * table into a typewriter face beside the names in the sans. The coordinate
 * box was the one field left in monospace, as pasted text a reader edits
 * character by character; it is the app's face too since record 0360 (TJ,
 * 2026-12-08: Inter throughout the app), its gutter's numbers in these
 * figures so they stand in a column.
 */
export const FIGURES = 'tabular-nums'

/**
 * The reading tier: the two dialogs and the analysis overlay card.
 *
 * A step up from the compact tier, for surfaces wide enough to hold a
 * paragraph. `note` is deliberately the compact tier's `caption` — the rung
 * where the two densities meet.
 */
export const PROSE = {
  /**
   * The dialog's name: the panel title's own recipe since #687, because both
   * name the surface they head. It was a size up, which put a second title
   * size in the ramp for no difference a reader could name.
   */
  title: TEXT.appTitle,
  /** The line under it saying what the dialog is for. */
  subtitle: 'text-sm text-ink-soft',
  /** A heading inside the body copy. */
  heading: 'text-sm font-semibold text-ink-strong',
  /** Body copy. */
  body: 'text-sm text-ink-mid',
  /**
   * Inline emphasis — the lead-in naming what a sentence is about. The one
   * role that sets no size: it modifies whatever it sits inside.
   */
  strong: 'font-semibold text-ink-strong',
  note: CAPTION,
} as const

/**
 * The marker card's header band (record 0215), as the app's own cards draw
 * it: the heading band's fill (`heading-band`, a step darker in light, where
 * the plain band vanished; record 0411), over the panel's rule and the
 * 0 1px 3px shade the scroll shadows wear, so a card the app draws and a card
 * the map draws read as one family. The chart's hover card wears it
 * (`CHART_CARD.head`), a popup's shell (`POPUP_CARD.head`, TJ 2026-12-11;
 * records 0386 and 0485), and every card through `CARD.head` (record 0416).
 */
const CARD_HEAD_BAND = 'bg-heading-band border-b border-rule shadow-[0_1px_3px_var(--scroll-shade)]'

/**
 * The line over the results table naming the best window most rows share
 * (record 0367), `Best windows mostly: Sat, 8 AM to 4 PM`, at the table's
 * 12px. It follows the rule every "key: value" line follows, the marker
 * card's rows first (`SectionLine` in `components/MapCardText.tsx`, TJ 2026-11-03):
 * the key semibold in the ink, then the colon, then the value regular in the
 * caption's quieter ink. It stood the other way round for a day, a quiet key
 * over a strong value, which read as inverted beside the results bar's title
 * (TJ, 2026-12-11; record 0383).
 */
export const SHARED_WINDOW = {
  line: `${TEXT.caption} px-2 pt-2 pb-1`,
  key: 'font-semibold text-ink',
} as const

/**
 * The Bluebird score's rule (`ScoreRule`, record 0366) in its two places: the
 * Scoring page reads it at the reading tier, and the card an (i) opens on the
 * map at the compact tier every map menu reads at (TJ, 2026-12-11). It read at
 * the page's 14px in the card too, a size over the table and the link under
 * it and over every other menu, because the one component took the page's
 * roles wherever it stood. The card's name is the popup shell's
 * (`POPUP_CARD.title`). The card ends on its
 * way to the Scoring page as a footer in the italic helper's quieter ink,
 * since it qualifies the card rather than adding to it (TJ, PR 1048,
 * 2026-12-11; record 0394); the rule over it is the component's.
 */
export const SCORE_RULE = {
  page: { body: PROSE.body },
  card: { body: TEXT.control, footer: TEXT.helper },
} as const

/**
 * The one shell of a popup with a heading (`PopupCard`, record 0485), built
 * like the marker card (TJ, 2026-12-11; record 0386): a head band carrying
 * the popup's name and the framed ×, then what it holds. The card clips to
 * the menu card's corners, so the band's top corners follow them. `relative`
 * on the band so a warning's amber edge (`CARD_SECTION.warned`) stands on it.
 * The name is a named sub-block's, the size of the words under it and set
 * apart by its weight.
 */
export const POPUP_CARD = {
  card: 'w-72 max-w-full overflow-hidden rounded-[inherit]',
  head: `${CARD_HEAD_BAND} relative flex items-center gap-2 py-1.5 pl-3 pr-1.5`,
  // Two lines, then cut, as an open section's heading on a marker card
  // (`CARD_SECTION.readingOpen`, TJ 2026-12-25): a closure's name is long.
  // The size is the words' own, 12px, so the second line stands 18px under
  // the first, at the card's 1.5, rather than at the page's 16px strut.
  heading: 'min-w-0 flex-1 line-clamp-2 text-xs leading-[1.5]',
  title: TEXT.subheading,
  body: 'p-3',
} as const

/**
 * The score's info card on a desk's map (record 0366), in the popup shell: the
 * rule under the band. A phone's sheet carries its own heading and close, so
 * it takes the rule alone.
 */
export const SCORE_INFO_CARD = {
  body: 'flex flex-col gap-2',
  // A step under the sheet's head, so the first line stands clear of the
  // band rather than under it (TJ, 2026-12-16).
  sheet: 'flex flex-col gap-2 w-full px-2 pt-4',
} as const

/**
 * Links, split by whether they are part of the content or part of the chrome.
 *
 * The app had five spellings of "underlined link", differing in resting color,
 * hover color, and whether the underline got its own tint. `LINK` settles the
 * ambient ones — data credits, provider lists, the privacy dialog — on the
 * majority hover (sky-400) and on MICRO's rest color.
 *
 * Sharing that color is not a coincidence, it is the only safe way to compose
 * the two: a data credit in a caption is a link *and* an 11px line, and had
 * they disagreed the class list would not have decided which won. It is also
 * the dimmest step that keeps every link in the app readable — several of
 * these sat at 3.1:1 by inheriting the prose around them.
 *
 * `LINK_ACTION` is a command that stands as words rather than as a button: a
 * menu's Reset all, Restore all and Remove all, and a sheet's Done. Sky at rest
 * says a thing acts, so it is kept to commands. The results table's
 * destination names wore it until #786, and read as text now (`LINK_QUIET`).
 *
 * `LINK_QUIET` is a link inside the content itself, in the colour of the text
 * it stands in: the results table's names, a linked value and a footnote mark
 * (the maintainer, 2026-10-21 on PR #789, record 0212). Nothing marks it at
 * rest at a desk; a hover underlines it, and so does keyboard focus, the cue
 * WCAG's technique G183 asks of a link that colour cannot tell apart. A touch
 * screen has no hover, so there it wears a thin underline at rest in the
 * secondary ink, which a finger can find: 5.5:1 on the dark panel and 7.47:1
 * at the least on a light surface. The faint ink, one step quieter, measured
 * 2.6:1 on the popup's grid band, under the 3:1 the one cue that marks a link
 * owes. The marker popup's links read the same way (`[data-popup-link]` in
 * `map.css`).
 *
 * Neither sets a size, because a link takes the size of the sentence holding
 * it. That means they belong inside text a role has already sized — put one on
 * a bare element and it inherits the browser's 16px, which is how the Options
 * section briefly got a Clear button twice the size of everything near it.
 */
export const LINK = 'text-ink-mid hover:text-accent-ink underline'
export const LINK_ACTION = 'text-accent-ink hover:text-accent-ink-hover hover:underline'
export const LINK_QUIET =
  'cursor-pointer underline-offset-2 hover:underline focus-visible:underline touch:underline touch:decoration-ink-soft'
/**
 * A link that cannot answer right now, said through `aria-disabled` because
 * an anchor has no `disabled` of its own: the footer's Tutorial while a draw
 * or a run is under way (#536). `DISABLED`'s 40 percent and cursor, spelled
 * on the aria variant, so an inert link and a disabled button read as one
 * state. Colourless for the same reason `DISABLED` is, and it keeps the
 * underline, because a link that loses it stops looking like a link rather
 * than like one that is waiting.
 */
export const LINK_INERT = 'aria-disabled:opacity-40 aria-disabled:cursor-not-allowed'

/**
 * Three radii, down from six spellings.
 *
 * Two of those six were never a radius of their own. Tailwind v4 renamed this
 * scale, so its small step and the bare utility both resolve to 0.25rem: the
 * two legend chips that asked for the small step have been drawing the control
 * radius the whole time. The other two, on the dialog cards and their icons,
 * were used twice each and said nothing the surface radius does not.
 *
 * Naming class names in a comment here is a trap worth knowing about: v4 scans
 * this file as raw text, so quoting a utility we deleted puts its CSS straight
 * back into the bundle.
 */
export const RADIUS = {
  /**
   * Form controls, small buttons, inline chips and swatches. 6px since the
   * refreshed look (#825; record 0304), where it was 4px: on a 28 to 32px
   * control the softer corner is what took the panel out of the dated look,
   * and it stays well short of a pill, which is a different role.
   */
  control: 'rounded-md',
  /**
   * Anything floating above the page: cards, dropdowns, tooltips, CTAs. 12px
   * since the refreshed look (#825; record 0304), twice the control's, so a
   * card still reads as the larger object around the controls inside it.
   */
  surface: 'rounded-xl',
  /** Pills, dots, spinners, progress bars. */
  pill: 'rounded-full',
} as const

/**
 * How big a thing you can hit, sized for the pointer rather than the viewport.
 *
 * WCAG 2.2 asks for two different numbers and it matters which one this is.
 * SC 2.5.8 *Target Size (Minimum)* is the AA bar at 24x24 CSS px, with an
 * exception where spacing does the work. SC 2.5.5 *Target Size (Enhanced)* is
 * AAA at 44x44, which is also Apple's 44pt and the nearest web equivalent of
 * Material's 48dp. Bluebird Forecast draws a finger's controls 32px tall and
 * presses what it draws (record 0223): past the AA 24 with room to spare,
 * where 44 read chunky on a phone and stood a stack of rows, a calendar or the
 * Metrics list a quarter taller than its content. A control that stands in a
 * band of its own on the map or the results sheet, the chips (`CHIP_HIT`) and
 * the results bar's buttons (`BAR_PRESS`), still presses 44 around what it
 * draws, because nothing above or below it is a target. A button that draws
 * no box of its own, a glyph or a word, takes 44px of width, which a row has
 * to give; a round or square button draws its own box and is no wider
 * (`ICON_FRAMED`, `TRANSPORT_PLAY`).
 *
 * It does **not** reach into the results panel — not the table's rows, not the
 * two header bars, not the search field. Those are surfaces you read rather
 * than operate, and every pixel a control takes there is a pixel of ranking or
 * of map that a phone stops showing. A finger's 32px table row would show 18
 * rows of a phone's ranking where 28 shows 21, and a 32px chevron would cost
 * its bar for good. The
 * exception is deliberate and it is the whole reason the rule is written down
 * here rather than inferred from whatever each component happened to do.
 *
 * Coarse pointers only, for the reason `touch` exists at all (index.css): the
 * panel is a near-constant width on every breakpoint (360px docked on desktop,
 * 100vw − 2rem capped at 360 as the phone drawer), so a viewport query would
 * re-space it on a desktop window that never changed size. A mouse keeps
 * today's density.
 *
 * The lesson of #159 was not "no touch sizing" — it was "not one control at a
 * time". A coarse-pointer padding on the ranking rows and nothing else is what
 * broke the panel's rhythm. So these compose into the shared recipes (BUTTON_*,
 * FIELD, CHOICE_ROW, SEGMENT_ITEM, ICON_FRAMED, ICON_DISMISS, DAY.cell) and a component
 * never writes one: the linter (`tools/eslint/eslint.config.js`) fails any
 * source that spells a `touch:` utility of its own.
 *
 * `min-h` rather than padding, because padding has to be re-derived per font
 * size to land on the same number — which is how BUTTON_PRIMARY's `py-3` came
 * to be the only control in the app that actually met the target.
 *
 * The keys are layouts, not sizes. Three reach 32 by different routes, because
 * three kinds of control lay their contents out differently and one display
 * value would have been wrong for two of them.
 *
 * The 32 is `--tap` (`index.css`) rather than a step, so a box can draw its
 * controls smaller in rows that keep the 32px: `CONTROLS_SHEET.dense`.
 */
export const TAP = {
  /** A button: grow the box, keep its own label centered inside it. */
  action: 'touch:min-h-(--tap) touch:min-w-11 flex items-center justify-center',
  /**
   * The same button in the results bar, 36px wide rather than 44 (#956, record
   * 0474): with a fourth view in the mode switch, the bar's eight glyphs at 44
   * wrapped onto a second line on a 360px phone, and at 36 they keep one.
   */
  bar: 'touch:min-h-(--tap) touch:min-w-9 flex items-center justify-center',
  /** A left-aligned strip — a label and its radio. Growing it is the point; centering it would move the label. */
  row: 'touch:min-h-(--tap) flex items-center',
  /** Height alone, for anything that already lays its own content out: a two-line list item. */
  height: 'touch:min-h-(--tap)',
  /**
   * A full-width drag handle (the chart/table resizers). The AA floor rather
   * than the 44, because only the vertical axis is scarce here and a 44px bar
   * between two panels would cost more than the grab it buys. It is also the
   * only place a finger has no alternative at all: the panels have no other
   * resize affordance, where a small chevron at least still collapses.
   */
  grip: 'touch:min-h-6',
} as const

/**
 * How far a surface stands off what is under it: three answers, two of which
 * cast a shadow (#687).
 *
 * There were five depths for three jobs, each picked where it was worn: a
 * docked banner at one, the floating map chrome at another, the dialogs and a
 * dragged column at a third, the Layers menu at a fourth and the range thumbs
 * at a fifth. A reader cannot tell five depths apart, and what a depth should
 * say is only which of three things a surface is.
 *
 * - `none`: docked. The panel, the results and the phone sheet sit in the
 *   page rather than on it, and so does the preview banner. Tailwind's
 *   shadows cast downward, so a docked surface has nothing for one to fall
 *   on anyway.
 * - `raised` (`shadow-lg`): resting on the map, the chrome a reader reads
 *   past: the search field, the two map buttons, the legend, the player, the
 *   chart tooltip.
 * - `overlay` (`shadow-overlay`): opened above other chrome, the things a
 *   reader acts in and then closes: every menu, every card over a scrim, and
 *   a column being carried. A theme token (`--ui-shadow-overlay` in
 *   `index.css`), because a shadow that shows on a near-black surface is too
 *   heavy on a light one: in dark a 40px blur at 60% black over a 12px one at
 *   35%, in light the same two in slate at 28% and 12%. It was Tailwind's
 *   `2xl`, one 50px blur at 25%, which vanished on the dark controls card, so
 *   the search list opened over it read as a pale patch of the card (round
 *   five lab, the maintainer's pick, 2026-12-11; record 0408).
 *
 * The glows are not on this scale: the tutorial's spotlight points at
 * something rather than lifting it. Nor is the marker popup's header
 * band, whose faint shadow is the card's own (`popupChrome.ts`, record 0123).
 */
export const ELEVATION = {
  none: 'shadow-none',
  raised: 'shadow-lg',
  overlay: 'shadow-overlay',
} as const

/**
 * Boxes that float over the map: the search field and its dropdown, the
 * Controls button, the legend, the chart tooltip.
 *
 * Most of those were already byte-identical. The legends were not — they ran a
 * darker fill and a darker border, so the map carried two different ideas of
 * "floating box" within a few hundred pixels of each other. There is one legend
 * box now (#454), the key and the layers sharing it.
 *
 * Its edge is the structural one every menu wears (`SURFACE_CHIP_CARD`), as
 * is every card's here and in `SURFACE_CARD`, so one floating card has one
 * rim (record 0222). The quiet `frame` token measures under the 3:1 a
 * boundary owes on the card's own fill (1.93:1 dark, 2.51:1 light), so no
 * floating card wears it.
 */
export const SURFACE_FLOATING =
  `bg-floating/95 border border-edge ${RADIUS.surface} ${ELEVATION.raised} backdrop-blur-sm`

/**
 * The ground every full page stands on: the app's root, the standalone pages'
 * frame, and the error boundary's fallback. The fallback is the one that forced
 * a name, because it replaces the whole tree it guards and so cannot borrow the
 * ground from the component that just failed. Three spellings of one fill are
 * how the three would come to disagree about what "the page" looks like.
 */
export const SURFACE_PAGE = 'bg-page'

/**
 * Opaque cards that sit above a scrim: the dialogs, the analysis overlay and
 * the tutorial's card. `ELEVATION.overlay` since #687, where it wore the `xl`
 * step alone; over the scrim the step hardly shows. A menu stands on the chip
 * card's surface instead (`SURFACE_CHIP_CARD.menu`, record 0201), and both
 * wear the same structural edge (record 0222).
 */
export const SURFACE_CARD =
  `bg-panel border border-edge ${RADIUS.surface} ${ELEVATION.overlay}`

/**
 * The results sheet on a phone: the panel parked over the map's bottom edge
 * rather than docked below it (#249).
 *
 * The same slate-800 the docked panel wears, so the results do not change colour
 * with the breakpoint, plus the two things that say it is standing on the map:
 * the slate-600 edge every box floating over the map already carries, and the
 * surface radius on the top corners only, since the bottom pair are off the
 * screen and a curve nobody can see is not a curve.
 *
 * `overflow-hidden` is what makes the radius real — the header bar inside is a
 * square slate-700 block and would paint straight over the corners without it.
 *
 * No shadow: Tailwind's shadows cast downward, where this surface has nothing to
 * fall on, and the edge is already the strongest boundary on the screen.
 */
export const SURFACE_SHEET =
  `bg-panel border-t border-frame rounded-t-xl overflow-hidden ${ELEVATION.none}`

/**
 * How a menu comes and goes (#714; record 0201): it fades in and slides 4px
 * from its trigger's side over 150ms, leaves the same way back, and does
 * neither where the reader asked their system for less. `MOTION.menu` is this
 * value; it is declared up here because the chip cards below wear it, and a
 * const read before its declaration is a temporal-dead-zone throw.
 *
 * The same animation in both directions, the maintainer's rule for motion.
 * `@starting-style` (Tailwind's `starting:`) gives a card the faded, shifted
 * style for the frame it mounts in, so the browser transitions it in with no
 * script. A close keeps the card mounted with `data-state="closing"`, which
 * transitions it back to that style, for as long as the transition runs
 * (`useExit`, which reads the time off the card rather than copying it). Its
 * presses pass through while it goes, so a reader who closed it by pressing
 * the map is not stopped by its ghost.
 *
 * Down from above, the way a card under its trigger drops, and back up as it
 * goes; a card that had to open above its trigger (`data-side="above"`, which
 * `Menu` writes) rises from below instead and sinks back.
 */
/** `MENU_MOTION`'s duration in milliseconds, which the chips' glide beside the controls card matches (record 0412). */
export const MENU_MS = 150

const MENU_MOTION =
  'transition-[opacity,translate] duration-150 ease-out starting:opacity-0 starting:-translate-y-1 ' +
  'data-[side=above]:starting:translate-y-1 data-[state=closing]:pointer-events-none ' +
  'data-[state=closing]:opacity-0 data-[state=closing]:-translate-y-1 ' +
  'data-[side=above]:data-[state=closing]:translate-y-1 motion-reduce:transition-none'

/**
 * The two cards a desk's map chips open (#714; record 0174), and since record
 * 0201 every desk menu: the legend card under Legend, the Layers menu under
 * Layers, and the card `Menu.tsx` draws for every other trigger, the search
 * list included. One fill and one edge for all, because they are twins:
 * controls that each open a card under them, so a reader takes each as what
 * that control opened, and two looks would ask them to find a difference that
 * is not there (TJ, 2026-10-18).
 *
 * The fill is the chips' own colour (`bg-floating`), opaque: under the
 * calendar the frosted 95% let the Analyze button show through, so every menu
 * and both chip cards went solid (TJ, 2026-10-20), and with nothing seen
 * through them the blur went too. The chips themselves keep the frosted fill.
 * The legend's edge is the structural one, `PANEL_EDGE`'s slate-500, which
 * reads 3.07:1 on the map's chrome. A menu's is the quieter frame since the
 * round five lab (the maintainer, 2026-12-11; record 0408): with the
 * structural edge, a menu was a bright outline around a fill only half a step
 * off the card's, and once its shadow shows, the depth is what parts it from
 * the legend card it opens across, as it parts it from the controls card.
 * The frame reads 1.93:1 on the slate-800 card and 2.51:1 on the light
 * theme's, under the 3:1 WCAG 1.4.11 asks of a component's boundary; a menu's
 * rows are named by their words rather than by the card's outline, so the
 * maintainer took the quieter look. The segment and the coverage well inside
 * the menu keep the recessed edge they wear on the panel.
 *
 * The depth is what differs: the legend rests on the map with the chips
 * (`ELEVATION.raised`), and a menu stands over it (`ELEVATION.overlay`), the
 * step every menu takes. Since PR 1048 a menu also stands a step lighter
 * (`bg-menu`): opened over the controls card, the search list and the Layers
 * menu wore the card's own slate-800 and read as one layer with it, where a
 * higher surface in a dark interface is a lighter one (the maintainer,
 * 2026-12-11). The step is the band's half step toward raised, because on
 * raised itself the soft ink a menu's headings and descriptions wear would
 * fall under 4.5:1; the light theme's floating fill is already lighter than
 * its panel, so the token is that there. The legend keeps the chips' fill: it
 * opens beside the card rather than over it, and the Layers menu that opens
 * across it needs the slate-800 under its outline for the 3:1 a boundary
 * owes. Two finished recipes rather than a base and a depth added at the
 * call site, so the linter can hold each card to its own.
 */
const CHIP_CARD_FACE = `border ${RADIUS.surface} ${MENU_MOTION}`
export const SURFACE_CHIP_CARD = {
  /** The legend card, which rests on the map like the chips. */
  key: `bg-floating border-edge ${CHIP_CARD_FACE} ${ELEVATION.raised}`,
  /**
   * Every menu, which opens over whatever is under it: a step lighter, the
   * overlay's depth, the quieter frame for its outline and a 1px light edge
   * inside its top (`inset-shadow-menu`), the round five lab's pick
   * (record 0408). The depth now parts it from the legend card it opens
   * across, where the structural edge did.
   */
  menu: `bg-menu border-frame ${CHIP_CARD_FACE} ${ELEVATION.overlay} inset-shadow-menu`,
} as const

/**
 * A map popup's card: the floating card's corners, its structural edge and
 * the overlay step, on the content box MapLibre builds, which has no call
 * site, so `map/mapPopups.ts` adds these classes to each popup as it opens.
 * The fill stays the popup's own (`--popup-surface` in `map.css`). MapLibre's
 * 3px corners and faint shadow sit in the base layer and lose to these
 * utilities, so a popup reads as the app's floating card (record 0222).
 *
 * The edge is a 1px ring outside the box rather than a border inside it: the
 * ranked card's cap (`RESULT_POPUP_MAX_WIDTH_PX`) holds its widest grid to
 * the pixel, and a border took 2px of that room, so a two-digit total
 * scrolled on a 360px phone. A ring composes with the shadow and draws the
 * same line a card's border does.
 */
export const POPUP_FACE = `ring-1 ring-edge ${RADIUS.surface} ${ELEVATION.overlay}`

/**
 * One card's anatomy, worn by the controls card at a desk and by every card
 * on the map alike (record 0416), so the two cannot drift apart again: the
 * maintainer found them close but not the same, on 2026-12-11, and asked
 * for one interface. One component wears them, `Card` in
 * `components/Card.tsx` (#1067), which draws the controls card and every map
 * card. Only their content differs: the controls
 * card's title is the app's name and its foot the document links, a map
 * card's title a place and its foot the italic line that says when it was
 * analyzed.
 *
 * - `frame`: 12px corners, the 1px edge as a ring outside the box (a ranked
 *   card's grid is held to the pixel, `POPUP_FACE`), and the overlay step.
 * - `head`: the head band from edge to edge, its corners the card's.
 * - `headAlone`: the head band of a card that is its head alone, a map
 *   label with no layer at its point: every corner the card's, and no rule
 *   or shade under it, since nothing stands below.
 * - `side`: 16px a side for the body, the head's title and the foot. A map
 *   card's × stands the same 16px in (`--popup-close-side` in `map.css`), and
 *   the controls card's theme button ends its foot there, so each stands in
 *   line with the sections' fold marks (records 0421 and 0423).
 * - `narrow`: a map card's 10px sides on a map under 412px wide, the map
 *   being a size container (`MAP_EDGE.publish`): there the ranked card is
 *   the map less 10px a side, and 16px sides would leave its grid 308px on
 *   a 360px phone, under the 318.2px a two-digit total needs, so it would
 *   scroll sideways. 412px is where the widest grid stops fitting 16px
 *   sides (`compactGrid`), so the sides narrow where the grid's insets do.
 *   `narrowBleed` takes a section heading back over the narrower sides.
 * - `foot`: a rule above, then the foot's one line at the sides.
 *
 * The section headings are `CARD_SECTION`'s.
 */
export const CARD = {
  frame: POPUP_FACE,
  head: `${CARD_HEAD_BAND} rounded-t-xl`,
  headAlone: 'bg-heading-band rounded-xl',
  side: 'px-4',
  narrow: '@max-[412px]:px-2.5',
  narrowBleed: '@max-[412px]:-mx-2.5 @max-[412px]:px-2.5',
  foot: 'border-t border-rule px-4 py-2',
} as const

/**
 * A map card's type (`components/MapCard.tsx`). Three sizes and no more: the
 * title at 13px, the body a step down at 12px so the details do not compete
 * with the thing they describe (and so the widest row, the coordinates, fits a
 * narrower card), and 11px for the one line that qualifies the rest, a
 * reading's source and date. In pixels rather than the ramp's steps because a
 * card's grid is measured to the pixel at these (`WIDEST_GRID_PX` in
 * `utils/popup/popupChrome.ts`), and one leading for all three, set once on the
 * card.
 *
 * `value` is every number's face: the card's own, with every digit one width
 * (record 0360), so a column of them lines up. `bold` is the card's one bold,
 * the app's 600 (record 0222): the title, the grid's heads, a line's key and
 * the ranked value. The colours are not here: they are the `--popup-*` values
 * `map.css` declares, which its hover rules swap.
 */
export const CARD_TEXT = {
  card: 'leading-[1.5]',
  title: 'text-[13px]',
  body: 'text-[12px]',
  small: 'text-[11px]',
  fine: 'text-[11px] italic',
  bold: 'font-semibold',
  value: 'tabular-nums',
  /** The score, a step over the title, so it is the first thing its section says (record 0366). */
  badge:
    'inline-flex h-[1.75em] min-w-[2.25em] flex-none items-center justify-center rounded-[6px] px-1.5 text-[16px] font-semibold tabular-nums',
  /** One factor's share of the score's bar, with the score's own number in the first. */
  segment: 'flex min-w-0.5 items-center justify-center text-[11px] font-semibold tabular-nums',
  /** A square of a layer's colour before the number it keys, edged as a legend's swatch is. */
  swatch:
    'mr-1 inline-block size-[0.8em] rounded-[2px] align-[-0.05em] shadow-[inset_0_0_0_1px_var(--popup-swatch-edge)]',
  /** The small bars and squares a card draws, rounded by a pixel or two, under any step of `RADIUS`: an hour of the strip, a loss's square or a value on its way, and the score's whole bar. */
  hour: 'rounded-[1px]',
  mark: 'rounded-[2px]',
  bar: 'rounded-[4px]',
} as const

/**
 * The accent, named by the jobs it does, because it does six.
 *
 * Every one of these was spelled at a call site before, in fourteen places
 * across five files, which is how the fill and the button that wears it came to
 * disagree about their own contrast. The rule this section exists to make
 * enforceable is in `tools/eslint/eslint.config.js`: **no component names a hue.** A component
 * says which job it is doing and the answer lives here.
 *
 * ## The fill is a custom shade, and it has to be (#167)
 *
 * White on sky-600 measured **4.02:1** against the 4.5:1 WCAG 1.4.3 asks of
 * normal-size text, and every site is 12-14px so no large-text allowance
 * applies. The fix is not a different step on Tailwind's scale, because there
 * is no step that works: the fill answers to 1.4.3 for its label *and* 1.4.11
 * for its own edge, those bound it from opposite sides, and the surviving
 * window is 0.0067 of relative luminance wide with nothing in it. sky-700
 * would fix the label and break the calendar, where the ends of a selected
 * range would sink into the band between them.
 *
 * So the accent fill is `sky-650`, defined in `index.css` — the midpoint of
 * that window, which is where the derivation lives. White reads 4.56:1 on it,
 * and it holds 3.20:1 on the panel, 3.04:1 on `DAY.range` and 3.91:1 on the
 * segment track. Resting states pass; the one that does not is the hover, for
 * a reason recorded on `fillHover` below.
 *
 * Two roads not taken, so they do not have to be rediscovered. Inverting the
 * polarity — a dark label on a brighter fill — clears everything with far more
 * room (7.43:1 text, 5.40:1 edge) and was rejected: white-on-blue is the app's
 * identity. Accepting 4.02:1 as a documented exception was the other, and is
 * what this replaced.
 *
 * The margins here are ~1.5% on two of the four constraints. That thinness is
 * the honest price of a white label on a blue fill, and it is why every number
 * above is pinned in `styles.test.ts`: the last time this recipe carried a
 * contrast claim in a comment the claim was simply wrong (it said 4.6:1), and
 * an entire accessibility sweep believed it.
 *
 * ## The light theme paints the same shade
 *
 * The light fill and mark are this sky-650 too (the maintainer's call on PR
 * #733), so the accent is one colour in both themes. On the light grounds the
 * label keeps its 4.56:1 and every edge has more room than the dark ones: 4.06
 * on the panel, 3.54 on the range band and 3.17 on its hover, the tightest.
 * Only the hover differs, for the reason on `fillHover` below. The accent as
 * text does not follow: sky-650 reads 4.06:1 on the light panel, under 4.5,
 * so `accent-ink` stays the darker `#00639b` there.
 */
export const ACCENT = {
  /**
   * A solid block filled with the accent, carrying a label: the chosen segment
   * of the ranking toggle, the When and Hours toggles, the ends of a day
   * selection, the numbered steps in the welcome dialog, and `BUTTON_PRIMARY`
   * below.
   *
   * The label color is not separable from the fill and must never be restated
   * at a call site — that is the whole failure this role was rewritten to end.
   * The shade is the only one that clears both rules; see `--color-sky-650` in
   * `index.css` for the derivation before changing either half.
   */
  fill: 'bg-accent text-on-fill',
  /**
   * The hover step for a fill that is a button: `BUTTON_PRIMARY` and the
   * inline `BUTTON_ACCENT`.
   *
   * In light it darkens, to `#00639b` (white 6.45:1): there the app's other
   * hovers darken too, so the direction that gains contrast is also the one
   * that matches.
   *
   * In dark it still lightens, matching every other hover there. That is the
   * one state left below AA: white on sky-600 is **4.02:1** against 4.5. It cannot
   * be fixed by lightening less, because with a white label *every* lightening
   * costs contrast — a conformant hover would have to darken, making the app's
   * one primary action the only control that dims under the pointer.
   *
   * Kept deliberately, and it is a strict improvement on what it replaced: the
   * hover used to be sky-500 at 2.71:1. 4.02:1 is also exactly the ratio the
   * *resting* fill carried before #167, so no state is worse than what the app
   * already shipped, and the state you read while not touching it now passes.
   */
  fillHover: 'hover:bg-accent-hover',
  /** The accent as a bare graphic with nothing on it: the progress bar's fill. */
  mark: 'bg-mark',
  /**
   * Native checkbox and radio tint, at the one size every one of them wears.
   * Six inputs across three files had the tint, and five of the six the size;
   * the chart's metric radio had drifted to the browser default.
   */
  input: 'accent-mark h-3.5 w-3.5',
  /** Resting accent text that is not a link: the table's detail-sort arrow. */
  text: 'text-accent-ink',
  /**
   * The one hover (record 0251): under the pointer a control's label or glyph
   * takes the accent ink. Every button, trigger, segment, map button and bare
   * glyph wears this and spells no hover of its own; the linter's
   * `style-hover-accent-only` fails a `hover:text-` in any other colour. Not
   * on a disabled control, and not on an open trigger, which is lit in the
   * accent fill and keeps the label-on-fill ink under the pointer.
   */
  hoverText: 'not-disabled:not-aria-expanded:hover:text-accent-ink',
  /**
   * The accent on a boundary rather than a fill, for a box whose field holds
   * focus, whose edge is drawn over its contents (`MAP_PILL`). Keyed on the field, so a button in the same box that was just
   * pressed does not light the edge as if the reader were typing. No control
   * lights its edge under the pointer (record 0251).
   */
  edgeFocus: 'has-[input:focus]:after:border-accent-ink',
} as const

/**
 * A results header's resize grip (record 0251): a hit strip at the column's
 * right edge whose mark is a 2px line drawn by its `before`, in the edge ink
 * at rest and the accent under the pointer, as every control's mark is. The
 * line was the strip's own border, the one hover left lighting an edge.
 */
export const COLUMN_GRIP =
  'absolute inset-y-0 right-0 w-1.5 cursor-col-resize touch-none ' +
  "before:absolute before:inset-y-0 before:right-0 before:w-0.5 before:bg-edge/40 before:content-[''] " +
  'hover:before:bg-accent-ink'

/**
 * The bar between two results panels (`ResizeGrip`), which a drag resizes and
 * a double press resets. Its pill is the mark, and under the pointer the pill
 * lights in the accent, as a column's grip does (`COLUMN_GRIP`, record 0251).
 * The bar took the raised-hover fill and the pill brightened to `ink-mid`
 * until 2026-10-30, a second hover beside the grips in the table's header.
 */
export const RESIZE_GRIP = {
  bar:
    `${TAP.grip} flex-shrink-0 h-2 flex items-center justify-center cursor-ns-resize touch-none ` +
    'bg-raised border-t border-b border-frame group',
  pill: `w-10 h-0.5 ${RADIUS.pill} bg-edge group-hover:bg-accent-ink transition-colors`,
} as const

/**
 * The visible keyboard-focus indicator for interactive controls.
 *
 * Fires only on focus-visible, not on pointer focus, so mouse users see no
 * change while keyboard users get a clear outline. The outline is 2px with a
 * 2px offset, and uses sky-400 which comfortably clears the 3:1 boundary
 * contrast on the slate-800 panel.
 */
export const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink'

/**
 * `FOCUS_RING` drawn inside the element's edge rather than 2px outside it: the
 * results table's sortable headers.
 *
 * A header sits in a sticky bar at the top of a scroll box, so an outer ring
 * loses its top edge to the box's clip, the first column loses its left edge
 * the same way, and the bottom edge lands on the first row, whose metric
 * cells wear band fills this role cannot measure against. Drawn inside, the
 * whole ring stands on the bar's own slate-700, where sky-400 is 4.75:1. The
 * ring never reaches a row, so a hovered one (slate-700 at 30% over the
 * slate-800 sheet, 6.10:1) cannot hide it either. Same width and colour as
 * `FOCUS_RING`, so a keyboard reader meets one indicator in two placements.
 */
export const FOCUS_RING_INSET =
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink'

/**
 * What a control looks like when it does not apply.
 *
 * One role rather than a pair of utilities re-spelled at each call site, which
 * is what it was in four places before the model picker needed a fifth. Faded
 * rather than hidden: a control that vanishes takes its label and its last value
 * with it, and a reader who set that value is owed the sight of it. No color of
 * its own, so it composes over any button or field role without racing it by
 * stylesheet order.
 */
export const DISABLED = 'disabled:opacity-40 disabled:cursor-not-allowed'

/**
 * Every state a control that opens something wears, and the one place they
 * are spelled (record 0251): the hover, the open state, the faded look while
 * it does not apply, and the keyboard's ring. A trigger's shape (`CHIP_FACE`,
 * `TRIGGER_FIELD`, `ACTION_ITEM`) is its surface, size and resting ink alone,
 * and ends in this, so no two triggers can answer the pointer, the keyboard
 * or an open menu two ways. A field showed an accent edge while its menu was
 * out, and again after it closed with the keyboard back on it, because it was
 * built on the text input's focus edge; the maintainer found it beside the
 * Columns button, lit whole, four rounds into making them one (2026-10-30).
 *
 * Open is `ACCENT.fill`'s two classes as `aria-expanded` variants, which sort
 * after the resting ink, and the accent edge where a shape has one. No focus
 * state but `FOCUS_RING`'s, which shows for the keyboard alone: a menu that
 * closes hands the keyboard back to its trigger, and a pointer that picked a
 * row sees nothing more than it did before it opened the menu.
 */
const TRIGGER_STATE =
  `transition-colors ${ACCENT.hoverText} aria-expanded:bg-accent aria-expanded:text-on-fill ` +
  `aria-expanded:border-accent ${DISABLED} ${FOCUS_RING}`

/**
 * The full-width primary action: the modals' dismiss buttons.
 *
 * It had been written out three times and had drifted into two radii, with the
 * coarse-pointer padding on only one of the three. Call sites append their own
 * disabled/layout classes; nothing here is a size or color they should restate.
 *
 * It composes `ACCENT.fill` rather than restating a fill of its own. Spelling it
 * out separately is exactly how the button and the blocks it is supposed to
 * match ended up one shade apart, and how #167's contrast bug outlived the
 * sweep that was meant to catch it.
 *
 * Its own coarse-pointer padding is gone. It reached 44px by a number derived
 * from this role's font size, so it was a target only as long as nobody
 * restyled the label. `TAP.action` states a finger's height directly, and
 * states it the same way as every other control in the app (#160).
 *
 * The utility itself is deliberately not named above. v4 scans this file as
 * raw text, so quoting a class we just deleted puts its CSS back in the
 * bundle — the same trap the RADIUS comment warns about, and one this change
 * fell into before the built stylesheet was read.
 */
export const BUTTON_PRIMARY =
  `${TEXT.cta} ${TAP.action} w-full py-2.5 ${RADIUS.surface} transition-colors ` +
  `${ACCENT.fill} ${ACCENT.fillHover} ${FOCUS_RING}`

/**
 * The secondary action standing next to something else: Clear under the
 * polygon status, Cancel on the analysis overlay.
 *
 * The two were already the same size at the same padding on the same
 * slate-800 background, and differed only in whether they wore a fill or a
 * border — so a phone user met a filled button in the panel and an outlined
 * one on the overlay for the same kind of action. Buttons in this app are
 * fills and fields are bordered, so the fill stays and the border goes.
 *
 * It carries `TAP.action` now, which is what #160 was waiting for: the whole
 * point of deferring it was to size every control in one pass rather than
 * leave a second one padded on its own.
 */
export const BUTTON_SECONDARY =
  `${TEXT.control} ${TAP.action} px-3 py-1.5 ${RADIUS.control} transition-colors ` +
  `bg-raised hover:bg-raised-hover ${FOCUS_RING}`

/**
 * The leading action of an inline pair: Done, with Clear beside it, ending the
 * map's draw mode (#118).
 *
 * `BUTTON_PRIMARY` is the panel's one full-width call to action and cannot be
 * this — a `w-full` button cannot stand next to anything — but a Done that
 * looked exactly like the Clear beside it would leave the pair with no order,
 * and Clear is the destructive one. So: `BUTTON_SECONDARY`'s box, because the
 * two sit side by side and must read as one pair, wearing the accent fill that
 * marks the primary action everywhere else.
 *
 * The size is set bare rather than by composing `TEXT.control`: that role
 * carries a colour of its own, which would race `ACCENT.fill`'s white by
 * stylesheet order and could not be overridden here. (The error box's
 * `BUTTON_DANGER` first fell into exactly that, and `styles.test.ts` pins the
 * rule since; the role itself went with #736, which made Analyze the one
 * retry.)
 */
export const BUTTON_ACCENT =
  `text-xs ${TAP.action} px-3 py-1.5 ${RADIUS.control} transition-colors ` +
  `${ACCENT.fill} ${ACCENT.fillHover} ${FOCUS_RING}`

/**
 * A word marking the row it sits in, not a control: "Recommended" on the
 * default forecast model.
 *
 * Filled rather than tinted, which is the whole reason it exists. Accent *text*
 * is the app's quiet accent — the table's sort arrow, a link on hover — and in
 * a list of eight rows that are all mostly text it reads as more text. A badge
 * has to survive not being read, so it takes the fill.
 *
 * `TAP.action` is deliberately absent: this is the one accent-filled thing in
 * the app you cannot press, and growing it to 44px would make it look like the
 * one thing in its row that you can.
 *
 * `ACCENT.fill`'s white on `--color-sky-650` measures 4.56:1, so the label
 * clears AA at this size without the fill needing a shade of its own.
 *
 * The type is spelled out rather than composed from `TEXT.overline`, for the
 * same reason `BUTTON_ACCENT` above spells its size: that role carries
 * slate-300, which would race `ACCENT.fill`'s white by stylesheet order rather
 * than by class order, so the winner would not be decidable from this line.
 * `styles.test.ts` caught exactly that when this was written the short way.
 * The size is `MICRO_SIZE` itself rather than a number of its own, so it
 * follows the ramp's smallest step (#687). Sentence case since record 0304,
 * like every heading: the fill already sets it apart.
 */
export const BADGE_ACCENT =
  `${MICRO_SIZE} font-semibold ` +
  `${ACCENT.fill} ${RADIUS.pill} px-1.5 py-0.5`

/**
 * The box a chip sits in, which is the same box in either state.
 *
 * The right padding is the chip's rather than the label's: the label sits
 * against the × with nothing between them but the glyph's own inset, so the
 * gap a reader sees is 4px — half of what `CHIP.remove`'s 20px box leaves
 * around an `ICON.chip` cross — rather than the 16px two `px-2` halves put
 * there.
 */
const CHIP_SHAPE = `inline-flex max-w-full items-center ${RADIUS.control} pr-1 text-xs`

/**
 * A chip naming one selected member of a set: the forecast models the picker
 * has selected, of which exactly one is in force.
 *
 * Two states, and the pair is the point. `active` marks the member in force —
 * the model that RANKS the field — and wears `ACCENT.fill`, the same fill the
 * chosen half of a segmented control wears, because it states the same fact
 * about the same kind of set. `rest` is every other selected member.
 *
 * Colour is not the only channel separating them, and it cannot be: the accent
 * fill against the neutral chip beside it measures 2.27:1, under the 3:1 that
 * WCAG 1.4.11 asks of a boundary carrying meaning on its own. A resting chip
 * SHOWS its remove ×, an active one shows the same slot empty, and the row
 * carries a header naming what the highlight means, so the state survives a
 * reader the fill does not reach. The labels are above the text floor in both
 * states — white on `--color-sky-650` is 4.56:1 (the derivation is in
 * `index.css`) and slate-200 on slate-700 is 8.4:1.
 *
 * The size is spelled bare rather than composed from `TEXT.control`, for the
 * reason `BADGE_ACCENT` above spells its own: that role carries slate-200,
 * which would race `ACCENT.fill`'s white by stylesheet order rather than by
 * class order, so the winner would not be decidable from this line.
 */
export const CHIP = {
  /** A selected member that is not the one in force. */
  rest: `${CHIP_SHAPE} bg-raised text-ink`,
  /** The member in force. */
  active: `${CHIP_SHAPE} ${ACCENT.fill}`,
  /**
   * The label, which is also the control that puts that member in force. Left
   * padding only: its right edge is the gap before the × and the shape above
   * owns that, so a chip is as wide as its name plus its control rather than
   * as wide as four paddings.
   */
  label: `min-w-0 cursor-pointer truncate py-1 pl-2 ${FOCUS_RING}`,
  /**
   * The box of the × that deselects it, which wears the dismiss role
   * (`ICON_DISMISS.button`, record 0369): 20x24, drawn on every chip whether
   * or not it can act, so the row cannot resize when the highlight moves.
   *
   * 20 is narrower than the 24x24 WCAG 2.5.8 asks of a target, and the height
   * is what keeps the chip a chip — a 24px-wide box put ~16px of nothing
   * between the last letter and the glyph. So the BOX stays 20 and the role's
   * invisible square makes the target 24. Under a finger `touch:w-6` takes the
   * box to 24 too and the negative margin takes the four pixels back out of
   * the layout.
   */
  remove: 'h-6 w-5 touch:-mx-0.5 touch:w-6',
  /**
   * A list's count or an area's size after its name in a Destinations chip
   * (PR 1048), in the lifted caption's ink, measured on the raised fill a
   * chip wears, where a middle dot used to stand between the two.
   */
  count: 'text-ink-mid',
} as const

/**
 * A button floating over the page rather than sitting in a panel: the skip
 * link's look while it has the keyboard (`SKIP_LINK`).
 *
 * It was the map's two buttons' too, Controls and Layers in the desk's column,
 * until #714 gave a desk the phone's chips (`CHIP_FACE`). The skip link kept
 * it: it is one word on the floating surface, pressed with a keyboard, and a
 * chip's capsule would read as one more chip in the map's row.
 *
 * Its label is `CONTROL_SIZE`, colorless, so the ink below does not race it by
 * stylesheet order. It takes `SURFACE_FLOATING` whole and adds what
 * pressability needs: the accent label on hover (record 0251), and a pressed
 * state. Layout stays
 * at the call site, the way `FIELD` leaves padding to the control that wears
 * it.
 */
export const BUTTON_FLOATING =
  `${SURFACE_FLOATING} ${CONTROL_SIZE} font-semibold text-ink-strong transition-colors ` +
  `${ACCENT.hoverText} active:bg-raised ${FOCUS_RING}`

/**
 * The preview-deployment banner, the one surface that is deliberately loud.
 *
 * It lived as a local constant inside its own component, which is the same
 * bespoke-recipe problem as the accent had, just with only one call site to
 * drift from. White on red-600 reads 4.76:1, so it clears AA as it stands.
 *
 * Docked, so `ELEVATION.none` (#687): it sits in the page above the panel and
 * the map like the panel sits beside the map, and it was the one docked
 * surface casting a shadow.
 */
export const BANNER_PREVIEW =
  'flex-shrink-0 bg-red-600 text-on-fill text-center text-xs sm:text-sm ' +
  `font-semibold py-1.5 px-4 ${ELEVATION.none}`

/**
 * An icon that acts on hover: the table's external-destination links.
 *
 * slate-500 is 3.1:1 on the panel, which is the floor for an icon rather than
 * the 4.5:1 asked of text — these carry no label and are recognized by shape.
 */
/**
 * A legend swatch that carries a letter.
 *
 * The smoke overlay's three densities are one hue at three opacities, and the
 * whole encoding is that opacity — so the three have to be readable AGAINST
 * each other, which they cannot be stacked one per row. Side by side as
 * lettered chips they read as the ramp they are, in one row instead of four.
 *
 * The letter is dark rather than light because the fill it sits on is pale at
 * every density; that colour lives here rather than at the call site for the
 * usual reason, and so does the size, which is `GLYPH_SIZE`, the named
 * exception under the ramp's floor. It was 9px in a 14px box, the one 9px
 * text in the app; a 10px letter does not fit a 14px box inside its own
 * border, so the box grew to 16px instead (#687). The other keys stay 14px:
 * this one is three chips side by side, read against each other.
 *
 * The one palette step left in this file, and it is the same in both themes
 * (#706): the chip's fill is the smoke layer's own colour, which the theme
 * does not touch because the map does not change, so the letter on it does
 * not either.
 */
const SWATCH_GLYPH = `${GLYPH_SIZE} font-semibold text-slate-900`
export const SWATCH_CHIP = `inline-flex h-4 w-4 items-center justify-center ${RADIUS.control} border ${SWATCH_GLYPH}`

/**
 * A legend swatch for a scale of numbered levels: the avalanche danger scale's
 * five (#1062), joined into one strip inside one edge, so it reads as a scale
 * and the darkest level still has an edge on the dark card. Joined and 70px
 * wide, which the row holds with room to spare: a desk's legend card is
 * 227.5px (`CHIP_CARD_W.key`), 205.5 inside its padding and its edge, and the
 * layer's name takes 102 of that and the row's gap 8 (the name measured on
 * the preview, 2026-12-18). `cell` carries no ink: each level's comes with its fill
 * (`dangerSwatch`). `badge` is the box one level alone stands in before its
 * name in the results table, which `IconDangerLevel` fills with a square or a
 * triangle, and a wildfire's or a closure's warning in the same box, so every
 * triangle is one size (#1120). It sets no type, its number being drawn in the icon, and 18px
 * leaves the triangle room for the number under its point without making a
 * rated row taller than its neighbours. The pixel down centres it on the
 * name's lowercase (measured on the preview, 2026-12-18).
 */
export const SWATCH_LEVELS = {
  strip: `inline-flex h-4 w-17.5 flex-shrink-0 overflow-hidden ${RADIUS.control} border`,
  cell: `flex flex-1 items-center justify-center ${GLYPH_SIZE} font-semibold`,
  badge: 'relative top-px inline-flex h-4.5 w-5 align-text-bottom',
  /** The same box on a card's section heading, a flex row that centres it. */
  badgeAlone: 'flex h-4.5 w-5 flex-none',
} as const

/**
 * A legend swatch that is a starburst with its hour drawn on it: the fire
 * detections' three age bands (#799), one line like the smoke key's three
 * chips. The icon is `IconFireAge`, coloured from `utils/fireActivity.ts`,
 * which owns the bands' colours and the shape; this is only the box it fills.
 *
 * 16px, `SWATCH_CHIP`'s box, so the two keys read as one family (the
 * maintainer, 2026-10-29). No type: the hours are paths in the icon, digits
 * 8.5px tall in a 1px stroke on the ink body, because 10px type on the star
 * was text laid over a shape, and the maintainer picked the drawn icon over
 * three rounds of labs (record 0246). `relative` holds the chip's hidden
 * words, which are absolutely placed, inside its own box.
 *
 * The digits are the band's fill on the layer's ink, 5.66, 7.73 and 13.27:1;
 * the icon's edge is its rim on the dark card, 4.73, 6.46 and 11.09:1, and
 * its ink body on the light card, 16.64:1 (`styles.test.ts` holds each).
 */
export const SWATCH_STAR = 'relative inline-flex h-4 w-4 flex-shrink-0'

/**
 * A legend swatch for a layer that draws LINES: a 14px dashed rule with no
 * fill, the width of a single-value key (the fire's and the area closure's
 * 14px squares) so it lines up in the same column.
 *
 * The closed-trail layer (#550) is a dashed line on the map, and a filled
 * square beside its label would say "area", which is the other closure layer's
 * key. Two pixels thick against the map's 2.5, because at 14px long a heavier
 * rule reads as a bar. The colour is the layer's own, passed in as a value for
 * `SWATCH_EDGE`'s reason: the border IS the swatch here, and a colour class
 * beside an inline one would resolve by stylesheet order.
 */
export const SWATCH_LINE = 'inline-block w-3.5 flex-shrink-0 border-t-2 border-dashed'

/** A legend swatch of two tones side by side, each a 14px square's width: the Cloud deck layer's (record 0435). */
export const SWATCH_TWO_TONE = `inline-block h-3.5 w-7 flex-shrink-0 ${RADIUS.control} border`

/**
 * A legend key that is a SCALE rather than one colour, drawn as a strip across
 * the box: the snow depth overlay's eleven bands (#446) and, since #454, each
 * of the five ranking metrics' six.
 *
 * A single-value layer keys on the 14px chip beside its label. A banded scale
 * cannot be said that way — eleven chips in a 164px row are 13px each with
 * nothing under them to read — and a row per band is eleven rows for snow and
 * seven lines for a metric, on a map that can be 161px tall on a phone. So a
 * scale takes the box's whole width and buys ONE line whatever the band count.
 *
 * **The numbers live inside it** (TJ, 2026-09-17). Under it they cost a second
 * line per scale, which with two scales on screen is 16px of a map a phone can
 * only give 161 to. So the strip is the grid its numbers sit in, and the height
 * is what a 10px numeral needs rather than what a colour bar does.
 *
 * The fill is the scale's own, passed in: `colors.ts` and `snowDepth.ts` are
 * where a band's colour is decided, and a fill named here would be a second
 * opinion about a picture already on the map. `overflow-hidden` is what clips
 * {@link SWATCH_RAMP_SCRIM} to the strip's own corners.
 */
export const SWATCH_RAMP =
  `relative grid items-end h-5 w-full overflow-hidden ${RADIUS.control} border`

/**
 * The band the numbers stand on, inside the strip.
 *
 * **Ink on a ramp needs a ground, and this is a measurement rather than a
 * style.** A metric ramp runs from cyan-300 to purple-500 in one strip, so no
 * single ink clears AA across it: white measures 1.45:1 on `#67e8f9` and
 * slate-900 measures 2.04:1 on `#5720c3` (2026-09-17, over all five metric
 * ramps and the eleven snow bands). A scrim is what gives every number one
 * ground to be read against — slate-200 on this one measures **6.48:1** at its
 * worst, on that same cyan-300, where a text-shadow would be carrying the
 * legibility and no test could measure it.
 *
 * It takes the strip's lower 11px and leaves the colour the upper 7, which is
 * within a pixel of the whole strip before the numbers moved in. Full width
 * rather than a chip per number, so the numbers read along one baseline on one
 * ground instead of as four dark blocks punched through a six-band scale.
 */
export const SWATCH_RAMP_SCRIM =
  'pointer-events-none absolute inset-x-0 bottom-0 h-[11px] bg-recessed/70'

/**
 * One number on that band: 10px, `GLYPH_SIZE`, on the scrim. It stayed at 10
 * when the ramp's floor rose to 11 (#687), because the band is measured for a
 * 10px numeral and the strip's height for the band.
 *
 * `relative` lifts it over the scrim, which is a later sibling in paint order.
 * `leading-none` is what lets a 10px numeral sit in an 11px band at all, and
 * the 2px of side padding keeps the first and last numbers off the strip's own
 * edges without moving a centred one, which pads symmetrically.
 */
export const SWATCH_RAMP_TICK =
  `relative whitespace-nowrap px-0.5 pb-px ${GLYPH_SIZE} leading-none text-ink`

/**
 * The edge every legend swatch wears, as a VALUE rather than a class.
 *
 * A CSS variable rather than a hex since #706, so it follows the theme without
 * the legend re-rendering: an inline `border-color` resolves `var()` the way a
 * class does. Its dark value is the v3 slate-600 it always was, and its light
 * value the light theme's outline (`--ui-swatch-edge` in `index.css`). It is
 * the app's quiet outline, the line `SURFACE_FLOATING` draws — a swatch is
 * chrome holding somebody else's colour, so its border is the app's and its
 * fill is not. It has to be a value because the fill beside
 * it is one: Tailwind resolves two competing colour utilities by stylesheet
 * order, so a border colour class on a span carrying an inline
 * `borderColor` would be a race rather than a rule. It was this hex spelled at
 * four call sites in `App.tsx` until #454.
 */
export const SWATCH_EDGE = 'var(--ui-swatch-edge)'

export const ICON_ACTION = `text-ink-faint ${ACCENT.hoverText}`

/**
 * The framed button's face: a raised square with a frame, the glyph centred
 * in it (TJ 2026-10-30). A button's shape says where it stands: a circle
 * floats on the map with nothing behind it (`MAP_ROUND_BUTTON`, the Legend
 * and Layers chips), and every icon button that stands by itself inside the
 * panel, a sheet, a card or a popup is a square. `map.css` draws the marker
 * popup's × in the same face, since MapLibre injects that button.
 */
const FRAMED_FACE =
  `flex flex-shrink-0 items-center justify-center ${RADIUS.control} border border-frame bg-raised text-ink-strong`

/**
 * A press area of at least 24px whatever the box (WCAG 2.5.8), and 32px under
 * a finger (record 0223): an invisible square centred on the glyph. A
 * pseudo-element rather than a bigger box, so a 22px square still lines up
 * with the 22px field beside it and a chip's × keeps the chip's width.
 */
const PRESS_AREA =
  "relative before:absolute before:left-1/2 before:top-1/2 before:-translate-x-1/2 before:-translate-y-1/2 before:content-['']"
const PRESS_24 = `${PRESS_AREA} before:size-6 touch:before:size-8`

/**
 * The two icon-button roles (PR 1048, task 9; record 0369). Where the × alone
 * was drawn at 10, 12 and 16px in eleven looks, an icon button is now one of
 * two things, and the linter's `icon-button-role` check fails a button
 * around a close, plus or chevron glyph that names neither:
 *
 * - **Framed**: a button that stands by itself. A card's close, the chart's
 *   add button and its pinned card's close, and the results' collapse
 *   chevron; the chart's layout trigger and the footer's theme trigger wear
 *   the face as menu triggers (`MENU_TRIGGER`). The glyph is 16px. `button`
 *   is 22px, a field's height, so it stands level with the picker beside it.
 *   The controls card's header close went in PR 1048, when the card took the
 *   legend's way of shutting, from the button that opened it.
 * - **Dismiss**: a bare × inside the thing it removes: a chip, a chart
 *   panel's metric, the search's text, a message, the tutorial's card. The
 *   glyph is 12px, in the soft ink, the accent under a pointer. The call site
 *   adds the box its host needs (`CHIP.remove`, `CHART_PICKER.x`,
 *   `MESSAGE_LIST.dismiss`); `segment` is the × that is a segment of a
 *   field, whose focus ring is drawn inside it.
 *
 * Three buttons stay out on purpose: the × on a table row, shown on hover
 * only (`TABLE.removeFace`), the map's round buttons, which are their own
 * family, and the player's round play button (`TRANSPORT_PLAY`).
 */
export const ICON_FRAMED = {
  button: `${FRAMED_FACE} ${PRESS_24} size-5.5 touch:size-8 transition-colors ${ACCENT.hoverText} ${FOCUS_RING}`,
  // An arrow in the row a phone turns the Summary's card from (record 0482):
  // 40px, because a thumb presses it again and again, with its glyph to match.
  thumb: `${FRAMED_FACE} size-10 [&_svg]:size-5 transition-colors ${ACCENT.hoverText} ${FOCUS_RING}`,
  // A framed button standing in a line of text, pulled into the line by its
  // margins so the row stands no taller than the glyph's 16px did: the 22px
  // square less 3px each way, the 32px touch square less 8. The results'
  // collapse chevron and the pinned chart card's × (`CHART_CARD.unpin`).
  inLine: '-my-[3px] touch:-my-2',
  // A map card's link out of a layer's section, at the right of its lines
  // (#1120), its edge on the fold's over it. 24px at both widths, because
  // what it and its 6px gap take is what is left to the lines: at 36px, three
  // of the names the layers carry wrapped on a desk's card that fit without
  // it, and at 24 none do (440 names measured 2026-12-18). The press reaches
  // 40px, over the body's own padding, which holds nothing else to press.
  link: `${FRAMED_FACE} ${PRESS_AREA} before:size-10 size-6 transition-colors ${ACCENT.hoverText} ${FOCUS_RING}`,
  /**
   * The results' collapse chevron on a phone (record 0443), on a band of the
   * face's own `raised` fill, where a framed button showed only its faint
   * frame: the panel's fill and the control edge, the two the buttons in the
   * row under it wear, so it reads as one of them. At its full 32px in the
   * row, with no margin pulling it in.
   */
  onBand:
    `flex size-8 flex-shrink-0 items-center justify-center ${RADIUS.control} border border-edge bg-panel ` +
    `text-ink-strong ${PRESS_24} transition-colors ${ACCENT.hoverText} ${FOCUS_RING}`,
  glyph: 'control',
} as const

const DISMISS_FACE =
  `${PRESS_24} flex flex-shrink-0 cursor-pointer items-center justify-center leading-none text-ink-soft ` +
  `transition-[color,opacity] ${ACCENT.hoverText}`

export const ICON_DISMISS = {
  button: `${DISMISS_FACE} ${FOCUS_RING}`,
  segment: `${DISMISS_FACE} ${FOCUS_RING_INSET}`,
  glyph: 'chip',
} as const

/**
 * The (i) beside a name: a 24px box, 32 under a finger, with the control
 * radius for its focus ring. It names no colour. In the app the call site
 * adds one (`ICON_ACTION`). On a card on the map the ink is the card's glyph
 * ink, set by `components/MapCard.tsx`, because its glyphs light under a
 * pointer through `map.css`'s `data-popup-glyph`, the way the band's link-out
 * does. The `touch:` utilities are allowed here and nowhere a component
 * spells one. It was `CARD_FOLD`, the box a section's chevron stood in too,
 * until that took the ×'s frame (`CARD_SECTION.press`, record 0420).
 */
export const INFO_BUTTON = `flex h-6 w-6 shrink-0 items-center justify-center ${RADIUS.control} transition-colors ${FOCUS_RING} touch:h-8 touch:w-8`

/**
 * The resize handle in a card's bottom-right corner (#832, TJ 2026-11-03): a
 * 16px box at a desk, its grip drawn in the corner 2px in from both edges,
 * and the 32px of a phone's controls under a finger (record 0223), grown up
 * and to the left so it never reaches past the card: over the body's last
 * corner by 16px each way, since the body ends on the grip's 16px alone
 * (`CARD_BODY_END`, TJ 2026-11-04). It names no colour, for
 * `INFO_BUTTON`'s reason: its ink is the card's glyph grey
 * (`components/MapCard.tsx`), lit under a pointer through
 * `map.css`'s `data-popup-glyph`. No focus ring, because it is pointer-only
 * and never focused. `touch-none` keeps a finger's drag from scrolling or
 * zooming the page under it.
 */
export const CARD_RESIZE =
  'absolute bottom-0 right-0 flex h-4 w-4 items-end justify-end p-0.5 cursor-nwse-resize touch-none select-none transition-colors touch:h-8 touch:w-8'

/**
 * The bottom of a card's body, which ends the card since its action moved to
 * the title row (TJ, 2026-11-04): the grip's own 16px box, at a desk and
 * under a finger, so at a desk the handle in the corner stands below the
 * last section rather than over a folded heading's chevron or a grid's last
 * number. Under a finger `CARD_RESIZE`'s 32px box rises 16px over the
 * body's last corner, the grip staying in the card's corner, since a 32px end
 * reads as an empty section under a folded heading. The chevron on the last
 * heading loses its box's bottom 16px across its right 22px to the handle
 * there (the box runs 10px past the chevron's, to the card's edge), and
 * keeps the rest. Its own role so the two heights are spelled side by side
 * and `styles.test.ts` holds them.
 */
export const CARD_BODY_END = 'pb-4'

/**
 * A card's title row, at least as tall as the × MapLibre stands in its corner
 * (`map.css`: 1.375rem at a desk, 2rem under a finger), so the title, the
 * card's one button and the × share a centre line (TJ, 2026-11-04). The band
 * starts the row at the ×'s own 0.375rem inset for the same reason.
 */
export const CARD_TITLE_ROW = 'min-h-5.5 touch:min-h-8'

/**
 * The name in that row, on up to two lines and then cut (the maintainer,
 * 2026-12-20, record 0483): one line cut "Grand Rapids" short beside the
 * button. Its first line stands on the row's centre line with the link, the
 * button and the ×, which stay level with it: the room the row has over the
 * title's 19.5px line (13px at 1.5), split above and below, so 1.25px at a
 * desk's 22px row and 6.25px at a finger's 32px.
 */
export const CARD_TITLE_NAME = 'min-w-0 line-clamp-2 [overflow-wrap:anywhere] pt-[1.25px] touch:pt-[6.25px]'

/**
 * A card's one action, `add` or `remove`, in its title row left of the ×
 * (TJ, 2026-11-04, the card button lab's treatment 6), where it was a foot of
 * its own under the body. `BUTTON_ACCENT`'s look, its fill, label, type,
 * corners, hover and ring, at the ×'s height rather than the panel button's
 * 28px, so the row does not grow at a desk; 32px under a finger, every phone
 * control's (record 0223).
 *
 * One width for both words: `Remove`'s, measured, with 8px a side and the
 * edge (`w-16`, 64px; `styles.test.ts` holds it to the word). A press on
 * `Add` turns the card pending and its button into `Remove`, and two widths
 * would move the title's ellipsis under the reader's pointer (TJ,
 * 2026-11-04: no flapping between sizes).
 *
 * The 1px edge is the accent ink, because the fill alone reads 2.72:1 off
 * the dark header band it stands on, under the 3:1 a control's boundary
 * owes (light passes at 3.43:1; measured 2026-11-04); the accent ink reads
 * 5.69:1 and 4.85:1 on that band, the ratios the band's link-out glyph
 * lights to. Spelled here
 * rather than composed from `BUTTON_ACCENT`, whose padding and tap target
 * would race these by stylesheet order.
 *
 * `remove` is the same button in red (record 0444), so the one that takes a
 * place away does not look like the one that adds it. The fill is a token of
 * its own (`danger-fill`), since the `danger` ink is a text colour, too light
 * in the dark theme to hold a white label: the label reads 6.47:1 on it in
 * both themes. The edge is that ink, 4.3:1 dark and 7.05:1 light on the band
 * (measured 2026-12-15).
 */
const CARD_ACTION_SHAPE =
  `flex h-5.5 w-16 shrink-0 items-center justify-center whitespace-nowrap border px-2 text-xs ` +
  `${RADIUS.control} transition-colors ${FOCUS_RING} touch:h-8`
export const CARD_ACTION = {
  add: `${CARD_ACTION_SHAPE} border-accent-ink ${ACCENT.fill} ${ACCENT.fillHover}`,
  remove: `${CARD_ACTION_SHAPE} border-danger bg-danger-fill text-on-fill hover:bg-danger-fill-hover`,
} as const

/**
 * A glyph drawn inside a field rather than beside it: the chevron a field
 * trigger reserves its room for (`MENU_CHEVRON.field`). It has no ink of its
 * own, so it takes its trigger's, as every trigger's chevron does (record
 * 0251).
 *
 * `pointer-events-none` is the load-bearing part — the arrow overlays the
 * control it decorates, and without it the one place a user aims for is the one
 * place that does not open the dropdown.
 */
const ICON_ADORNMENT = 'pointer-events-none absolute right-2 top-1/2 -translate-y-1/2'

/**
 * How big a drawn glyph is, for every icon in `components/icons.tsx`.
 *
 * A ramp rather than one size, because the app's icons are not all the same
 * kind of object: some stand beside a control's label, one is a mark inside a
 * sentence, and the smallest live inside a disc or a chip that is itself
 * smaller than a control. The step is set by the box the glyph sits in.
 *
 * It is a role and not a call-site class for the reason every size here is:
 * nineteen inline SVGs drew their own before #386, and the same cross came out
 * at three sizes and two stroke weights.
 *
 * Four steps, all of them on Tailwind's scale. It was five: the magnifier sat
 * a pixel under `control` and the same chip cross was drawn at two sizes, both
 * carried over by #386 because that change moved no visible size. #436
 * measured them in Chrome on macOS on 2026-09-16, at 1440 and at 360px alike
 * — every box below comes out the same at both widths, a chip being as wide
 * as its name — and the number that decided
 * each step is in its comment.
 */
export const ICON = {
  /**
   * 16x16. The standing step: a glyph in or beside a control — the results
   * bar's mode switch, the map's two buttons, the panel's close, the columns
   * picker's grip, the collapse chevron, the search field's magnifier, and the
   * arrow `TRIGGER_FIELD` reserves room for (`ICON_ADORNMENT`, whose 24px reserve is
   * measured off this step).
   *
   * The magnifier was 15 and is the reason this step is worth a number. Its
   * row is the search pill's 32px (`MAP_PILL`), which is even: a 16px box
   * centres on 8px of clear space, a 15px box on 8.5. The row also holds two
   * 16px boxes already — the clear cross, and the spinner that stands in its
   * place — which sit at that same 8px. So the odd step bought nothing and
   * cost a half-pixel, on the one glyph in the row that was off the pixel grid
   * and the one that was off the scale.
   */
  control: 'h-4 w-4',
  /**
   * 14x14. A mark inside a line of text rather than inside a control: the
   * results table's link-out arrow, which sits on a destination's name and is
   * sized to the name rather than to a button, and the same glyph in a map
   * card's title row and its sections' headings.
   */
  inline: 'h-3.5 w-3.5',
  /**
   * 12x12. The remove cross on a chip: the chart legend's and the model
   * picker's alike.
   *
   * Both chips measure exactly 24px tall, so they are one box carrying one
   * object, and they drew it at 12 and at 10 until #436. 12 is the size this
   * cross is actually drawn at: its two lines run 6 to 18 of a 24-unit
   * viewBox, so at 12 the scale is exactly a half — a 1.00px stroke with both
   * ends on whole pixels — where 10 gives 0.83px on half pixels. It costs the
   * model chip no width, `CHIP.remove` being a fixed 20x24 box: the glyph
   * grows inside it, the chips stay 92.8, 97.8 and 111.7px wide, and the gap
   * the reader sees between the last letter and the cross closes from 5px to
   * the 4px the legend chip already had.
   */
  chip: 'h-3 w-3',
  /**
   * 10x10. What fits inside a DRAWN shape smaller than a control, where the
   * fill around the glyph is the shape: the timeline's 28px play button. The
   * notice's dismiss set it, and wears the dismiss role's 12 since record
   * 0369.
   */
  micro: 'h-2.5 w-2.5',
}

/**
 * The indeterminate spinner: the search box while a lookup is in flight.
 *
 * Size stays at the call site; everything that makes it a spinner does not.
 */
export const SPINNER =
  `animate-spin ${RADIUS.pill} border-2 border-edge border-t-accent-ink`

/**
 * What sits in front of what.
 *
 * Six values across three files, each picked in isolation, which is how the
 * model picker ended up *behind* the mobile drawer that contains it: the drawer
 * took z-40 and the popover z-30, so on a narrow window the list opened
 * invisibly behind the panel, and closing the panel to see it unmounted the
 * picker along with it. Naming the order is what makes that a compile-time
 * question rather than a discovery.
 *
 * Read top to bottom as the stack. The one rule that is not obvious: a popover
 * belongs *above* the drawer, because it is opened from inside it, and below a
 * dialog, because a dialog is modal and a popover is not.
 */
export const LAYER = {
  /** Map chrome, the sticky table header, the docked panels. */
  base: 'z-10',
  /**
   * The results sheet on a phone, which stands on the map rather than beside it
   * (#249). Above every piece of map chrome it covers — the legends, the
   * timeline, the map buttons, all `base` — and below the scrim, because the
   * drawer dims the whole screen behind it and the sheet is part of that screen.
   */
  sheet: 'z-[15]',
  /**
   * The map's own top-left cluster: Controls, the search box, Layers, and
   * whatever they open.
   *
   * Above the sheet and above every piece of map chrome under it, because the
   * Layers popover hangs down across both and a control the reader has just
   * opened has to be whole while it is open — the lifted timeline used to paint
   * over its last row. Below `overlay`, which speaks for the whole map while an
   * analysis runs.
   *
   * The cluster wears it rather than the popover inside it: a positioned box
   * with a z-index is a stacking context, so a bigger number on a child can
   * only order that child against its own siblings.
   */
  mapControls: 'z-[18]',
  /**
   * The results sheet on a phone while a drag moves it and while it stands
   * at full screen (#837): over the map's rows and its Analyze button, so it
   * slides over them rather than under, and still below `overlay`, which
   * speaks for the whole screen while an analysis runs.
   */
  sheetRaised: 'z-[19]',
  /** The analysis overlay, over the map while a run is in flight. */
  overlay: 'z-20',
  /**
   * The Controls sheet's dim on a phone (record 0207): over the map, its
   * chrome and the results sheet, under the sheet.
   */
  scrim: 'z-30',
  /**
   * The map's rows on a phone while the Controls sheet is up (record 0448):
   * over its dim and under the sheet, so the controls button and Analyze take
   * a press.
   */
  liveRows: 'z-[35]',
  /**
   * The panel on a phone: the Controls sheet (record 0141), one layer over
   * its own dim (record 0207). Below `popover`, so a sheet opened from
   * inside the panel stands over it.
   */
  drawer: 'z-40',
  /**
   * Anything opened from inside the drawer, which must clear it: the model
   * picker's listbox, and the analysis overlay — which is started from the
   * drawer and now runs while it is still open, so a mobile reader can watch
   * the progress they would otherwise be waiting on blind.
   */
  popover: 'z-50',
  /** Modal dialogs, and the shield that swallows pointer events mid-drag. */
  modal: 'z-[60]',
} as const

/**
 * The skip link (#576): the page's first Tab stop, which jumps past the panel
 * to the map. Hidden until it has the keyboard, and then the floating button
 * the map's own two buttons are, over everything, in the top-left corner a
 * keyboard reader is already looking at.
 *
 * Transparent and unpressable rather than `sr-only` while idle, because
 * `sr-only` positions the element too and two competing `position` utilities
 * resolve by stylesheet order, not by intent. Transparent, it stands over the
 * corner without catching a press meant for what is under it.
 */
export const SKIP_LINK =
  `${BUTTON_FLOATING} fixed left-2 top-2 ${LAYER.modal} px-3 py-2 ` +
  'pointer-events-none opacity-0 focus:pointer-events-auto focus:opacity-100'

/**
 * Moving a column (#360, #437): the grip it is dragged by, the column it was
 * lifted out of, the copy under the pointer and the line where it will land.
 * One object since #687, because they are five parts of one gesture that two
 * surfaces draw (the table header and the Columns picker) and five exports
 * made them read as five unrelated roles.
 */
export const DRAG = {
  /**
   * The grip a column is dragged by, in the table header and in the Columns
   * picker alike (#360).
   *
   * A grip rather than the whole row, because both rows already answer a press:
   * a header sorts and a picker row toggles a checkbox. A dedicated handle is
   * also the only visible affordance either surface can carry, since neither has
   * room for a word.
   *
   * `cursor-grab` is the standing signal for "this moves", and `touch-none` is
   * load-bearing: without it the browser claims the gesture for scrolling and
   * the drag never gets a second pointer event on a phone. It is the same reason
   * the resize handle wears it.
   */
  grip:
    `cursor-grab touch-none text-ink-faint ${ACCENT.hoverText} active:cursor-grabbing ` +
    `transition-colors ${FOCUS_RING}`,
  /** The grip while its column is the one being moved. */
  gripActive: 'text-ink',
  /**
   * What a column looks like where it used to be, while it is being carried.
   *
   * The table header and the Columns picker both fade the row the drag started
   * in, so the ghost under the pointer reads as the thing itself rather than as a
   * copy of a column that is still sitting there. Both spelled the same literal
   * before it had a name (#437).
   *
   * The same 40 percent as `DISABLED` and deliberately not that role: `DISABLED`
   * promises a press will do nothing and carries `cursor-not-allowed` to say so,
   * where this column still sorts and still toggles the moment the drag ends, and
   * the pointer is already holding it. Not `MUTED` either, which is the 60 percent
   * of a control that works but is not the one in force; this one is not faded for
   * what it does, but for where it is.
   */
  carried: 'opacity-40',
  /**
   * The column being carried, drawn under the pointer.
   *
   * Translucent and tilted a degree, which is the standing vocabulary for
   * "picked up" — the same two signals a dragged card wears everywhere. It is
   * portalled to the body and positioned in viewport coordinates, so it needs
   * the app's top layer rather than the table's.
   *
   * That layer is part of the role rather than a second class the call site
   * adds. Both surfaces that move a column drew the pair, and a ghost that gets
   * one without the other is a ghost the picker it was dragged out of paints
   * over.
   *
   * `pointer-events-none` is load-bearing: the ghost follows the pointer, so
   * without it the ghost is what every hit test finds and the drag can never see
   * the column underneath.
   *
   * Its depth is the card's, `ELEVATION.overlay`: it spelled a shadow of its
   * own beside the card's until #687, two shadow utilities racing by
   * stylesheet order.
   */
  ghost:
    `${TEXT.control} pointer-events-none fixed ${LAYER.popover} -rotate-1 opacity-80 ` +
    `${SURFACE_CARD} px-2 py-1 whitespace-nowrap`,
  /**
   * Where the carried column will land: a line in the gap, not a fill on a
   * column.
   *
   * A fill cannot say which SIDE of the column underneath the carried one ends
   * up on, which is the whole question a drop answers. The accent because this
   * is the app's one "here" mark; the bar's own thickness is the call site's,
   * since the two surfaces draw it on different axes.
   *
   * The accent's FILL without its label color: `ACCENT.fill` pairs the two
   * deliberately and this bar carries no label, so taking the pair would hand a
   * text color to something with no text.
   *
   * It carries the same layer as the ghost above and for the same reason: the
   * bar is drawn in viewport coordinates over whatever surface the drag started
   * in.
   */
  insert: `pointer-events-none fixed ${LAYER.popover} bg-accent ${RADIUS.pill}`,
} as const

/**
 * The recessed surface, and the boundary that closes it.
 *
 * One look for everything the panel sinks *into* rather than raises off it:
 * every text input (`FIELD`), the idle half of a segmented control, and the
 * calendar's day grid. The three were already the same fill by coincidence and
 * differed only in their border, which is exactly the drift that makes a panel
 * look assembled from parts — so they are one recipe now and cannot separate.
 *
 * The edge is slate-500 rather than the slate-600 the inputs used to carry,
 * because a component boundary owes 3:1 on **both** sides it separates
 * (WCAG 1.4.11) and slate-600 clears neither: 1.93:1 against the slate-800
 * panel outside and 2.35:1 against the slate-900 fill inside. slate-500 reads
 * 3.07:1 and 3.74:1. The fill step alone is 1.22:1, nowhere near enough to
 * carry the boundary by itself, so this is the line doing the work.
 *
 * Binding them therefore raised the inputs to spec rather than lowering the
 * calendar to match them.
 */
// Neither is exported (#687): every surface that sinks into the panel
// composes them here, and a call site takes the finished `FIELD`, `SEGMENT`,
// `SEGMENT_IDLE`, `SLIDER.track` or `SLIDER.well`.
const RECESSED_FILL = 'bg-recessed'
const RECESSED_EDGE = 'border border-edge'

// What a field looks like, without how big it is (#696): the control type in
// the recessed fill and edge at the control radius. `FIELD` adds the tap
// height and a text input's focus edge; a field that opens a menu adds the
// tap height and `TRIGGER_STATE` instead (`MENU_TRIGGER.field`).
const FIELD_LOOK = `${TEXT.control} ${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.control}`

/**
 * `TEXT.caption` re-derived for that same fill: a search result's description.
 *
 * The caption tier is slate-400, which is 5.7:1 on the panel and was 3.94:1
 * on the slate-700 list the search results stood on until record 0201 — under
 * the 4.5:1 WCAG 1.4.3 asks of text. slate-300 was 6.97:1 there and 5.89:1 on
 * a highlighted row (slate-600 at 50%), measured on the v4 oklch steps
 * 2026-09-14. The list stands on the menu card's slate-800 now, where both
 * grounds are darker and every ratio here only grows, and keeps this ink.
 *
 * The results sheet's header bar is the second slate-700 fill a caption lands
 * on: the window caption beside the ranked title. slate-400 is 3.93:1 there
 * (axe measured it in the browser suite) and slate-300 is 6.97:1, so it takes
 * this role rather than `TEXT.caption`, which stays on the panel's step.
 */
export const CAPTION_LIFTED = 'text-xs text-ink-mid'

/**
 * A search result's kind beside its name: the lifted caption at the app's
 * heading weight, so a list of places with similar names still reads by what
 * each one is at a glance (the maintainer on #796; record 0222).
 */
const SEARCH_KIND = `${CAPTION_LIFTED} font-semibold`

/**
 * The map's chrome on a phone, a step over a desk's (the maintainer on a
 * Pixel 10 Pro, 2026-12-15; record 0447): the search pill, the chips and the
 * map's round buttons are 40px where a desk's are 32, and their words 14px
 * where a desk's are 12. Variants beside each role's desk size, so a desk
 * keeps what it had. The scale and the (i) are the size they were.
 * `PHONE_ROWS_PX` and `MAP_BUTTON_PX` in `resultsSheet.ts` are the same 40 in
 * pixels, and `map.css` draws the buttons' glyphs to match.
 */
const PHONE_CHROME = {
  h: 'max-lg:h-10',
  size: 'max-lg:size-10',
  type: 'max-lg:text-sm',
} as const

/**
 * The search field's words and its results' (record 0447): the control size
 * and the caption under it at a desk, each a step larger on a phone.
 */
export const SEARCH_TYPE = {
  text: `${TEXT.control} ${PHONE_CHROME.type}`,
  caption: `${CAPTION_LIFTED} max-lg:text-xs`,
  kind: `${SEARCH_KIND} max-lg:text-xs`,
  error: `${CONTROL_SIZE} ${PHONE_CHROME.type}`,
} as const

/**
 * The idle half of a segmented choice: the ranking direction toggle's unchosen
 * side, and the calendar's Hours toggle.
 *
 * `ACCENT.fill` above is the chosen half. Naming the pair is what makes the
 * second segmented control in the panel the *same* control rather than a
 * lookalike that drifted — the hazard #159-#165 spent five PRs on.
 *
 * Under the pointer the label takes the accent ink, the hover every
 * dropdown, menu trigger and choice row wears (record 0201), so a segment
 * beside Columns in the results bar or beside the model picker in the panel
 * answers the pointer as they do (the maintainer, 2026-10-30). The label used
 * to go from `ink-soft` to `ink`, which in light is two near-blacks on white
 * and could not be seen; a fill step tried the same day put two hovers side
 * by side. The accent reads 6.45:1 on the light fill and 8.17 on the dark
 * one (measured 2026-10-30 from the tokens); in light it parts from the
 * resting label by hue, at 1.45:1 of luminance. `ACCENT.hoverText`, so a
 * disabled half (Split, too short for it) does not light. Record: 0251
 */
export const SEGMENT_IDLE = `${RECESSED_FILL} text-ink-soft ${ACCENT.hoverText}`

/**
 * The geometry the two halves sit in, which had been spelled out twice.
 *
 * Naming the colors (above) and leaving the box at the call site is how the
 * pair stayed a lookalike anyway: the ranking toggle and the calendar's Hours
 * toggle each wrote their own border, radius, overflow and padding, and were
 * byte-equivalent by luck rather than by construction. A segment is also the
 * shortest control in the panel at 20px, so it is where the tap-target rule
 * has the most to fix — and it can only be fixed once if the box is one thing.
 *
 * No color here: the halves are `ACCENT.fill` and `SEGMENT_IDLE`, so a color
 * in this recipe would be a third one competing with them by stylesheet order.
 *
 * The width is fixed and the halves split it, so every segment in the panel is
 * the same size and every half within one is too. Sized to text, they were not:
 * Current/Dates measured 111px against Lowest/Highest at 119px, with halves of
 * 59/50 and 56/61. Stacked in one card that reads as three controls that failed
 * to line up. 144px is the measured floor plus slack — the widest label here is
 * "Highest" at 61px of content, so a 72px half leaves 11px.
 */
/**
 * The width every stacked panel control shares.
 *
 * The panel is a column of label-plus-control rows, so the controls line up on
 * both edges or the column looks ragged. They already shared a right edge; this
 * is the left one.
 *
 * It is 118px because that is 2 x `METRIC_BOX_W` + the Metrics grid's
 * `gap-x-1.5`, so the Forecast section's controls stand on exactly the edges
 * the bound boxes below them do and the whole panel reads as one column (TJ,
 * 2026-09-14). `styles.test.ts` does that sum from the roles rather than
 * trusting this sentence. It was 144px, set by the widest segment label, until
 * the Metrics table's label budget forced the narrower boxes and left the two
 * sections 26px apart.
 *
 * Nothing here is sized to its own content, which is the point: a control that
 * picks its own width cannot line up with the one above it. What that costs is
 * written down where it lands — see `TRIGGER_FIELD`, which had to give the arrow's
 * slack back to make the model picker fit, and `SEGMENT_ITEM`'s inset.
 */
export const CONTROL_W = 'w-[118px]'

/**
 * The chart's metric select, the one control that borrowed `CONTROL_W` from
 * outside the panel and cannot follow it down to 118px.
 *
 * It lives in the results sheet, not the sidebar, so it lines up with nothing
 * above it and its labels carry their units, an hour's (record 0222):
 * `Precipitation (in/hr)` measures 109.0px at text-xs in Chrome on macOS
 * (2026-10-22), where 118px of `TRIGGER_FIELD` offers 84px of label. 152px offers
 * 118px, which clears it by 9px; the 144px it was left under a pixel once the
 * label gained its `/hr`. Fixed rather than content-sized for the reason #348
 * gave: a select that grows with its labels lets a sixth metric wrap the row a
 * phone can barely fit.
 */
export const CHART_METRIC_W = 'w-38'

/**
 * The chart's plot under a finger (#336; record 0144): the browser keeps the
 * vertical pan, so a drag up or down still scrolls the results sheet, and
 * hands the horizontal one to the chart, which reads the hour under the
 * finger as a mouse's hover does. Without it a sideways drag was the
 * browser's too, and the chart never heard the finger move.
 */
export const CHART_PLOT_TOUCH = 'touch-pan-y'

/**
 * The chart's hover card, built like the marker popup (record 0215; TJ
 * 2026-10-29, mockup 1 of four): a header band carrying the hour as its
 * title, a body of rows, and a footer for the rows cut. The band is the
 * popup's (`band`, halfway from the panel to the raised step) under the
 * popup's rule edge and its 0 1px 3px shade, so a chart card and a map card
 * read as one family. The card stands on the panel, not the floating
 * surface, with the `frame` rim, 8px corners and the overlay step, and
 * clips, so the band's corners follow the card's. Over two or more metrics
 * the body opens on a heads row in the label ink and one `frame` rule
 * across every column, the colour the popup's grid heads stand on. The
 * title's and the label ink's contrast on the band are pinned in both
 * themes in `styles.test.ts`.
 */
export const CHART_CARD = {
  card: `bg-panel border border-frame ${RADIUS.surface} ${ELEVATION.overlay} overflow-hidden`,
  head: `${CARD_HEAD_BAND} px-2.5 pt-2 pb-[7px] text-[13px] font-semibold text-ink-strong`,
  body: 'px-2.5 pt-1.5 pb-2',
  // The heads in the results table's type (`TABLE.head`), one header style
  // across the table, the marker popup and the card (TJ 2026-10-30).
  heads: `${TEXT.subheading} text-right`,
  // The head over the names, which every card carries (the maintainer,
  // 2026-10-30), left like the names under it, so a pinned card can sort by
  // name and still stand at the hover card's size.
  nameHead: TEXT.subheading,
  rule: 'col-span-full h-px bg-frame mb-[3px]',
  foot: 'border-t border-rule px-2.5 py-[5px] text-xs text-ink-soft',
  // A row's name is always 160px and ends in an ellipsis past it, as a long
  // name does in the results table (TJ 2026-10-30): a fixed column rather
  // than a cap, because the card resized to the longest name in view as the
  // hour moved, and every value column's width is its head's.
  name: 'min-w-0 w-40 truncate',
  // A pinned card (TJ 2026-10-30, P2): no ring, its ✕ and grips saying it holds still,
  // and otherwise the hover card it was pinned from, at the same size (the
  // maintainer, 2026-10-30): the rows its height holds, and the rest counted
  // in the same foot. Its body clips rather than scrolls; the corner grip is
  // how it shows more.
  clip: 'min-h-0 overflow-hidden',
  // Where the ✕ (`ICON_FRAMED.button`) stands in the band, pulled into the
  // title's line by its margins, so the band stands no taller than the hover
  // card's: the 22px square, 32px on a touch screen, against a 13px title's
  // 17.3px line (the card's 4/3 leading).
  unpin: 'ml-auto -my-[3px] font-normal touch:-my-2',
  // A pinned card moves by its band and sizes by its corner (TJ 2026-10-30);
  // its heads sort it, an arrow in the accent on the one that does, as the
  // results table's heads do.
  grab: 'cursor-grab select-none active:cursor-grabbing',
  sortHead: `${TEXT.subheading} ${FOCUS_RING} relative flex items-center whitespace-nowrap ${ACCENT.hoverText} select-none`,
  // The sorted head's arrow, outside its head, so a head is as wide as the
  // hover card's and the arrow moves nothing (the maintainer, 2026-10-30): in
  // the gap before a metric's head, and after the names' head, in the room
  // the name column has past its word.
  sortArrow: 'absolute right-full mr-0.5',
  sortArrowAfter: 'absolute left-full ml-0.5',
  // A pinned card's row lights under the pointer as a results row does
  // (`TABLE.row`'s tint), one grid row across every column, with no rule
  // between rows, so it stands at the hover card's pitch.
  row: 'col-span-full grid grid-cols-subgrid items-center hover:bg-raised/30',
  // A head's cell, which its right edge resizes and a carried head lands
  // on (TJ 2026-10-30), as a results column's head does.
  headCell: 'relative flex min-w-0 items-center',
  // The divider between two heads, which drags the column on its left wider
  // or narrower (TJ 2026-10-30: an edge with nothing drawn was a handle no
  // reader would find). A 1px line in the gutter's `edge`, which owes a UI
  // boundary's 3:1 like `CHART_GUTTER`'s, the accent under the pointer; its
  // 8px hit area stands centred in the grid's 14px gap.
  colEdge: 'group/edge absolute -right-[11px] top-0 bottom-0 flex w-2 cursor-col-resize touch-none justify-center',
  colLine: 'h-full w-px bg-edge transition-colors group-hover/edge:bg-accent-ink',
  dropAt: 'shadow-[inset_2px_0_0_var(--ui-accent-ink)]',
  corner: 'absolute bottom-0 right-0 h-3 w-3 cursor-nwse-resize text-ink-soft touch-none',
  // A value is never narrower than six digits, the widest a cell prints
  // (`≥30000` on the cloud deck), so a column with no head over it (one
  // metric) keeps its width as the hour moves too. Tabular figures make every
  // digit one width, so `ch` is still a digit's (`FIGURES`).
  value: 'min-w-[6ch] text-right tabular-nums',
} as const

/**
 * The widths of the two chip cards on a desk (#714): the legend card and the
 * Layers menu, each unfurling out of its chip in the row under the search
 * pill and standing under it from its left edge (`MAP_CHIP_MENU`). The keys
 * follow `SURFACE_CHIP_CARD`'s: `key` the legend, `menu` the Layers menu.
 *
 * ## The legend card, `key`
 *
 * One fixed width, because the card gains and loses sections as layers switch
 * and a card that changed width with them would jump under the reader's eye.
 * Measured in Chrome on macOS 2026-09-14 at the app's own type sizes: the
 * grid legend's wait line, "Forecast grid" against "Waiting · 99s" (now
 * `Waiting 99s`, a dot narrower), was
 * 74.7 + 8 + 74.1 = 156.8px of content, so 176.8px with the 20px of side
 * padding a card carries. The countdown switches to minutes past 99s, so that
 * row's widest case is bounded. 184 left 7.2px; at 176 (`w-44`) the wait line
 * wraps. 224 from #799, whose fire activity key is one line like Smoke's:
 * the name, "Fire activity (FIRMS)", and three 16px starburst chips, 109.4 +
 * 8 + 52 = 169.4px of content, 189.4px with the padding (measured 2026-10-29
 * in the browser suite's Chromium, whose sans is wider than macOS's, so the
 * number errs wide). 184 would not hold it.
 *
 * Since the providers left its lines for the credits card (record 0453) it is
 * the chip row's width (`--map-row`, `MAP_ROWS.stack`), so its right edge is
 * Layers' (TJ, 2026-12-16; record 0452): 227.5px at a desk (record 0497),
 * which leaves the fire activity key's 189.4px another 38.1. Re-measure
 * before lengthening a line in it.
 *
 * ## The Layers menu, `menu`
 *
 * As wide as its widest row and never narrower than its chip, the rule every
 * other menu in the app follows (`Menu.tsx` takes its trigger's width as the
 * minimum). The two cards shared one width until 2026-10-29, when the
 * maintainer made this one size like the rest: a reader who opens one card
 * over the other no longer sees one edge, which was judged the lesser cost
 * (records 0174 and 0246). The rows are nowrap, so the widest, "Forecast
 * player", sets it, 128.7px with the padding (measured 2026-10-29 in the
 * browser suite's Chromium), until a row with a 120px column at its right
 * (`LAYER_ROW.slider`) widens it.
 *
 * It was the width of the whole left column until #714, when the search field
 * became the pill and the buttons became chips at both widths.
 */
export const CHIP_CARD_W = {
  key: 'w-(--map-row)',
  menu: 'w-max min-w-full',
} as const

/**
 * How far anything floating on the map stands off its edge.
 *
 * One number, published once as a custom property on the map wrapper, because
 * the things that measure from these edges are not all the app's: the button
 * column and the legend stack are ours, and MapLibre's zoom/compass/geolocate
 * stack takes a margin the library spells for itself. Chosen separately they do
 * not line up — the column sat 12px in with the legends at 8px, so an open
 * popover hung 4px right of the boxes it hangs over, and the vendor's 10px left
 * its stack a step higher than the Layers button opposite it.
 *
 * The value is declared here rather than in `map.css` so the design system
 * still owns it: `map.css` reads the property and spells no number of its own.
 * Everything that wears `left`/`top` below is inside the wrapper, so the
 * property reaches all of them by inheritance — including the library's markup,
 * which has no call site to hand a role to.
 */
export const MAP_EDGE = {
  /**
   * On the map wrapper: publishes the inset to the app's chrome and the
   * vendor's, and the credits' type size (the ramp's smallest step, the
   * second spelling of `MICRO_SIZE`) to `map.css`, which has no call site to
   * hand `TEXT.micro` to. And the map's own height, as a size container: a
   * desk's legend card hangs from its chip in the rows and scrolls inside
   * what is left of the map below them (`legendMaxPx`), which only `cqh` can
   * read from inside the rows without measuring the map in script.
   */
  publish: '[--map-edge-inset:0.75rem] [--map-credit-size:11px] [container-type:size]',
  /** The left edge every floating box on the map's left shares. */
  left: 'left-[var(--map-edge-inset)]',
  /** The right edge, for a box that spans the map: a phone's rows (`MAP_ROWS.stack`). */
  right: 'right-[var(--map-edge-inset)]',
  /** The top edge the map's rows take. */
  top: 'top-[var(--map-edge-inset)]',
  /**
   * On a phone, where the app's two rows span the map's top (#696), the
   * vendor's stack, which is the compass alone there, starts one inset below
   * them rather than beside the pill: 98 + 12. While a ring is drawn the draw
   * bar hangs under the rows (`MAP_ROWS.chipColumn`, at 104), 86px tall since
   * the area's name took a line over its buttons (record 0384), so the stack
   * starts one inset under it instead: 104 + 86 + 12. `map.css` reads
   * `--map-vendor-top` as the stack's top margin, and `styles.test.ts` holds
   * both numbers to the rows' geometry.
   */
  belowRows: '[--map-vendor-top:110px]',
  belowDrawBar: '[--map-vendor-top:202px]',
} as const

/**
 * The draw bar (#687; record 0455): while a ring is drawn, the area's name,
 * the readout, Done and Cancel on the map, at both widths, hanging under the
 * chip row (`MAP_ROWS.chipColumn`). A floating box, as tall as its 32px name
 * field over its 32px buttons plus the box's padding (record 0384).
 *
 * It takes the chip row's width and gives none of its own (`w-0 min-w-full`):
 * a desk's rows are as wide as their widest member (`lg:w-max`), and a bar
 * as wide as its words would have stood wider than Legend to Analyze (TJ,
 * 2026-12-16). The rows take no press, so the bar takes its own back.
 */
export const DRAW_BAR = `${SURFACE_FLOATING} pointer-events-auto w-0 min-w-full flex flex-wrap items-center gap-2 px-3 py-1.5`

/**
 * On a box laid over the map: the box gives its empty area back to the map,
 * and each member it holds takes pointer events again.
 *
 * The map's rows span more of the map than their members cover, and a press
 * in the gaps belongs to the map: a vertex in draw mode, a peak, a fire
 * perimeter. Written on the box with a child variant rather than as two
 * roles, so a member added later yields nothing by accident.
 */
export const YIELD_EMPTY = 'pointer-events-none [&>*]:pointer-events-auto'

/**
 * The map's two rows across its top (#696; record 0135, the maintainer's
 * approved mockup, 2026-10-14): the search pill, the controls button at its
 * left end, and under it the chip row: Legend, Layers and Analyze (record
 * 0448).
 * A desk has worn them too since #714 (record 0174), where they replaced a
 * column of boxed buttons so a reader meets one map at both widths.
 *
 * The geometry is four numbers, and every other anchor on the map's top is
 * built from them: the map's 12px inset (`MAP_EDGE`), the 32px first row, 12px
 * between the rows and the 32px chip row. So the rows end 88px down a desk's
 * map, and 104px down a phone's, whose rows are 40px each (`PHONE_CHROME`).
 * `styles.test.ts` holds each anchor below to those sums.
 *
 * A phone's rows span the map. A desk's are as wide as the wider of the pill
 * and the chip row (`lg:w-max`, no narrower than the pill's `lg:min-w-80`),
 * because a desk's map buttons stand in the map's bottom-right corner
 * (`MAP_CORNER`, record 0174) and the first row holds the pill alone. The pill is 320, the width its
 * results list opened at beside the old column, searching or not: a map 1080px
 * wide does not need a search field across it.
 *
 * A phone's rows stop growing at `--map-cap`, the wider of half the map and
 * 448px, and stand at the map's left (#1131, record 0493): held sideways, or
 * on an upright tablet, rows across the whole map left a search bar 935px
 * wide and an Analyze of 702px on a screen 960px wide. 448px is where the
 * controls button shows its dates and model whole: the rows need 436px for
 * it (228 for the button, 208 beside it). Under 472px the cap is wider than
 * the rows, so an upright phone is as it was. `--map-span` is the map's width
 * the lead and the run are worked out from, the map's own up to the cap and
 * its two 12px insets, so Analyze still ends on the pill's edge and the 6px
 * between Layers and Analyze stays centred on the pill's rule (record 0452).
 *
 * `MAP_ROWS.stack` stands both rows one inset off the top and both sides and
 * takes no press itself; each row yields every press that lands between its
 * members (`YIELD_EMPTY`), so the map under the gaps, and under the chip
 * row's empty right end, stays the map's. The stack cannot wear
 * `YIELD_EMPTY` too: its `[&>*]` rule would hand the rows their presses
 * back, a child selector outranking their own by stylesheet order. `row` is
 * the first row, which the pill hangs from.
 */
export const MAP_ROWS = {
  stack:
    `absolute ${MAP_EDGE.top} ${MAP_EDGE.left} ${MAP_EDGE.right} lg:right-auto lg:w-max lg:min-w-80 max-lg:max-w-(--map-cap) flex flex-col gap-1.5 pointer-events-none ` +
    'max-lg:[--map-cap:max(50cqw,448px)] max-lg:[--map-span:min(100cqw,calc(var(--map-cap)_+_24px))] ' +
    '[--map-lead:230px] max-lg:[--map-lead:min(228px,calc(var(--map-span)_-_232px))] [--map-row:calc(var(--map-lead)_-_2.5px)] ' +
    '[--map-chip:calc((var(--map-row)_-_6px)/2)] ' +
    '[--map-run:calc(414px_-_var(--map-row)_-_6px)] max-lg:[--map-run:calc(var(--map-span)_-_24px_-_var(--map-row)_-_6px)] ' +
    TYPE_DESK,
  /**
   * The controls button at its one width (TJ, 2026-12-16; record 0452), so a
   * new window or model never moves the field beside it. Not while the
   * search folds it to its ☰. `stack` publishes the width, and the chip row
   * under it (`--map-row`) ends 2.5px short of it, so the 6px between Layers
   * and Analyze is centred on the pill's rule, which stands a pixel wide at
   * the button's edge (`MAP_PILL_RULE`; TJ, 2026-12-16). Legend and Layers
   * are half of that row each, less the 6px between them (`CHIP_FACE`).
   * Analyze with its count takes the rest of the pill's width (`--map-run`,
   * `ANALYZE_SPLIT`), under the search field, so the two rows share both
   * edges and the split (TJ, 2026-12-16).
   *
   * A desk's 230px is the pill's 414 less what the field needs beside it: the
   * rule, the magnifier, the whole placeholder (`MAP_PILL_ROOM`) and the
   * pill's inset. Its words have 155px of that, between the ☰ and the
   * chevron (TJ, 2026-12-23; record 0497). A phone's is the map less its insets and the same sum at
   * 14px, up to 228px, which holds `Dec 18–20 · NOAA GFS` whole.
   */
  leadButton: 'w-(--map-lead) flex-shrink-0',
  /**
   * The search row and, at a desk while it is open, the controls card under
   * it (PR 1048): one column, so the chip row stands beside the two as one
   * box while the card is open (record 0389). The card hangs 6px
   * under the bar, as every card hangs under the button that opens it
   * (`MAP_CHIP_MENU`), since the bar's controls end opens it (record 0389).
   */
  lead: 'relative flex flex-col gap-1.5',
  /**
   * The search row, raised over everything after it in the stack, the card
   * and the chip row included, so its list hangs over them whole: a
   * positioned box inside the card (a section's sticky heading, the model
   * picker) is in the same stacking context, and at the same `z-10` a later
   * box paints over an earlier one (PR 1048, where the list sat under them).
   */
  row: `relative z-20 h-8 ${PHONE_CHROME.h} ${YIELD_EMPTY}`,
  /**
   * Where the pill stands: across a phone's whole row, the controls button at
   * its left end (record 0433), and at a desk the controls card's 414px
   * (`DESK_CARD`), so the bar and the card under it are one column.
   */
  pill: 'absolute inset-0 lg:right-auto lg:w-[414px] z-10',
  /**
   * The second row: one line of chips, 6px apart, never wrapping. The rows
   * stand 12px apart, as a phone's map buttons do (`MAP_SLOT`), because a
   * finger's press reaches 6px past each control, so 12px is where two
   * presses meet without one taking the other's (record 0254).
   */
  chips: `flex h-8 ${PHONE_CHROME.h} items-center gap-1.5 ${YIELD_EMPTY}`,
  /**
   * The chips while a phone's Controls sheet is up (record 0448): the rows
   * stand over the sheet's dim (`LAYER.liveRows`), so Analyze, the row's last
   * member, runs without a press to shut the sheet first. Legend and Layers
   * keep the dim the rest of the map has, the scrim's own 40% of black drawn
   * as 60% of their light, and pass a press to it, which shuts the sheet. The
   * `:not()` outranks `YIELD_EMPTY`'s child rule.
   */
  chipsUnderSheet: '[&>*:not(:last-child)]:pointer-events-none [&>*:not(:last-child)]:brightness-60',
  /**
   * The chip row and, while a ring is drawn, the draw bar under it (`DRAW_BAR`,
   * record 0455), one column as wide as the row, so the bar lines up with
   * Legend and Analyze. The bar hangs the map's one 6px gap under the chips at
   * both widths, the gap every menu hangs under its button (`CHIP_MENU_GAP_PX`)
   * and the rows and the chips keep: it stands where the legend's card does,
   * and its top meets the controls card's beside it (TJ, 2026-12-16).
   */
  chipColumn: 'flex flex-col gap-1.5',
} as const

/**
 * The search field as a pill (#696): the floating surface at the row's height,
 * fully rounded, its icon and its clear button inside 15px of padding, the
 * mockup's 14 and the edge's 1. `styles.test.ts` holds the fill, edge and blur
 * to `SURFACE_FLOATING`'s.
 *
 * The edge is drawn over the contents (`after:`) rather than as the box's own
 * border, so the controls button inside is exactly the pill's box. Reaching
 * over a border with a -1px margin held at 100% and not under a browser's
 * zoom, which draws a border in whole device pixels and leaves a margin
 * alone: at 125% the button stood 0.25px past the pill at the top and at the
 * foot (measured 2026-12-15).
 *
 * While the controls button at its left end is lit (`PILL_LEAD`) the whole
 * edge is that fill's colour, so the two halves read as one button of one
 * size: the grey edge vanished into the map and left the dark half looking
 * 1px smaller all round (record 0426). The field's own focus outranks it.
 */
export const MAP_PILL =
  `relative bg-floating/95 ${RADIUS.pill} ${ELEVATION.raised} backdrop-blur-sm h-8 ${PHONE_CHROME.h} flex items-center gap-2 px-[15px] ` +
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border after:border-edge after:transition-colors after:content-[''] " +
  `not-has-[input:focus]:has-aria-expanded:after:border-accent ${ACCENT.edgeFocus}`

/**
 * The pill's field on a coarse pointer: 32px seen and 38 pressed at a desk's
 * width, 40 and 46 on a phone. The input is transparent, so it stretches to the pill's own height and reaches 3px past
 * it at each edge, which is a target the reader cannot see: half the map's
 * 6px gap, so the presses of the two rows meet in it rather than overlap (TJ,
 * 2026-12-16; it was 44 at a desk while the rows stood 12px apart, record 0254). The clear button is the dismiss role
 * (`ICON_DISMISS`), a glyph with a 24px press, 32 under a finger.
 */
export const MAP_PILL_FIELD = 'self-stretch touch:-my-[3px]'

/**
 * The controls button, the search pill's left end at a desk (PR 1048, the
 * maintainer, 2026-12-11) and on a phone (record 0433): ☰, the window and the model, as the summary chip
 * read, so the button and the card it drops stand on one left edge, where a
 * chip after Legend and Layers would have opened a card left of itself. It
 * reaches over the pill's padding to its outer edge (`-ml-[15px]`) and is as
 * tall as it, the pill's edge being drawn over both, so lit it is the accent the whole 32px a lit chip
 * is, rather than 30px inside a grey rim (TJ, 2026-12-11). Its right padding
 * runs to the rule (`pr-[18px]`, the 10px it had and the pill's 8px gap), so
 * its fill stops at the rule's place, the one edge between the halves lit or
 * not. The words keep the summary chip's roles (`MAP_CHIP_SUMMARY_TEXT`,
 * `MAP_CHIP_SUMMARY_REST`). Under a finger it presses 38px, 3px past the pill
 * at each edge as the field beside it does (`MAP_PILL_FIELD`).
 */
const PILL_LEAD =
  `${CONTROL_SIZE} ${PHONE_CHROME.type} text-ink-strong -ml-[15px] self-stretch flex min-w-0 items-center gap-1.5 ` +
  `pl-[13px] pr-[18px] rounded-l-full whitespace-nowrap ${TRIGGER_STATE} ` +
  "relative touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-[3px] touch:before:content-['']"

/**
 * The pill's two halves (PR 1048): a rule between the controls
 * button and the field, the field's edge colour at the height of a glyph,
 * standing against the button's right edge (`-ml-2` takes back the pill's
 * gap, which the button's padding holds instead). While the button is lit
 * its fill ends exactly there, so the fill's edge is the rule and the rule
 * goes `invisible`, keeping its place so the field's words never slide (TJ,
 * 2026-12-11).
 */
const RULE = 'h-4 w-px flex-shrink-0 -ml-2'
export const MAP_PILL_RULE = { rest: `${RULE} bg-edge`, lit: `${RULE} invisible` } as const

/**
 * The room the field keeps beside the controls button: the whole
 * placeholder, `Search for a destination`, 134.9px in Inter at 12px
 * (measured 2026-12-11), so the words never cut and the button's window
 * gives way first. The search's magnifier stands between the two (TJ,
 * 2026-12-11), and the pill and the card under it are 414px (TJ, 2026-12-23;
 * record 0497) so the controls button's words have 155px between its ☰ and
 * its chevron: the button's 230 less its 13px and 18px of padding, the 16px
 * ☰, the 16px chevron and a 6px gap after each. That holds every single day
 * and same-month range with every model but Meteo-France ARPEGE, the widest
 * being `Dec 22–28 · UK Met Office` at 154px, and a range across a month's
 * end with the default model, `Aug 28–Sep 3 · NOAA GFS` at 153, and one
 * model compared, `Dec 23–26 · NOAA GFS +1` at 155 (each the sum of its parts
 * and their 6px gaps, measured 2026-12-23 in the browser suite's Chromium).
 * A range across the New Year nearest today says neither year (`shortWindow`),
 * `Dec 28–Jan 3` at 77px, so it holds the default model too. A window in
 * another year carries it, as `Dec 28 2026–Jan 3 2027` did at 141px, and
 * its model's name is cut. At a phone's 14px the placeholder is 157.4px, so its field keeps 160.
 */
export const MAP_PILL_ROOM = 'min-w-34 max-lg:min-w-40'

/**
 * A map button: the locate button and the compass, at both widths (TJ,
 * 2026-10-14; record 0147). Round, and as tall as the chips (records 0254
 * and 0447), in the pill's dark chrome, with
 * the app's focus ring. Under the pointer its glyph takes the accent, as every
 * control's label does (record 0251): at rest `map.css` keeps the library's
 * own drawings, and under the pointer it draws the same paths as a mask in
 * the button's ink, which this class's hover makes the accent. A disabled
 * button does not light. The
 * buttons are MapLibre's own, so their states (asking, tracking, failed; a
 * compass that resets north) stay the library's: `map/controls.ts` hands each
 * of them this role when the map is built, the one way a class reaches markup
 * the library makes, and `map.css` draws their glyphs light and gives each a
 * 44px rim on a coarse pointer. They stood in the library's white box until
 * then, which the audit's M01 kept; the maintainer reversed that for the
 * buttons on 2026-10-14. A desk's zoom buttons wear the same chrome joined
 * into one capsule instead (`MAP_ZOOM_PAIR`).
 */
export const MAP_ROUND_BUTTON =
  `size-8 ${PHONE_CHROME.size} bg-floating/95 border border-edge ${RADIUS.pill} ${ELEVATION.raised} backdrop-blur-sm ` +
  `transition-colors ${ACCENT.hoverText} ${FOCUS_RING}`

/**
 * The 3D button (#799): a map button whose glyph is the word `3D`, at the
 * control size in bold so two characters hold the round button the way a
 * drawn glyph does, in the ink the rest of the chrome reads in. The one map
 * button the app draws rather than the library, though it stands among the
 * library's (`TerrainControl` in `map/controls.ts`). While it is on it wears
 * the accent fill, painted by `map.css` on `aria-pressed`, because a class on
 * markup outside React is set once and the pressed state is the button's
 * own attribute; `map-terrain` is the hook that rule is keyed on.
 */
export const MAP_TERRAIN_BUTTON = `map-terrain ${MAP_ROUND_BUTTON} ${TEXT.control} ${PHONE_CHROME.type} font-bold`

/**
 * Where a phone stands its map buttons (record 0433): a column at the map's
 * right edge, in a thumb's reach, in a desk's order, the compass over 3D over
 * locate, 12px apart (`MAP_BUTTON_GAP_PX`). Its bottom is a style in pixels
 * (`mapButtonsBottomPx`): its foot on the scale's and the (i)'s at the map's
 * other end, as a desk's corner stands (record 0448).
 *
 * The map moves its own control into each slot (`placeControl`), so a button
 * keeps the library's states and its permission prompt, and `map.css`, keyed
 * on `map-slot`, takes the library's margin off it. While the map is north-up
 * the compass is hidden and its slot goes with it, gap and all. `away` hides
 * the column where a sheet dragged high leaves it no room.
 */
export const MAP_SLOT = {
  stack: `absolute ${MAP_EDGE.right} flex flex-col gap-3 ${LAYER.mapControls}`,
  slot: 'map-slot has-[.compass-idle]:hidden',
  away: 'invisible',
} as const

/**
 * A desk's map corner (record 0174): a column in the bottom-right corner of
 * the compass, 3D, locate and the zoom pair, the map's inset in from its right
 * edge and the same inset up, which stands its foot level with the scale and the (i) at
 * the other end of the map's foot. 6px apart, 12px on a touch screen, where
 * each press reaches 6px past its button (record 0254). A phone's
 * buttons ride its results sheet (`MAP_SLOT`) and have no zoom pair. The credits stood
 * here too, as a line, until they folded behind the (i) at every width
 * (record 0445).
 *
 * Each piece is the library's own control, moved into a slot here
 * (`placeControl`), so it keeps the library's states. The column rides the
 * lift the library's bottom corners ride, 0 at a desk, and yields a press
 * between its buttons to the map. `map-corner` is the hook `map.css` takes
 * the library's margins off under. `slot` holds a control in its row as if
 * the slot were not there.
 */
export const MAP_CORNER = {
  stack:
    `map-corner absolute ${MAP_EDGE.right} bottom-[calc(var(--map-corner-lift,0px)+var(--map-edge-inset))] ` +
    `flex flex-col items-end gap-1.5 touch:gap-3 pointer-events-none ${LAYER.base}`,
  slot: 'contents',
} as const

/**
 * A desk's zoom buttons, joined into one capsule with a rule between them, as
 * Google Maps draws its own (TJ, 2026-10-20; record 0174): each half is a
 * 32px map button with the capsule's end for its outer edge and no edge where
 * the halves meet but the lower half's top, which is the rule. Under the
 * pointer each half's glyph takes the accent, as every map button's does,
 * while it is enabled: the library disables a half at either end of the
 * map's zoom, and `map/controls.ts` greys it then as it greys the idle
 * compass (`DISABLED`).
 */
const MAP_ZOOM_HALF =
  `size-8 bg-floating/95 border border-edge ${ELEVATION.raised} backdrop-blur-sm ` +
  `transition-colors ${ACCENT.hoverText} ${FOCUS_RING}`
export const MAP_ZOOM_PAIR = {
  in: `${MAP_ZOOM_HALF} border-b-0 rounded-t-full`,
  out: `${MAP_ZOOM_HALF} rounded-b-full`,
} as const

/**
 * The map's credits in the app's chrome (record 0147): a round (i), smaller
 * than the map's buttons at the library's 24px so it stands in the corner
 * band with the scale (`CORNER_CONTROL_PX`), with the same 44px rim under a
 * finger, and the card it opens (records 0432 and 0445), one credit a line
 * and nothing over them (record 0456), standing 8px over the (i) with its left edge on the
 * (i)'s, so the (i) and the scale stay put and a second press folds it
 * (record 0453).
 * `map/controls.ts` hands these to the library's markup; `map.css` hides a
 * folded card, holds an open one to the map's height, and dresses the links,
 * which the library rewrites whenever a source's credit changes.
 * The scale bar keeps the library's own look: it is a measurement drawn on
 * the map, like the labels, rather than a control.
 */
export const MAP_CREDIT = {
  button:
    `size-6 bg-floating/95 border border-edge ${RADIUS.pill} text-ink-mid transition-colors ` +
    `${ACCENT.hoverText} ${FOCUS_RING}`,
  card: `credit-card absolute left-0 bottom-full w-max ${SURFACE_FLOATING} text-ink-soft`,
} as const

/**
 * The chips' hit area on a coarse pointer: 32px seen and 38px pressed at a
 * desk's width, 40 and 46 on a phone, 3px past each edge, half the map's 6px
 * gap, so the presses of the two rows meet in it rather than overlap (TJ,
 * 2026-12-16; 44 at a desk while the rows stood 12px apart, record 0254). The
 * band is the way
 * Material's chips take their 48dp target: a band of map chrome with no
 * target above or below it keeps the 44 the rest of a finger's controls gave
 * up (`TAP`, record 0223). An invisible
 * box 6px above and below the chip, its own pseudo-element so a press on it
 * is the chip's: 7px from inside the chip's 1px border, which is where a
 * pseudo-element's inset is measured (the 30px inside plus 14 is 44, measured
 * in the built image). Every chip is wider than 44 already, so only the
 * height grows. The row's 6px gaps sit beside the chips, not above them, so no two
 * targets overlap, and the 8px over the row stays clear of the pill's.
 */
const CHIP_HIT = "relative touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-[4px] touch:before:content-['']"

/**
 * One chip in the map's chip row (#696): the pill's surface and height, the
 * control size at the normal weight and 12px of padding a side, then
 * `TRIGGER_STATE`, which every trigger ends in. A chip takes its content's
 * width; Layers and Legend say at their call sites that they never shrink,
 * and the summary chip that it gives way first. The row's right end is left
 * empty: a primary action may stand there later, and nothing here is placed
 * against it.
 *
 * The lit chip's label and glyph take the label-on-fill ink. In dark that is
 * the white the chip wears at rest, so nothing moved there; in light the
 * resting ink is the dark one, which stands 3.75:1 on the accent, under the
 * 4.5:1 a label owes (2.66:1 on the darker fill the theme first had, where it
 * hid the summary chip's menu glyph, #706).
 *
 * 12px at a desk and 14px on a phone, the search pill's sizes above it
 * (records 0222 and 0447). The mockup drew the
 * row at 13px (#696), between the compact tier's 12 and the reading tier's
 * 14, the one size off the ramp, and the chips stood a step apart from the
 * pill in the same column of chrome.
 *
 * Legend and Layers are one width, half the controls button over them
 * (`MAP_ROWS.leadButton`), their words in the middle of it. A phone's keeps no
 * side padding: at 360px wide the half is 61px, and `Legend` is 48.
 */
const CHIP_FACE =
  `bg-floating/95 border border-edge ${RADIUS.pill} ${ELEVATION.raised} backdrop-blur-sm ` +
  `${CONTROL_SIZE} ${PHONE_CHROME.type} text-ink-strong h-8 ${PHONE_CHROME.h} w-(--map-chip) flex items-center justify-center gap-1.5 px-3 max-lg:px-0 ` +
  `whitespace-nowrap ${CHIP_HIT} ` +
  TRIGGER_STATE

/**
 * A chip's menu on a desk (#714; record 0174): the Layers menu and the legend
 * card, each a whole card standing 4px under its chip from the chip's left
 * edge, each at its own width (`CHIP_CARD_W`). A phone's open as bottom
 * sheets instead (record 0136).
 *
 * The reference every desk menu was made from (record 0201): the pill kept
 * whole and lit, as a phone's chip is, with the card set apart, because
 * squaring a 32px pill's bottom corners to join a card left a dome (TJ,
 * 2026-10-18). Apart by 6px, the one gap the map's buttons keep: between
 * the two rows, between the chips, and from a button to what hangs under it,
 * so the cluster reads as one even piece (TJ, 2026-12-16; record 0455).
 * `CHIP_MENU_GAP_PX` in `resultsSheet.ts` is the gap in pixels, and every
 * other menu stands that far under its trigger. The surface is
 * `SURFACE_CHIP_CARD`'s: one fill and edge for both cards, the menu's shadow a
 * step over the legend's. Its 10px side inset is the one every menu's rows
 * stand at (`MENU.list` and `MENU.row`).
 */
export const MAP_CHIP_MENU = 'absolute left-0 top-full mt-1.5 px-2.5 py-2'

/**
 * The summary chip's words, `☰ Dec 9 to 13 NOAA GFS`: the chip that opens the
 * drawer is a `MenuButton` chip like Layers and Legend, the one member of the
 * row allowed to shrink (`min-w-0` at its call site), so a phone too narrow
 * for the row cuts its words with an ellipsis rather than pushing a chip off
 * the edge. The ☰ stays whole: it is the mark that says the chip opens the
 * panel. The words take the chip's ink, as every trigger's content does, so
 * they light with the label under the pointer and while the sheet is up; they
 * stood in `ink-soft` with an open state of their own until 2026-10-30, and
 * so did not answer the pointer as the ☰ beside them did (record 0251).
 */
export const MAP_CHIP_SUMMARY_TEXT = 'min-w-0 truncate'

/**
 * The rest of that chip's words after the window, `· NOAA GFS +1` (PR 1048).
 * The model's name takes the window's ink, since the two are values of equal
 * standing and only the dot between them steps back (TJ, 2026-12-11; record
 * 0382). The dot is the caption's quieter ink at rest and the chip's own ink
 * while lit, where the soft ink would sit on the accent fill.
 *
 * When the words run out of room the model's name is what gives way: it
 * shrinks a thousand times faster than the window (`shrink-[1000]`), so the
 * window, which every result describes, stays whole until the name is gone,
 * and the compared count after the name (`more`) never shrinks, so a cut
 * name still says `+1` (TJ, 2026-12-11). The window keeps its own ellipsis
 * for a phone too narrow even for it.
 */
export const MAP_CHIP_SUMMARY_REST = {
  dot: { rest: 'flex-shrink-0 text-ink-soft', open: 'flex-shrink-0' },
  model: 'min-w-0 truncate shrink-[1000]',
  more: 'flex-shrink-0',
} as const

/**
 * Analyze's pressed state (TJ, 2026-10-14): a state layer of the label's own
 * ink at 12% over the run half, white, the accent fill's label. A run that
 * reuses every forecast it holds finishes in a frame, so a press had nothing
 * on screen to show it landed; the press itself now does, and the button is
 * never greyed after a run, since a re-run is always the reader's to make.
 * `enabled:` keeps a disabled button from answering a press it will not act
 * on.
 */
const RUN_PRESSED =
  'after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-on-fill ' +
  'after:opacity-0 after:transition-opacity enabled:active:after:opacity-[0.12]'

// The split's shell: the chips' floating surface, the halves
// clipped to its corners so a focus ring is drawn inside them
// (`FOCUS_RING_INSET`). The halves touch, so the edge runs across the seam
// unbroken, and the hairline that parts them lit or not is the count half's,
// inside that edge (`SPLIT_COUNT_STATE`). Each half draws its own edge, and both in the run half's fill (record 0426): the accent the
// whole height a lit chip is (TJ, 2026-12-11), so neither half looks smaller.
const SPLIT_SHELL = 'relative flex flex-shrink-0 items-stretch overflow-hidden bg-floating'

// The run half's edge, its own fill's colour, so the accent reaches the
// outside of the split; alone, with no count beside it, it closes its right
// end too (`last-of-type`: the live region after it is no button).
const SPLIT_RUN_EDGE = 'peer/run border border-r-0 border-accent last-of-type:border-r'

// The count half's states: a trigger's (`TRIGGER_STATE`, record 0251) with the
// ring drawn inside the shell's clip, its edge the run half's fill with no
// left side, and a named group the mark reads to turn the fill's label colour
// while the half is lit (`MESSAGE_MARK.count`). While the run half is greyed
// (`BLOCKED`, `DISABLED`) the edge fades to the same 40% over the same shell,
// and lit it is the whole accent again, as its own fill is. `before:` is the
// hairline, 1px of the shell's surface down the half's left side: an absolute
// box is laid out inside the border, so it stops at the edge above and below
// rather than cutting it (record 0426).
const SPLIT_COUNT_STATE =
  `relative before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-floating before:content-[''] ` +
  `group/count border border-l-0 border-accent transition-colors ${ACCENT.hoverText} aria-expanded:bg-accent ` +
  `aria-expanded:text-on-fill peer-aria-disabled/run:not-aria-expanded:border-accent/40 ` +
  `peer-disabled/run:not-aria-expanded:border-accent/40 ${FOCUS_RING_INSET}`

/**
 * Analyze and the message count as one split control (PR 1048, record 0377):
 * the run half in the accent fill and the count half on the chips' surface,
 * parted by a hairline, the way the search pill holds the controls button and
 * the field. The run half runs, or opens the list while a blocker greys it
 * (`BLOCKED`); the count half wears the worst message's mark and the count,
 * and opens the list as a trigger does, lighting while it is out. With no
 * message the count half is not drawn and Analyze stands alone.
 *
 * - `shell`, `run`, `count`: the last member of the map's chip row at either
 *   width (record 0448), a chip's capsule at the chips' resting shadow and
 *   the chips' type, 32px at a desk and 40 on a phone (`PHONE_CHROME`). The
 *   run half is semibold, the call to action, and shows a press
 *   (`RUN_PRESSED`). A phone's stood 56px tall at the map's foot until then.
 *   The shell is the rest of the search pill's width (`--map-run`, record
 *   0452) and the run half fills what the count half leaves, so neither a
 *   new word nor a count moves the control's edges (TJ, 2026-12-16).
 * - `chevron`: a desk's count half ends in a trigger's chevron
 *   (`MENU_CHEVRON.chip`); a phone's has none, its sheet rising from below.
 */
export const ANALYZE_SPLIT = {
  shell: `${SPLIT_SHELL} w-(--map-run) h-8 ${PHONE_CHROME.h} ${RADIUS.pill} ${ELEVATION.raised}`,
  run:
    `relative ${CONTROL_SIZE} ${PHONE_CHROME.type} font-semibold flex-1 px-3.5 rounded-l-full last-of-type:rounded-r-full ${SPLIT_RUN_EDGE} ` +
    `transition-colors ${ACCENT.fill} ${ACCENT.fillHover} ${FOCUS_RING_INSET} ${RUN_PRESSED}`,
  count:
    `${CONTROL_SIZE} ${PHONE_CHROME.type} flex items-center gap-1.5 pl-[11px] pr-3 rounded-r-full font-semibold tabular-nums text-ink-strong ${SPLIT_COUNT_STATE}`,
  chevron: '-mr-1',
} as const

/**
 * The mark a message wears, before its words in the list and on the Analyze
 * button's count for the worst one current (PR 1048, record 0377): a 14px
 * glyph (`ICON.inline`, `IconMessageMark`) in its kind's ink, so a kind is
 * told by shape as well as colour (WCAG 1.4.1). An error, a warning and a
 * note wear `STATUS`'s inks, spelled here because that role is declared
 * further down and `styles.test.ts` holds the two equal, and a change the accent's
 * ink, the colour the map's pending dots wear, since a change is a reason to
 * run rather than a fault. On the count half lit while its list is out, the
 * mark turns the fill's label colour with the count beside it (`lit`).
 *
 * A message arriving moves the mark once (#834): it swells and settles while
 * a ring of its own ink spreads from it and fades, because a digit that
 * changed and nothing else was easy to miss. The ring is the `after:` box,
 * filled with the mark's own ink (`bg-current`) under the glyph (`isolate`,
 * `-z-10`). `arrivalOdd` and `arrivalEven` are one animation under two
 * names, worn in turn, because a change of name is what restarts a CSS
 * animation. Under reduced motion it does not move at all.
 */
export const MESSAGE_MARK = {
  error: 'text-danger',
  warn: 'text-warn',
  pending: ACCENT.text,
  info: 'text-info',
  /** The mark's box in the list: on the first 16px line of its words. */
  row: 'mt-px flex-shrink-0',
  /** The mark's box on the count, which carries the arrival's ring. */
  count:
    "relative isolate inline-flex flex-shrink-0 group-aria-expanded/count:text-on-fill after:pointer-events-none after:absolute after:inset-0 after:-z-10 " +
    "after:rounded-full after:bg-current after:opacity-0 after:content-['']",
  arrivalOdd: 'motion-safe:animate-badge-bump-a motion-safe:after:animate-badge-ripple-a',
  arrivalEven: 'motion-safe:animate-badge-bump-b motion-safe:after:animate-badge-ripple-b',
} as const

/**
 * A control that is shut for a reason the reader can act on, as against one
 * that is busy (`DISABLED`): the Analyze button while a blocker holds it,
 * which a press then opens the message list from (record 0208, the
 * maintainer's call of 2026-10-21: a greyed button opens the list from
 * anywhere on it). The same 40% as `DISABLED`, keyed on `aria-disabled` since
 * the button is not disabled, and no cursor claim: a press does something.
 */
export const BLOCKED = 'aria-disabled:opacity-40'

export const SEGMENT = `flex ${CONTROL_W} ${RADIUS.control} overflow-hidden ${RECESSED_EDGE}`
/**
 * The same segmented control sized by the box it is placed in, for a row whose
 * column is not the panel's.
 *
 * The other width a segment can have: `SEGMENT` takes the panel's control
 * column, and this one takes whatever it is given. It exists for the Metrics table's
 * direction row (#341), where the column is two grid tracks and the gap between
 * them rather than a width this file names. `CONTROL_W` now measures the same
 * 118px, but a fixed width in a grid cell states a number the tracks already
 * decide, and the two would drift the moment a box changed. Anything else in a
 * grid cell or a flex row that must match its neighbours rather than a named
 * column wears this.
 *
 * Its halves wear `SEGMENT_ITEM`, whose inset
 * has less room to spend on insets. See that recipe for the arithmetic.
 */
export const SEGMENT_FILL = `flex w-full ${RADIUS.control} overflow-hidden ${RECESSED_EDGE}`

/**
 * The metric rows' aggregate dropdown (#291): the one control that sits
 * BESIDE the shared control column rather than in it, so it takes its own
 * width and the metric label absorbs what is left.
 *
 * 4rem (64px) is a budget, not a taste. The row it sits in is the Metrics
 * grid's (#341): panel content is 327px, and a metric row spends 14px on the
 * radio, 10px on its label gap, 18px on its three gap-1.5 grid gaps, this
 * width on the dropdown and two `METRIC_BOX_W` boxes, leaving the label what
 * is left — and its longest noun, `Freezing level`, is measured at text-xs in
 * `styles.test.ts`, which pins the sum. The dropdown's own floor is its
 * content: the widest aggregate word, `Total`, measures 27.54px, plus the
 * field's 8px left padding, the 24px the TRIGGER_FIELD recipe reserves for
 * its arrow and its 2px of border — 61.54px (measured in production on 2026-11-12). It was 72px, with 12px of
 * slack, until a chart toggle took 18px of the label's room (record 0290).
 * The toggle went in record 0461 and 64px stayed: it leaves `Total` 2.46px,
 * and the label about 21px over its longest noun. Re-measure both sums before
 * changing this, the box width, the grid gap, or the nouns.
 *
 * 68px on a phone, where the word reads 14px (record 0459): `Total` is then
 * 32.2px, and with the same 34px of padding, arrow and border it needs 66.2px,
 * which 64px cut short on the preview of #1090.
 */
export const SELECT_W_AGGREGATE = 'w-[4rem] max-lg:w-[4.25rem]'

/**
 * The Metrics grid (#341): the ranking and the bounds in one table, one row
 * per metric, so the two cannot disagree about which metrics exist or in what
 * order, and the panel stops spending 484px on two sections that list the same
 * six things.
 *
 * Four columns: the label (with its radio, where the row can rank), the
 * aggregate dropdown, the floor box and the ceiling box. The last three are
 * `auto`, sized by the roles their controls wear — `SELECT_W_AGGREGATE` and
 * `METRIC_BOX_W` — so the header row and every box line up without the grid
 * restating a width. Under a single-hour window the dropdown column holds
 * nothing and every label spans it, which keeps one gap between the label and
 * the boxes rather than two. Nothing in the section is wider than the tracks it
 * spans: the direction segment wears `SEGMENT_FILL` over the two box columns
 * rather than `SEGMENT`'s `CONTROL_W`, so every control in the table shares the
 * boxes' two edges and a grid item can never stretch a track.
 *
 * This is the panel's widest row, and the budget is the label's: `Freezing
 * level` must fit beside a dropdown and two boxes at both widths. The desk
 * panel's 327px of content less its 10px bar is 317px and binds; a phone's
 * Controls sheet gives the grid 328px with no scroll bar reserved, the wider
 * of the two (#586). `styles.test.ts` does that arithmetic from the measured
 * noun, so a wider box or a longer noun fails there instead of as an ellipsis,
 * which is how the old Ranking row shipped `Freezing le…` (#341).
 */
export const METRICS_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-1.5 gap-y-[var(--metric-gap,0.375rem)]'
/**
 * The line between the Metrics grid's two areas (#1095, record 0470): Limit by
 * over it, Rank by under it. The elevation's row has bounds and no radio, so
 * among the metrics it read as a row that had lost one; the line and the two
 * headings tell the two kinds of row apart.
 *
 * One item across all four tracks, so no column shifts, pulled out over the
 * section's 16px insets to cross the panel. With the grid's own row gap it
 * stands 12px from the rows either side. The divider's 1.41:1 rather than a
 * heading's band, because it parts one section and opens none.
 */
export const METRIC_RULE = `col-span-4 -mx-4 my-1.5 border-t border-rule`
/**
 * One box in the Metrics grid: a floor, a ceiling, or the Max results count.
 * Every numeric box in the section wears it, so a new control cannot pick a
 * width of its own and both areas' boxes stand in the same two columns. 56px is the widest the label budget above allows and holds five
 * digits at text-xs inside the field's 8px insets, the spinner being off
 * (`FIELD_NUMERIC`).
 */
export const METRIC_BOX_W = 'w-14'
/**
 * A Metrics box's inset either side of its number: 8px at a desk, 4px on a
 * phone (record 0461). At a phone's 14px a five-digit bound such as 12000 did
 * not fit `METRIC_BOX_W` inside 8px insets, and does inside 4. By width, like
 * the type step it follows (record 0459), so it lives here with
 * `SELECT_W_AGGREGATE`'s phone width.
 */
export const METRIC_BOX_INSET = 'px-2 max-lg:px-1'
/**
 * One half of a segmented control: the shape, and the inset the panel's own
 * segments take.
 *
 * The two are split because the results bar's buttons take an inset of their
 * own (`ACTION_ITEM`) and nothing else about them differs. Two `px-*`
 * utilities in one class list would resolve by stylesheet order rather than by
 * intent, so the inset is part of the recipe rather than something a call site
 * adds.
 *
 * The gap is here rather than at a call site for the same reason, and it costs
 * the panel's segments nothing: a half carrying one word has no second child to
 * be spaced from. It is the results bar's three halves that need it, where an
 * icon sits against its label (TJ, 2026-09-14).
 */
const segmentHalf = (flex: string, tap: string = TAP.action) =>
  `${tap} ${flex} gap-1.5 py-0.5 text-xs transition-colors ${FOCUS_RING}`
const SEGMENT_ITEM_SHAPE = segmentHalf('flex-1')
/**
 * One half of any segment in the panel.
 *
 * Every one of them is 118px now, so there is one inset rather than two: less
 * the 2px border and the 1px divider, a half is 57.5px, and an 8px inset
 * leaves 41.5px. `Current` measures 42.9px at text-xs and `Highest` 43.7px, so
 * both overrun it. 4px leaves 49.5px, clearing the wider of the two by 5.8px.
 * `styles.test.ts` does that sum from the roles rather than trusting this
 * sentence, so a wider word or a narrower segment fails there instead of on
 * screen.
 */
export const SEGMENT_ITEM = `${SEGMENT_ITEM_SHAPE} px-1`
/** Between two halves, never before the first. */
export const SEGMENT_DIVIDER = 'border-l border-edge'

/**
 * The results bar's two groups, the mode switch and the buttons, on a finger
 * (record 0223): each button draws 32px and presses 44, its own pseudo-element
 * 6px above and below it, the way a chip takes its press (`CHIP_HIT`). The bar
 * stands in a band of its own on the sheet, so nothing above or below it is a
 * target. Its halves are `segmentHalf`'s, so this is added to them rather than
 * built into a segment: the panel's segments press what they draw.
 *
 * A group that clipped its halves to its corners would clip that press too,
 * so `BAR_GROUP` is a segment's well without the clip, and the two end
 * halves round their own outer corners instead: 3px, the group's 4px less its
 * 1px edge, so a lit end's fill follows the edge's curve.
 */
export const BAR_GROUP = `inline-flex ${RADIUS.control} ${RECESSED_EDGE}`
const BAR_PRESS =
  'relative first:rounded-l-[3px] last:rounded-r-[3px] ' +
  "touch:before:absolute touch:before:inset-x-0 touch:before:-inset-y-1.5 touch:before:content-['']"
/**
 * One half of the results bar's mode switch: a segment's, at the bar's finger
 * width, with its press. As wide as its word, because on a touch screen wide
 * enough for words, where the finger width replaces the content's own least,
 * `Summary` ran past an equal quarter.
 */
export const BAR_ITEM = `${segmentHalf('flex-auto', TAP.bar)} px-1 ${BAR_PRESS}`

/**
 * The results bar's buttons, Columns, Models, Removed and Download CSV, as one
 * group that reads as the mode switch's sibling (#687, the maintainer on
 * #709): the same bordered well (`BAR_GROUP`), the same half
 * (`segmentHalf`, so the same height on either pointer) and the same idle
 * fill, divided by `SEGMENT_DIVIDER`. They were ghost buttons that wrapped to
 * three rows on a 402px phone with Removed showing.
 *
 * Each item is sized by its content (`flex-none`), with a 6px inset (`px-1.5`)
 * where a ghost button had 6px plus a hover fill's room: less than that and a
 * glyph alone is under 28px wide. At 28px wide and 22px tall on a fine pointer
 * an icon-only item is short of the 24px of WCAG 2.2's target size, and it
 * passes by spacing instead, the way record 0130 settles the Metrics rows: a
 * 24px circle on its centre reaches 12px either side, inside its own 28px, so
 * it meets neither neighbour. On a coarse pointer `TAP.bar` makes each 36px
 * wide and 32 tall, and `BAR_PRESS` presses 44 around it.
 * The label is the slate-400 idle half's, as on the switch beside it.
 *
 * Then `TRIGGER_STATE`, which every trigger ends in: the three that open a
 * menu are `MENU_TRIGGER.bar`, which is this, and Download CSV, which opens
 * nothing, wears the same states so it answers the pointer as they do.
 */
export const ACTION_GROUP = BAR_GROUP
export const ACTION_ITEM =
  `${segmentHalf('flex-none', TAP.bar)} ${BAR_PRESS} px-1.5 cursor-pointer whitespace-nowrap ${RECESSED_FILL} text-ink-soft ` +
  TRIGGER_STATE

/**
 * The word on a results bar control, shown only where the bar can hold the
 * switch and all four buttons on one line with their words (#687); under that,
 * every control is its glyph alone and keeps the word as its accessible name,
 * as the switch's halves already did on a phone. A container rule, because the
 * bar's width was the viewport less the docked panel, and is a sheet's on a
 * phone.
 *
 * 686px of the bar's content, measured 2026-12-18 at text-xs: the labelled
 * switch is 267.2px, the labelled group with `Removed (1)` showing 387.4px,
 * and the groups stand at least 16px apart (`gap-x-4`) on the folded line,
 * 670.6px; then two more digits of a Removed count, 15.1px, so a reader with
 * a hundred removals still gets one line. A phone has 336px at 360 wide and
 * 406px at 430, and shows the switch and the glyphs on one line, Removed or
 * not. It replaces the switch's `sm:` viewport rule, so the bar's words come
 * and go together.
 *
 * At a desk the three menu buttons carry chevrons, which a phone's never do
 * (record 0201), and the labelled group is 447.4px, measured 2026-12-18. A
 * desk's bar is the window's width since #825, the controls being a card
 * over the map (record 0363): 1000px of content at 1024 wide, where it had
 * 640 beside the docked panel, so it keeps its words and holds the line
 * with a three-digit Removed count (746px), which used to wrap the group
 * onto a line of its own there.
 */
export const BAR_LABEL = 'hidden @min-[686px]:inline'

/**
 * A radio or checkbox and the words naming it, as one strip.
 *
 * The panel had four of these (destination type, the ranking metrics,
 * Show Wildfires, the chart's metric radios) at three different gaps, and the
 * 14px box was the target in all four — the label beside it was clickable, but
 * only as tall as its own text. `TAP.row` grows the strip instead, which is
 * the affordance a full-width row already implied.
 *
 * The text role lives here rather than on an inner span, so a row cannot be
 * built that reads at a different size than the others.
 *
 * The disabled look is the role's too, keyed off the control it wraps. A call
 * site that spelled `cursor-not-allowed` beside this would be betting on which
 * of two `cursor` utilities Tailwind emitted last, and class order is not what
 * decides that. As a variant it sorts after the base rule and simply wins.
 *
 * A row can also be greyed while its box stays live, marked `data-greyed` on
 * the row: a Layers row whose layer cannot draw here but is still ticked
 * (#803, M9). There the box alone fades the same 40%, and the label keeps
 * its full ink, because the label of a live control owes 4.5:1 as text and
 * the faded box is enough to say the layer draws nothing now (the
 * maintainer, 2026-10-28: the whole row faded read 3.14:1 dark and 2.46:1
 * light, and axe failed it). It keeps the pointer cursor, because a press
 * still does something: it unticks the box, which then greys disabled and
 * cannot be ticked again until the layer can draw. A natively disabled row
 * keeps its whole-row fade, since axe and a reader both read it as
 * unavailable, and nothing on it owes a contrast ratio.
 *
 * Under the pointer the label takes the accent ink, the hover every dropdown
 * and menu trigger wears (record 0201), because the browser's own hover on
 * the box, a slightly darker edge, could not be seen in light (the
 * maintainer, 2026-10-30, option 1 of the hover lab; record 0251). Not on a
 * disabled row. The accent ink reads 5.74:1 on the light panel, 6.13 on the
 * light menu card and 5.14 on a light menu row's hover fill, 6.71 on the
 * dark panel and card and 4.74 on a dark menu row's hover fill (measured
 * 2026-10-30 from the tokens).
 */
const CHOICE_STRIP =
  `${TAP.row} gap-2.5 cursor-pointer has-[:enabled]:hover:text-accent-ink ` +
  `has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40 data-[greyed]:[&>input]:opacity-40 ` +
  `has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-ink`
export const CHOICE_ROW = `${TEXT.control} ${CHOICE_STRIP}`
/** The same strip in the panel's sections, its words a control's name (`TEXT.label`). */
export const CHOICE_ROW_PANEL = `${TEXT.label} ${CHOICE_STRIP}`
export const CHOICE_INPUT = `${ACCENT.input} flex-shrink-0 cursor-pointer align-middle`

/**
 * The Metrics rows' radio, drawn by the app rather than the browser (#1095,
 * record 0470): a 16px ring that fills with the accent and wears a check on
 * the metric that ranks. It is the native input with its own drawing taken
 * off, so the arrow keys, the label's press and a screen reader all meet a
 * radio. The check says it beside the fill, so colour is never alone in it,
 * as on a kind's pill (`KIND_PILL`). The row it stands in is `CHOICE_ROW_PANEL`.
 */
export const CHOICE_RADIO = {
  box: 'relative flex size-4 flex-shrink-0 items-center justify-center text-on-fill',
  input:
    `peer absolute inset-0 m-0 cursor-pointer appearance-none ${RADIUS.pill} border border-edge ` +
    'checked:border-accent checked:bg-accent disabled:cursor-not-allowed',
  mark: 'pointer-events-none invisible relative peer-checked:visible',
} as const

/**
 * Status color, for the lines the type ramp deliberately does not cover.
 *
 * The ramp separates roles by size and weight; these separate by meaning, which
 * is why the header above puts them outside it. What the ramp's absence did
 * *not* license is nine call sites picking their own step: "warning" was
 * amber-300, amber-400 and amber-300/90 in one file, and the two the panel
 * shows next to each other were two different ambers.
 *
 * Every step here clears 4.5:1 on the slate-800 panel (8.3 to 10.5), so a
 * status line is legible wherever it lands. The message list's marks wear
 * the same inks (`MESSAGE_MARK`).
 *
 * These set a color and no size, so they compose with a size role without the
 * collision the file keeps warning about: two color utilities in one class
 * list resolve by stylesheet order, not by intent.
 */
export const STATUS = {
  /** The polygon is closed, the thing you were building is ready. */
  ok: 'text-ok',
  /** Survivable: the analysis can still run, but something is worth knowing. */
  warn: 'text-warn',
  /** Blocking: it did not work, or it will not run as asked. */
  error: 'text-danger',
  /** Neither good nor bad, just a fact about the data you are about to get. */
  info: 'text-info',
} as const

/**
 * The two weights of rule in the app.
 *
 * `PANEL_EDGE` closes the panel: the line under the app title, the one over
 * the Analyze button, and the panel's right edge where it meets the map and
 * the results. Those are structural: the first two separate the scrolling
 * body from the fixed chrome above and below it, and the third separates the
 * panel from everything beside it, so they are the heavier weight.
 *
 * The right edge was `SURFACE_DIVIDER` until #697, at 1.41:1 on slate-800,
 * which is no boundary at all between the panel and the desktop results
 * sheet, two slate-800 surfaces side by side: they read as one L-shaped
 * block. slate-500 is 3.07:1 on slate-800 and 3.74:1 on slate-900, past the
 * 3:1 a boundary owes under WCAG 1.4.11 when it is the only thing separating
 * two surfaces. An 8px slate-900 gutter between the two was mocked and
 * declined beside it, and so was leaving the seam alone (the maintainer,
 * 2026-10-13).
 *
 * `SURFACE_DIVIDER` is the quiet line a component places itself, between
 * two blocks of one surface. The
 * dialog's header over its body, the popover's overline strip over its rows,
 * the month navigation under the calendar's Hours row. On the slate-800 panel
 * and card it is 1.41:1. The call site decides where it goes, so a bare
 * colour is all it carries.
 *
 * It was a slate-700 border class at eleven call sites in eight files before it had a
 * name (#390), which is a third weight nothing had chosen and nothing could
 * change in one place. `styles.test.ts` now fails the literal anywhere under
 * `components/` or in `App.tsx`.
 */
export const PANEL_EDGE = 'border-edge'
export const SURFACE_DIVIDER = 'border-rule'

/**
 * The welcome dialog's header and body, which shrink together until the whole
 * message stands in the window (`useFitZoom`, TJ 2026-12-15; record 0438): a
 * first visit reads it at a glance, its last line included. The padding is the
 * app's cards' own 16px, which is also the room that buys the type.
 */
export const WELCOME = {
  /** Either part that shrinks. */
  part: '[zoom:var(--fit,1)]',
  header: `flex items-center gap-3 px-4 py-3 border-b ${SURFACE_DIVIDER}`,
  body: 'px-4 py-3 space-y-2.5',
  logo: `w-10 h-10 ${RADIUS.surface} object-cover flex-shrink-0`,
  steps: 'space-y-2',
  /** The last line, over the two buttons it leads to. */
  close: `border-t ${SURFACE_DIVIDER} pt-2.5 text-center`,
} as const

/**
 * The welcome dialog's actions, in a foot that stays in view where the body
 * has to scroll (#687), which is a window too short for `FIT_FLOOR`.
 *
 * The foot sticks to the card's bottom edge inside its scroll box, on the
 * card's own slate-800 (so the body slides under it rather than showing
 * through), parted from the body by the quiet rule. The two actions stand side
 * by side, which gives the message above them a button's height.
 *
 * `secondary` is `BUTTON_PRIMARY`'s button in `BUTTON_SECONDARY`'s fill: the
 * same 14px semibold label, padding and 8px corners, so the two actions read
 * as one pair that differs only in which leads (record 0222). Its ink is named
 * because `TEXT.cta` carries none, where the primary's white comes with its
 * fill.
 */
export const DIALOG_FOOT = {
  bar: `sticky bottom-0 bg-panel border-t ${SURFACE_DIVIDER} px-4 py-2.5 grid grid-cols-2 gap-x-2`,
  secondary:
    `${TEXT.cta} text-ink ${TAP.action} w-full py-2.5 ${RADIUS.surface} transition-colors ` +
    `bg-raised hover:bg-raised-hover ${FOCUS_RING}`,
  /** OpenStreetMap's credit under the two, small and quiet but in view (record 0432). 24px to press. */
  credit: `${TEXT.micro} ${LINK_QUIET} col-span-2 block pt-2 pb-0.5 text-center`,
} as const

/**
 * The scroll bar every dark surface wears: the panel body, the results table,
 * the chart legend and the calendar's popover (#697). The rules live in
 * index.css because a scroll bar has no utility to compose; the name lives
 * here so no component spells it, and the app draws one bar style rather than
 * the browser's default beside a styled one. Before, the panel body took the
 * browser's own bar, 15px and light grey in Chromium beside the results'
 * 10px slate one (measured 2026-10-13). The root's `color-scheme: dark` in
 * index.css turns every bar this class does not reach dark as well: the
 * welcome dialog's and the legal pages'.
 */
export const SCROLL_BARS = 'surface-scrollbars'

/**
 * The place search's result list (#696): ten places now, where it held five,
 * so it scrolls inside a bounded box rather than running down the map and
 * under the results sheet. At most 20rem, about six places at a finger's
 * option height so the cut one says the list goes on, and never more than half
 * the viewport, which is what keeps it on a phone turned on its side.
 * `SCROLL_BARS` is the one dark bar every dark surface wears (#697);
 * `overscroll-contain` keeps a flick at the list's end from moving the map.
 */
export const SEARCH_LIST = `${SCROLL_BARS} max-h-[min(20rem,50dvh)] overflow-y-auto overscroll-contain`

/**
 * The bottom sheet (#696; record 0136): on a phone, every menu the map's chips
 * and the results bar open is one card rising from the screen's bottom edge,
 * modal over a dimmed map, where a desk keeps its menus joined to their
 * controls (record 0134). One component (`BottomSheet.tsx`) wears these,
 * and its Controls sheet takes `dim`, the top and Done from here and the
 * rest from `CONTROLS_SHEET` (record 0207).
 *
 * `scrim` catches every press outside the card, which closes it, and `dim`
 * shades all of it: the whole screen, the search row and the chips included,
 * Material's rule for a modal sheet's scrim. Both are fixed to the viewport
 * rather than placed against the map, so a preview banner that shifts the map
 * down cannot leave a band of it bright (it stopped one inset under the chip
 * row, measured from the viewport, until the maintainer's phone showed the
 * chips half dimmed under a banner). `card` is the results sheet's surface
 * lifted a step, since it stands over that sheet, and it stops one inset under
 * where the chip row ends on a phone with no banner, so a long list leaves
 * the top of the dimmed map in view. `grip` is the bar the
 * mockup draws at the top, which drags the sheet up, down or shut (record
 * 0146), with the title row beside it. `head`
 * is the title at the left and Done at the right; `title` the sheet's own
 * word, the chip's or the button's that opened it. `body` scrolls, and every
 * row in it is at least a finger's 32px (`TAP`, record 0223), one line, with
 * a rule between rows.
 * It ends at its last row and then a phone's home indicator band
 * (`SAFE_AREA.pad`; record 0152), so where no band is reported the space
 * under the last line is the space every line keeps above its rule.
 */
/**
 * The band a phone keeps for its own gestures at the screen's bottom edge,
 * the home indicator on an iPhone (#336, #696; record 0145), which nothing a
 * finger presses may stand in. `index.html` asks for the whole screen
 * (`viewport-fit=cover`), so the browser draws the page under the band and
 * reports its height as `var(--safe-bottom)`, 34px on a 390x844
 * iPhone and 0 on a desk.
 *
 * `pad` is for a surface that reaches the screen's foot and keeps its own
 * content above the band: the results sheet, whose grip and header then stand
 * on the band's top edge when it is collapsed. A sheet whose body scrolls
 * (`BOTTOM_SHEET.body`) takes the band at its
 * scroller's end, after its own rhythm, so scrolled to the end its last row
 * stands the band above the screen's foot and nothing a finger presses is in
 * it, while the content still runs under the band as it scrolls (record
 * 0152, the maintainer, 2026-10-14, choosing it over no band after seeing
 * the two drawn side by side). Where the browser reports 0, as Chrome does on
 * the maintainer's Pixel, nothing changes. `probe` is an invisible
 * box as tall as the band, which `useSafeAreaBottom` reads, because the
 * chrome placed in pixels over the map (the Analyze button, the player, the
 * scale and the credit) measures from the sheet's edge, and
 * before there is a sheet that edge is the band's top rather than the
 * screen's foot.
 */
export const SAFE_AREA = {
  pad: 'pb-[var(--safe-bottom)]',
  probe: 'pointer-events-none invisible fixed bottom-0 left-0 w-0 h-[var(--safe-bottom)]',
} as const

// The hairline between a phone sheet's rows, which a group of rows inside the
// sheet draws between its own (`MENU_GROUP.sheet`), so the two rules are one.
const SHEET_RULES = 'divide-y divide-rule'

/**
 * A phone's sheet: a card risen from the screen's foot and as wide as the
 * screen at every width under a desk's, a sideways phone's and an upright
 * tablet's included (the maintainer, 2026-12-23; record 0493). The map's rows
 * stop growing there (`MAP_ROWS.stack`); a sheet does not.
 */
export const BOTTOM_SHEET = {
  scrim: `fixed inset-0 ${LAYER.popover}`,
  dim: 'absolute inset-0 bg-scrim/40',
  card:
    `fixed inset-x-0 bottom-0 ${LAYER.popover} flex flex-col ` +
    `bg-panel border-t border-frame rounded-t-xl ${ELEVATION.overlay} focus:outline-none`,
  /**
   * The most a menu sheet OPENS at, one inset under the chip row (98 + 12), so a long
   * list leaves the top of the map in view. Not the most it rises: once a
   * drag holds it, `ceiling` takes this one's place (record 0291).
   */
  opening: 'max-h-[calc(100dvh-110px)]',
  /**
   * The same while the tutorial holds the sheet open: the tour's card stands
   * between the chip and the sheet (`sheetBetween` in `tour/place.ts`), so the
   * sheet leaves it the chip's light, the card's 150px and a gap at each end.
   * At the cap above, the Layers list's fourteenth row pushed the card onto
   * the chip it explains.
   */
  toured: 'max-h-[calc(100dvh-316px)]',
  /**
   * The most any sheet stands at, the Controls sheet too: the box it stands
   * in less the status bar's band (record 0291). A percentage of that box
   * rather than a number, so a rotation clamps a held sheet to the screen it
   * now has and its grip stays on it.
   */
  ceiling: 'max-h-[calc(100%-var(--safe-top))]',
  /** A sheet let go at the top: as tall as the ceiling, whatever the screen turns to. */
  full: 'h-[calc(100%-var(--safe-top))]',
  /**
   * A sheet a drag held between its own height and the top: its share of the
   * ceiling, which the card carries as `--sheet-share` (record 0291). CSS
   * rather than px, so a turned screen gives it the same share of the room it
   * now has.
   */
  held: 'h-[calc(var(--sheet-share)*(100%-var(--safe-top)))]',
  grip: 'flex h-5 flex-shrink-0 touch-none items-center justify-center [&>span]:h-1 [&>span]:w-9 [&>span]:rounded-full [&>span]:bg-edge',
  /**
   * The title row, one head for every sheet (TJ, 2026-12-16; record 0457):
   * the row the Controls sheet's tabs and its pages' titles stand on, Done
   * lifted by the 6px a tab keeps over its mark so the words stand on one
   * line. `touch-none` because the row is the sheet's handle as much as the
   * grip is (record 0146): without it a finger drawn down the title was the
   * browser's own pan, which Chrome and Firefox on Android read at the page's
   * top as a pull to refresh (record 0291).
   */
  head: `flex flex-shrink-0 touch-none items-center gap-2 px-4 [&>button]:mb-1.5 ${TYPE_DESK}`,
  /** The sheet's name, a tab's height and type, as a page's title is (`SHEET_PAGE.back`). */
  title: 'flex h-11 items-center pb-1.5 text-sm font-bold text-ink-strong',
  done: `${CONTROL_SIZE} ${TYPE_READ} font-semibold ml-auto ${TAP.action} px-1 ${LINK_ACTION} ${FOCUS_RING}`,
  /**
   * The grip and the title row on the cards' head band (`CARD.head`), on
   * every sheet (record 0457): the Controls sheet under its tabs (record
   * 0427), its pages, the legend (record 0431) and every list, so a sheet
   * reads the same wherever it opens from.
   */
  band: `flex-shrink-0 ${CARD_HEAD_BAND} rounded-t-xl`,
  body:
    `min-h-0 flex-1 overflow-y-auto overscroll-contain ${SCROLL_BARS} px-4 ${SAFE_AREA.pad} ` +
    `${SHEET_RULES} [&>*]:min-h-8`,
  /**
   * An invisible box as tall as the status bar's band at the screen's top,
   * `var(--safe-top)`, which every sheet reads when a drag begins
   * (record 0291): a sheet rises to the screen's top less that band, so its
   * grip never stands under an iPhone's clock. 0 where the browser reports
   * none. The probe `SAFE_AREA` keeps for the foot, turned over.
   */
  topBand: 'pointer-events-none invisible absolute top-0 left-0 w-0 h-[var(--safe-top)]',
} as const

/**
 * A sheet that steps aside while a finger tunes the map under it (record
 * 0250): the Layers sheet while one of its opacity sliders is dragged. The
 * dim lifts, the card and every row in it go, and the row being dragged stays
 * where it stood, on the sheet's own fill with the card's edge and shadow, so
 * the map it changes is in sight. On release it all comes back. Visibility
 * rather than unmounting, so the slider under the finger keeps its drag and
 * the sheet comes back exactly as it was. Apart from `BOTTOM_SHEET` because
 * only one sheet steps aside, and a role is one string or a flat object.
 */
export const SHEET_ASIDE = {
  dim: 'opacity-0',
  card: 'invisible',
  // 8px out either side and padded back, so the row's words stay put and its
  // card does not end at the eye. The rule under it goes with the rest.
  keep: `visible -mx-2 px-2 border-transparent bg-panel ${RADIUS.surface} outline outline-1 outline-frame ${ELEVATION.overlay}`,
} as const

/**
 * The shade under a fixed edge that shows only while content continues past
 * it (#697): the panel body under its header and above its footer, and the
 * results table under its sticky header and above its bottom edge. Without it
 * a body that scrolls under a rule is cut flat there, and nothing says it
 * goes on: at the panel's defaults 147px of it is out of sight at 1440x900
 * and 558px on a phone (measured 2026-10-13).
 *
 * index.css owns the drawing, because the shade's visibility is a
 * scroll-driven animation where the browser has one and two data attributes
 * from `useScrollShadows` where it does not. These are the halves, so a
 * container with a sticky header of its own can take the bottom one alone and
 * hang the top one under the header (`head`), where the header would
 * otherwise paint over it. The shade is slate-950 at 70% fading to nothing
 * over 12px: one step under the page ground, so it reads as depth on the
 * slate-800 panel rather than as a third kind of rule.
 */
export const SCROLL_SHADOW = {
  start: 'scroll-shadow-start',
  end: 'scroll-shadow-end',
  both: 'scroll-shadow-start scroll-shadow-end',
  /** The top shade under a sticky table header, on the header itself. */
  head: 'scroll-shadow-head',
} as const

/**
 * The panel's scrolling body, between the header's `PANEL_EDGE` and the
 * footer's.
 *
 * `scrollbar-gutter: stable` reserves the bar's width outside the padding
 * whether or not the body overflows, so the control column does not jump
 * sideways when a section opens and the bar appears, and nothing in the body
 * ever runs against the bar: the closest thing to it is a control's right
 * edge, the full 16px of `px-4` away. What it costs is the bar's width off the
 * content, always rather than only while the body overflows: 327px of content
 * with no bar, 317px beside the shared 10px one in Chromium, where the
 * browser's own 15px bar used to leave 312px whenever it showed (measured
 * 2026-10-13). The footer below is not a scroller, so its Analyze button
 * reaches 10px further right than the body's controls on such a screen. An overlay bar (macOS by default, every phone) takes no width
 * and reserves none. The metric row's label budget is done at the narrower
 * width in `styles.test.ts`. The bleed tells the scroll shadows to reach across
 * the `px-4` to both edges.
 */
const panelBody = (pad: string) =>
  `flex-1 overflow-y-auto px-4 ${pad} [scrollbar-gutter:stable] [--scroll-shadow-bleed:1rem] ` +
  `${SCROLL_BARS} ${SCROLL_SHADOW.both}`

/**
 * The panel's header: the logo and the title block beside it (#687).
 *
 * 56px plus its `PANEL_EDGE` rule, down from 81px: the logo is 40px with 8px
 * of panel around it where it was an 80px square edge to edge, and the title
 * block takes `py-2` for the `py-4` it had. The title and the tagline keep
 * their roles and sizes, so the block is 54.5px of text and padding and the
 * logo's 56px sets the height. That is 24px back to the scrolling body on
 * every screen, 9% of a 900px window spent on fixed chrome becoming 6%
 * (measured 2026-10-13: 81 to 57px). The name and the tagline start together
 * at the block's left edge, as they always have: the maintainer tried them
 * centred and had them put back (#801, record 0229).
 */
export const PANEL_HEADER = {
  logo: 'm-2 h-10 w-10 flex-shrink-0 object-cover',
  title: 'flex flex-col justify-center px-3 py-2',
} as const

/**
 * Movement that answers a reader's action, at two speeds, and stops where
 * they asked their system for less (#687, #714; record 0202).
 *
 * A menu or a card is small and near the hand that opened it, so it fades and
 * slides in 150ms. A panel, a sheet or a results pane moves an edge the whole
 * screen is laid out against, so it takes 300ms, the same in and out. A
 * results view pressed is there at once, so the slide to its height is shorter
 * (`room`, record 0479). Each
 * recipe names the one property it moves, because a sheet or a pane whose
 * height a grip drags must not chase the finger.
 *
 * `motion-reduce:` drops each to an instant change; the panel's smooth
 * scroll and the tutorial's glide ask the same question through
 * `prefersReducedMotion` in `utils/motion.ts`, and so does a
 * closing pane, which unmounts at once rather than waiting out a transition
 * that will not run. `PANEL_MS` is the slower speed in numbers, for script
 * that waits out a move; `styles.test.ts` holds each class to its speed.
 */
export const MOTION = {
  /**
   * A menu fading and sliding in from its trigger over 150ms, and back out
   * the same way (#714; record 0201): quick enough that the card is there
   * when the eye lands, and slow enough to say which control it came from.
   * Every desk menu wears it through `SURFACE_CHIP_CARD`, which is why the
   * value is declared above it.
   */
  menu: MENU_MOTION,
  /** A phone sheet rising and falling. */
  slide: 'transform transition-transform duration-300 ease-in-out motion-reduce:transition-none',
  /** A card's section opening or folding on its heading's press (`CARD_SECTION.slide`, record 0420), at the card's own speed. */
  section: 'transition-[grid-template-rows] duration-150 ease-out motion-reduce:transition-none',
  /** A results pane opening or closing on the collapse chevron, or when a report brings its chart (`RESULTS_PANE`). */
  pane: 'transition-[grid-template-rows] duration-300 ease-in-out motion-reduce:transition-none',
  /** A desk's results sliding to the height of the view pressed (record 0465), which is in place at once (record 0479). */
  room: 'transition-[height] duration-160 ease-in-out motion-reduce:transition-none',
  /** A progress bar's fill growing to its next width. */
  progress: 'transition-all duration-300 ease-out motion-reduce:transition-none',
} as const

/** The duration `MOTION.slide` and `MOTION.pane` share, in milliseconds. */
export const PANEL_MS = 300

/** How long `MOTION.room` takes, in milliseconds. */
export const ROOM_MS = 160

/** How long the Summary's cards take to turn to the next five, over the whole row's width: between a menu's 150ms and a pane's 300. */
export const PAGE_MS = 200

/**
 * The controls at a desk (#825; record 0363): a card over the map's top
 * left, with the map running on under it and the results docked across the
 * whole window. It was a column beside the map (record 0202), 360px with one
 * edge on its right; the card is 414px (TJ, 2026-12-23; record 0497), the
 * width the search pill over it needs for the controls summary beside the
 * magnifier, `Dec 22–28 · UK Met Office` included (`MAP_PILL_ROOM`). Every
 * control keeps the width it was measured at, since each measured budget is
 * a phone's 327px of content, which the card's 380px only exceeds: the
 * labels take the rest.
 *
 * The card stands under the map's search bar (`MAP_ROWS.lead`, PR 1048),
 * the two one column at the card's width. While it is open the stack turns
 * to a row and the chips stand beside the column (`stackOpen`), whatever
 * the card's height, so opening a section or running an analysis never
 * moves them (TJ, 2026-12-11; record 0389). Shut, the card is hidden and the
 * chip row stands under the search bar, at the map's left edge.
 *
 * Never taller than the map less the inset over it, the search
 * row with its gap (12 + 32 + 4 = 48px) over it and the scale's band under it
 * (`TRANSPORT_GAP_PX`), where the (i) is pressed: the map's wrapper is a size
 * container (`MAP_EDGE.publish`), and past that the card's body scrolls. The
 * panel's own fill, so every ratio measured on the panel holds, with the
 * edge, corners and shadow of a box floating on the map
 * (`SURFACE_FLOATING`). It comes and goes the way every menu does, a fade
 * and a 4px slide over 150ms (`MENU_MOTION`, `useExit`), because the button
 * that opens it is a menu's trigger like Legend's and Layers' (PR 1048; the
 * maintainer, 2026-12-11). No clip, because a menu opened in it may hang past
 * a short card's foot.
 */
export const DESK_CARD = {
  stackOpen: 'lg:flex-row lg:items-start',
  card:
    `relative pointer-events-auto flex w-[414px] flex-shrink-0 flex-col max-h-[calc(100cqh-3.125rem-48px)] ` +
    `bg-panel ${CARD.frame} ${MENU_MOTION} ` +
    // Out of the column while it fades (record 0412), where it stood: the bar's
    // 32px and the column's 4px under it. The chip row turns to stand under
    // the bar the moment the card shuts, and glides there over the fade.
    'data-[state=closing]:absolute data-[state=closing]:top-9.5 data-[state=closing]:left-0',
  /**
   * The card's scrolling body: the panel's, with the 8px between two
   * sections' bands over the first and under the last (`CARD_SECTION`).
   */
  body: panelBody('py-2'),
} as const

/**
 * What says a section's heading presses (record 0420): a tint of the theme's
 * lift over the whole row under a pointer. A layer over the row rather than a
 * second fill, so it reads the same on the heading band and on a warning's
 * amber, and so a map card's one button can wear it and take every press on
 * the row.
 */
const SECTION_HOVER =
  "cursor-pointer after:absolute after:inset-0 after:transition-colors after:content-[''] hover:after:bg-lift/12"

/** The fold's mark: a 16px chevron in the ×'s 22px frame, in the strongest ink. */
const SECTION_MARK = `ml-auto size-5.5 ${FRAMED_FACE}`

/**
 * A section in a desk's card (record 0363). Its heading is a 36px button
 * that opens the section and collapses it again. Collapsed, the section's
 * name ends in a colon and its summary follows in the caption's ink, cut
 * where the row ends, as a marker card's `Smoke: Light` reads; open, the
 * summary is gone, because the controls under it say the same thing.
 *
 * The heading says it presses in five ways (record 0420, the maintainer's
 * lab pick of 2026-12-15, because nobody could tell the three sections fold).
 * Its chevron points the way every dropdown's does, down while shut and up
 * while open. It stands in the ×'s frame at 16px in the strongest ink. The
 * name is 14px, over the 12px labels under it. The row tints and shows the
 * hand under a pointer (`SECTION_HOVER`). And the body slides over the 150ms
 * the card itself moves in (`slide`).
 *
 * The marker card draws its sections' headings the same way (`CardSection`
 * in `components/Card.tsx`; records 0411 and 0416): the same heading
 * band (`heading-band`, which stands a step darker in light, where the plain
 * band vanished) run from the card's edge to its edge (`bleed` pulls the
 * heading over the body's 16px sides), the name and the mark 16px inside the
 * band, and 8px of the card's surface between one band and the next
 * (`stack`). The body keeps the same 8px over the first band and under the
 * last (`DESK_CARD.body`), so three collapsed sections are 140px. On the band
 * the name reads 12.39:1 dark and 12.88:1 light, the summary 4.71:1 and
 * 7.05:1, and `Clear all` 5.69:1 and 4.85:1. The tint would take the summary
 * and `Clear all` under 4.5:1, so each steps to its brighter ink while the
 * heading is hovered. The controls stand 12px under the band and 12px over
 * the next section's 8px. The ring is drawn inside the row, where the
 * scrolling body cannot clip it.
 */
export const CARD_SECTION = {
  stack: '[&>*+*]:mt-2',
  bleed: '-mx-4',
  /**
   * The heading's row, which a map card's section heading wears too (record
   * 0416): 36px, the name and its marks 8px apart, 16px inside the band.
   */
  row: 'flex h-9 items-center gap-2 px-4',
  /**
   * A map card's heading while its section stands open, and the heading of
   * the sheet a Summary card's warning opens: a reading too long for one line
   * wraps onto a second and is cut there (TJ, 2026-12-25), so a closure's
   * name reads whole where it would have been cut. The band grows to hold the
   * second line and stays 36px for one. Folded, the heading keeps one line and
   * its ellipsis (`reading`), so a stack of folded sections stays one band
   * each.
   */
  rowOpen: 'flex min-h-9 items-center gap-2 px-4 py-1',
  reading: 'min-w-0 truncate',
  readingOpen: 'min-w-0 line-clamp-2',
  head: `group/head relative flex h-9 items-center gap-2 px-4 w-full text-left bg-heading-band ${SECTION_HOVER} ${FOCUS_RING_INSET}`,
  name: 'text-sm font-bold text-ink-strong',
  summary: `${CAPTION} min-w-0 flex-1 truncate group-hover/head:text-ink`,
  /**
   * A summary that lists names (Destinations, PR 1048): the names joined while
   * they fit, then the first name cut with an ellipsis and `and N more` kept
   * whole. `relative` so the measuring copy (`measure`) stands inside it and
   * adds nothing to the card's overflow.
   */
  names: `${CAPTION} relative flex min-w-0 flex-1 overflow-hidden whitespace-nowrap group-hover/head:text-ink`,
  first: 'min-w-0 truncate',
  more: 'flex-shrink-0 whitespace-pre',
  measure: 'invisible absolute left-0 top-0 whitespace-nowrap',
  mark: SECTION_MARK,
  /**
   * A map card's heading, which can hold an (i) beside the fold, so it
   * cannot be one button. Its fold is the mark, and the mark's tint layer
   * covers the row and takes every press on it (`press`), with the ring drawn
   * round the row too. What presses on its own stands over that layer
   * (`over`), inside the heading's own stacking (`held`).
   */
  held: 'relative isolate',
  /**
   * A warning's heading on a map card and in the sheet a Summary card's
   * warning opens: the plain band with a 3px edge of the warning amber down
   * its left (the maintainer, 2026-12-20, record 0483), as a Summary card's
   * header wears one along its top. The amber laid over the whole band read
   * as a muddy olive in dark.
   */
  warned: "before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-(--popup-warn) before:content-['']",
  press:
    `${SECTION_MARK} ${SECTION_HOVER} focus-visible:outline-none focus-visible:after:outline-2 ` +
    'focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent-ink',
  over: 'relative z-1',
  /**
   * The body's slide: one grid row, `0fr` folded and `1fr` open, so it runs
   * to the body's own height without being told it. `slide` is on only for a
   * press (`useSlide`), since the tutorial measures a section on the frame it
   * opens one. `clip` cuts the body
   * while it moves and while it is folded, and comes off once it stands open,
   * because a menu opened in a section hangs past its foot. `unseen` takes a
   * folded body out of the reading order and the Tab order once the slide is
   * over.
   */
  frame: 'grid grid-cols-1',
  slide: MOTION.section,
  open: 'grid-rows-[1fr]',
  shut: 'grid-rows-[0fr]',
  clip: 'min-h-0 overflow-hidden',
  unseen: 'invisible',
  body: 'pt-3 pb-3',
} as const

/**
 * A results pane at a desk, the chart or the table with its grip, as a frame
 * the collapse chevron slides shut and open (#714; record 0202), and a Table,
 * Chart, Split or Summary press opens or shuts at once (record 0479). The frame is one grid row, `1fr`
 * open and `0fr` shut, so it opens to whatever height its body has without
 * being told it, and a drag on a grip changes the body
 * under a row that stays `1fr`. The body is mounted at the press at the
 * height it will stand at, keeps it, and the frame clips it, so the data is
 * on screen as the pane grows and as it shrinks.
 *
 * The chart's body holds to the results bar (`top`) and the table's to the
 * column's foot (`foot`), the edges each stands against in Split, so neither
 * picture slides under the other as the chevron shuts them.
 */
export const RESULTS_PANE = {
  frame: 'grid flex-shrink-0',
  open: 'grid-rows-[1fr]',
  shut: 'grid-rows-[0fr]',
  top: 'flex min-h-0 flex-col overflow-hidden',
  foot: 'flex min-h-0 flex-col justify-end overflow-hidden',
  /**
   * The table while Summary stands over it, skipped whole by the browser with
   * its layout kept, so it comes back without being laid out again: 3 to 9 ms
   * for 182 rows, where `display: none` took 97 to 149 (measured 2026-12-18).
   */
  behind: '[content-visibility:hidden]',
  /** Summary, over the table and at its pane's size. */
  over: 'absolute inset-0 bg-panel',
} as const

/**
 * The results' summary (#956, record 0474): a paragraph, the top rows under it
 * and the notes on what their scores leave out. Text to read rather than a
 * table to scan, so on a phone it takes the reading sizes back from the
 * sheet's desk ones (`TYPE_READ`).
 *
 * The picks stand side by side where the results have the width of the bar's
 * one line, each an equal share, and one at a time under it (record 0482). By the box and not the
 * window, as the bar folds, since a phone's sheet and a desk's results are one
 * box.
 *
 * Side by side, the cards share one set of rows (`cell`), each as tall as the
 * tallest card needs it, so every part stands at one height across them
 * whatever any card holds: a sentence on two lines or a score with four losses
 * where its neighbour has three pushed the sections under it out of line (the
 * maintainer, 2026-12-18).
 */
export const SUMMARY = {
  /** At least as tall as the box it scrolls in, so the cards' ground runs to its foot. */
  pane: `${TYPE_READ} flex min-h-full flex-col`,
  /**
   * The paragraph: the size of the app's title and none of its weight, across
   * the whole width, a step under it at a desk and the body's size on a phone,
   * so more of the card under it is in view. It and its line stand on the
   * floating chips' ground, which sets them apart from the cards' recessed well
   * without a hue, where the accent's tint read out of place in both themes
   * (the maintainer, 2026-12-20, record 0483).
   */
  lead: 'bg-floating px-4 py-3 text-base leading-snug text-pretty text-ink-strong [&_button]:text-left @xl:text-[17px]',
  /**
   * Every destination on one line under the paragraph (`SummarySpread`): room
   * above the line for the name, then the line with its two ends beside it, an
   * equal gap either side, half the named dot and 6px, so no end touches a dot
   * (the maintainer, 2026-12-20: "Padding should be equal on either side").
   * The whole box takes a press, so a touch need not find a 10px dot.
   */
  spread: `relative mt-1 grid select-none grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-[13px] pt-4 text-xs text-ink-mid ${FIGURES}`,
  /** The line's box, as tall as an end's 16px line, so the line stands on the ends' middle. */
  spreadLine: 'relative h-4',
  /** The line itself, a hairline on the edge ink, which clears 3:1 on the ground in both themes. */
  spreadRule: 'absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-edge',
  /** A destination, its badge's colour ringed in the ground so a crowd stays dots. */
  spreadDot: 'absolute top-1/2 -ml-[5px] size-2.5 -translate-y-1/2 rounded-full border border-floating',
  /** The first card on show's, or the one the mouse is on: larger, ringed in the ink, over the rest. */
  spreadMarked: 'absolute top-1/2 z-[1] -ml-[7px] size-3.5 -translate-y-1/2 rounded-full border-2 border-ink-strong',
  /** Its name over it, centred on the dot (`SummarySpread` places it). */
  spreadName: 'absolute bottom-full left-0 mb-0.5 whitespace-nowrap text-xs font-bold text-ink-strong',
  /**
   * A destination's name, which opens its card, and which is underlined while
   * the pointer is on its marker (`data-hot`, `useHoverLink`, record 0434).
   */
  name: `${LINK_ACTION} ${FOCUS_RING} cursor-pointer font-semibold group-data-hot:underline`,
  /** A name in the paragraph, for the mark above. */
  place: 'group',
  /**
   * The cards' ground, ruled off and recessed under the paragraph as the
   * chart's legend is under the chart. The arrows stand either side of the
   * cards, or in a phone's `pager`.
   */
  well: 'flex flex-1 border-t border-frame bg-page/50',
  /** The cards' frame, which clips a set sliding out as the next slides in (`pageSlide.ts`). */
  frame: 'grid min-w-0 flex-1 overflow-clip',
  /** What a swipe moves: the set on show, and for its length the one either side. */
  track: 'relative grid min-w-0 touch-pan-y',
  before: 'absolute inset-y-0 right-full grid w-full',
  after: 'absolute inset-y-0 left-full grid w-full',
  /**
   * A row for each of a card's four parts, the bars' taking what the others
   * leave, so the cards fill the results at any height (record 0480). A
   * phone's one card has the same four rows of its own.
   */
  picks: 'grid min-w-0 gap-2 p-2 @4xl:gap-x-3 @4xl:px-3 @4xl:py-1.5 @4xl:auto-cols-fr @4xl:grid-flow-col @4xl:grid-rows-[auto_auto_minmax(3.75rem,1fr)_auto]',
  /** Kept for the call site: the cards stand apart on the well, so no rule closes off the arrows' side. */
  picksPaged: '',
  /**
   * A card: the panel's ground on the recessed well, rounded and ruled as a
   * card, with room round it, where they stood edge to edge as columns and
   * read as a table (the maintainer, 2026-12-20: "not just a stack of
   * rectangles").
   */
  pick:
    'group grid min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_minmax(5.75rem,1fr)_auto] ' +
    `overflow-clip ${RADIUS.surface} border border-rule bg-panel px-4 text-sm text-ink ` +
    '@4xl:row-span-full @4xl:grid-rows-subgrid',
  /** An arrow's place at a desk: halfway down its side of the cards, and in view while they scroll. */
  turn: 'sticky inset-y-2 mx-2 self-center',
  /**
   * The row a phone turns its one card from (record 0482): an arrow at each
   * end and the card's place between them, at the foot of the results
   * whatever the card's height, so a thumb finds an arrow where it left it.
   */
  pager: `sticky bottom-0 ${LAYER.base} flex items-center justify-between border-t border-rule bg-panel px-3 py-1.5`,
  /**
   * A card's header, as wide as the card and ruled off from it: the name, and
   * its warnings under it, in the middle of it both ways. Each part's row is
   * named rather than left to the order, because a card can lack any of them.
   */
  head: 'relative -mx-4 flex flex-col justify-center border-b border-rule bg-raised/60 px-2.5 py-2.5 row-start-1 @4xl:py-2',
  /**
   * A warning's mark: a 3px edge along the card's top in the warning's ink,
   * amber, or red for the gravest (`severityOf`), where the whole header took
   * the band's colour and fought the name and the number (the maintainer,
   * 2026-12-20). The header keeps one colour on every card.
   */
  plain: '',
  warning: "before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-warn before:content-['']",
  grave: "before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-danger before:content-['']",
  title: '@container',
  /**
   * What the card is about, and so its largest words after the number (the
   * maintainer, 2026-12-18): the paragraph's 18px, and 16 on a card under
   * 340px wide, where most names keep one line. Its margins are the ×'s room.
   */
  titleName: 'mx-7 text-center text-base/6 touch:mx-9 @xs:text-lg/6',
  /** Takes a destination out of the report: a plain ×, in the corner whatever the header holds. */
  remove: 'absolute top-2.5 right-2 touch:top-1.5',
  /** The card's name, in the strong ink until the pointer is on it, so the number leads. */
  cardName: `${FOCUS_RING} cursor-pointer font-semibold text-ink-strong ${ACCENT.hoverText} hover:underline group-data-hot:underline`,
  /**
   * Its warnings, centred under the name (the maintainer, 2026-12-18). They
   * reach past the header's padding so all three, 244px, fit one line of a
   * card 252px wide or wider. The room under them evens out the header: a
   * name's capitals start 6px down its line.
   */
  labels: '-mx-1.5 mt-1 mb-1 flex flex-wrap items-start justify-center gap-x-0.5 gap-y-1',
  /** What ranks the card, over the hours it is about. */
  ranked: 'row-start-2 mt-5 flex flex-col items-center gap-2 text-center @4xl:mt-3',
  /** The score in its colour, or the metric on its own tint: the card's largest thing. */
  number: `inline-flex items-center justify-center whitespace-nowrap px-5 py-1 ${RADIUS.pill} ${FIGURES} font-bold @4xl:py-0.5`,
  numberShort: 'text-4xl/10',
  /** A number of more than eight characters, `10,200 ft`, inside the narrowest card. */
  numberLong: 'text-3xl/10',
  /** What the hours are called, quieter than when they are, which is the news (the maintainer, 2026-12-18). */
  covers: 'text-xs/4 text-ink',
  when: 'mt-0.5 text-sm/4 font-semibold whitespace-nowrap text-ink-strong',
  /** The bars, a day as wide as its hours are many, filling their row. */
  strip: 'row-start-3 mx-auto mt-3 flex w-full max-w-md min-w-0 gap-1 @4xl:mt-2',
  stripDay: 'flex min-w-0 basis-0 flex-col',
  stripHour: 'flex min-w-0 flex-1 flex-col justify-end',
  /** An hour outside the ones the card is about. */
  stripFaded: 'opacity-35',
  /** Under a day, its weekday; under the whole strip, its first hour or date and its last. */
  stripLabel: `mt-1 flex overflow-hidden whitespace-nowrap ${MICRO_SIZE} text-ink-soft`,
  stripDayName: 'justify-center',
  stripEnds: 'justify-between',
  /** As wide as the bars over it, so a card with the whole row to itself reads as one column. */
  weather: 'row-start-4 mx-auto mt-3 w-full max-w-md pb-3 text-pretty text-ink-mid @4xl:mt-2 @4xl:pb-2',
  /**
   * What a card's warning opens: its lines in the popup shell at a desk
   * (`warnings`), and its section in a phone's sheet, whose band stands 12px
   * under the sheet's heading rather than against its rule (the maintainer,
   * 2026-12-20).
   */
  warnings: 'text-ink',
  warningsSheet: 'w-full px-4 pt-3 text-ink',
  notes: `grid gap-1 border-t border-rule px-4 py-1.5 ${TEXT.caption}`,
  empty: `px-4 py-3 text-center ${TEXT.helper}`,
} as const

/**
 * The chart-only legend: one chip per charted line, under the plot in Chart
 * alone. At a desk it is a results pane of its own between the chart's and
 * the table's, held to the foot like the table, so Chart to Split shuts it
 * while the table opens (#795), measured, and comes out of the height
 * Chart alone stands at, which opens with room for its tallest (record 0465). On a phone
 * it stands in the chart's box, where panes change at once.
 *
 * Two rows of 26px chips and the 6px gap between them, 58px, then it
 * scrolls. With its padding and its edge it stands 71px at most.
 */
export const CHART_LEGEND = {
  strip: 'flex-shrink-0 border-t border-frame bg-page/50 px-3 py-1.5',
  chips: `${SCROLL_BARS} flex max-h-[58px] flex-wrap gap-1.5 overflow-y-auto`,
  /**
   * One line's chip, plain while its line is hidden, and tinted as a table
   * row is while the pointer is on its marker (record 0434).
   */
  chip: `inline-flex max-w-full items-center ${RADIUS.control} data-hot:bg-accent/20`,
  chipPlotted: 'bg-raised',
  chipHidden: 'bg-panel/50',
} as const

/**
 * What holds one size while a desk's layout moves (#714; record 0202,
 * `useLayoutMotion`), so a frame of the move shifts boxes rather than
 * resizing a map canvas or laying out a table of a thousand rows.
 *
 * The map's box is the window's height while a pane moves, centred on the
 * map's column, which clips it (`clip`). MapLibre keeps the centre on a
 * resize, so the map draws the way it would at every height in between and
 * is resized only where the box changes. `rest` is the box the rest of the
 * time. The controls move no edge: they are a card over the map (record
 * 0363), where they were a panel that pushed it and held the map, the table
 * and the chart to one width meanwhile (record 0216).
 */
export const LAYOUT_HOLD = {
  rest: 'absolute inset-0',
  mapPanes: 'absolute inset-x-0 top-[calc(50%-50dvh)] h-dvh',
  clip: 'overflow-clip',
} as const

/**
 * The Controls sheet (#696; record 0141): on a phone the panel is a sheet
 * the summary chip raises from the map's foot, where a desk docks it beside
 * the map. A bottom sheet (`BOTTOM_SHEET`), modal over the same dim, which
 * moves nothing under it: the Analyze button, the scale and the (i) stand
 * where they stood, under the dim and out of reach (record 0207). Three
 * differences come from what it holds. It never unmounts, so the panel's
 * state outlives a close, and shut it slides below the map's foot (`shut`)
 * and goes inert. Its height is set where it is placed (`controlsSheetPx`),
 * a fixed share of the map. And it stands on the panel's own layer,
 * `LAYER.drawer`, with its dim (`scrim`) one layer under, where the menu
 * sheets stand both on `popover`, so a sheet opened from inside the panel
 * stands over both. `focus:outline-none` because the card itself takes the
 * keyboard as it opens, as a menu sheet's does.
 */
export const CONTROLS_SHEET = {
  scrim: `fixed inset-0 ${LAYER.scrim}`,
  card:
    `absolute inset-x-0 bottom-0 ${LAYER.drawer} flex flex-col overflow-hidden ` +
    `bg-panel border-t border-frame rounded-t-xl ${ELEVATION.overlay} ${MOTION.slide} focus:outline-none`,
  shut: 'translate-y-full',
  /** The panel under the sheet's top, which takes the rest. */
  panel: 'min-h-0 flex-1',
  /**
   * The row of the sheet's top holding its tabs and Done (record 0427), on
   * the band `BOTTOM_SHEET.band` draws, in the title's place. `touch-none`
   * because the row drags the sheet wherever a button is not, as a title row
   * does. Done is lifted by the 6px the tabs keep over their mark, so the
   * four words stand on one line.
   */
  head: BOTTOM_SHEET.head,
  tabs: 'flex items-stretch gap-5',
  /**
   * One tab: a section's name in a desk's section heading's type
   * (`CARD_SECTION.name`), 44px tall, with a 2px line under the one that is
   * up and 6px between the word and it. The ink and the line both tell the
   * one that is up, so neither stands alone (WCAG 1.4.1); on the band the
   * strong ink reads 12.39:1 dark and 12.88:1 light, the soft one 4.71:1 and
   * 7.05:1, and the line 5.69:1 and 4.85:1.
   */
  tab: `h-11 border-y-2 border-transparent pb-1.5 text-sm font-bold whitespace-nowrap ${FOCUS_RING_INSET}`,
  tabOn: 'text-ink-strong border-b-accent-ink',
  tabOff: `text-ink-soft ${ACCENT.hoverText}`,
  /** The box the three tabs' panels share, one of them in it at a time. */
  panels: 'flex min-h-0 flex-1 flex-col',
  /** A tab's panel, which scrolls on its own and keeps its place while another is up. */
  body: `flex min-h-0 flex-col ${panelBody('py-4')}`,
  /**
   * Forecast's and Metrics' tabs (record 0430), whose controls draw 24px in
   * rows that stay 32px apart: a finger has the same row to land on, the
   * spacing WCAG 2.2 SC 2.5.8 asks of a 24px target is there, and the boxes
   * stand apart rather than in one block: `--metric-gap` is the 8px the
   * Metrics grid keeps between its rows here, where `CALENDAR_INLINE.row`
   * does it for Forecast's. A menu opened from one is drawn on the page and
   * keeps its 32px rows.
   */
  dense: '[--tap:1.5rem] [--metric-gap:0.5rem]',
  /**
   * The document links and the theme button under the tabs, in view whatever
   * is scrolled (record 0427), with the home indicator band under them
   * (`SAFE_AREA`; record 0152): the sheet's foot, so the band is its to keep.
   */
  foot: 'flex-shrink-0 border-t border-rule px-4 pt-2 pb-[calc(0.5rem+var(--safe-bottom))]',
} as const

/**
 * A menu opened from inside the Controls sheet, as a page of it (record
 * 0450): over the tabs and the panel, from under the grip to the sheet's
 * foot. `band` is the head band the tabs stand on and `back` a tab's height
 * and type, so the title, its arrow and Done stand where the tabs and Done
 * did. `slot` is the box the page is drawn in, which lays nothing out while
 * it is empty.
 */
export const SHEET_PAGE = {
  slot: 'contents',
  page: `absolute inset-x-0 top-5 bottom-0 ${LAYER.base} flex flex-col bg-panel focus:outline-none`,
  band: `flex-shrink-0 ${CARD_HEAD_BAND}`,
  back: `-ml-1 ${BOTTOM_SHEET.title} gap-1 ${ACCENT.hoverText} ${FOCUS_RING_INSET}`,
} as const

/**
 * The space above and below each metric's radio label in the Metrics grid,
 * which sets the row pitch at 32px on a fine pointer (#687, record 0130).
 *
 * The rows stood 28px apart: a 16px radio label and a 22px bound box with the
 * grid's 6px gap between rows, which failed the spacing test of WCAG 2.2
 * SC 2.5.8 (a 24px circle on each undersized target may meet no other
 * target). 5px above and below the label makes each row 26px tall and the
 * pitch 32px, and nothing anyone presses changes size: the targets pass by
 * spacing rather than by growing. 24px targets at a 30px pitch were mocked
 * beside it and declined. The Metrics section grows from 359 to 387px.
 *
 * Fine pointer only: on a touch screen the label is as tall as the row's
 * other controls (`TAP.row`), and a phone's rows take the same 32px pitch
 * from the grid's gap (`CONTROLS_SHEET.dense`).
 */
export const METRIC_LABEL_PITCH = 'my-[5px] touch:my-0'

/**
 * The score row's (i) in the Metrics grid, which stands in a 16px label line
 * (record 0410). Its 24px press made the score's row 8px taller than every
 * metric's under it, so the score read as set apart from AQI. 4px off above
 * and below lays it out in the line's 16px and leaves the press 24px: the
 * circle reaches 4px past the label, inside `METRIC_LABEL_PITCH`'s 5px, as a
 * radio's does. On a touch screen the same 4px lays the (i)'s 32px press out
 * in the label's 24px (`CONTROLS_SHEET.dense`).
 */
export const METRIC_INFO_IN_LINE = '-my-1'

/**
 * Step number badge in the welcome modal.
 *
 * The badge wears the accent fill with white text; the size and weight are
 * fixed here so every step reads the same. Layout (the flex row, centering,
 * margin) stays at the call site. Derived from `ACCENT.fill` rather than
 * restated so the color cannot drift.
 */
export const BADGE_STEP = `${ACCENT.fill} text-xs font-bold`

/**
 * The ground the calendar stands on inside its popover (#687, record 0129).
 *
 * The calendar was a bordered well in the panel body until the date field
 * replaced it; it now opens on `Menu.tsx`'s card, which draws the edge, so
 * this carries the well's recessed fill and not its border. The fill is what
 * matters: `DAY.range` is sky-950, which sits within a point and a half of
 * slate-800's lightness and reads there by hue alone (1.05:1), where on
 * slate-900 there is real lightness between them (1.28:1). Every ratio in the
 * calendar holds on this ground as it did in the well:
 *
 * | on slate-900 | |
 * | --- | --- |
 * | day text (slate-200) | 14.49 |
 * | dimmed day + today ring (slate-400) | 6.79 |
 * | range band (sky-950) | 1.28 |
 *
 * `DAY.range` itself does not move, so the selected end still reads against it
 * at the pinned 3.04:1 and `--color-sky-650` needs no re-derivation.
 *
 * The radius is the card's, so the fill does not paint over its rounded
 * corners, and the ground is what scrolls when a short window caps the card's
 * height, wearing the one shared bar.
 */
export const CALENDAR_GROUND =
  `${RECESSED_FILL} ${RADIUS.surface} min-h-0 overflow-y-auto p-2 ${SCROLL_BARS}`

/**
 * The calendar on a phone, standing in the Forecast tab itself (record 0429):
 * the ground's fill with a field's edge, since no card draws one round it,
 * and no scroll of its own, since the tab has one. `row` is When, Hours,
 * Start and End over it: 32px, a finger's height whatever the control in it
 * draws, 4px apart.
 */
export const CALENDAR_INLINE = {
  ground: `${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.surface} mt-3 p-2`,
  row: 'mt-1 min-h-8',
} as const

/**
 * The calendar's day cells.
 *
 * The first three are one ramp, and the thing they encode is **how much of that
 * day the app can actually tell you** — the only question about a cell that
 * changes what clicking it gets you, which is why it wins the brightness
 * channel over "is this in the past" and "is this in the month on screen":
 *
 * - `full` (slate-200, 11:1 on the panel) — weather and air quality.
 * - `partial` (slate-400, 5.7:1) — weather only, past the ~5-day air-quality
 *   horizon. Still holds the 4.5:1 floor because the day is clickable content;
 *   dimming it to slate-500's 3.1:1 would put a live date below AA, which is
 *   what #165 spent five PRs undoing.
 * - `unservable` (slate-600, ~2.6:1) — outside what Open-Meteo serves.
 *   The one step here deliberately below AA: WCAG 1.4.3 exempts inactive
 *   controls, and a disabled day that read as text would invite the click it
 *   cannot accept.
 *
 * Selection is a fill, so it composes with the ramp instead of competing:
 *
 * - `range` fills the days between the two ends. sky-950 is dark enough that a
 *   cell keeps its own ramp color on top (slate-400 is 5.9:1 there), so a day
 *   with no air quality stays marked *inside* a selected range — which is
 *   exactly when that matters.
 * - `selected` is the accent fill: the two ends, and a single-day pick. This is
 *   the one place the ramp is lost, because white is what reads on the accent.
 *   Two cells out of a range, and the panel's air-quality warning covers the
 *   window as a whole. **This cell is why the accent fill is a custom shade:**
 *   the end of a range has to stay findable against `range` right beside it, so
 *   sky-950 here is the tightest of the four edges the fill answers to and the
 *   one that sets its dark limit (3.04:1, where sky-700 would be 2.37:1).
 *   Changing `range` moves that limit — re-derive `--color-sky-650` if it does.
 *
 * `today` is a ring rather than a fill, so it can coexist with any of the above
 * (today is frequently also selected). slate-400 clears the 3:1 for a boundary.
 */
export const DAY = {
  /**
   * The cell box itself. Seven columns split the calendar card, and the card's
   * width is the drawer's minus the gutters: at the 360px panel (#238) a phone
   * drawer is 100vw − 2rem, so a 375px phone yields ~295px of card and ~42px
   * cells, wider than they are tall.
   *
   * 28px on a fine pointer (#687), where it was 36: a mouse needs no more,
   * and five or six week rows at 36px made the calendar the tallest thing in
   * the panel. The popover card is 312x265px with five week rows at 28px,
   * 40px shorter than at 36 (measured 2026-10-13). A touch screen takes 32,
   * every finger's row height (`TAP`, record 0223).
   */
  cell: 'flex h-7 touch:h-8 items-center justify-center',
  /**
   * The weekday initials over the grid: the height the day rows had, kept
   * when they came down to 28px, so the initials stand apart from the first
   * week rather than reading as a row of days, on either pointer.
   */
  head: 'flex h-9 items-center justify-center',
  full: 'text-ink hover:bg-raised',
  partial: 'text-ink-soft hover:bg-raised',
  unservable: 'text-ink-ghost',
  range: 'bg-range hover:bg-range-hover',
  selected: ACCENT.fill,
  today: 'ring-1 ring-inset ring-ink-soft',
} as const

/**
 * The shared surface under every text-entry control in the panel.
 *
 * The placeholder color lives here for the same reason every color above
 * does: a call site cannot override it. Placeholders are content held to the
 * same 4.5:1 as text, and the slate-600 the call sites had drifted into read
 * at 2.4:1 on this surface; slate-400 is 7.0:1. (#165)
 *
 * Padding stays at the call site: a textarea and a one-line input want
 * different insets, and a second padding utility here would collide with
 * theirs rather than override it. The tap target does *not* — `TAP.height` is
 * a minimum, so it composes with either inset instead of fighting it, which is
 * the whole reason the rule is written as a height and not as padding.
 */
export const FIELD =
  `${FIELD_LOOK} ${TAP.height} ` +
  'focus:outline-none focus:border-mark placeholder-ink-soft'

/**
 * The coordinates box for the reader's own rows (#838, record
 * [0265](../../docs/architectural-decision-records/0265-coordinate-box-numbers-and-flags-its-lines.md)):
 * a field whose lines are numbered in a gutter, with each line the parse
 * drops flagged there.
 *
 * - `frame`: the field's
 *   look on the wrapper, since the textarea inside has no edge of its own, and
 *   the field's focus edge on `focus-within`. Two columns, the gutter as wide
 *   as its widest number and the textarea the rest.
 * - `gutter`: a mirror column rather than an editor library. CodeMirror or
 *   Monaco would number the lines, and either would spend much of the
 *   headroom left under the cold load's script budget
 *   (`.github/lighthouserc.js`) on one box most readers fill from the menu.
 *   The caption's ink, the placeholder's step, because the faint ink
 *   reads under 4.5:1 on the dark field; 16px lines on the textarea's type
 *   and 8px over the first, so a number stands on its line. `h-0 min-h-full`
 *   so the grid row is the textarea's height alone: a gutter of a hundred
 *   numbers would otherwise stand the row a hundred lines tall, and with
 *   `min-h-full` it still fills the row when the reader drags the resize
 *   corner. It scrolls with the textarea (`CoordinateBox` copies the
 *   `scrollTop`), and the 32px under the last number lets it scroll as far
 *   as a textarea whose scroll bar takes a line's height off its own.
 * - `line`: one number, one line of the box.
 * - `flagged`: a line the parse drops, its number in the error ink with a
 *   4px dot before it in the same ink. The dot is placed out of the flow, so
 *   a flag never widens the gutter and moves the text beside it. A `STATUS`
 *   colour in the panel, and the one exception beside the draw counter's:
 *   it is the field's own readout beside the field, as the counter is,
 *   rather than a message about the analysis, which belongs in the list the
 *   Analyze button opens. The caption under the box says the count in
 *   words, since the gutter is hidden from a screen reader. The linter's
 *   `style-coord-gutter` check pins it to one use.
 * - `area`: the textarea with wrapping off, so one line of the box is one
 *   line on screen and one number; a long name scrolls sideways. The
 *   textarea takes its type from the frame (`font: inherit`, Tailwind's
 *   base), so the two columns cannot drift onto two sizes. It is as tall as
 *   its text and a line more (`CoordinateBox`), so it has no corner to drag.
 */
export const COORD_BOX = {
  frame: `${FIELD_LOOK} grid grid-cols-[auto_minmax(0,1fr)] focus-within:border-mark`,
  /** The same columns inside the Added box's frame (record 0451), which wears the look and lights while the textarea has the keyboard. */
  inset: `${TEXT.control} grid grid-cols-[auto_minmax(0,1fr)]`,
  gutter: `${TEXT.caption} h-0 min-h-full overflow-hidden select-none border-r ${SURFACE_DIVIDER} pt-2 pb-8 pl-3 pr-1.5 text-right ${FIGURES}`,
  line: 'block',
  flagged:
    `relative ${STATUS.error} before:absolute before:top-1/2 before:-translate-y-1/2 before:-ml-1.5 ` +
    'before:size-1 before:rounded-full before:bg-current',
  area: 'w-full min-w-0 resize-none bg-transparent p-2 whitespace-pre overflow-x-auto focus:outline-none placeholder-ink-soft',
} as const

/**
 * The Destinations section's box of chips (record 0355): every list, area and
 * place the reader added, each a `CHIP.rest` with its ×, in one recessed box
 * with the field's look, so what the analysis covers reads as one thing. It
 * stands only once there is a chip (TJ, 2026-12-09); the search by name it
 * held moved to the map's bar (PR 1048), so it lights no edge of its own.
 *
 * - `frame`: the field's fill, edge and radius.
 * - `chips`: the wrapping row; 6px between chips, the gap the frame's inset is.
 * - `blank`: the row at a desk, where a press around the chips goes to the
 *   search (record 0475): grown over the frame's 6px inset, so the box has no
 *   dead edge, with the text pointer everywhere but on a chip.
 * - `glyph`: a chip's kind, before its label, in the chip's ink.
 */
export const DESTINATION_FIELD = {
  frame: `${FIELD_LOOK} p-1.5 has-[textarea:focus]:border-mark`,
  /**
   * The reader's coordinates inside the box, under the chips (TJ,
   * 2026-12-16; record 0451): edge to edge of the frame with a rule over
   * them and no heading, or the whole box when nothing else is added.
   */
  coords: '-mx-1.5 -mb-1.5 mt-1.5 border-t border-rule first:-mt-1.5 first:border-t-0',
  /**
   * The box before anything is added (TJ, 2026-12-16; record 0451): the
   * frame at one chip row's height, 38px, holding the hint in the
   * placeholder ink where the first chip's name will stand (the frame's 6px
   * and a chip's 8px), so the first one added lands in a box already there.
   * A press puts the keyboard in the map's search bar, since the box looks
   * like a field and the search is where a name is typed. The field's look
   * without `TEXT.control`'s ink, which would compete with the placeholder's
   * by stylesheet order.
   */
  empty: `${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.control} flex min-h-[38px] w-full cursor-text items-center px-3.5 py-1.5 text-left text-xs text-ink-soft ${FOCUS_RING}`,
  chips: 'flex flex-wrap gap-1.5',
  blank: '-m-1.5 p-1.5 cursor-text *:cursor-default',
  glyph: 'mr-1.5 inline-block flex-shrink-0 align-[-1px]',
  /** A chip's name that does nothing when pressed (a list): `CHIP.label` without the pointer and the ring. */
  text: 'min-w-0 truncate py-1 pl-2',
} as const

/**
 * A named part of the Destinations section at either width (record 0451):
 * Area, Coordinates, Added and, on a phone, Lists, in that order.
 *
 * - `block`, `head`: a part under the one over it, and its name with its
 *   command at the right.
 * - `clear`: `Clear all`, the results bar's text action (`ColumnsPicker`'s
 *   `Reset`), its padding taken back so a name's row is as tall with it as
 *   without and its words end on the box's edge.
 * - `sub`, `elbow`: `Unnamed peaks` on a line of its own under Peaks, the
 *   first kind, with an elbow drawn down from it: an option of that kind and
 *   no kind itself (TJ, 2026-12-16). The elbow runs from the foot of the row
 *   over it, across the gap between the two, to the middle of its own, so it
 *   holds at a finger's row height and at a mouse's.
 */
const SUB_ELBOW =
  'relative w-2.5 flex-shrink-0 self-stretch before:absolute before:inset-x-0 before:bottom-1/2 ' +
  'before:rounded-bl before:border-b before:border-l before:border-edge'
export const DESTINATION_PART = {
  block: 'mt-3 flex-shrink-0 max-lg:mt-4',
  head: 'mb-1.5 flex items-center justify-between gap-2',
  clear: `${CONTROL_SIZE} ${LINK_ACTION} ${FOCUS_RING} -my-1 -mr-1 px-1 py-1 cursor-pointer`,
  sub: { desk: 'mt-1.5 flex items-center gap-1.5 pl-[7px]', phone: 'mt-2 flex items-center gap-1.5 pl-4' },
  elbow: { desk: `${SUB_ELBOW} before:-top-1.5`, phone: `${SUB_ELBOW} before:-top-2` },
} as const

/**
 * The Destinations section's three add buttons (record 0355), `List`, which
 * opens the lists' menu (`MENU_TRIGGER.tile`), a phone's page, `Area`, which
 * starts an area, and `Coordinates`, which opens their box (TJ, 2026-12-11
 * and 2026-12-16): one row at both widths, wearing one look, so the three read as ways to do one
 * thing. The two short ones share the room equally and `Coordinates` keeps
 * its own 114.7px, which a third of a phone's 327px (103.7px) could not hold.
 *
 * Each is the app's ordinary secondary button, `BUTTON_SECONDARY`'s fill,
 * inset, type and control height, its glyph and its name centred, the same
 * before anything is added and after (PR 1048): the line under each name
 * that said what it did, and the taller tile it made, went, so nothing in
 * the section moves when the first chip arrives. A trigger's states rather
 * than a button's hover fill, because one of them is a menu trigger and a
 * row that lit two different ways would not read as one. `Coordinates`
 * lights while its box stands, and `Area` greys while an area is drawn
 * (record 0451).
 */
export const DESTINATION_ADD = {
  row: 'grid grid-cols-[1fr_1fr_auto] gap-2',
  tile: `${TEXT.control} ${TAP.action} px-3 py-1.5 ${RADIUS.control} bg-raised flex items-center justify-center gap-1.5 ${TRIGGER_STATE}`,
} as const

/**
 * What is added, on a phone: the desk's chips in the desk's box (TJ,
 * 2026-12-16: "I think it looks cleaner"), sized for a finger. They were a
 * row each (record 0428) because a desk chip's × is 20x24px; here
 * a chip is 36px tall, the height those rows were, and its × 32px wide. The
 * tab is still the one thing that scrolls.
 *
 * - `chip`: the chip's shape and fill at 36px.
 * - `label`: a pressable chip's name, an area's (which opens for editing) and
 *   a place's (which the map goes to); `text` is a list's, which does nothing.
 * - `remove`: the × at the chip's full height.
 * - `empty`: the box before anything is added, as tall as the box with one
 *   chip in it (the frame's 6px either side of the chip's 36px and its two
 *   1px edges), the hint where a chip's name stands.
 */
export const DESTINATION_PHONE_CHIP = {
  chip: `${CHIP_SHAPE} min-h-9 bg-raised text-ink`,
  label: `min-w-0 cursor-pointer truncate py-2 pl-3 ${FOCUS_RING}`,
  text: 'min-w-0 truncate py-2 pl-3',
  remove: 'h-9 w-8',
  empty: `${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.control} flex min-h-[50px] w-full cursor-text items-center px-4.5 py-1.5 text-left text-xs text-ink-soft ${FOCUS_RING}`,
} as const

/**
 * A kind the areas look for, as a pill on a phone (record 0428): the same
 * checkbox a desk draws, laid over the pill and unseen, so a press, the
 * keyboard, Shift and a screen reader all meet a checkbox. On, it fills with
 * the accent and shows a check, so the fill is never alone in saying so.
 */
export const KIND_PILL = {
  row: 'flex flex-wrap gap-2',
  pill:
    `${CONTROL_SIZE} ${TAP.height} group/kind relative inline-flex min-h-7 items-center gap-1 ${RADIUS.pill} ` +
    'border border-edge px-3 text-ink has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-on-fill ' +
    'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-ink',
  input: 'absolute inset-0 cursor-pointer opacity-0',
  mark: 'hidden group-has-[:checked]/kind:block',
} as const

/**
 * An area's name, typed while its ring is drawn (record 0384): the panel's
 * text field on the draw bar, a line of its own over the readout, Done and
 * Cancel, at both widths (record 0455).
 */
export const DRAW_BAR_NAME = `${FIELD} w-full px-2 py-1.5 basis-full`

/**
 * A numeric field with the browser's spinner arrows suppressed.
 *
 * The arrows cost roughly 16px of every field's inner width and buy a pair of
 * 8px tap targets nobody aims at: a phone shows a number pad, a mouse has the
 * arrow keys, and the value is typed either way. That trade is invisible on one
 * wide field and decisive in the filters grid (#115), where ten of them sit
 * two-to-a-row beside a label. Reclaiming the arrows is what lets a row read
 * "Precipitation (in)" on one line instead of wrapping to two.
 *
 * Every numeric input in the app composes this, including the wide ones that
 * did not need it. The grid made the difference visible: two number fields in
 * one panel wearing different chrome reads as an oversight, not as a decision
 * about column widths.
 *
 * Both spellings are needed: `appearance: textfield` is what Firefox reads, and
 * the two pseudo-elements are what WebKit and Blink read.
 */
export const FIELD_NUMERIC =
  `${FIELD} [appearance:textfield] ` +
  '[&::-webkit-outer-spin-button]:[appearance:none] [&::-webkit-inner-spin-button]:[appearance:none]'

/**
 * A field that opens a menu: the model picker, the calendar, the chart's
 * metric and each Metrics row's aggregate, at a desk and on a phone alike.
 * The text input's recessed look and tap height (`FIELD_LOOK`, `TAP.height`)
 * without its focus edge, then `TRIGGER_STATE`, which every trigger ends in.
 * It was built on `FIELD` as a styled native select until 2026-10-30, and so
 * lit its edge on any focus, a pointer's included: the chart's metric field
 * kept an accent edge after its menu closed, where Columns beside it did not
 * (record 0251).
 *
 * - `appearance-none`, which a button needs no more than a select did, kept
 *   so no platform paints a control of its own into the field.
 * - `pr-6`, reserving the room the chevron sits in. Without it a long label
 *   runs underneath the arrow. 24px is the arrow's own box and nothing more:
 *   `ICON_ADORNMENT` puts a 16px glyph 8px from the edge, so it occupies 8px
 *   to 24px and a label may run to that line. It reserved 32px until the panel
 *   column came down to 118px, where the spare 8px was the difference between
 *   `UK Met Office` (79.7px) fitting the model picker and truncating (TJ,
 *   2026-09-14). The glyph is drawn inside its box with its own margin, so the
 *   text does not touch the mark.
 * - `relative`, because its chevron stands inside it.
 */
const TRIGGER_FIELD = `${FIELD_LOOK} ${TAP.height} appearance-none pr-6 relative ${TRIGGER_STATE}`

/**
 * One menu for every control that opens one at a desk (#714; record 0201).
 * The maintainer found five menus behaving five ways ("Right now it feels
 * like chaos"): a chart dropdown square and drawn over its own field, the
 * model list joined to its field, the results bar's lists the width of the
 * whole button group, three hovers and two of them none. So there is one
 * menu, the Layers chip's card, and these roles are its parts. `Menu.tsx`
 * draws the card, `MenuButton` the trigger and `MenuSelect` the two lists
 * that were native selects; the linter's `style-one-menu` check holds every
 * desk menu to them.
 *
 * The trigger keeps one of three shapes, on purpose: a pill on the map, a
 * field in the panel, a button in the results bar's group (TJ, 2026-10-20:
 * "Three shapes, recorded"). Each is where it stands and reads as its
 * neighbours do. Everything else is the one menu: the chevron, the hover,
 * the open state, the card, its gap and width, the rows and their type.
 */

/**
 * The three trigger shapes (record 0201): a pill on the map (`CHIP_FACE`), a
 * field in the panel and the chart (`TRIGGER_FIELD`), a button in the results
 * bar's group (`ACTION_ITEM`). A shape is its surface, size and resting ink;
 * each ends in `TRIGGER_STATE`, the one hover, open state, faded state and
 * focus ring, so the shape is the only thing two triggers can differ in
 * (record 0251). `styles.test.ts` fails a shape whose states are not exactly
 * the others', and the linter's `style-trigger-no-look` fails a colour or a
 * state handed to a `MenuButton` or `MenuSelect` at its call site.
 */
export const MENU_TRIGGER = {
  chip: CHIP_FACE,
  /** A desk's controls button, the left end of the search pill (`PILL_LEAD`). */
  lead: PILL_LEAD,
  field: TRIGGER_FIELD,
  /**
   * `Search by list` in the Destinations section (record 0355): the add
   * buttons' tile (`DESTINATION_ADD`), so it and `Search by area` beside it
   * are one pair. It wears no chevron; its name says it opens something.
   */
  tile: DESTINATION_ADD.tile,
  /**
   * A field's left segment inside `CHART_PICKER`'s group (#499): the field's
   * type and arrow room with no edge or radius of its own, because the group
   * wears them, and the one trigger's states (`TRIGGER_STATE`, record 0252).
   */
  segment: `${TEXT.control} appearance-none pr-6 group relative ${TRIGGER_STATE}`,
  bar: ACTION_ITEM,
  /**
   * The chart's Panel layout button (#499): the + square's look, the framed
   * role's face (`ICON_FRAMED`, record 0369), 22px at a desk, and the one
   * trigger's states. It wears no chevron; the miniature of the layout
   * inside it is the glyph.
   */
  square: `${FRAMED_FACE} ${PRESS_24} size-5.5 touch:size-8 ${TRIGGER_STATE}`,
  /**
   * One of a destination's warnings under its name in the Summary (#956):
   * on the cards' own ground, which lifts it off the header's colour, and 20px
   * tall so the line costs the bars little, with a press area of 24px and 32
   * under a finger. No chevron, as on the square.
   */
  warning:
    `${TEXT.control} relative before:absolute before:inset-x-0 before:-inset-y-0.5 before:content-[''] touch:before:-inset-y-1.5 ` +
    `inline-flex h-5 items-center gap-0.5 whitespace-nowrap ${RADIUS.pill} bg-page/60 px-2 ${TRIGGER_STATE}`,
} as const

/**
 * Where each shape's chevron stands: `IconChevron`, down while the menu is
 * shut and up while it is open, because a desk's menu drops from its trigger.
 * A phone's chip and a phone's bar button carry none: their sheet rises from
 * the bottom, so the arrow would point the wrong way (TJ, 2026-10-18).
 *
 * The chevron's stroke spans the middle 8px of `ICON.control`'s 16px, so its
 * box holds 4px of nothing past the stroke. A chip takes all 4px back
 * (`-mr-1`), so the glyph stands 12px from its right edge as the label does
 * from its left. A bar button takes 2px (`-mr-0.5`): its inset is 6px, and
 * the stroke then stands 8px from its edge, where its leading glyph's stroke
 * stands. A field's stands in `ICON_ADORNMENT`'s place, inside the room
 * `TRIGGER_FIELD` reserves, where the filled select arrow stood until record 0201.
 */
export const MENU_CHEVRON = {
  chip: '-mr-1',
  lead: 'ml-auto flex-shrink-0',
  tile: '',
  bar: '-mr-0.5',
  field: ICON_ADORNMENT,
  segment: ICON_ADORNMENT,
  square: '',
  warning: '',
} as const

// A row's shape in any menu: 6px in from the list's 4px, so its words stand
// 10px from the card's edge as the Layers rows do, and one line however long.
const MENU_ROW = 'rounded px-1.5 py-0.5 whitespace-nowrap'

/**
 * The card and what stands in it (record 0201).
 *
 * - `card`: the Layers menu's surface (`SURFACE_CHIP_CARD.menu`), on the
 *   popover layer, as a column so a list inside it can take the room left and
 *   scroll. Placed 4px under its trigger by `usePopover`.
 * - `foot`: the strip under a list (Restore all), at the rows' 10px inset.
 *   No card repeats its own name over its rows: it stands under the
 *   trigger that names it (record 0222). The model picker's overlines name
 *   groups of rows inside its card, which is a different job.
 * - `list`: the scrolling list, 4px in from the card's sides and 6px from its
 *   top and bottom, so a row's words stand 10px from the edge and the first
 *   one 8px down, where the Layers menu's `px-2.5 py-2` stands its own.
 * - `row`: a row's inset and shape, for a row that brings its own type and
 *   control (a checkbox row wears `CHOICE_ROW` beside it).
 * - `sheetList`: `list` on a phone, where the rows stand in a bottom sheet
 *   whose body is the one scroller. The same inset with no scroll box of its
 *   own: inside the sheet `list`'s box never overflows, and its
 *   `overscroll-contain` swallowed every flick over the rows, so the sheet
 *   never scrolled and a long list's foot was out of reach (on a phone the
 *   gesture moved the Controls sheet behind instead). `MESSAGE_LIST.sheet`
 *   leaves the box out for the same reason.
 * - `cardRow`: the same inset and pitch for a row that stands straight on a
 *   card's 10px padding rather than in a `list` (the Layers rows): pulled out
 *   6px and padded back, so its words stay where they were and its fill
 *   starts 4px from the card's edge, where a `list` row's does, and 20px
 *   apart like every other menu's rows (record 0222).
 * - `hover`: the raised fill under the pointer, on every row a press acts
 *   on: a checkbox row's whole width toggles its box, so it lights the way a
 *   pick-one row does under `active`. A disabled row takes none, because
 *   nothing happens there, and neither does a row whose only control is a
 *   link inside it (Removed rows), which lights on its own.
 * - `option`: a row a reader picks, at the control type, 20px apart.
 * - `active`: the row under the pointer or the arrow keys, in the raised fill.
 * - `current`: the value a list that replaced a select holds, set semibold
 *   the way the model list sets its ranking model. No check mark: the weight
 *   says it, and a mark would take a column from every row.
 * - `heading`: a word over a group of rows, which a reader reads and never
 *   presses: the Layers menu's Base map, Hazards and Forecast (record 0249).
 *   The caption step in semibold, sentence case: the maintainer chose it over
 *   the panel's small caps (`TEXT.overline`), which shout
 *   over a list of thirteen short rows. The size is the rows' own 12px and
 *   the ink a step quieter (`text-ink-soft`: 4.71:1 on the dark card since PR 1048, 8.91:1
 *   on the light), so weight and ink part a heading from the rows under it
 *   and its size does not. 12px is the size the lab drew it at; the 11px
 *   step would be allowed, since nothing presses a heading, and was not
 *   needed.
 * - `description`: the sentence under a row's name that says what the row
 *   is: a model's summary in the model list, a list's description in the
 *   Search by list menu's menu. Italic at the 11px step in the caption's
 *   soft ink, in every menu, so a sentence never reads as a second name: the
 *   maintainer chose it in a lab over upright type and over a recessed, a
 *   tinted and a ruled ground (record
 *   [0283](../../docs/architectural-decision-records/0283-a-menu-rows-description-is-italic.md)).
 *   A step under the name's 12px, which the floor allows a line that is read
 *   and never pressed (record 0131), and 4.71:1 on the dark card, 8.91:1 on
 *   the light. Each menu's own row role composes it
 *   (`MODEL_ROW.description`, `MENU_BROWSE.description`), `styles.test.ts`
 *   holds each of them to it, and the linter's `style-menu-description`
 *   check fails either menu file that sets a sentence in anything else.
 */
export const MENU = {
  card: `${SURFACE_CHIP_CARD.menu} ${LAYER.popover} flex flex-col`,
  list: `min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 py-1.5 ${SCROLL_BARS}`,
  sheetList: 'px-1 py-1.5',
  row: MENU_ROW,
  cardRow: `-mx-1.5 ${RADIUS.control} px-1.5 py-0.5`,
  option: `${TEXT.control} ${TAP.row} ${MENU_ROW} cursor-pointer`,
  active: 'bg-raised',
  hover: 'hover:bg-raised',
  current: 'font-semibold',
  heading: `${TEXT.caption} font-semibold`,
  description: `${MICRO_SIZE} italic text-ink-soft`,
  foot: `border-t ${SURFACE_DIVIDER} px-2.5 py-2`,
} as const

/**
 * A group of a menu's rows under its `MENU.heading`, at a desk and on a
 * phone's sheet (record 0249). Only the Layers menu has groups.
 *
 * - `card`: at a desk the rows stand on the card's padding, so a group is set
 *   off from the one over it by 6px of space, which with the last row's own
 *   2px makes 8px, and the first group takes none.
 * - `cardHeading`: the heading's 2px under it, the gap a row keeps over its
 *   words, so the heading stands as close to its first row as the rows stand
 *   to each other. No rule as well: the heading is the mark, and the lab's
 *   other two marks, a rule or a gap alone, lost to it.
 * - `sheet`: on a phone the group is one child of the sheet's body, whose
 *   rule then falls over the heading, and it draws the same rule between its
 *   own heading and rows.
 * - `sheetHeading`: 6px under the rule over it and 2px over the next, so the
 *   heading hangs from the rule over its group and stands 25px tall where a
 *   row stands 33. Short on purpose: the tutorial's Layers card stands
 *   between the chip and the sheet it holds open, and with 8px over each
 *   heading the sheet rose past the card's band at 390x844 (2026-10-29).
 * - `sheetRow`: a row's 32px, which the sheet's body gives its own children
 *   and a group's rows are not.
 */
export const MENU_GROUP = {
  card: 'not-first:mt-1.5',
  cardHeading: `${MENU.heading} pb-0.5`,
  sheet: SHEET_RULES,
  sheetHeading: `${MENU.heading} pt-1.5 pb-0.5`,
  sheetRow: 'min-h-8',
} as const

// A country's heading or a state's in the lists' menu, at a desk and on a phone.
const BROWSE_REGION = `${TEXT.control} ${TAP.row} ${MENU_ROW} ${MENU.hover} ${FOCUS_RING_INSET} w-full cursor-pointer gap-1.5 text-left`
const BROWSE_REGION_IN_PLACE =
  `${TEXT.control} flex min-h-9 w-full cursor-pointer items-center gap-1.5 px-2.5 text-left ${MENU.hover} ${FOCUS_RING_INSET}`

/**
 * A menu a reader searches and browses, where `MenuSelect`'s short list is
 * one they scan (#848, record
 * [0281](../../docs/architectural-decision-records/0281-coordinate-lists-in-a-manifest-and-a-browsing-menu.md)):
 * the Search by list menu's, which holds well over a hundred lists under
 * headings that stand inside one another (#892). A search box on top, then
 * the starred lists, then each heading, which opens in place to the headings
 * or the lists under it, on the one card at a desk and in a sheet on a phone.
 *
 * - `top`: the strip the search box stands in, over a hairline, so the box
 *   stays put while the rows scroll under it.
 * - `input`: the search box, the panel's field at the Search by list menu's
 *   own inset, so it stands 28px at a desk and 32 under a finger.
 * - `list`: the menu's list with nothing over its first row, so the first band
 *   meets the search strip, and a band's height kept clear when the keyboard
 *   scrolls a row into view, which would otherwise stop under the band.
 * - `band`: a continent's heading, over the starred rows and a search's
 *   matches too: 28px of the raised fill across the whole card, stuck to the
 *   list's top while anything under it is on screen (#1069, record 0472).
 *   `bandName` is the panel's own heading inside a section, as Limit by's is.
 *   `bandCount` and `bandFold` stand a step brighter than `count` and `fold`,
 *   because the soft ink reads 3.94:1 on the dark raised fill. `bandPress` is
 *   the hover and the ring of a band that folds; Starred's and a search's do
 *   not.
 * - `country` and `state`: the headings under a band, rows at the control type,
 *   the first semibold and the rest at a list's own weight, so the weight steps
 *   down with the depth and the size never changes. Full ink rather than `MENU.heading`'s soft one,
 *   because a soft heading reads as a label and these are buttons.
 * - `line`: the hairline from either one's name to its count, which a list's
 *   row has none of.
 * - `fold`: the fold mark's ink, the soft step every bare glyph takes here.
 * - `count`: a region's list count and a list's peak count, in the caption's
 *   ink and tabular figures so a column of them lines up, and at the normal
 *   weight whatever its heading's. 12px, never the
 *   micro step: each stands inside a row that is pressed (record 0131).
 * - `nest`: what stands under a heading, 8px in from it: the headings under
 *   it, then its rows. Each level steps in once more, so a list three
 *   headings down stands 24px in.
 * - `row`: one list: its star, its name and count, and its info button. The
 *   raised fill follows the pointer over the whole row, since a press on the
 *   name or the count ticks it.
 * - `tick`: the checkbox, the name and the count, the press that adds the
 *   list or takes it away, at a desk and on a phone alike (TJ, 2026-12-16;
 *   record 0458). The name takes the room left and cuts off with an
 *   ellipsis; the description says the rest. A label rather than a button,
 *   so its ring is drawn where the box inside it has the keyboard.
 * - `mark`: the star and the info button, each a 14px glyph in a box as tall
 *   as its row and 22px wide, 32 under a finger: two more targets beside the
 *   name, so they take a phone control's 32 rather than a lone button's 44
 *   (record 0223).
 * - `markOff` and `markOn`: the soft glyph that lights in the accent under
 *   the pointer, and the accent ink a starred list's star and an open info
 *   button hold. Two roles rather than one colour over another, because two
 *   colour utilities on one element resolve by stylesheet order. The glyph
 *   and `fold` wear the soft ink rather than `ICON_ACTION`'s faint one since
 *   the menu stood a step lighter (record 0406): faint reads 2.6:1 on the
 *   dark menu, under the 3:1 a glyph owes, and soft reads 4.71:1.
 * - `description`: what a list is, under its row: the one italic every
 *   menu sets a row's sentence in (`MENU.description`), wrapping, and set in
 *   under the name, clear of the star's 22px. Read, never pressed.
 * - `empty`: the line a search with no match leaves.
 */
export const MENU_BROWSE = {
  top: `border-b ${SURFACE_DIVIDER} p-2`,
  /**
   * The search at a desk: the magnifier and the field in one field's frame,
   * as the phone's Lists page draws its search row (record 0458), the frame
   * taking the mark while the field has the keyboard, so the caret stands
   * inside the lit box and the magnifier with it. As tall as a button.
   */
  field: `${FIELD_LOOK} ${TAP.height} flex items-center gap-2 pl-2 has-[input[type=text]:focus]:border-mark`,
  input: 'w-full min-w-0 bg-transparent py-[5px] pr-2 placeholder-ink-soft focus:outline-none',
  list: `${MENU.list} pt-0 scroll-pt-8`,
  band: `${TAP.row} sticky top-0 -mx-1 min-h-7 w-[calc(100%+0.5rem)] gap-1.5 bg-raised px-2.5 text-left`,
  bandPress: `cursor-pointer hover:bg-raised-hover ${FOCUS_RING_INSET}`,
  bandName: TEXT.part,
  bandCount: `${CAPTION_LIFTED} flex-shrink-0 tabular-nums`,
  bandFold: 'flex-shrink-0 text-ink-mid',
  country: `${BROWSE_REGION} font-semibold`,
  state: BROWSE_REGION,
  line: `min-w-2 flex-1 border-t ${SURFACE_DIVIDER}`,
  fold: 'flex-shrink-0 text-ink-soft',
  count: `${TEXT.caption} flex-shrink-0 font-normal tabular-nums`,
  nest: 'pl-2',
  row: `${TAP.row} ${RADIUS.control} ${MENU.hover}`,
  tick:
    `${TEXT.control} flex min-w-0 flex-1 cursor-pointer items-center gap-2 self-stretch py-0.5 pr-1.5 text-left ` +
    'has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-accent-ink',
  mark: `${FOCUS_RING_INSET} flex flex-shrink-0 cursor-pointer items-center justify-center self-stretch ${RADIUS.control} px-1 touch:min-w-8 transition-colors`,
  markOff: `text-ink-soft ${ACCENT.hoverText}`,
  markOn: ACCENT.text,
  description: `${MENU.description} whitespace-normal pb-1 pl-[22px] pr-1.5`,
  empty: `${TEXT.caption} px-1.5 py-3`,
} as const

/**
 * The same list ticked in place, on a phone's Lists page of the Controls
 * sheet (records 0449 and 0451), where the page is the one thing that scrolls.
 *
 * - `root`: the list, a step under the page's head.
 * - `box`: the field's frame round the search and the rows (TJ, 2026-12-16).
 *   Clipped rather than hidden, since a box that hides its overflow is a
 *   scroller to the sticky row inside it and would hold that row still. Its
 *   edge takes the mark while the search has the keyboard, as `FIELD`'s and
 *   the Added box's do, rather than a ring round the bare input, which left
 *   out the magnifier and stood over the caret (TJ, 2026-12-16).
 * - `top`, `glyph`, `input`: the search as the frame's first row, stuck to the
 *   page's top over the frame's own fill.
 * - `band`: `MENU_BROWSE.band` in the frame, stuck under the search row, which
 *   stands over it as the next band pushes it out. A band a press scrolls to
 *   stops clear of that row too.
 * - `country`, `state`, `row`, `description`: `MENU_BROWSE`'s own, 36px tall as
 *   the rows of what is added are. No rule between them: the bands and the
 *   headings' own lines part them (record 0472).
 * The checkbox rows are `MENU_BROWSE.tick`, the same at a desk (record 0458).
 */
export const BROWSE_IN_PLACE = {
  root: 'mt-4 flex-shrink-0',
  box: `${FIELD_LOOK} overflow-clip has-[input[type=text]:focus]:border-mark`,
  top: `sticky top-0 ${LAYER.base} ${RECESSED_FILL} flex items-center gap-2 border-b ${SURFACE_DIVIDER} pl-2.5`,
  glyph: 'flex-shrink-0 text-ink-soft',
  input: 'min-h-9 w-full min-w-0 bg-transparent pr-2.5 placeholder-ink-soft focus:outline-none',
  band: 'sticky top-9 flex min-h-9 w-full scroll-mt-9 items-center gap-1.5 bg-raised px-2.5 text-left',
  country: `${BROWSE_REGION_IN_PLACE} font-semibold`,
  state: BROWSE_REGION_IN_PLACE,
  row: `flex min-h-9 items-center pl-1 ${MENU.hover}`,
  description: `${MENU.description} whitespace-normal pb-2 pl-9 pr-2.5`,
} as const

/**
 * A row of the Layers menu (record 0250): the menu's checkbox, the layer's
 * name, and an opacity slider at the right of the rows that cover the ground
 * with a picture: the four Base map rows, the radar, the snow and the cloud
 * (record 0446). The forecast grid's coverage slider is the same well on the
 * same column, with its value alone. At a
 * desk and on a phone's sheet alike. The record built the row with an eye in
 * place of the box, drawn over a hidden checkbox; the maintainer chose the
 * box back the same day, so the row is `CHOICE_ROW` with `CHOICE_INPUT`, as
 * every other checkbox list in the app is.
 *
 * - `cardRows`: at a desk a group's rows under its heading, a hairline
 *   between each, as the sheet already rules its rows. The heading keeps no
 *   rule over its first row (`MENU_GROUP`).
 * - `cardRow`: a desk row, 28px tall: the 20px slider well and 4px over and
 *   under it, so the rows with a slider and the rows without stand on one
 *   pitch. The checkbox's own row would have been 20 (`MENU.cardRow`), and a
 *   slider row 24 beside it.
 * - `line`: the checkbox and the name with the slider beside them, on a desk
 *   row and a sheet row alike. The label (`CHOICE_ROW`) takes the free
 *   space, so a press anywhere left of the slider switches the layer.
 * - `slider`: the opacity slider's well (`SLIDER.well`) at a desk, 120 by
 *   20px, the phone's width. The lab drew it 96 wide, where the thumb at the
 *   default 50% stood on the wordmark's first letter: `Opacity` is 44px
 *   semibold and starts 52px from the well's right edge, and the thumb's
 *   4px bar at the half ends 6px clear of it only from 120. There `100%`
 *   (30.7px) and `Opacity` with 8px either side leave 29px between them
 *   (measured in the browser suite's Chromium, 2026-10-29). The menu is
 *   24px wider for it.
 * - `sliderSheet`: the phone's, half the row and 32 tall, the height of every
 *   other phone control (record 0223), wide enough to drag with a thumb; the
 *   lab drew it 120 by 24 (the maintainer, 2026-10-30).
 * - An off layer's slider looks the same as an on one's, accent and all: it
 *   is live, and a drag on it checks the layer's box at the level it sets,
 *   the way a muted volume slider unmutes (the maintainer, 2026-10-29,
 *   record 0250). A dimmed slider that still acted would look disabled and
 *   behave enabled.
 * - It fades as `DISABLED` fades a control while its row greys, since its
 *   layer can draw nothing there for a level to show.
 */
export const LAYER_ROW = {
  cardRows: SHEET_RULES,
  cardRow: 'min-h-7',
  line: 'flex items-center gap-2',
  slider: 'relative h-5 w-30 flex-shrink-0 overflow-hidden has-[:disabled]:opacity-40',
  sliderSheet: 'relative h-8 w-1/2 flex-shrink-0 overflow-hidden has-[:disabled]:opacity-40',
} as const

/**
 * A row of the model list (#801). The checkbox comes first, as in every other
 * checkbox menu (`CHOICE_ROW`), and a hairline parts each model from the next
 * with 8px over and under it: a row is a name, two figures and a sentence or
 * two, and eight of them with nothing between read as one paragraph, most of
 * all on a phone. Every name is semibold (`name`), so each row starts on its
 * box and its name; the ranking model is the one under the Ranking chip, its
 * tick fixed. The sentence under a name is `description`, the italic every
 * menu sets one in (`MENU.description`).
 *
 * The raised fill follows a mouse (`MENU.hover`) and the keyboard (`keys`,
 * while the list shows its focus ring), never a finger. The list's cursor
 * stands on the ranking row from the moment it opens and moves to wherever a
 * tap lands; lit for a finger, with nothing to steer it away, it read as the
 * selection. `keys` reads the listbox's focus through `list`.
 */
export const MODEL_ROW = {
  list: 'group/list',
  row: `flex items-start gap-2 border-t first:border-t-0 ${SURFACE_DIVIDER} px-1.5 py-2 ${MENU.hover}`,
  keys: 'group-focus-visible/list:bg-raised',
  name: TEXT.subheading,
  description: MENU.description,
  /**
   * A model's grid and reach as two right-aligned columns, headed `Resolution`
   * and `Range` (PR 1048, task 9), where a middle dot used to join them. The
   * range column is as wide as its widest value, `16 days`, so its edge and
   * the resolution column's both line up down the list; the resolution
   * column sizes to its value, which keeps the card's widest first line,
   * `NOAA GFS` beside its badge and its figures, inside 317px.
   */
  figures: 'flex flex-shrink-0 gap-1.5 tabular-nums',
  reach: 'w-[7ch] text-right',
} as const

/**
 * The message list the Analyze button's count opens (PR 1048, record 0377),
 * drawn the way the Layers menu draws its groups: a soft heading over each
 * group (`MENU_GROUP`), the rule between groups and none between the rows of
 * one (TJ, 2026-12-11: a line there read oddly once the groups were
 * parted), and each row a
 * mark (`MESSAGE_MARK`), the words in the control type and the ordinary ink,
 * and a dismiss × at its end unless the row stops a run. No box, tint or
 * border of a kind's own: the mark carries the kind, and the heading the
 * group.
 *
 * - `card`: at a desk, the menu's list at 340px, a long sentence wrapping
 *   inside it rather than running the card across the map, and never wider
 *   than the room the card is given.
 * - `sheet`: on a phone, in a bottom sheet headed Messages, whose body carries
 *   the side inset and is the one scroller, so the list adds no scroll box of
 *   its own.
 * - `group`, `heading`: a group set off from the one over it, and its heading,
 *   the Layers menu's at either width, at a row's inset at a desk.
 * - `row`: the mark, the words and the ×, the words wrapping under
 *   themselves; at a row's 10px inset from the card's edge at a desk, and 10px
 *   over and under its words under a finger, the 36px a phone's two-line
 *   menu row stands at.
 * - `words`: the control type in the ordinary ink, taking the room left.
 * - `dismiss`: the 2px that sets the dismiss role's 12px × (`ICON_DISMISS`,
 *   which the call site names) down so it centres on the first 16px line; its 24px press (32 under a finger) is drawn around it
 *   and takes no room, so a row with an × stands as tall as a row without.
 */
export const MESSAGE_LIST = {
  card: `${MENU.list} w-85 max-w-full`,
  sheet: 'py-1',
  group: { card: MENU_GROUP.card, sheet: '' },
  heading: { card: `${MENU_GROUP.cardHeading} px-1.5`, sheet: MENU_GROUP.sheetHeading },
  row: { card: 'flex items-start gap-2 px-1.5 py-1.5', sheet: 'flex items-start gap-2 py-2.5' },
  words: `${TEXT.control} min-w-0 flex-1`,
  dismiss: 'mt-0.5',
} as const

/**
 * The calendar's field under Dates (#687, record 0129): a field holding the
 * window in the results bar's words, which may wrap to two lines. It is a
 * menu trigger like any field (`MENU_TRIGGER.field`), and these are the two
 * things it does differently.
 *
 * It is the one panel control that may stand two lines tall, because its words
 * are the window itself and the longest of them, an hourly window with a year
 * (`Tue, Oct 14 2025, 10:00 AM to Wed, Oct 15 2025, 11:59 PM`, about 322px at
 * 12px on a Mac), cannot fit the 261 to 293px the field has: an ellipsis there
 * cut off the end time, the part a reader set by hand.
 *
 * So the box aligns to its top and grows downward only when the words need a
 * second line: the first line and the chevron stand exactly where a one-line
 * field centres them. 7px is the 1px border plus `py-1.5` on a fine pointer
 * (one line is 30px); 8px is the border plus 7px on a touch screen, where a
 * one-line field is `TAP.height`'s 32px. The chevron is `ICON_ADORNMENT`'s
 * placement pinned to that first line rather than to the middle of the box,
 * in its field's ink, as every trigger's chevron is (record 0251).
 */
export const CALENDAR_FIELD = {
  box: 'flex w-full items-start px-2 py-1.5 touch:py-[7px] text-left',
  arrow: 'pointer-events-none absolute right-2 top-[7px] touch:top-[8px]',
} as const

/**
 * The look of a button that names the state in force and swaps it on a press
 * (`SwapButton`): the legend's grid style and the player's axis (record 0463).
 * Each adds its own box.
 */
const SWAP_BUTTON =
  `inline-flex items-center ${RADIUS.control} bg-accent/15 hover:bg-accent/20 ` +
  `${ACCENT.text} font-semibold cursor-pointer ${FOCUS_RING}`

/**
 * The grid's style named in its legend line, as the button that switches it
 * (the maintainer, 2026-10-30): the word and a swap mark in the accent's ink
 * on a faint wash of the accent, matching the pitch beside it, which wears
 * the accent's ink too. The one control in the legend, in
 * the look the player's axis shares (`SWAP_BUTTON`): it must add no height to the line, so it has
 * no edge and only a pixel of padding over and under the 12px word.
 *
 * The ink on the wash, on the legend card (`bg-floating`), measured
 * 2026-10-30 from the tokens: 5.79:1 dark and 5.09 light at rest, 5.48 and
 * 4.77 under the pointer. The hover stops at 20%: at 25% the light ink fell
 * to 4.47. The wash stands only 1.16 to 1.29 off the card, which 1.4.11
 * does not ask of it: the word names the control, as a text link's does.
 */
export const LEGEND_GRID_STYLE = `${SWAP_BUTTON} gap-0.5 px-1.5 py-px`

/**
 * A swap button's word held at the width of its widest name, so the button
 * stays one size as it switches between `Smooth` and `Blocks` (the maintainer,
 * 2026-10-30, #832) or `Radar` and the ranked metric (record 0463): every name stands in one grid cell (`stack`, each
 * `word` on the cell's one area), the one not shown `hidden` from sight and,
 * by `aria-hidden` at the call site, from a screen reader. The way
 * `WidestName` holds a popup's changing name at one width. Centred, so the
 * narrower word sits in the middle of the room the wider one keeps.
 */
export const SWAP_WORDS = {
  stack: 'inline-grid text-center',
  word: '[grid-area:1/1]',
  hidden: 'invisible',
} as const

/**
 * What a control looks like when it is not the one in force, but still works.
 *
 * The opposite claim to `DISABLED` above, and the reason the two cannot share a
 * recipe. `DISABLED` says a press will do nothing, and its cursor promises
 * that; this says a press still does what it always did, it is just not the
 * answer the panel is currently reading. Unnamed peaks with Peaks unticked is
 * the clearest case: ticking it turns Peaks on. A `cursor-not-allowed` on any
 * of these would be a lie the pointer tells before the reader finds out.
 *
 * Quieter than nothing and louder than off: 60% against `DISABLED`'s 40%, and
 * unscoped rather than behind the `disabled:` variant, because none of these
 * elements is disabled and the variant would never fire.
 *
 * 60 is the lowest multiple of ten that keeps a muted label legible. WCAG exempts
 * only INACTIVE controls from 1.4.3, and these still work, so their text owes
 * 4.5:1. At 50% the slate-200 label measured 4.14:1 on the slate-800 panel
 * (Include unnamed peaks), 4.61:1 on an idle metric row's select, and 4.23:1
 * on an unplotted chart chip; at 60% the three are 5.26, 5.98 and 5.41.
 *
 * Three sites spelled it before it had a name (#390). No colour of its own,
 * for the same reason `DISABLED` carries none: it composes over whatever role
 * the control already wears instead of racing it by stylesheet order.
 *
 * The amount is a theme token since #706 (`--ui-muted` in `index.css`): 60%
 * in dark, and 65% in light, where the light ink at 60% measured 4.31:1 on
 * the panel, 4.50 on a select and 4.38 on a chip, and 65% measures 5.07,
 * 5.34 and 5.08. A dark ink fading toward a light ground loses contrast
 * faster than a light one fading toward a dark ground, so the light theme
 * needs the louder step for the same claim.
 */
export const MUTED = 'opacity-(--ui-muted)'

/**
 * Text that exists for assistive technology and takes no space on screen.
 *
 * The twin of an approved tooltip (#123 review). A `title` is a pointer's
 * affordance: it does not exist on touch, and a screen reader is not promised it
 * either — so where a disabled control's reason is worth a tooltip, the same
 * sentence is also mounted here and pointed at by `aria-describedby`. One recipe
 * rather than the utility spelled at each call site, for the reason every role
 * here exists: the second spelling is where the two drift.
 */
export const SR_ONLY = 'sr-only'

/**
 * The map timeline's scrubber (#121).
 *
 * A real `<input type="range">` rather than a div with a drag handler, and that
 * is the load-bearing decision here: it arrives knowing arrow keys, Home and
 * End, it announces itself and its value to a screen reader, and a finger drags
 * it because the platform makes it. A hand-rolled track would owe every one of
 * those and would ship with none of them.
 *
 * What the platform does *not* give is a look — it paints from the system
 * palette, so a light-mode OS renders a pale track inside a dark map card, the
 * same problem `TRIGGER_FIELD` documents. So `appearance-none` on the input and on
 * both thumb pseudo-elements, then the track and thumb drawn here.
 *
 * The two vendor spellings are both required and neither is redundant: WebKit
 * and Blink read `::-webkit-slider-thumb`, Firefox reads `::-moz-range-thumb`,
 * and a browser ignores the other one entirely. They are written as separate
 * arbitrary variants rather than a grouped selector because Tailwind scans this
 * file as raw text and generates a rule per variant it finds.
 *
 * The thumb is white on the accent-filled track for the same reason the
 * `ACCENT.fill` label is: white is what reads on this blue, and the thumb is
 * the one part that has to be findable at a glance while it moves. In the
 * light theme (#706) the thumb is the ink instead (`--ui-thumb`): half of it
 * stands on the white well there, where a white thumb would vanish, and the
 * ink reads 3.75:1 on the light theme's mark, beside the white thumb's 2.71:1
 * on the dark one's. It is 14px,
 * which is under a finger's 32px — deliberately, and it is the exception
 * `TAP.grip` already argues for: the control is a horizontal drag on a bar that
 * is itself the target, so the height that matters is the input's, and the
 * thumb is a mark on it rather than a thing to hit.
 *
 * No shadow, which is `ELEVATION.none` (#687): the thumb rides a track inside
 * a floating box rather than standing off it, a white mark on a dark well
 * needs no lift to be found, and the Firefox thumb never carried the shadow
 * the WebKit one did, so the two engines now draw one thumb.
 */
const SLIDER_THUMB =
  '[&::-webkit-slider-thumb]:[appearance:none] [&::-webkit-slider-thumb]:h-3.5 ' +
  '[&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:rounded-full ' +
  '[&::-webkit-slider-thumb]:bg-thumb ' +
  '[&::-moz-range-thumb]:[appearance:none] [&::-moz-range-thumb]:h-3.5 ' +
  '[&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full ' +
  '[&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-thumb'

export const SCRUBBER =
  'w-full h-2 appearance-none cursor-pointer bg-transparent ' +
  `${FOCUS_RING} ` +
  SLIDER_THUMB

/**
 * The coverage slider's range input (#288), laid over a track the caller
 * draws — the well, the accent fill, and the in-track line are its siblings,
 * so the input itself is transparent and full-bleed. Same real
 * `<input type="range">` argument as `SCRUBBER` above, and the same two
 * vendor spellings for the same reason. The thumb is a slim full-height bar
 * rather than the scrubber's dot: it marks the fill's edge, and a dot at
 * that edge sat on top of the value the fill carries.
 */
const SLIDER_BAR_THUMB =
  '[&::-webkit-slider-thumb]:[appearance:none] [&::-webkit-slider-thumb]:h-6 ' +
  '[&::-webkit-slider-thumb]:w-1 [&::-webkit-slider-thumb]:rounded-sm ' +
  '[&::-webkit-slider-thumb]:bg-thumb ' +
  '[&::-moz-range-thumb]:[appearance:none] [&::-moz-range-thumb]:h-6 ' +
  '[&::-moz-range-thumb]:w-1 [&::-moz-range-thumb]:rounded-sm ' +
  '[&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-thumb'

/**
 * The parts of the two range inputs that are not the input itself: the
 * coverage slider's overlay input and the two text layers it reads through,
 * and the rail the timeline's scrubber slides on. One object since #687, the
 * way `DAY` and `TABLE` group theirs, because five exports for one control's
 * parts read as five controls.
 */
export const SLIDER = {
  /** The coverage slider's range input itself: see `SLIDER_BAR_THUMB` above. */
  overlay:
    'absolute inset-0 h-full w-full appearance-none cursor-pointer bg-transparent ' +
    `${FOCUS_RING} ` +
    SLIDER_BAR_THUMB,
  /** The slider's value readout: the colorless control size above. */
  value: CONTROL_SIZE,
  /**
   * The other half of the same line: the slider's in-track wordmark.
   *
   * The same size as the value beside it (`CONTROL_SIZE`) and in sentence case,
   * so the slider reads as one line of one control rather than two labels of
   * different ranks, which is the app's rule everywhere (TJ, 2026-09-14). It used to wear
   * `TEXT.overline`'s shape, a 10px uppercase with letter-spacing, which is the
   * shape of a heading OVER a group rather than of a label inside a control.
   *
   * The weight is what still separates the two halves: `font-semibold` names the
   * control where the value states its number, at one size and one color.
   *
   * Colorless, like `CONTROL_SIZE` itself. The line renders twice — muted on the
   * recessed well, and white where the accent fill has reached (the fill layer is
   * `ACCENT.fill`, whose label color is not separable from it) — so the color
   * belongs to the layer, never to this shape.
   */
  wordmark: `${CONTROL_SIZE} font-semibold`,
  /**
   * The coverage slider's un-filled text layer: the same idle slate the resting
   * segment wears, carried by the layer rather than the shape so the filled
   * copy of the identical line can be white without two colors racing.
   */
  idle: 'text-ink-soft',
  /**
   * The rail the scrubber slides on, drawn as the element behind it.
   *
   * A separate element rather than styling `::-webkit-slider-runnable-track`,
   * because the filled portion has to be a third box on top of it and a
   * pseudo-element cannot carry one. Same recessed surface as every other well in
   * the app, so the bar reads as part of the same system as the calendar and the
   * fields — the fill is `ACCENT.mark`, the app's bare accent graphic, which is
   * what the analysis progress bar already is.
   */
  track: `h-2 ${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.pill}`,
  /**
   * The well the coverage slider's layers stack in: the same recessed fill
   * and edge as every other well, at the control radius the segment above it
   * wears. The caller sizes and positions it.
   */
  well: `${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.control}`,
} as const

/**
 * The player's axis, named on the one button that swaps it (record 0463): the
 * legend's swap look at the play button's height. It stood as two halves,
 * Radar beside the ranked metric, which at `Freezing level` took 163px of a
 * 368px bar and left a one-line bar about 9px of slider (measured 2026-12-18).
 */
export const TRANSPORT_AXIS_SWITCH = `${SWAP_BUTTON} flex-shrink-0 gap-1 h-7 touch:h-8 px-1.5 text-xs whitespace-nowrap`

const TRANSPORT_READOUT_BOX = `${TEXT.control} ${FIGURES} flex-shrink-0 whitespace-nowrap text-right`

/**
 * The hour or the minutes under the playhead, held at the width of the widest
 * hour, `Mon 12 PM` (66.3px at text-xs in Inter, 2026-12-18), so the slider
 * beside it keeps one length as the bar plays.
 */
export const TRANSPORT_READOUT = `${TRANSPORT_READOUT_BOX} min-w-[67px]`

/** The same where it states a date, held at `May 23, 12 PM` (88px, measured the same way). */
export const TRANSPORT_READOUT_DATED = `${TRANSPORT_READOUT_BOX} min-w-[88px]`

/**
 * The player's play button: a 28px square on a fine pointer and a finger's
 * 32 on touch (`TAP`, record 0223), square on both. `TAP.action` would give
 * it 44px of width under a finger and draw it as a bar.
 */
export const TRANSPORT_PLAY = 'flex h-7 w-7 touch:h-8 touch:w-8 flex-shrink-0 items-center justify-center'

/**
 * The player's speed button, beside play (TJ, 2026-12-11): the secondary
 * button's fill and ink, in tabular figures, as tall as play on every key and
 * 36px wide on every key, the least that holds its widest face, `0.5×` (about
 * 26px of figures), so the bar does not shift as it steps. Composed rather
 * than `BUTTON_SECONDARY` itself, whose `TAP.action` and inset would widen it
 * past play's square (TJ, 2026-12-11).
 */
export const TRANSPORT_SPEED =
  `${TEXT.control} ${FIGURES} flex h-7 w-9 touch:h-8 flex-shrink-0 items-center justify-center px-1 ` +
  `${RADIUS.control} transition-colors bg-raised hover:bg-raised-hover ${FOCUS_RING}`

/**
 * The results grid's two cell insets, which had been spelled out ten times
 * across one file.
 *
 * A row is 28px and stays 28px: this is the one surface that holds the 24px AA
 * floor (`TAP.dense`) rather than a finger's 32, because the ranking is the
 * thing the phone is there to read and 32px rows would show 18 of them instead
 * of 21. The controls living in a cell — the remove ×, the chart checkbox, the
 * destination link — get the floor; the row keeps its density.
 */
/**
 * A stuck results cell's fill (record 0142): opaque, or the columns under it
 * show through, the panel's on a plain row and the stripe's on a banded one,
 * with the row's hover tint laid over it as a gradient, since a translucent
 * fill cannot tint an opaque one from underneath; one layer over the columns
 * that scroll and under the header, which stands above every body cell.
 */
const STICKY_CELL_FILL =
  'z-[1] bg-panel group-even:bg-stripe bg-linear-to-r group-hover:from-raised/30 group-hover:to-raised/30 ' +
  'group-data-hot:from-accent/20 group-data-hot:to-accent/20'

export const TABLE = {
  /**
   * A body cell: 8px over and under since record 0360, so a row stands 32px
   * where 6px made it 28, and rows part by their own height now that no rule
   * is drawn between them (`row`). 6px on a phone, whose rows stand 32px on
   * the score's 20px strip and whose sheet has few to spare (record 0443).
   */
  cell: 'px-2 py-2 max-lg:py-1.5',
  /**
   * The two cells a reader's eye goes to first (record 0360): the name in the
   * strong ink at 600, where it was 500 in the table's ink, and the score at
   * 600 on its tint. Every other number keeps the table's ink at 400, so a
   * row reads name, verdict, then the figures behind it, where every cell at
   * one weight read as a spreadsheet's.
   */
  name: 'font-semibold text-ink-strong',
  score: 'font-semibold',
  /**
   * The score cell (PR 1048, task 8): the card's badge, then the strip of the
   * window's daylight hours. The badge's fill and ink are the score's own
   * (`colorOnScale`, `SCORE_INK`), laid inline as every ranked cell's
   * colour is, so this sets the shape alone.
   */
  scoreCell: 'inline-flex items-center gap-2 align-middle',
  scoreBadge: `inline-flex h-5 min-w-7 items-center justify-center px-1 ${RADIUS.control} font-semibold`,
  /** The strip: a day a group 2px apart, an hour a 2px bar 1px apart, 20px tall with its mark. */
  strip: 'flex h-5 gap-0.5',
  stripDay: 'flex gap-px',
  stripHour: 'flex w-0.5 flex-col justify-end',
  stripBar: 'w-full',
  /** The mark under an hour of the best stretch, in the ink, as the card underlines it; and its empty twin. */
  stripBest: 'mt-px h-px w-full bg-ink',
  stripRest: 'mt-px h-px w-full',
  /**
   * A header cell stands at the row's top edge (#825; record 0304): a
   * metric's header is two lines, its heading over its columns' names, and a
   * one-line header beside it (Name, Type, `Elevation (ft)`) shares the first
   * line with every other name. Bottom aligned, which this first shipped as, a one-line
   * name stood level with the units instead (TJ, 2026-11-16). 4px over and
   * under and the two lines set at 1.2 keep the two-line row near 36px, where
   * the one-line header's 8px and 16px lines made it 49.
   */
  head: `${TEXT.subheading} px-2 py-1 text-left align-top leading-[1.2]`,
  /**
   * A number column's header and cells stand at the cell's end (record 0222):
   * the elevation and every metric, so a column's digits line up down the
   * table as the popup's do (`isNumberColumn`). The header is a recipe of its
   * own rather than `head` plus `text-right`, because two alignments on one
   * element resolve by stylesheet order rather than by which was written last.
   */
  headNumber: `${TEXT.subheading} px-2 py-1 text-right align-top leading-[1.2]`,
  /**
   * A column's unit, on its name's line in its parentheses: the heading over
   * a metric's run, `Cloud deck (ft)`, a column under it whose unit differs
   * from its neighbours', `Total (in)` (PR 1048; record 0388), and a column
   * that stands alone, `Elevation (ft)` (TJ, 2026-12-11;
   * record 0396). It stood on a line of its own under the name while every
   * metric was a column of its own (record 0304); since the runs took the
   * long names over their columns, a lone column's unit under its name was
   * the one header still in two lines. The micro step in the field-label
   * weight, so the unit reads as the name's qualifier rather than a second
   * heading.
   */
  headUnit: `${TEXT.micro} font-normal`,
  /**
   * The sort's arrow and the slot every sortable header holds for it (record
   * 0488). The slot is in the flow, beside the label and 4px off it, on a
   * header that sorts and on one that does not, where `hidden` keeps its room
   * and takes it off the screen. So a header is one width whether the sort
   * lands on it or leaves it, no column moves with the sort (the maintainer,
   * 2026-10-13), and the arrow stands inside its own cell's padding, clear of
   * the next column and of the rule down a metric's edge. A mark hung off the
   * label with no room of its own was tried in #1130 and stood in the cell's
   * 8px of padding, 1.5px off that rule on `Avg` under AQI; the maintainer
   * chose the slot again on 2026-12-23, at the width it costs. `number` turns
   * the pair round, so a number column's arrow stands before its label and the
   * label ends on the edge its digits end on (record 0222); the arrow is still
   * after the label in the header's name.
   */
  sortLabel: {
    text: 'inline-flex',
    number: 'inline-flex flex-row-reverse',
  },
  sortSlot: {
    before: 'mr-1',
    after: 'ml-1',
    hidden: 'invisible',
  },
  /**
   * A metric's heading over its columns (PR 1048, task 8): `Cloud deck (ft)`
   * across `Avg`, `Min` and `Max`, on one line. Centred over the run, with
   * a rule under it (`groupRule`) that stops 8px short of each end, so two
   * runs side by side show two rules with a gap between, where one rule
   * across the cell's whole width ran into the next and read as one
   * (2026-12-11; record 0388). The columns' own headers under it keep
   * `headNumber`'s end alignment.
   */
  headGroup: `${TEXT.subheading} px-2 pt-1 pb-1 text-center align-top leading-[1.2]`,
  groupRule: 'pointer-events-none absolute inset-x-2 bottom-0 h-px bg-rule',
  /**
   * The line down a run's edges, through the header and every row (record
   * 0388), in the edge ink, so it reads above the resize grips' faint lines
   * between the columns inside a run. A pseudo-element, not a border: a
   * collapsed border on a sticky header cell stays behind when the header
   * sticks.
   */
  groupEdge: {
    start: "relative before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:w-px before:bg-edge before:content-['']",
    end: "relative after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-edge after:content-['']",
  },
  number: 'text-right',
  /**
   * One data row: the rule above it and what it does under the pointer.
   *
   * Both bodies wear it — the pending destinations waiting on a forecast and
   * the ranked results under them — and they had spelled it separately, which
   * is how a hover could have come to mean two things in one table.
   *
   * No rule above a row since record 0360. It drew one at half-opacity
   * slate-700, twenty times down a screen, and with the header's column
   * edges that was a grid; the taller cell (`cell`) and the hover's fill
   * part the rows instead. `group` is load-bearing rather than decorative:
   * the rank cell's remove × appears on `group-hover`, so a row that forgets
   * it is a row that cannot be removed with a pointer.
   *
   * Every other row is banded a step from the panel toward the well
   * (`stripe`, PR 1048 task 8), so a long row of numbers is followed by eye
   * without a rule. Toward the well rather than toward `raised`, because the
   * hover lifts a row toward `raised`, and a band the same way would leave a
   * hovered banded row barely different from its neighbours. The marker
   * card's table and the chart's card of readings keep their thin lines.
   *
   * `data-hot` is the row whose marker the pointer is on (`useHoverLink`,
   * record 0434): the accent at a fifth, the marker's ring being blue too. The
   * hover's own tint is enough under a pointer and is missed from the map.
   */
  row: 'group even:bg-stripe hover:bg-raised/30 data-hot:bg-accent/20 transition-colors',
  /**
   * A ranked row a press opens the marker popup from (#696; record 0143):
   * the pointer says the whole row answers, where it said so over the name
   * alone. A pending row has no forecast card to open and does not wear it.
   */
  rowOpens: 'cursor-pointer',
  /**
   * The Name column stands still while the rest of the table scrolls
   * sideways under it, at both widths (#696; record 0142): on a phone the
   * table is three or four columns of a dozen wide, and a number read two
   * swipes from its name was a number with no destination. On a phone it is
   * the one column that stands, at the left edge; at a desk the chart box
   * and the rank stand with it (TJ, PR 1048, 2026-12-11; record 0397), so a
   * row keeps its box, its place and its name in view however far the
   * metrics scroll. The score stood with them until 2026-12-15 and scrolls
   * now, so the room it took is the reader's (record 0419). Each stands at
   * the summed widths of the stuck columns before it, which `ResultsTable`
   * measures into `--stick-rank` and `--stick-name` (`stickOffsets`).
   *
   * A sticky cell must be opaque or the columns under it show through, so
   * the body cell lays the panel's slate-800 and the header cell the
   * header's slate-700. The row's hover tint is a gradient laid over that
   * fill on hover (`group-hover`, the row's group), since a translucent
   * fill cannot tint an opaque one from underneath; one layer over the
   * columns that scroll and under the header, which stands above every
   * body cell as it does now.
   */
  stickyNameCell: `sticky left-(--stick-name) ${STICKY_CELL_FILL}`,
  /** The same column's header cell, on the header's fill. */
  stickyNameHead: 'sticky left-(--stick-name) z-[1] bg-raised',
  /**
   * The columns that stand with the name at a desk alone (record 0397): the
   * chart box at the left edge and the rank at its measured offset. `lg` is the desk's own width (`useIsDesktop`'s 1024px). The fill
   * is the name cell's at both widths, since a cell on the row's own fill
   * reads the same where it does not stick.
   */
  stickyDesk: {
    cell: `lg:sticky ${STICKY_CELL_FILL}`,
    head: 'lg:sticky z-[1] bg-raised',
    box: 'lg:left-0',
    rank: 'lg:left-(--stick-rank)',
  },
  /**
   * The most a phone's Name column takes before a reader sizes it (#696;
   * record 0142, narrowed by records 0304 and 0443): its widest name and the
   * cell's padding, but never more than 30% of the results sheet, 108px at
   * 360 wide and 124 at 412, so a column that stands still leaves the columns
   * scrolling past it most of the screen. It stood at its widest name, 210px on the sample report, which
   * left a 360px phone 150px for every number. On the name's line inside the
   * cell (`cqi` is the table's scroller, `@container`), less the cell's `px-2`
   * either side, so the name truncates as it does in a column sized narrow;
   * the popup a row tap opens carries it whole. Off once the reader drags or
   * fits the column, whose width is then theirs, and off at a desk, whose
   * table has the room.
   */
  nameCap: 'max-lg:max-w-[calc(30cqi-1rem)]',
  /**
   * The name itself inside that cap: one line at both widths, ending in an
   * ellipsis where it is cut (record 0443). A second line on a phone made
   * every row with a long name half as tall again, and the popup a row tap
   * opens shows the name whole.
   */
  nameText: 'min-w-0 flex-1 text-left truncate',
  /**
   * The link out at the cell's right edge, a desk's alone (record 0443): on a
   * phone it took 22px of a 108px column, and the popup a row tap opens has
   * the same link beside the name.
   */
  nameLink: `shrink-0 max-lg:hidden ${ICON_ACTION}`,
  /**
   * The rank cell's two faces, the number and the remove ×, laid in ONE grid
   * cell so the column is as wide as the wider face at all times and a hover
   * trades only visibility. Swapping them with display let the column grow by
   * the icon's extra width on every hover and shove every column to its right
   * (#339). A coarse pointer has no hover and draws the number alone: its
   * remove is the marker card's, which the row tap opens (#696).
   */
  rankStack: 'group/rank inline-grid items-center justify-items-center',
  rankFace: 'col-start-1 row-start-1',
  /**
   * Which face shows. The number gives way on row hover, and while the × has
   * keyboard focus. The × idles at no OPACITY rather than `invisible`, which is
   * the whole of #576 item 9: an element with `visibility: hidden` cannot take
   * focus, so Tab skipped every row's remove and a keyboard could reach it
   * only through the chart legend. Opacity keeps it in the Tab order, and the
   * focus it takes is what shows it.
   *
   * On a coarse pointer the × is not drawn at all (#696). It used to stand
   * beside the number there, forced visible because a finger has no hover;
   * now a finger removes a row from the card its row tap opens, which says
   * `Remove from analysis` in words. Hidden rather than left at no opacity,
   * because an invisible button in the number's cell would take the tap the
   * reader aimed at the row and remove it.
   */
  rankIdleFace: 'group-hover:invisible group-has-[:focus-visible]/rank:invisible',
  removeFace: 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 touch:hidden',
  /**
   * A footnote reference on a cell: the `*` a Model cell carries when its
   * model ends inside the window (#508), pointing at the line under the table.
   * Raised and muted so it reads as a pointer to that line rather than as part
   * of the label beside it, in the footnote's own size and color.
   *
   * It must add no row height, or a comparison's marked rows would sit taller
   * than their neighbours. Preflight raises a `sup` by a relative offset, which
   * moves the glyph and not the line box, and `leading-0` states the zero line
   * height preflight also gives it, so a size step that carries its own
   * leading cannot put one back. `styles.test.ts` holds both.
   */
  mark: `${TEXT.micro} leading-0`,
  /**
   * The Hazards cell (#1155, record 0499): the row's warnings side by side,
   * each the label a Summary card wears under its name (`PickWarning`), so a
   * row says in the table what its card says. One line however many stand,
   * the cell being `whitespace-nowrap` like every other, since a wrapped cell
   * would make its row taller than its neighbours; three labels stand 244px,
   * as on a card, which the column takes as auto table layout gives it. 2px apart,
   * the card's own gap between them (`SUMMARY.labels`), and centred on the
   * row's line, as the score's badge is (`scoreCell`), so a label's frame
   * sits level with the text in the cells beside it.
   */
  hazards: 'inline-flex items-center gap-x-0.5 align-middle',
  /**
   * The Source cell (#1129, record 0494): the first source's name and, where
   * the row has more, their count, `The Bulger List +1`. A list's name runs
   * to forty characters and an area's to thirty, so the cell is capped as
   * the Closure cell was, at 240px, the cut the maintainer chose on
   * 2026-12-22: it holds every list's name but the longest few whole at the
   * table's 12px. The name alone takes the ellipsis (`lead`); the count
   * never shrinks (`more`), since a clipped name still says most of itself
   * and a clipped count says nothing. `inline-flex` so the cap clamps what
   * the column asks of auto table layout, where `max-w` on an inline box
   * would not, and the cap rides only while the column is unsized: a width the reader
   * chose is honoured by `sized()` instead.
   */
  source: {
    cell: 'inline-flex max-w-60 items-baseline gap-1 align-bottom',
    lead: 'min-w-0 truncate',
    more: 'shrink-0',
  },
} as const

/**
 * The guided tutorial (#536): a spotlight over one control and a card beside
 * it. The spotlight is ONE element wearing a shadow as wide as the screen, so
 * the dim layer and its rounded cut-out are the same box and cannot drift
 * apart the way four separate rects around a target would. Its corners are
 * not a role: the tour reads them off the target (`spotRadius` in
 * `tour/place.ts`, #696), square around a section between two rules and a
 * sheet with straight edges, the target's own radius plus the pad around a
 * rounded control. The card is the welcome
 * dialog's surface at the modal layer (above the drawer and every popover),
 * fixed and sized by the same 320px the welcome card reads at on a phone. Under
 * `SHEET_MAX_W` (`tour/place.ts`) it is a full-width sheet along the bottom
 * edge instead, because a card beside a control has nowhere to go at 360px. Every colour here is a role the
 * app already wears; the dim is the welcome backdrop's black at 60%. No role
 * here carries a transition: the light and the card move between steps by a
 * glide `Tour.tsx` runs a frame at a time (`glide` in `tour/place.ts`), since
 * a transition handed a new end every frame by a moving target restarts
 * every frame and stands still (#786).
 */
export const TOUR = {
  spotlight: 'absolute pointer-events-none shadow-[0_0_0_200vmax_rgba(0,0,0,0.6)]',
  card: `${SURFACE_CARD} fixed w-80 p-4 space-y-3 focus:outline-none`,
  sheet: `${SURFACE_CARD} fixed inset-x-4 bottom-4 p-4 space-y-3 focus:outline-none`,
  /** The sheet at the top edge, for a target that stands where the bottom sheet would. */
  sheetTop: `${SURFACE_CARD} fixed inset-x-4 top-4 p-4 space-y-3 focus:outline-none`,
}

/**
 * A removable chart picker (#499; TJ's review 2026-10-29, option A): one
 * field in two segments, the picker on the left (`MENU_TRIGGER.segment`) and the × on the right, under one outline.
 * The group wears the field's fill, edge and radius, and takes the accent
 * edge while the picker is hovered or open and the focus edge while it has
 * the keyboard, which the field's own edge did before. The × is a segment
 * behind a 1px `edge` divider (`remove`), the dismiss role's segment
 * (`ICON_DISMISS.segment`, record 0369), its focus ring drawn inside it.
 * `x` is 22px, the picker's height (32px under a finger), so
 * the picker keeps `CHART_METRIC_W` and the group is that plus the segment.
 */
export const CHART_PICKER = {
  group:
    `${FIELD_LOOK} flex flex-shrink-0 items-stretch touch:min-h-8`,
  remove: 'border-l border-edge',
  x: 'w-5.5 touch:w-8',
  // The grip that moves a panel (#499; TJ 2026-10-30): the left segment of
  // every picker but the first, the ×'s twin across the field, so the field
  // reads grip, metric, ×. It takes a pointer drag (`cursor-grab`, and
  // `touch-none` so a finger drags rather than scrolls) and the arrow keys.
  // While a picker is dragged its field dims (`dragged`) and an accent bar
  // stands in the 8px gap where it will land (`drop`, centred in the gap by
  // `before` or `after`).
  grip: `${ICON_ACTION} ${FOCUS_RING_INSET} flex flex-shrink-0 items-center justify-center border-r border-edge cursor-grab touch-none active:cursor-grabbing`,
  dragged: 'opacity-50',
  drop: 'pointer-events-none absolute inset-y-0 w-0.5 bg-accent',
  before: '-left-1.25',
  after: '-right-1.25',
  // On a phone each panel wears its own picker (TJ 2026-10-30): `bar` stands
  // it at the panel's top left, 8px under the top (`PHONE_PICKER_INSET_PX`)
  // and 12px in, the results bar's own inset, over the plot and under the
  // card, with the + 8px after the first. A drag between panels marks the
  // picker it will land on with the accent ring (`target`), there being no
  // gap between pickers to stand a bar in.
  bar: 'absolute left-3 right-3 top-2 z-[2] flex items-center gap-2',
  target: 'ring-2 ring-accent',
} as const

/**
 * A desk panel's title (#846; TJ 2026-11-03, from the mockup lab): with two
 * or more panels drawn, each names its metric at its plot band's top left,
 * so a reader need not match the picker row to the panels by position. The
 * words are the picker's own option label. A chip rather than bare type, so a
 * line running under the letters never crosses them: the popup's `band`
 * fill, the strong ink (`ink`) and the micro step, quiet in size because the
 * pickers above are the controls and this only names. It wore the label ink
 * (`ink-soft`, the chart's axis colour) until TJ's review of #847 on
 * 2026-11-03 picked the lab's strong ink instead. `leading-none` and
 * `py-0.5` stand it 15px tall, the room the Now and
 * extreme labels move down by in a titled panel (`TITLE_HEIGHT_PX`,
 * `utils/chart/panelTitle.ts`). Its ink on the fill is pinned in both themes
 * in `styles.test.ts`. z 2, over the plot and under the hover card (z 3).
 *
 * Every title but the first is the panel's handle (`grab`, with `touch-none`
 * for the grip's reason). A drag lifts a picture of the panel (`ghost`, the
 * hover card's surface on the popover layer, translucent, drawn at half size
 * from its top left, and `pointer-events-none` so the drag's hit test finds
 * the panels under it), and the accent bar the picker row's drag wears
 * (`drop`, sized by the drag) stands where it lands. The first title is a
 * label only, because the first slot is the ranking's (record 0255).
 * Under the pointer a handle's words take the accent ink, as every control's
 * label does (`ACCENT.hoverText`, record 0251), so the cursor is not the only
 * cue that a title moves its panel (TJ 2026-11-03); the first title, being a
 * label, keeps the label ink.
 */
export const CHART_PANEL_TITLE = {
  chip: `${MICRO_SIZE} text-ink bg-band ${RADIUS.control} absolute z-[2] whitespace-nowrap px-1.5 py-0.5 leading-none select-none`,
  grab: `cursor-grab touch-none active:cursor-grabbing ${ACCENT.hoverText}`,
  ghost: `${CHART_CARD.card} pointer-events-none fixed left-0 top-0 ${LAYER.popover} flex flex-col origin-top-left opacity-85`,
  drop: 'pointer-events-none absolute z-[2] bg-accent',
} as const

/**
 * The Panel layout button's shape and its menu (#499; TJ 2026-10-30): the
 * button is `MENU_TRIGGER.square` wearing a 16 by 12 miniature of the
 * current layout (`thumb`, twelve tracks so every row's blocks share its
 * width), and the menu is one row of 34 by 26 squares, each a layout, the
 * current one in the accent edge (`current`). The blocks are the icon ink at
 * 60 percent, so the shape reads as a glyph rather than as panels.
 */
export const CHART_LAYOUT = {
  thumb: 'grid h-3 w-4 grid-cols-12 gap-px',
  cell: 'rounded-[1px] bg-current opacity-60',
  menu: 'flex gap-1.5 p-2',
  // The edge and ink are one or the other, never both, because two colour
  // utilities resolve by stylesheet order rather than by the class list.
  option: `${RECESSED_FILL} ${RADIUS.control} ${FOCUS_RING} flex h-6.5 w-8.5 items-center justify-center`,
  idle: `${RECESSED_EDGE} ${ICON_ACTION}`,
  current: 'border border-accent-ink text-accent-ink',
} as const

/**
 * The gutters of the chart's grid of three or four panels (#499; TJ's review,
 * 2026-10-29): the gutters themselves are the handles. `col` is the vertical
 * gutter, which drags the column split (`cursor-col-resize`); `row` the
 * horizontal one, which drags the row split (`cursor-row-resize`); `cross`
 * the 16px square where they meet, which drags both (`cursor-move`) and draws
 * nothing of its own. Each gutter is the grid's 8px gap, holding a 1px line
 * in the `edge` token at rest and in the accent on hover and while dragged
 * (`active`), the way `ResizeGrip` lights under the pointer. The line is the
 * handle's whole visual, so it owes a UI boundary's 3:1 on the panel, which
 * `rule` missed (about 1.4:1 dark, 1.5:1 light); `edge` clears it, pinned in
 * `styles.test.ts`.
 */
export const CHART_GUTTER = {
  col: 'group absolute z-[2] w-2 cursor-col-resize touch-none',
  row: 'group absolute z-[2] h-2 cursor-row-resize touch-none',
  // z 2 like the bars, and after them in the DOM, so a crossing stands over
  // its bars and under the hover card (z 3), which it used to tie and win.
  cross: 'group absolute z-[2] flex size-4 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center justify-center',
  colLine: 'absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-colors',
  rowLine: 'absolute inset-x-0 top-1/2 h-px -translate-y-1/2 transition-colors',
  // The line's colour, one or the other and never both, because two colour
  // utilities resolve by stylesheet order rather than by the class list.
  idle: 'bg-edge group-hover:bg-accent',
  active: 'bg-accent',
  /**
   * The grip at a bar's middle and the dot at a crossing (TJ 2026-10-30,
   * option B of three mockups): visible at rest, so a new reader sees a bar
   * can move, and flat on the panel's own fill with an `edge` rim, where the
   * sheet's grip above is a raised band, so these read one level down. The
   * grip is three dots run along its bar; the dots and the crossing's fill
   * take the accent with the line, and the rim stays `edge`, because no edge
   * lights under the pointer (record 0251; TJ 2026-10-30, when #823 and #828
   * were released together). `knobRow` and `knobCol` size it either way.
   */
  knob: `absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-0.5 border border-edge bg-panel ${RADIUS.control}`,
  knobRow: 'h-2 w-5.5',
  knobCol: 'h-5.5 w-2 flex-col',
  knobDot: `size-0.5 ${RADIUS.pill}`,
  crossDot: `size-2.5 border border-edge ${RADIUS.pill}`,
  // The crossing's fill, one or the other for the same reason as the line's.
  crossIdle: 'bg-panel group-hover:bg-accent',
  crossActive: 'bg-accent',
} as const

