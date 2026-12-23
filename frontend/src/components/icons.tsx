import { type ReactNode, useId } from 'react'
import { CHEVRON, DANGER_BADGE, EXTERNAL_LINK, GRIP, INFO, WARNING_BADGE } from '../iconPaths'
import { ICON } from '../styles'
import type { DangerLevel } from '../utils/avalanche'
import { type AgeBandHours, STARBURST_INNER, starburst } from '../utils/fireActivity'

/**
 * Every glyph the app draws (#386).
 *
 * Before this module the nineteen `<svg>` elements under `src/` each answered
 * the same three questions for themselves, and they had stopped agreeing: the
 * close cross existed six times at three sizes and two stroke weights, two of
 * the six were readable by a screen reader that should have skipped them, and
 * the select arrow's path was typed out three times. An icon is a style
 * decision, so the size comes from the `ICON` ramp in `styles.ts` and the call
 * site never spells one.
 *
 * Two rules hold across the file:
 *
 * - **Every glyph is `aria-hidden`.** Each one stands inside a control that
 *   already carries its own `aria-label`, so an icon that reaches the
 *   accessibility tree can only announce a second time. The linter's
 *   `glyphs-hidden` check fails an `<svg` here without the attribute.
 * - **`className` carries position and colour, never size.** A call site says
 *   where the glyph sits (`ICON_ADORNMENT`, `flex-shrink-0`) and what colour it
 *   reaches for (`ICON_ACTION`); the step is this module's. The linter's
 *   `style-call-site-classes` check fails a height or width utility passed to
 *   one of these.
 *
 * Attributes below are per icon rather than shared through one base component.
 * They genuinely differ — three viewBox grids, two stroke weights, and line
 * caps that are round on the crosses and square on the map's menu bars — and a
 * base that took defaults would have quietly restyled six glyphs to unify the
 * one that repeats.
 */
interface IconProps {
  /** Position and colour only. The size is the `ICON` ramp's. */
  className?: string
}

const join = (size: string, className?: string): string =>
  className ? `${size} ${className}` : size

/**
 * The close cross, at the step its button's role names (record 0369): 16px
 * in a framed button (`ICON_FRAMED.glyph`), 12 as a dismiss
 * (`ICON_DISMISS.glyph`), and 16 on the table row's hover ×.
 *
 * Two lines rather than the `×` character. That glyph is centred on the font's
 * own maths and not on the button's, so it sits visibly high in a round target
 * however the line-height is nudged, and it moves again with any font change.
 * Two lines in a square viewBox are centred by construction.
 */
export function IconClose({
  size = 'control',
  className,
}: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </svg>
  )
}

/**
 * The collapse affordance on the results panels' header bars, and every menu
 * trigger's open or shut cue (`MENU_CHEVRON`, record 0201): a chip's, a
 * results-bar button's and a field's, where it took the filled select
 * arrow's place, so one glyph says "this opens" everywhere. A section of the
 * controls card wears it too (record 0420).
 */
export function IconChevron({
  up,
  size = 'control',
  className,
}: IconProps & { up: boolean; size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <polyline points={up ? CHEVRON.up : CHEVRON.down} />
    </svg>
  )
}

/**
 * The fold on a group of rows inside a menu (#848): it points at the heading
 * while the group is shut and down at its rows while it is open. The chevron's
 * own stroke at the chip step, pointing right rather than up, because a
 * trigger's chevron says "this opens a card" and this says "these rows are
 * folded", and the two stand in one card.
 */
export function IconFold({ open, className }: IconProps & { open: boolean }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={join(ICON.chip, className)}
      aria-hidden="true"
    >
      <polyline points={open ? CHEVRON.down : '9 6 15 12 9 18'} />
    </svg>
  )
}

/**
 * The star on a row of the Search by list menu (#848): an outline until the
 * list is starred, then filled. The fill is the state, so the two read apart
 * without their colour.
 */
export function IconStar({ filled, className }: IconProps & { filled: boolean }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      className={join(ICON.inline, className)}
      aria-hidden="true"
    >
      <polygon points="12 3 14.7 8.8 21 9.6 16.4 14 17.6 20.3 12 17.2 6.4 20.3 7.6 14 3 9.6 9.3 8.8" />
    </svg>
  )
}

/** The mark on a button that says what its row is (#848): an i in a ring, at the chevron's 16px beside one on a map card's heading. */
export function IconInfo({ size = 'inline', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox={INFO.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={INFO.strokeWidth}
      strokeLinecap={INFO.linecap}
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <circle {...INFO.ring} />
      <line {...INFO.stem} />
      <line {...INFO.dot} />
    </svg>
  )
}

/**
 * A message's kind (PR 1048, record 0377), before its words in the list and
 * on the Analyze button's count: a disc with a bang for an error, a triangle
 * with a bang for a warning, a ringed i for a note, and a dot in a halo for
 * a change, the map's pending dot. Each a shape of its own so the kinds part
 * without colour (WCAG 1.4.1); the colour is the call site's
 * (`MESSAGE_MARK`). The bangs are holes cut by the even-odd rule, so the mark
 * shows whatever it stands on through them and needs no second colour.
 */
export function IconMessageMark({
  kind,
  className,
}: IconProps & { kind: 'error' | 'warn' | 'pending' | 'info' }): ReactNode {
  return (
    <svg viewBox="0 0 16 16" className={join(ICON.inline, className)} aria-hidden="true">
      {kind === 'error' && (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1ZM7.1 4h1.8v5.4H7.1ZM8 10.5a1.05 1.05 0 1 0 0 2.1a1.05 1.05 0 1 0 0-2.1Z"
        />
      )}
      {kind === 'warn' && (
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M8 1.2 15.3 14.4H.7ZM7.15 6h1.7v4.3h-1.7ZM8 11.1a1 1 0 1 0 0 2a1 1 0 1 0 0-2Z"
        />
      )}
      {kind === 'info' && (
        <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <circle cx="8" cy="8" r="6.25" />
          <line x1="8" y1="7.3" x2="8" y2="11.2" />
          <line x1="8" y1="4.8" x2="8" y2="4.8" />
        </g>
      )}
      {kind === 'pending' && (
        <g fill="currentColor">
          <circle cx="8" cy="8" r="6" opacity="0.25" />
          <circle cx="8" cy="8" r="3.6" />
        </g>
      )}
    </svg>
  )
}

/** The map's Controls button: three bars, the standing picture for a panel. */
export function IconMenu({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  )
}

/**
 * The theme button's two glyphs (#706), each the theme on screen: a sun in
 * light and a moon in dark. Drawn on the Layers glyph's grid and stroke,
 * round-capped like the close cross a map card wears in the same corner.
 */
export function IconSun({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="2" x2="12" y2="4" />
      <line x1="12" y1="20" x2="12" y2="22" />
      <line x1="2" y1="12" x2="4" y2="12" />
      <line x1="20" y1="12" x2="22" y2="12" />
      <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
      <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
      <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
      <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
    </svg>
  )
}

/** The theme button in dark: a crescent. */
export function IconMoon({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

/**
 * The results bar's three modes. They and the bar's four buttons below are the
 * app's only glyphs drawn on a 16-unit grid at a lighter stroke, which is what lets a diagram of a table
 * carry two interior rules inside a 16px box without them closing up.
 */
export function IconTable({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="12" height="12" />
      <line x1="2" y1="6" x2="14" y2="6" />
      <line x1="2" y1="10" x2="14" y2="10" />
    </svg>
  )
}

/**
 * The forecast grid's Smooth style: one field fading across the square, the
 * way the smooth grid paints between its samples. The fade is the glyph's own
 * colour at two strengths, so it follows the control's ink in both themes.
 */
export function IconGridSmooth({ className }: IconProps): ReactNode {
  const id = useId()
  return (
    <svg viewBox="0 0 16 16" fill="none" className={join(ICON.chip, className)} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="1" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="14" height="14" rx="2" fill={`url(#${id})`} />
    </svg>
  )
}

/**
 * The forecast grid's Blocks style: four cells at three strengths, the way
 * the block grid paints one value per sample.
 */
export function IconGridBlocks({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={join(ICON.chip, className)} aria-hidden="true">
      <rect x="1" y="1" width="6.5" height="6.5" rx="1" />
      <rect x="8.5" y="1" width="6.5" height="6.5" rx="1" opacity="0.55" />
      <rect x="1" y="8.5" width="6.5" height="6.5" rx="1" opacity="0.55" />
      <rect x="8.5" y="8.5" width="6.5" height="6.5" rx="1" opacity="0.2" />
    </svg>
  )
}

/** The chart half of that switch. */
export function IconChart({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <polyline points="2,12 6,6 9,9 14,3" />
    </svg>
  )
}

/** Both of them, stacked the way the panels are. */
export function IconChartTable({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="12" height="5.5" />
      <line x1="8" y1="7.5" x2="8" y2="14" />
      <rect x="2" y="7.5" width="12" height="6.5" />
    </svg>
  )
}

/** The report in words: the Summary half of the results bar's switch (#956). */
export function IconSummary({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <path d="M2 3.5h12M2 8h12M2 12.5h7" />
    </svg>
  )
}

/**
 * The results bar's Columns button (#687): the table glyph turned on its side,
 * the columns being what it picks.
 */
export function IconColumns({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="12" height="12" />
      <line x1="6" y1="2" x2="6" y2="14" />
      <line x1="10" y1="2" x2="10" y2="14" />
    </svg>
  )
}

/** The results bar's Models button: one sheet over another, more than one forecast. */
export function IconModels({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <rect x="2" y="5" width="9" height="9" />
      <polyline points="5,5 5,2 14,2 14,11 11,11" />
    </svg>
  )
}

/** The results bar's Removed button: an arrow turning back, the way a row returns. */
export function IconRestore({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2" />
      <polyline points="4.5,1.8 4.5,5 7.7,5" />
    </svg>
  )
}

/** The results bar's Download CSV button: an arrow down onto a line. */
export function IconDownload({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      strokeWidth={1.5}
      stroke="currentColor"
      fill="none"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <line x1="8" y1="2" x2="8" y2="10" />
      <polyline points="4.5,6.5 8,10 11.5,6.5" />
      <line x1="2" y1="13.5" x2="14" y2="13.5" />
    </svg>
  )
}

/** The magnifier in the map's search field. */
export function IconSearch({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <line x1="21" y1="21" x2="16.5" y2="16.5" />
    </svg>
  )
}

/**
 * The mark on a link that leaves the app, in the results table.
 *
 * The warning it stands for is the anchor's `aria-label`, not this glyph:
 * the linter's `new-tab-anchors-named` check holds every new-tab anchor in that
 * table to a label ending "Opens in a new tab."
 *
 * A map card's title and sections draw it too. Its shape is `iconPaths.ts`'s
 * (#435).
 */
export function IconExternalLink({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox={EXTERNAL_LINK.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={EXTERNAL_LINK.strokeWidth}
      strokeLinecap={EXTERNAL_LINK.linecap}
      strokeLinejoin={EXTERNAL_LINK.linejoin}
      className={join(ICON.inline, className)}
      aria-hidden="true"
    >
      <path d={EXTERNAL_LINK.frame} />
      <polyline points={EXTERNAL_LINK.head} />
      <line
        x1={EXTERNAL_LINK.shaft.x1}
        y1={EXTERNAL_LINK.shaft.y1}
        x2={EXTERNAL_LINK.shaft.x2}
        y2={EXTERNAL_LINK.shaft.y2}
      />
    </svg>
  )
}

/** The timeline transport's one button, which is two glyphs in one box. */
export function IconPlay({ playing, className }: IconProps & { playing: boolean }): ReactNode {
  return (
    <svg
      viewBox="0 0 10 10"
      fill="currentColor"
      className={join(ICON.micro, className)}
      aria-hidden="true"
    >
      {playing ? (
        <>
          <rect x="1" y="0" width="3" height="10" />
          <rect x="6" y="0" width="3" height="10" />
        </>
      ) : (
        <path d="M1,0 L10,5 L1,10 Z" />
      )}
    </svg>
  )
}

// The kinds of destination the Destinations section adds (record 0355), on
// its chips and its three add buttons: a list, an area, a place, and the
// reader's own coordinates. Each takes a size, the chip's step on a chip and
// the control's on a button.

/** A list: rows of points, the ready-made lists and the reader's own coordinates. */
export function IconList({ size = 'control', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <line x1="9" y1="6" x2="20" y2="6" />
      <line x1="9" y1="12" x2="20" y2="12" />
      <line x1="9" y1="18" x2="20" y2="18" />
      <line x1="4.5" y1="6" x2="4.5" y2="6" />
      <line x1="4.5" y1="12" x2="4.5" y2="12" />
      <line x1="4.5" y1="18" x2="4.5" y2="18" />
    </svg>
  )
}

/** An area: a drawn shape, the outline Search by area makes. */
export function IconArea({ size = 'control', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <polygon points="5,8 13,4 20,9 17,19 7,20" />
    </svg>
  )
}

/** A place: one destination, searched by name or picked on the map. */
export function IconPin({ size = 'control', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  )
}

/** Coordinates: a crosshair, the point a latitude and a longitude name (TJ, 2026-12-11). */
export function IconCoordinates({ size = 'control', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="6.5" />
      <line x1="12" y1="2.5" x2="12" y2="7" />
      <line x1="12" y1="17" x2="12" y2="21.5" />
      <line x1="2.5" y1="12" x2="7" y2="12" />
      <line x1="17" y1="12" x2="21.5" y2="12" />
    </svg>
  )
}

/** A check: this one of the set is on (a phone's kind pills, record 0428). */
export function IconCheck({ size = 'control', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <path d="m4.5 12.5 5 5L19.5 7" />
    </svg>
  )
}

/** A plus: add one more of what stands beside it (the chart's panels, #499). */
export function IconPlus({ size = 'control', className }: IconProps & { size?: keyof typeof ICON }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className={join(ICON[size], className)}
      aria-hidden="true"
    >
      <line x1="12" y1="6" x2="12" y2="18" />
      <line x1="6" y1="12" x2="18" y2="12" />
    </svg>
  )
}

/** The grip on a map card's resize handle (`GRIP` in `iconPaths.ts`), a mark inside a corner smaller than a control. */
export function IconCardGrip({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox={GRIP.viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={GRIP.strokeWidth}
      strokeLinecap={GRIP.linecap}
      className={join(ICON.chip, className)}
      aria-hidden="true"
    >
      {GRIP.lines.map((line) => (
        <line key={line.y1} {...line} />
      ))}
    </svg>
  )
}

/** A pinned chart card's corner grip: two strokes that size the card. */
export function IconResizeCorner({ className }: IconProps): ReactNode {
  return (
    <svg viewBox="0 0 10 10" className={join('h-full w-full', className)} aria-hidden="true">
      <path d="M9 3 3 9M9 6 6 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

/** Two columns of dots: the standing picture for "drag this". */
export function IconGrip({ className }: IconProps): ReactNode {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      className={join(ICON.control, className)}
      aria-hidden="true"
    >
      <circle cx="6" cy="4" r="1.3" />
      <circle cx="10" cy="4" r="1.3" />
      <circle cx="6" cy="8" r="1.3" />
      <circle cx="10" cy="8" r="1.3" />
      <circle cx="6" cy="12" r="1.3" />
      <circle cx="10" cy="12" r="1.3" />
    </svg>
  )
}

// The fire key's starburst in the 16-unit box, a unit to a pixel of the
// 16px chip: its points at 7.58, so the 0.8 rim round them reaches the box's
// edge and no further.
const FIRE_AGE_STAR = starburst(7.58, STARBURST_INNER.chip, 8, 8)
  .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
  .join(' ')

// Each band's hour as centrelines in that box, stroked 1 unit wide: a
// geometric, condensed face of four digits, 8.5 tall and 3.4 wide with 0.8
// between them, a narrow 1 with a flag and no foot, a 2 on a round bowl, a
// closed 4 and an 8 of two stacked ellipses, the smaller on top. Drawn in the
// icon labs of 2026-10-29 and picked from sixteen variants for reading on a
// 1x screen (record 0246); paths rather than text, so the digits are part of
// the drawing and no face the browser picks can change them.
const FIRE_AGE_NUMERALS: Record<AgeBandHours, string> = {
  12: 'M5.13 6.2L6.52 4.25V12.25M8.32 5.6A1.2 1.2 0 0 1 10.72 5.45C10.72 7.55 8.92 10.1 8.32 11.75H11.22',
  24: 'M4.7 5.6A1.2 1.2 0 0 1 7.1 5.45C7.1 7.55 5.3 10.1 4.7 11.75H7.6M10.82 12.25V3.95L8.9 9.5H11.8',
  48: 'M6.62 12.25V3.95L4.7 9.5H7.6M9.07 6.01A1.03 1.76 0 1 0 11.13 6.01A1.03 1.76 0 1 0 9.07 6.01M8.9 9.76A1.2 1.99 0 1 0 11.3 9.76A1.2 1.99 0 1 0 8.9 9.76',
}

/**
 * The fire activity key's icon for one age band (#799): the starburst the
 * map draws each detection as, its body in the layer's ink with a rim in the
 * band's fill, and the hour the band ends at drawn in the same fill on the
 * body. It fills the box it stands in, since `SWATCH_STAR` sizes the chip;
 * its two colours are the band's and the layer's, from
 * `utils/fireActivity.ts`, rather than `currentColor`, because they are data.
 */
export function IconFireAge({
  hours,
  fill,
  ink,
  className,
}: IconProps & { hours: AgeBandHours; fill: string; ink: string }): ReactNode {
  return (
    <svg viewBox="0 0 16 16" className={join('h-full w-full', className)} aria-hidden="true">
      <polygon points={FIRE_AGE_STAR} fill={ink} stroke={fill} strokeWidth={0.8} strokeLinejoin="round" />
      <path d={FIRE_AGE_NUMERALS[hours]} fill="none" stroke={fill} strokeWidth={1} />
    </svg>
  )
}

/**
 * A row's avalanche danger (#1062): the level's number in the scale's colour,
 * on a square, or on a warning triangle where the level is one (the
 * maintainer, 2026-12-18, in place of a square with a triangle beside it). Both
 * stand in one box, so the names beside them line up down the column. The
 * shape says what the colour does for a reader who cannot tell the colours
 * apart (WCAG 1.4.1). Its colours are the scale's, handed in as the data they
 * are, the way `IconFireAge`'s are. A card's heading draws the same badge.
 */
export function IconDangerLevel({
  level,
  warns,
  fill,
  ink,
  edge,
  className,
}: IconProps & { level: DangerLevel; warns: boolean; fill: string; ink: string; edge: string }): ReactNode {
  const { d, y } = warns ? DANGER_BADGE.triangle : DANGER_BADGE.square
  return (
    <svg viewBox={DANGER_BADGE.viewBox} className={join('h-full w-full', className)} aria-hidden="true">
      <path d={d} fill={fill} stroke={edge} strokeLinejoin="round" />
      <text x="10" y={y} textAnchor="middle" fontSize="10" fontWeight="600" fill={ink}>
        {level}
      </text>
    </svg>
  )
}

/**
 * A wildfire's or a closure's warning, before its words in the results table
 * and on a card's heading (#1120): `IconDangerLevel`'s triangle in the same
 * box, with an exclamation mark for its number. Hidden from a screen reader
 * like every glyph here, the words beside it naming the fire or the closure.
 */
export function IconWarning({ edge, className }: IconProps & { edge: string }): ReactNode {
  const { viewBox, d, fill, ink, strokeWidth, stem, dot } = WARNING_BADGE
  return (
    <svg viewBox={viewBox} className={join('h-full w-full', className)} aria-hidden="true">
      <path d={d} fill={fill} stroke={edge} strokeLinejoin="round" />
      <g stroke={ink} strokeWidth={strokeWidth} strokeLinecap="round">
        <line {...stem} />
        <line {...dot} />
      </g>
    </svg>
  )
}
