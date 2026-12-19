// What every card on the map is measured and painted by: the colours it wears,
// the attributes and classes `map.css` and the map's modules find its parts
// by, how wide it may get, and the cap on its body. The card itself is React,
// `components/MapCard.tsx` on the one `Card` the controls card wears too
// (#1067).
//
// Every colour is a `--popup-*` value `map.css` declares once, each the app's
// own `--ui-*` token for the part it is (#740, #786), named here as
// `var(--popup-label)` and resolved where the card lands, so the card is the
// panel's surface, inks and rules in either theme and cannot drift from them.
// `styles.test.ts` fails a `--popup-*` value that is not a token and measures
// every pair in both themes. It lives in utils because the map's modules and a
// node test both read it without pulling in a component.
import { clamp } from '../numbers'

/** The card's ink: its title, a section's heading, a row's key and the grid's heads. */
export const INK_COLOR = 'var(--popup-ink)'

/**
 * The colour the facts under a title take, so they read as labels rather
 * than as the first half of the value (TJ, 2026-09-14), and the colour of a
 * value whose key is the ink: a section row's (`SectionLine`) and a grid cell's
 * (`MetricGrid`).
 *
 * **Colour rather than weight, and that is a measurement rather than a taste.**
 * The obvious answer was a lighter weight than the title's 600. It does not
 * hold up across faces: under the generic `sans-serif` Chrome on macOS
 * resolves exactly two, 400 and 500 alike and 600 and 700 alike (126.73px and
 * 133.27px, measured 2026-09-14), and under the app's stack the four weights
 * measured evenly spaced and the pairs still read alike. A face that offers
 * fewer weights on another system would lose the step outright.
 *
 * Colour has no such dependency: it renders the same wherever the card opens,
 * and it is the axis the app's own panels already use to step text back. The
 * label is the panel's own soft ink, 5.56:1 on the dark card and 8.34:1 on
 * the light one (pinned in `styles.test.ts`), so it recedes without becoming
 * hard to read.
 *
 * A key and its value step on all three axes, weight and face as well as
 * colour (`SectionLine`, `MetricGrid`), so the split holds in a face whose weights
 * come in pairs.
 */
export const LABEL_COLOR = 'var(--popup-label)'

/**
 * The firmer of the grid's two rules, the panel's frame, under its heads. It was the
 * rule between a popup's title and its body until every popup became a card
 * (#738), whose header band parts the two instead.
 */
export const RULE_COLOR = 'var(--popup-rule)'

/**
 * The amber a safety warning wears in a popup: a closure order's type under
 * its section's name (#832; the fire and closure lines of the ranked card
 * before it), a flag rather than a measurement. The `STATUS` amber the
 * table's Wildfire column wears, the same token, so the two cannot part
 * (#786, record 0215); it clears AA on the card in both themes.
 */
export const WARNING_COLOR = 'var(--popup-warn)'

/**
 * The colour of the one line that qualifies a card rather than adding to it:
 * a section's source and date, set small and italic in the label's ink,
 * stepped back from the values by its size and slant alone. It was the
 * panel's faint ink, 3.07:1 on the dark card, while the only card that wore
 * it was an overlay's; since every card ends on one (#832) it is read on the
 * ranked card too, where the browser suite's axe holds it to AA at 4.5:1,
 * and the label ink clears that on both cards in both themes.
 */
export const FINE_COLOR = 'var(--popup-fine)'

/**
 * The result card's header band: the grid's own band colour, under an edge
 * of the panel's rule and the shade the app's scroll shadows wear (TJ,
 * 2026-10-08, option H of eight). It replaced a sky-100 band, which was the
 * one light blue surface in an app of slate, and sky is the accent that says
 * a thing acts. Drawn by `CARD.head` since record 0416; these name its fill
 * and edge for the measurements in `styles.test.ts`, which pin every text on
 * it.
 */
export const HEADER_BAND_COLOR = 'var(--popup-band)'

export const HEADER_EDGE_COLOR = 'var(--popup-line)'

/**
 * The link-out glyph on the band, in the label grey at rest, as the results
 * table's matching glyph rests in a grey (#786, record 0212), and the accent
 * on hover and keyboard focus, which `map.css` swaps in by setting
 * `--popup-glyph` on the hovered anchor. The table's glyph wears the faint
 * ink, which measures 2.6:1 on the dark card's band, under the 3:1 an icon
 * owes, so the card's takes the next ink up.
 */
export const HEADER_ICON_COLOR = 'var(--popup-glyph)'

/**
 * The fill under a section's heading: the header band's, so a heading reads
 * as the card's own furniture. It is the only band below the header; the
 * grid's columns are the same fill as narrow strips.
 */
export const SECTION_BAND_COLOR = 'var(--popup-band)'

/**
 * A warning section's heading fill: the table's warning amber laid over the
 * band, 15% in dark and 30% in light (`--popup-warn-band` in `map.css`).
 * Every ink on it is pinned in `styles.test.ts`.
 */
export const WARNING_BAND_COLOR = 'var(--popup-warn-band)'

/**
 * No column is painted with it since the card took the results table's rows
 * (TJ 2026-10-30); it stays the ground the measurements below are taken on.
 *
 * The shade behind each column, the card's band: halfway from the panel to
 * its raised step in dark, and from the raised step to its hover in light,
 * where the dark theme's half step read 1.06:1 and all but vanished (TJ,
 * 2026-11-03). The label and the ink its numbers take both stay well above
 * AA's 4.5 on it. It stands 1.18:1 off the card in both themes, which is
 * enough to read as a band and no more: the heads and the alignment carry
 * the columns, and the shade only groups them. The grey a value takes reads
 * 4.71:1 on it in dark. Pinned in `styles.test.ts`.
 */
export const GRID_BAND_COLOR = 'var(--popup-band)'

/** The gutter between bands is the card's own surface, which `map.css` paints. */
export const GRID_GUTTER_COLOR = 'var(--popup-surface)'

/**
 * The hairline between the grid's lines, the panel's rule, and the firmer rule under
 * its heads, `RULE_COLOR` (TJ, 2026-10-08: "very thin minimal lines"). The
 * heads take a rule rather than an underline because every number in the grid
 * is an underlined link, and an underlined head would read as one more.
 */
export const GRID_LINE_COLOR = 'var(--popup-line)'

/**
 * The ranked number's cell, one half step past the column's band: the
 * raised step in dark and its hover in light, with no hue, so the card's
 * only colour is its links (TJ, 2026-10-08, option H, over a sky-100 cell).
 * It stands 1.2:1 off the column on the dark card and 1.06:1 on the light
 * one, so the number's bold carries most of the mark. Its number keeps the
 * ink rather than the values' grey, which reads 3.94:1 here in dark, under
 * AA's 4.5. Pinned in `styles.test.ts`.
 */
export const GRID_RANKED_COLOR = 'var(--popup-ranked)'

/**
 * Each band's inset a side: 5px, so a number as wide as `0.000` has visible
 * room inside its band, behind a 2px gutter (TJ, 2026-10-08; it was 3px,
 * which left the widest numbers touching the edges). A map too narrow for the
 * widest grid at 5px takes 1px instead (`compactGrid`): 3px until the card
 * took the app's face, whose wider labels a 360px phone could hold only by
 * giving back the 8px four bands' insets made (TJ, 2026-10-22), and 2px
 * until the row heads went to 600 (2026-11-04), whose 6.49px it could hold
 * only by giving back 8px more.
 */
export const GRID_INSET_PX = 5

export const GRID_COMPACT_INSET_PX = 1

/**
 * The gap between a family's label and the first band: 8px (TJ, 2026-10-08),
 * or 6px on a compact grid, which is the 2px that lets a two-digit window
 * total fit a 360px phone.
 */
export const GRID_LABEL_GAP_PX = 8

export const GRID_COMPACT_LABEL_GAP_PX = 6

/**
 * The widest grid, in Chrome on macOS: `Precipitation (in/hr)` beside Min,
 * Max, Avg and Total at their widest numbers (`10,600` heights, `≥30,000`
 * under Max, and a three-digit total, `123.456`, which a stormy window's
 * snowfall can reach). 359.4px at full inset. A two-digit total, which a
 * winter window's rain often reaches, is 352.2px; the first measurement used
 * `0.000` and undersized the card. The grid was measured at 344.6px on
 * 2026-10-08 in the card's own Helvetica, the app's face sets the label
 * 8.32px wider (109.03px against 100.71px at 12px, 2026-10-22), and the
 * row heads' 600 another 6.49px (115.52px, 2026-11-04).
 *
 * Compact, the same grid is 325.4px, and 318.2px with a two-digit total, which
 * is what a 360px phone's 320px of body holds. A change to the grid's
 * columns, insets or type re-measures these. `e2e/popupFit.spec.ts` holds the
 * built card to them with the label at its widest.
 *
 * The numbers were measured in the monospace they wore until record 0360, at
 * 7.225px a character. In the app's face with tabular figures each is a
 * little narrower (`10,600` is 42.13px against 43.35px, `123.456` 49.91px
 * against 50.57px, computed from the font file's advances 2026-12-08), so
 * these stand as ceilings.
 */
export const WIDEST_GRID_PX = 360

/** The result card's body padding a side, `CARD.side`'s 16px (record 0416). */
export const RESULT_CARD_PAD_PX = 16

/** The same on a map under 412px, where the grid takes its compact insets (`CARD.narrow`). */
export const RESULT_CARD_NARROW_PAD_PX = 10

/**
 * Whether a result card on a map this wide takes the compact insets: when its
 * body is narrower than the widest grid at full inset. That is every map under
 * 400px, a 360px phone among them, where a wide grid would otherwise scroll
 * sideways (TJ, 2026-10-08). The card's own width does not change.
 */
export function compactGrid(canvasWidthPx: number): boolean {
  return parseFloat(resultPopupWidth(canvasWidthPx)) - 2 * RESULT_CARD_PAD_PX < WIDEST_GRID_PX
}

/**
 * The attribute every pending bar wears, so a reader of the card, a browser
 * test waiting for the values to land, finds a bar whatever its width.
 */
export const PENDING_ATTR = 'data-pending'

/**
 * The attribute the map finds a section's fold button by, with the section's
 * key in its value, so the handler reads which section was pressed off the
 * element (#832).
 */
export const CARD_FOLD_ATTR = 'data-card-fold'

/**
 * The attribute on a section's body, with the section's key in its value, so
 * a fold can slide it (`map/sectionSlide.ts`, record 0420).
 */
export const SECTION_BODY_ATTR = 'data-section-body'

/** The attribute on a section's heading, whose quiet ink `map.css` brightens while the fold is hovered. */
export const SECTION_HEAD_ATTR = 'data-section-head'

/**
 * The attribute the map finds a card's resize handle by (`map/destinationCards.ts`),
 * which drags the card's width and its body's height (TJ, 2026-11-03).
 */
export const CARD_RESIZE_ATTR = 'data-card-resize'

/**
 * The attributes a grid head carries for `map/resultsLayer.ts`: its aggregate,
 * which a carried head moves the table's columns by, and its right edge, which
 * sizes the column (TJ 2026-10-30), as a results column's head does. The
 * window total is not carried: it is the last column, filled for two families.
 */
export const GRID_AGG_ATTR = 'data-agg'

export const GRID_EDGE_ATTR = 'data-agg-edge'

/**
 * The class a too-tall marker popup's body wears while it scrolls, and the
 * attribute that finds that body. `map.css` draws the scrollbar it keeps
 * visible; `openCard` in `map/mapPopups.ts` sets the height (`capPopupBody`).
 */
const POPUP_SCROLL_CLASS = 'popup-scroll'

/**
 * The class every card wears, which `map.css` frames (`MapCard`). Put on by
 * `openCard` in `map/mapPopups.ts` rather than by each caller, so no card can
 * open without it.
 */
export const POPUP_CARD_CLASS = 'popup-card'

export const POPUP_BODY_ATTR = 'data-popup-body'

/**
 * The attribute a coloured grid cell wears, which `map.css` reads to give it
 * the theme's ink out of the two the cell carries (`--tint-dark` and
 * `--tint-light`), so the markup names no theme.
 */
export const POPUP_TINT_ATTR = 'data-tint'

/**
 * Cap a popup's body so the whole card stands in the free map area, and let
 * the body scroll inside it. The title and the band under it stay put, so a
 * reader always sees which destination the numbers belong to.
 */
export function capPopupBody(body: HTMLElement, maxHeightPx: number): void {
  body.classList.add(POPUP_SCROLL_CLASS)
  body.style.maxHeight = `${Math.floor(maxHeightPx)}px`
}

/**
 * Stand a popup's body at the height a reader dragged it to (TJ,
 * 2026-11-04): as tall as that whatever it holds, scrolling what is taller
 * and leaving the card's surface under its last section where it holds
 * less, so a drag can make a short card taller as well as a long one
 * shorter. A cap alone (`capPopupBody`) can only take height away.
 */
export function fixPopupBody(body: HTMLElement, heightPx: number): void {
  capPopupBody(body, heightPx)
  body.style.minHeight = `${Math.floor(heightPx)}px`
}

/** Take a body's cap or its fixed height off, so it measures at its own height again for a fresh fit (`refit` in `map/mapPopups.ts`). */
export function uncapPopupBody(body: HTMLElement): void {
  body.classList.remove(POPUP_SCROLL_CLASS)
  body.style.maxHeight = ''
  body.style.minHeight = ''
}

/**
 * The height a body's sections take of their own, read under whatever cap or
 * fixed height it stands at and put back before anything paints: a drag's
 * least is that height where it is under the floor (`dragBodyRange` in
 * `popupFit.ts`), and a body standing at a reader's height measures that
 * height rather than what it holds.
 */
export function bodyContentHeight(body: HTMLElement): number {
  const { maxHeight, minHeight } = body.style
  // Optional: a test's stub body has a bare class list and a style of no keys.
  const scrolls = body.classList.contains?.(POPUP_SCROLL_CLASS) ?? false
  uncapPopupBody(body)
  const height = body.offsetHeight
  if (scrolls) body.classList.add(POPUP_SCROLL_CLASS)
  body.style.maxHeight = maxHeight ?? ''
  body.style.minHeight = minHeight ?? ''
  return height
}

/**
 * How wide a popup may get.
 *
 * Width is still set by the coordinate row — the longest line either popup can
 * hold and the one that must not wrap — but the data sets at 12px now rather
 * than 13, which buys back most of the room it was costing: "Coordinates: "
 * runs about 80px and a five-decimal pair about 144px in the monospace face
 * the values wore until record 0360 (narrower in Inter),
 * so the text needs ~224px inside the card's padding and the lane kept clear
 * for the close button.
 *
 * It is a ceiling rather than a size, because on a phone the map is the
 * constraint and not the content: a 300px card on a 320px map is the whole
 * map. So a popup measures itself against the canvas it opens on and takes
 * whichever is smaller.
 *
 * Height is bounded only where it must be: a card that cannot stand whole in
 * the free map area caps its body and scrolls it (`capPopupBody`, TJ,
 * 2026-10-08). That reversed the rule that height was never bounded, which
 * held that a tall card was easier to live with than one scrolled inside a
 * map that itself scrolls; on a phone the tall card covered the controls.
 */
export const POPUP_MAX_WIDTH_PX = 292

/**
 * How wide a ranked destination's popup may get: 393px, or the map less 10px
 * a side where the map is narrower (TJ, 2026-10-08; 366px until the card took
 * the app's wider face, 2026-10-22, 374px until its grid's row heads went
 * to 600, and 381px until the card's body took the controls card's 16px
 * sides for its 10px, record 0416, 2026-12-11). The 7px before that are the
 * bold heads' cost: `Precipitation (in/hr)` measured 115.52px at 600 against
 * 109.03px at 400 (Chrome on macOS, 2026-11-04).
 *
 * Its grid is wider than any other popup's, `WIDEST_GRID_PX`, and the body
 * has the card less 16px a side. On a 360px phone the card is 340px, 94% of
 * the map, which reverses the four-fifths share `popupWidth` keeps for the
 * other popups; TJ accepted the cost for one grid over two. There the bands
 * take their compact insets (`compactGrid`) and a two-digit total fits; only
 * a three-digit one, or a map narrower still, scrolls sideways, which TJ
 * accepted for narrow phones. A desktop card shrinks to its grid, so the cap
 * is reached only by a card with the widest numbers.
 *
 * It is every card's ceiling, not its width (TJ, 2026-11-04): a spot, label
 * or pending card shrinks to its widest line, its title row, facts or a
 * section's heading, and only a heading longer than the cap is cut with its
 * ellipsis (`MapCard`).
 */
export const RESULT_POPUP_MAX_WIDTH_PX = 393

/**
 * The narrowest any card on the map is, whatever the map's width (#832, TJ
 * 2026-11-03): the facts line's coordinates still stand on one line at it,
 * and the title row keeps its button and the start of the name. A reader's
 * drag stops at the card's own opening width instead (`cardWidthRange`),
 * which is this only for a card whose lines ask for less.
 */
export const POPUP_MIN_WIDTH_PX = 180

/** What a ranked card leaves of a narrow map's width: 10px a side, so its edges never meet the map's. */
const MAP_SIDES_PX = 20

export function resultPopupWidth(canvasWidthPx: number): string {
  return clamp(canvasWidthPx - MAP_SIDES_PX, POPUP_MIN_WIDTH_PX, RESULT_POPUP_MAX_WIDTH_PX) + 'px'
}

/**
 * How wide a reader may drag a card (TJ, 2026-11-03): from `openedPx`, the
 * width the card opened at, to the map less the 10px a side a ranked card
 * leaves on a narrow map, which is wider than any card's own rule, since the
 * reader asked for the room. The opening width is what the card's own lines
 * ask for, its title, its coordinates and its sections' headings, so a drag
 * under it only cut them (TJ, 2026-11-04). `POPUP_MIN_WIDTH_PX` is the least
 * for a card measured at nothing, which the card's root already keeps.
 */
export function cardWidthRange(canvasWidthPx: number, openedPx: number): { min: number; max: number } {
  const min = Math.max(POPUP_MIN_WIDTH_PX, Math.round(openedPx))
  return { min, max: Math.max(min, canvasWidthPx - MAP_SIDES_PX) }
}

/**
 * A share of the canvas rather than a fixed inset, which is the difference
 * between a card that fits and one that merely does not overflow: subtracting
 * a margin from a 320px phone map still left the 280px ceiling winning, so the
 * popup was 88% of the map and the complaint stood. Four fifths leaves a real
 * band of map either side at every width, and on anything desktop-sized the
 * ceiling takes over long before the fraction matters.
 */
export function popupWidth(canvasWidthPx: number): string {
  const share = Math.round(canvasWidthPx * 0.8)
  return clamp(share, POPUP_MIN_WIDTH_PX, POPUP_MAX_WIDTH_PX) + 'px'
}
