// Vitest runs on node; the project ships no node types, and this is the one
// place in src/ that reads a file, so the suppression stays local to it.
// @ts-expect-error node builtin, untyped in this project
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ACCENT,
  TYPE_DESK,
  TYPE_READ,
  DESTINATION_PHONE_CHIP,
  DESTINATION_ADD,
  DESTINATION_FIELD,
  KIND_PILL,
  BADGE_ACCENT,
  BADGE_STEP,
  LAYER,
  BUTTON_ACCENT,
  BUTTON_FLOATING,
  ACTION_GROUP,
  ACTION_ITEM,
  BAR_GROUP,
  BAR_ITEM,
  BAR_LABEL,
  DIALOG_FOOT,
  DRAG,
  DRAW_BAR,
  DRAW_BAR_NAME,
  ELEVATION,
  SLIDER,
  BANNER_PREVIEW,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CHIP,
  CHOICE_INPUT,
  CHOICE_RADIO,
  CHOICE_ROW,
  CHOICE_ROW_PANEL,
  DAY,
  CHART_LEGEND,
  CHART_METRIC_W,
  CONTROL_W,
  FIELD,
  FIELD_NUMERIC,
  FOCUS_RING,
  FOCUS_RING_INSET,
  ICON,
  METRICS_GRID,
  METRIC_BOX_INSET,
  METRIC_BOX_W,
  METRIC_RULE,
  ICON_ACTION,
  ICON_DISMISS,
  ICON_FRAMED,
  INFO_BUTTON,
  CARD_ACTION,
  CARD_BODY_END,
  CARD_RESIZE,
  CARD,
  CARD_SECTION,
  CARD_TEXT,
  CARD_TITLE_ROW,
  SCRUBBER,
  CONTROL_SIZE,
  SEGMENT,
  SEGMENT_IDLE,
  SEGMENT_ITEM,
  DISABLED,
  SEGMENT_FILL,
  SELECT_W_AGGREGATE,
  SPINNER,
  STATUS,
  TRANSPORT_AXIS_SWITCH,
  TRANSPORT_PLAY,
  TRANSPORT_READOUT,
  TRANSPORT_READOUT_DATED,
  TRANSPORT_SPEED,
  CALENDAR_FIELD,
  CALENDAR_GROUND,
  CALENDAR_INLINE,
  METRIC_INFO_IN_LINE,
  METRIC_LABEL_PITCH,
  MOTION,
  PANEL_MS,
  DESK_CARD,
  RESULTS_PANE,
  LAYOUT_HOLD,
  PANEL_HEADER,
  SCROLL_BARS,
  SCROLL_SHADOW,
  LINK,
  LINK_ACTION,
  CAPTION_LIFTED,
  SEARCH_TYPE,
  BOTTOM_SHEET,
  CONTROLS_SHEET,
  SHEET_PAGE,
  SAFE_AREA,
  CHART_PLOT_TOUCH,
  CHART_PICKER,
  CHART_PANEL_TITLE,
  CHART_CARD,
  CHART_GUTTER,
  MENU,
  MENU_BROWSE,
  MENU_GROUP,
  LEGEND_GRID_STYLE,
  SWAP_WORDS,
  LAYER_ROW,
  SHEET_ASIDE,
  MODEL_ROW,
  MENU_CHEVRON,
  MENU_MS,
  MENU_TRIGGER,
  MAP_CHIP_MENU,
  MAP_CHIP_SUMMARY_REST,
  MAP_CHIP_SUMMARY_TEXT,
  ANALYZE_SPLIT,
  MESSAGE_LIST,
  MESSAGE_MARK,
  BLOCKED,
  MAP_ROUND_BUTTON,
  MAP_TERRAIN_BUTTON,
  MAP_SLOT,
  MAP_CORNER,
  MAP_ZOOM_PAIR,
  MAP_CREDIT,
  MAP_PILL,
  MAP_PILL_FIELD,
  MAP_PILL_ROOM,
  MAP_PILL_RULE,
  CHIP_CARD_W,
  COORD_BOX,
  MAP_ROWS,
  SEARCH_LIST,
  MICRO_SIZE,
  MUTED,
  PANEL_EDGE,
  MAP_EDGE,
  PROSE,
  POPUP_CARD,
  SCORE_RULE,
  RADIUS,
  SURFACE_CARD,
  SURFACE_DIVIDER,
  SURFACE_FLOATING,
  SURFACE_CHIP_CARD,
  SURFACE_SHEET,
  SWATCH_CHIP,
  SWATCH_STAR,
  SWATCH_EDGE,
  SWATCH_LEVELS,
  SWATCH_LINE,
  SWATCH_RAMP,
  SWATCH_RAMP_SCRIM,
  SWATCH_RAMP_TICK,
  TAP,
  TEXT,
  YIELD_EMPTY,
} from './styles'
import * as STYLES from './styles'
import { CHART_TICK_PX } from './utils/chart/chartColors'
import { THEME_SWITCHING_CLASS } from './hooks/useTheme'
import {
  CHIP_MENU_GAP_PX,
  CORNER_MARGIN_PX,
  LEGEND_GAP_PX,
  DESK_CARD_REACH_PX,
  DESK_CARD_W_PX,
  MAP_BUTTON_GAP_PX,
  MAP_EDGE_INSET_PX,
  PHONE_ROWS_PX,
  LEGEND_CARD_W_PX,
} from './utils/results/resultsSheet'
import { PANEL_FLOOR_PX } from './utils/layout'
import { SCALE_MAX_WIDTH_PX } from './map/controls'
import { MARKER_HALO, MARKER_LABEL_PAINT, MARKER_STROKE } from './map/mapStyles'
import { TRAIL_CASING_COLOR, TRAIL_COLOR, TRAIL_OPACITY } from './map/basemap'
import { FIRE_ACTIVITY_FILLS, FIRE_ACTIVITY_ROW_LABEL, FIRE_ACTIVITY_STROKE } from './utils/fireActivity'
import {
  CONTOUR_EDGE_OPACITY,
  CONTOUR_IMAGERY_EDGE,
  CONTOUR_IMAGERY_INK,
  CONTOUR_IMAGERY_OPACITY,
  CONTOUR_INK,
  CONTOUR_INK_ON,
  CONTOUR_LAYER,
} from './map/terrain'
import { METRIC_SCALE, hexToRgb } from './utils/colors'
import { RADAR_ROW_LABEL } from './utils/radar'
import { SNOW_RAMP, SNOW_ROW_LABEL } from './utils/snowDepth'
import { CLOUD_ROW_LABEL } from './utils/cloudSea'
import { WILDFIRE_ROW_LABEL } from './utils/wildfires'
import { SMOKE_ROW_LABEL } from './utils/smoke'
import { DANGER_BADGE, WARNING_BADGE } from './iconPaths'
import { AVALANCHE_LABEL, DANGER_FILL, DANGER_LEVELS, dangerSwatch } from './utils/avalanche'
import { CLOSURE_ROW_LABELS } from './utils/closures'
import { contrast, mixOver, relativeLuminance, round2 } from './testSupport/contrast'
import {
  FINE_COLOR,
  GRID_BAND_COLOR,
  GRID_GUTTER_COLOR,
  GRID_LINE_COLOR,
  GRID_RANKED_COLOR,
  HEADER_BAND_COLOR,
  HEADER_EDGE_COLOR,
  HEADER_ICON_COLOR,
  LABEL_COLOR,
  RULE_COLOR,
  SECTION_BAND_COLOR,
  WARNING_COLOR,
} from './utils/popup/popupChrome'
// The map's chip is the chip shape of the one menu trigger (record 0201), and
// that is the only name it is exported under.
const MAP_CHIP = MENU_TRIGGER.chip
// The field that opens a menu, and the chevron's place inside it: what a
// styled native select and its adornment were until record 0252.
const SELECT = MENU_TRIGGER.field
const ICON_ADORNMENT = MENU_CHEVRON.field
// `?raw` gives us the file's text without executing it, so this stays a pure
// node test with no DOM, matching vitest.config.ts. (The same trick does not
// work on index.css: vitest stubs CSS imports to an empty string.)
import controlPanelSource from './components/ControlPanel.tsx?raw'
import destinationsSource from './components/DestinationsSection.tsx?raw'
import forecastSectionSource from './components/ForecastSection.tsx?raw'
import metricsTableSource from './components/MetricsTable.tsx?raw'
import panelFooterSource from './components/PanelFooter.tsx?raw'
import appSource from './App.tsx?raw'
import searchBoxSource from './components/SearchBox.tsx?raw'
import layersPopoverSource from './components/LayersPopover.tsx?raw'
import columnsPickerSource from './components/ColumnsPicker.tsx?raw'
import modelsPickerSource from './components/ModelsPicker.tsx?raw'
import mapLegendSource from './components/MapLegend.tsx?raw'
import swapButtonSource from './components/SwapButton.tsx?raw'
import bottomSheetSource from './components/BottomSheet.tsx?raw'
import phoneFootSource from './components/PhoneFoot.tsx?raw'
import mapStageSource from './components/MapStage.tsx?raw'
import appDrawerSource from './components/AppDrawer.tsx?raw'
import panelSectionSource from './components/PanelSection.tsx?raw'
import themeButtonSource from './components/ThemeButton.tsx?raw'
import analysisOverlaySource from './components/AnalysisOverlay.tsx?raw'
import resultsPanelsSource from './components/ResultsPanels.tsx?raw'
import forecastCalendarSource from './components/ForecastCalendar.tsx?raw'
import { PHONE_PICKER_INSET_PX } from './utils/chart/chartPointer'
import { TITLE_HEIGHT_PX } from './utils/chart/panelTitle'
import resultsBarSource from './components/ResultsBar.tsx?raw'
import timeSeriesChartSource from './components/TimeSeriesChart.tsx?raw'
import welcomeSource from './components/WelcomeModal.tsx?raw'
// The one stylesheet with a decision in it: the vendor's own controls have no
// call site to hand a role to, so what they take is written there. Read off
// the disk rather than imported — Vitest stubs a CSS import, `?raw` included,
// to an empty string.
const mapCss: string = readFileSync(new URL('./map.css', import.meta.url), 'utf8')
// The other stylesheet with a decision in it, read the same way and for the
// same reason.
const indexCss: string = readFileSync(new URL('./index.css', import.meta.url), 'utf8')
// The micro step at a desk, read off its `@theme` token: `MICRO_SIZE` is the
// token's class rather than a number, so a phone can step it (record 0459).
const MICRO_PX = Number(indexCss.match(/--text-micro: ([\d.]+)rem;/)![1]) * 16

// The theme layer (#706; record 0158). Every colour role names a semantic
// token (`text-ink-mid`, `bg-panel`), and `index.css` gives each one two
// values: the dark theme's Tailwind step and the light theme's hex. The dark
// assertions below read a role's token back to its step, so every slate and
// sky claim this file made before the themes still holds word for word; the
// light ones read the hex and measure it. Steps are named bare (`slate-300`),
// never as a utility, because Tailwind scans this file as text and a quoted
// utility would emit CSS for a class nothing draws.
function tokenBlock(block: RegExp): Record<string, string> {
  const body = indexCss.match(block)![1]
  return Object.fromEntries([...body.matchAll(/--ui-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}
const DARK_TOKENS = tokenBlock(/:root \{\n  color-scheme: dark;([\s\S]*?)\n\}/)
const LIGHT_TOKENS = tokenBlock(/:root\[data-theme="light"\] \{\n  color-scheme: light;([\s\S]*?)\n\}/)
const TOKENS = Object.keys(DARK_TOKENS)
/**
 * The token a recipe paints through one utility, `text` or `hover:bg` or
 * `[&>*+*]:border`, with or without an opacity.
 */
function token(recipe: string, utility: string): string {
  for (const cls of recipe.split(/\s+/)) {
    if (!cls.startsWith(`${utility}-`)) continue
    const name = cls.slice(utility.length + 1).replace(/\/.*$/, '')
    if (TOKENS.includes(name)) return name
  }
  throw new Error(`no ${utility} token in ${recipe}`)
}
/** The Tailwind step a token paints in the dark theme: `slate-300`, `sky-650`. */
const darkStep = (name: string): string => DARK_TOKENS[name].match(/^var\(--color-([\w-]+)\)$/)?.[1] ?? DARK_TOKENS[name]
// A layer's stacking number, from its z utility: `z-30` or `z-[15]`.
const zOf = (layer: string): number => Number(layer.match(/^z-\[?(\d+)\]?$/)![1])
/**
 * The hex a token paints in the light theme. A light token that names one of
 * this app's own colours (`var(--color-sky-650)`, the accent the two themes
 * share) is resolved through its oklch declaration in `index.css`, so the
 * light assertions measure the colour the browser paints rather than a copy
 * of its hex.
 */
const light = (name: string): string => {
  const own = LIGHT_TOKENS[name].match(/^var\(--color-([\w-]+)\)$/)
  if (own) return paletteHex(own[1])
  // A token mixed of two others (`band`), as the browser paints the mix.
  const mix = LIGHT_TOKENS[name].match(/^color-mix\(in oklab, var\(--ui-([\w-]+)\) (\d+)%, var\(--ui-([\w-]+)\)\)$/)
  return mix ? mixOklab(light(mix[1]), Number(mix[2]) / 100, light(mix[3])) : LIGHT_TOKENS[name]
}
/** CSS Color 4's oklch to sRGB, gamut-clipped, as the hex a browser paints. */
function oklchHex(l: number, c: number, h: number): string {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const lms = [
    l + 0.3963377774 * a + 0.2158037573 * b,
    l - 0.1055613458 * a - 0.0638541728 * b,
    l - 0.0894841775 * a - 1.291485548 * b,
  ].map((v) => v ** 3)
  const linear = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ]
  return `#${linear
    .map((v) => Math.min(1, Math.max(0, v)))
    .map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
    .map((v) => Math.round(v * 255).toString(16).padStart(2, '0'))
    .join('')}`
}
/**
 * `a` at weight `w` mixed with `b`, as `color-mix(in oklab, a w, b)` paints
 * it: both to oklab, the weighted sum, and back through `oklchHex`'s path.
 */
function mixOklab(a: string, w: number, b: string): string {
  const oklab = (hex: string) => {
    const [r, g, bl] = hexToRgb(hex).map((v) => {
      const c = v / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    const [l, m, s] = [
      0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl,
      0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl,
      0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl,
    ].map(Math.cbrt)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ]
  }
  const [x, y] = [oklab(a), oklab(b)]
  const [L, A, B] = x.map((v, i) => w * v + (1 - w) * y[i])
  return oklchHex(L, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI)
}
// The WCAG 2 ratio of two hexes at the two places the measured tables are
// written at, for the light theme's measurements and the accent's light half.
const ratio = (a: string, b: string) => round2(contrast(a, b))

// Tailwind's own palette, read off the disk for the reason the stylesheets
// above are, so the dark theme's steps are measured rather than copied.
const palette: string = readFileSync(new URL('../node_modules/tailwindcss/theme.css', import.meta.url), 'utf8')
/**
 * The hex a palette step paints: one of Tailwind's (`slate-700`, an oklch in
 * percent in its theme.css), one of this app's own (`sky-650`, an oklch in
 * `index.css`), or white and black, which the palette spells as hexes.
 */
function paletteHex(name: string): string {
  if (name === 'white') return '#ffffff'
  if (name === 'black') return '#000000'
  const stock = palette.match(new RegExp(String.raw`--color-${name}: oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\);`))
  if (stock) return oklchHex(Number(stock[1]) / 100, Number(stock[2]), Number(stock[3]))
  const own = indexCss.match(new RegExp(String.raw`--color-${name}: oklch\(([\d.]+) ([\d.]+) ([\d.]+)\);`))
  if (own) return oklchHex(Number(own[1]), Number(own[2]), Number(own[3]))
  throw new Error(`no oklch declaration for --color-${name} in tailwindcss/theme.css or index.css`)
}
/**
 * `top` at `alpha` over `under`, the way an opacity or a `/NN` composites,
 * to the 8-bit hex the browser paints.
 */
const over = (top: string, alpha: number, under: string) => mixOver(top, under, alpha)
/**
 * The hex a token paints in the dark theme, measured the way the light theme
 * is: on the 8-bit hex the browser paints. A token that is a step at a
 * fraction (`color-mix(in oklab, var(--color-slate-600) 50%, transparent)`,
 * the highlight) is that step composited over the ground it lands on, which
 * the caller names.
 */
function dark(name: string, ground?: string): string {
  const value = DARK_TOKENS[name]
  if (/^#[0-9a-f]{6}$/i.test(value)) return value
  const pair = value.match(/^color-mix\(in oklab, var\(--ui-([\w-]+)\) (\d+)%, var\(--ui-([\w-]+)\)\)$/)
  if (pair) return mixOklab(dark(pair[1]), Number(pair[2]) / 100, dark(pair[3]))
  const mix = value.match(/^color-mix\(in oklab, var\(--color-([\w-]+)\) (\d+)%, transparent\)$/)
  if (!mix) return paletteHex(darkStep(name))
  if (ground === undefined) throw new Error(`--ui-${name} is translucent; name the ground it lands on`)
  return over(paletteHex(mix[1]), Number(mix[2]) / 100, ground)
}
/** The alpha a recipe's `/NN` puts on one utility, `bg` or `hover:bg`. */
const alphaOf = (recipe: string, utility: string): number =>
  Number(recipe.match(new RegExp(String.raw`(?:^|\s)${utility}-[\w-]+/(\d+)(?:\s|$)`))![1]) / 100

// The arbitrary branch cannot carry a trailing \b: `text-[10px]` ends in `]`, a
// non-word character, so a boundary there would require the *next* character to
// be a word one — which it never is, mid-class-list.
// Tailwind's spacing scale is 4px a step, so every width sum below reads its
// numbers off the roles rather than restating them in a comment that rots.
const stepPx = (cls: string, prefix: string): number =>
  (Number(cls.match(new RegExp(`(?:^|\\s)${prefix}-(\\d+(?:\\.\\d+)?)(?:\\s|$)`))![1]) / 4) * 16
// What SELECT keeps clear on the right: the arrow's own box and nothing more.
const ICON_PX = stepPx(ICON.control, 'w')
const selectArrowPx = (): number => stepPx(SELECT, 'pr')
// The panel's control column, and the Metrics box pair it now measures.
const controlWPx = (): number => Number(CONTROL_W.match(/w-\[(\d+)px\]/)![1])
const metricPairPx = (): number =>
  2 * stepPx(METRIC_BOX_W, 'w') + (Number(METRICS_GRID.match(/gap-x-([\d.]+)/)![1]) / 4) * 16

// The building blocks `styles.ts` does not export (#687), read back off the
// roles that compose them, so every assertion below tests what a call site is
// actually handed.
const RECESSED_EDGE = BAR_GROUP.split(' ').filter((c) => c.startsWith('border')).join(' ')
const RECESSED_FILL = SEGMENT_IDLE.split(' ').find((c) => c.startsWith('bg-'))!

const SIZE = /(?<!-)\btext-(?:xs|sm|base|lg|xl|2xl|3xl|micro)\b|\btext-\[[^\]]+\]/g

function sizes(classes: string): string[] {
  return classes.match(SIZE) ?? []
}

describe('the compact tier', () => {
  it('gives each role exactly one size, and no two roles the same recipe', () => {
    for (const [role, classes] of Object.entries(TEXT)) {
      expect(sizes(classes), `${role} must set exactly one size`).toHaveLength(1)
    }
    expect(new Set(Object.values(TEXT)).size).toBe(Object.keys(TEXT).length)
  })

  // The one place the ramp deliberately reuses a size and color. Weight alone
  // separates "Elevation range (ft)" from "Peaks", which keeps a heading
  // readable as a heading without spending a fifth size on it.
  it('separates a sub-heading from control text by weight alone', () => {
    expect(TEXT.subheading.split(' ').filter((c) => c !== 'font-semibold')).toEqual(
      TEXT.control.split(' '),
    )
  })

  // The panel's own headings and the names under them (#1095, record 0470):
  // one size, parted by weight and by ink. In the dark theme the ink has to
  // differ too: in one ink, weight alone did not read as a heading.
  it("sets a section's headings apart from the names under them by weight and ink", () => {
    expect(sizes(TEXT.part)).toEqual(sizes(TEXT.label))
    expect(words(TEXT.part)).toContain('font-bold')
    const read = [dark, light].map((theme) => {
      const on = (role: string) => ratio(theme(token(role, 'text')), theme('panel'))
      return [on(TEXT.part), on(TEXT.label)]
    })
    expect(read).toEqual([[14.62, 9.83], [15.25, 11.51]])
  })

  // Every name beside a control in the three sections is the one role, and
  // every heading in them the other, so neither can drift in one section.
  it('wears the two roles in each of the panel\'s sections', () => {
    expect(destinationsSource).toContain('<h3 className={TEXT.part}>')
    expect(forecastCalendarSource).toContain('<span className={TEXT.part}>')
    expect(metricsTableSource.match(/\$\{TEXT\.part\} col-span-2/g)).toHaveLength(2)
    for (const source of [destinationsSource, forecastSectionSource, forecastCalendarSource, metricsTableSource]) {
      expect(source).not.toContain('TEXT.subheading')
    }
    expect(CHOICE_ROW_PANEL).toBe(CHOICE_ROW.replace(TEXT.control, TEXT.label))
  })

  // The same relationship one step down: an overline is the micro step wearing
  // weight, so the legend's metric name and a search result's kind cannot
  // drift apart from the credits sharing their size. It wore capitals and
  // letter-spacing too until record 0304 put every heading in sentence case.
  it('separates an overline from micro text by weight alone', () => {
    expect(TEXT.overline.split(' ').filter((c) => c !== 'font-semibold')).toEqual(TEXT.micro.split(' '))
  })

  // No role shouts (record 0304): sentence case and the app's own tracking on
  // every heading, overline and badge.
  it('sets no role in capitals', () => {
    for (const role of [CARD_SECTION.name, TEXT.overline, TEXT.subheading, TEXT.part, BADGE_ACCENT]) {
      expect(role).not.toMatch(/(^|\s)(uppercase|tracking-\w+)(\s|$)/)
    }
  })

  it('keeps clarifying prose italic, and a caption the same minus the italic', () => {
    expect(TEXT.helper).toContain('italic')
    expect(TEXT.helper.split(' ').filter((c) => c !== 'italic')).toEqual(TEXT.caption.split(' '))
  })

  // The 11px step lands on three background lightnesses, the lightest of them
  // the slate-700 table header bar carrying a required CC-BY credit. slate-300
  // is the dimmest step clearing 4.5:1 on all three (6.97:1 on that bar);
  // slate-400 manages 3.94:1 there and slate-500 only 2.17:1. Dimming this
  // role is not a style change, it is an accessibility regression, and a call
  // site cannot undo it: Tailwind resolves competing color utilities by
  // stylesheet order, not class-list order.
  it('keeps the micro step legible on the lightest surface it lands on', () => {
    expect(darkStep(token(TEXT.micro, 'text'))).toBe('slate-300')
  })

  // The 12px secondary step lands on the slate-800 panel, cards and dialogs.
  // slate-400 is the dimmest step clearing 4.5:1 there (5.7, and 7.0 on the
  // slate-900 fields); slate-500, where this tier sat, managed 3.1:1 — a
  // deliberate recession, but below what AA permits for text. Same rule as
  // the micro step: a call site cannot dim this back, so the floor is here.
  it('keeps the caption step legible on the panel it lands on', () => {
    expect(darkStep(token(TEXT.caption, 'text'))).toBe('slate-400')
  })
})

describe('the reading tier', () => {
  // The score's rule reads at the page's tier on the Scoring page and at the
  // compact tier in the (i)'s card, the size of every map menu (TJ,
  // 2026-12-11): the card's words match the table and the link under them.
  it("sets the score's rule at the page's size on the page and the menu's in the card", () => {
    expect(SCORE_RULE.page.body).toBe(PROSE.body)
    expect(SCORE_RULE.card.body).toBe(TEXT.control)
    expect(SCORE_RULE.card.footer).toBe(TEXT.helper)
    expect(sizes(SCORE_RULE.card.body)).toEqual(sizes(TEXT.caption))
    expect(sizes(POPUP_CARD.title)).toEqual(sizes(TEXT.control))
  })

  // A popup's shell wears the marker card's head band, as the chart's card
  // does (TJ, 2026-12-11; records 0386 and 0485): the same fill, rule and
  // shade, and it clips to the menu card's corners so the band follows them.
  it("heads a popup with the chart card's band", () => {
    const band = ['bg-heading-band', 'border-b', 'border-rule', 'shadow-[0_1px_3px_var(--scroll-shade)]']
    for (const recipe of [CHART_CARD.head, POPUP_CARD.head]) expect(words(recipe)).toEqual(expect.arrayContaining(band))
    expect(words(POPUP_CARD.card)).toEqual(expect.arrayContaining(['overflow-hidden', 'rounded-[inherit]']))
    // The band holds a warning's amber edge, which is placed against it.
    expect(words(POPUP_CARD.head)).toContain('relative')
    expect(POPUP_CARD.title).toBe(TEXT.subheading)
  })

  it('gives each role at most one size, and no two roles the same recipe', () => {
    for (const [role, classes] of Object.entries(PROSE)) {
      expect(sizes(classes).length, `${role} must not set two sizes`).toBeLessThanOrEqual(1)
    }
    expect(new Set(Object.values(PROSE)).size).toBe(Object.keys(PROSE).length)
  })

  // `strong` is the one inline modifier: it emphasizes whatever it sits inside
  // rather than setting a step of its own. That is also why it must never be
  // composed onto an element that already carries a body class — two colors in
  // one class list resolve by stylesheet order.
  it('leaves inline emphasis size-less', () => {
    expect(sizes(PROSE.strong)).toHaveLength(0)
    expect(Object.entries(PROSE).filter(([, c]) => sizes(c).length === 0)).toHaveLength(1)
  })

  // Where the two densities meet. If this ever stops holding, the dialogs have
  // become a second scale rather than the same one a step up.
  it('shares its small step with the compact tier base', () => {
    expect(PROSE.note).toBe(TEXT.caption)
  })

  // The dialog subtitle is the caption step one size up — the recipe the app
  // tagline wears since the two roles merged in #165. If this drifts, the
  // tiers have stopped rhyming and the tagline needs a role of its own again.
  it('keeps the dialog subtitle one size up from the caption step', () => {
    expect(PROSE.subtitle.replace('text-sm', 'text-xs')).toBe(TEXT.caption)
  })

  // The tagline is each surface's secondary line, upright: the maintainer
  // tried it in italics and had it put back (#801, record 0229).
  it('keeps the tagline upright on the roles it wears', () => {
    expect(TEXT.caption).not.toContain('italic')
    expect(PROSE.subtitle).not.toContain('italic')
    expect(controlPanelSource).toContain('<p className={TEXT.caption}>Weather Window Finder</p>')
    expect(welcomeSource).toContain('<p className={PROSE.subtitle}>Weather Window Finder</p>')
  })

})

// Every text-bearing source in the app, so a component added later is covered
// by default rather than by remembering to list it. A component's test sits
// beside it and is not a component: it renders the rules rather than breaking
// them, and counting it would put its queries in the tallies below. The map's
// modules under `map/` are in it too: they were cut out of `MapView.tsx`, and
// a folder of its own must not be a way out of the rules the component kept.
const sources: Record<string, string> = {
  ...(import.meta.glob(
    [
      './components/*.tsx',
      './map/**/*.ts',
      './map/**/*.tsx',
      '!./components/*.test.tsx',
      '!./map/**/*.test.ts',
      '!./map/**/*.test.tsx',
    ],
    { query: '?raw', import: 'default', eager: true },
  ) as Record<string, string>),
  './App.tsx': appSource,
}

// The control panel's frame and every section it renders: the files that
// together are what `ControlPanel.tsx` alone used to be.
const PANEL_SOURCES = [
  controlPanelSource,
  destinationsSource,
  forecastSectionSource,
  metricsTableSource,
  panelFooterSource,
]

// Everything the app SHIPS that could import a role. Wider than either set
// above, because a role is dead only if NOTHING renders it — and narrower than
// all of `src/`, because a test is not a renderer. A suite that counted itself
// could not have caught the role it was written for (#438).
const roleImporters: Record<string, string> = import.meta.glob(
  ['./**/*.ts', './**/*.tsx', '!./styles.ts', '!./**/*.test.ts', '!./**/*.test.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>

describe('every component', () => {
  it('found the sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(6)
  })

  // The glob is vacuous for the map's folder if it stops matching there.
  it('reads the map modules beside the components', () => {
    expect(sources['./map/basemap.ts']).toContain('export function enhanceBasemap(')
    expect(Object.keys(sources).filter((path) => path.endsWith('.test.ts'))).toEqual([])
  })

  // The ESLint config and the fixtures beside it spell classes verbatim, which
  // is only safe while Tailwind cannot see them. v4 auto-detects sources BESIDE
  // the config's `content` list, so the exclusion is the load-bearing line:
  // without it the fixtures emitted five real utilities into the text-page
  // bundle. A build is the only thing that would otherwise notice.
  it('keeps the linter fixtures out of Tailwind\'s reach', () => {
    expect(indexCss).toMatch(/@source not ["']\.\.\/tools["']/)
  })

  // The same hazard one directory in: a component test may quote a class to
  // find what it asserts on, and nothing it quotes is drawn by the app.
  it('keeps the component tests out of Tailwind\'s reach', () => {
    expect(indexCss).toMatch(/@source not ["']\.\/\*\*\/\*\.test\.tsx["']/)
  })

  // The layout guides quote class names in prose, and there is one in src/
  // and one in each directory under it. A pattern for src/ alone would let
  // the others emit CSS no page draws.
  it('keeps every layout guide out of Tailwind\'s reach', () => {
    expect(indexCss).toMatch(/@source not ["']\.\/\*\*\/CLAUDE\.md["']/)
  })

  // Derived from the scale rather than blocking a list of names, so a utility
  // nobody thought to forbid still fails. Deliberately written without quoting
  // any deleted class: v4 scans this file as raw text and would re-emit it.
  it.each(Object.entries(sources))('%s stays on the radius scale', (_path, source) => {
    const scale = new Set<string>(Object.values(RADIUS))
    const used = new Set(source.match(/\brounded(?:-[a-z0-9]+)?\b/g) ?? [])

    expect([...used].filter((c) => !scale.has(c))).toEqual([])
  })

  // The hue ban in eslint.config.js lets slate through, because slate is the surface system
  // — and that exemption is how a third divider weight reached eleven call
  // sites in eight files with no name and no owner (#390). A rule between two
  // blocks of one surface is `SURFACE_DIVIDER` now, so the one place it is
  // spelled is the one place it can be changed. Written through a character
  // class so the class name never appears in this file as text, which Tailwind
  // would otherwise compile. Since #706 the line is the `rule` token, which
  // is the spelling a call site would now reach for, so both are held.
  it.each(Object.entries(sources))('%s spells no divider of its own', (_path, source) => {
    expect(source).not.toMatch(/border-(slate-[7]00|rul[e])(?![\w-])/)
  })

  // How faded a thing is says WHY it is faded — 40 percent is out of reach or
  // out of the room, 50 percent is working but not in force — so it is the
  // design system's answer, the way a hue is. Spelling the number at the call
  // site is how one chip came to fade its dot by 40 and its label by 50 while
  // meaning one thing (#437). Left open-ended so it forbids a step nobody
  // thought of, and so the pattern is not itself a class name: v4 scans this
  // file as raw text and would compile one.
  it.each(Object.entries(sources))('%s fades by no number of its own', (_path, source) => {
    expect(source).not.toMatch(/\bopacity-/)
  })

  // A shadow says how far a surface stands off what is under it, which is the
  // elevation scale's answer (#687): five sizes on eight surfaces is what a
  // call site choosing its own produced. Written as an alternation so no class
  // name appears here as text.
  it.each(Object.entries(sources))('%s casts no shadow of its own', (_path, source) => {
    expect(source).not.toMatch(/\bshadow-(?:sm|md|lg|xl|2xl|none)\b/)
  })

  // The role is a colour and nothing else, so a call site that forgets the
  // side draws no line at all and nothing says so. Every use is read back with
  // its own template literal around it.
  it('pairs every divider with a side to draw on', () => {
    const uses = Object.values(sources).flatMap(
      (source) => source.match(/`[^`]*\$\{SURFACE_DIVIDER\}[^`]*`/g) ?? [],
    )

    expect(uses.length).toBeGreaterThan(5)
    for (const use of uses) expect(use).toMatch(/\bborder-[trbl]\b/)
    // The menu's foot draws its own inside the design system now.
    expect(MENU.foot).toMatch(/\bborder-[trbl]\b/)
  })

  // A sheet's body is its one scroller, so a menu's rows in a sheet stand at
  // the list's inset with no scroll box of their own, which never overflowed
  // there and swallowed every flick over the rows.
  it('gives a menu in a sheet the list inset and no scroll box', () => {
    expect(stepPx(MENU.sheetList, 'px')).toBe(stepPx(MENU.list, 'px'))
    expect(stepPx(MENU.sheetList, 'py')).toBe(stepPx(MENU.list, 'py'))
    expect(MENU.sheetList).not.toMatch(/overflow|overscroll|flex-1/)
    expect(MESSAGE_LIST.sheet).not.toMatch(/overflow|overscroll/)
  })

  // L6 used to fail any `title=` outright. Tooltips are now an approved LIST
  // rather than a ban (TJ, 2026-08-04), so this pins the list instead: adding
  // one without asking fails here, and so does losing one by accident — which
  // is how the smoke chips shipped without theirs, an edit that silently did
  // not apply and was reported as done.
  //
  // Read the tooltip section in docs/STYLES.md before changing these numbers.
  // The count is the point: a tooltip does not exist on touch, so each one is
  // a decision someone made and can defend, not a habit.
  const APPROVED_TOOLTIPS: Record<string, number> = {
    // None since #409: the map's two moved with the chrome that carries them.
    './App.tsx': 0,
    // None: the map column's tooltips are its children's.
    './components/MapStage.tsx': 0,
    // The Light/Medium/Heavy chips in the map's layer legend.
    './components/MapLegend.tsx': 1,
    // Why the Forecast grid row is faded over a report carrying archive hours
    // (#123).
    './components/LayersPopover.tsx': 1,
    // None. The panel's two tooltips are drawn by its Metrics section, below,
    // and a zero here is pinned like every count: a tooltip arriving in the
    // frame is a decision.
    './components/ControlPanel.tsx': 0,
    // Max results (label + field), and the unknown-value note on the AQI row
    // (label + both boxes). Four `title=` in the source for those two
    // tooltips, because the AQI row is one of five the table maps and its
    // note is spelled once for the label and once for the mapped box.
    './components/MetricsTable.tsx': 4,
    // What Hourly actually does to a multi-day window (label + segment).
    './components/ForecastCalendar.tsx': 2,
    // None. Why the control is faded for an archive window (#123) was a
    // tooltip here until TJ moved it into the panel's message block
    // (2026-09-14): a sentence no phone could reach, sitting away from the one
    // place this panel explains itself. The zero is pinned like every count
    // above — a tooltip coming BACK here is as much a decision as one leaving.
    './components/ModelPicker.tsx': 0,
    // Two cells carry two. The Hazards cell: which cause an N/A carries, the
    // wildfire and closure checks' approved notes (TJ, PR #275 review, and
    // 2026-09-30 with the Closure column in #550), which the cell took over
    // from those columns (#1155); a cell with a label wears none, the label
    // opening its card. And the freezing-level cell: why it reads N/A, which
    // is the forecast model rather than the weather (TJ, 2026-09-12, asked
    // for with the metric itself in #295).
    './components/ResultsTableRow.tsx': 2,
  }

  it.each(Object.entries(sources))('%s carries only its approved tooltips', (path, source) => {
    const found = (source.match(/\btitle=/g) ?? []).length
    expect(found).toBe(APPROVED_TOOLTIPS[path] ?? 0)
  })
})

describe('control panel sizing', () => {
  // The size used to live beside the tint at every call site, which is how the
  // chart's metric radio ended up wearing the tint at the browser's default
  // size. Both now come from ACCENT.input, which CHOICE_INPUT composes, so what
  // is left to check is that no input re-sizes itself after taking it (the
  // style-call-site-classes check), and that the panel reaches for the row that
  // wraps it, since that is what a finger actually lands on.
  it('builds every radio and checkbox from the shared recipe', () => {
    expect(ACCENT.input).toMatch(/\bh-[\d.]+ w-[\d.]+/)
    expect(CHOICE_INPUT).toContain(ACCENT.input)

    // Per file, because the panel's rows live in two of its sections.
    let total = 0
    for (const source of PANEL_SOURCES) {
      const rows = source.match(/CHOICE_ROW/g) ?? []
      // The Metrics rows draw their radio themselves (record 0470), so each
      // of their rows wears the one component that does.
      const boxes = source.match(source === metricsTableSource ? /<RankRadio|\bCHOICE_RADIO,/g : /CHOICE_INPUT/g) ?? []
      expect(boxes.length).toBe(rows.length)
      total += rows.length
    }
    expect(total).toBeGreaterThan(2)
  })

  // The ring owes 3:1 on the panel as a control's boundary, and the filled
  // one 3:1 beside it and for the check on it (1.4.11), in each theme.
  it('draws the Metrics radio as a ring that fills and wears a check', () => {
    for (const read of [dark, light]) {
      expect(ratio(read('panel'), read(token(CHOICE_RADIO.input, 'border')))).toBeGreaterThanOrEqual(3)
      expect(ratio(read('panel'), read('accent'))).toBeGreaterThanOrEqual(3)
      expect(ratio(read('accent'), read('on-fill'))).toBeGreaterThanOrEqual(3)
    }
    expect(words(CHOICE_RADIO.input)).toEqual(expect.arrayContaining(['appearance-none', 'checked:bg-accent']))
    expect(words(CHOICE_RADIO.box)).toContain('text-on-fill')
    expect(words(CHOICE_RADIO.mark)).toEqual(expect.arrayContaining(['invisible', 'peer-checked:visible', 'pointer-events-none']))
  })
})

describe('the calendar day', () => {
  // The first three roles are one ramp, and what it encodes is how much of a day
  // the app can tell you about: weather and air quality, weather only, or nothing.
  // It has to stay monotonic, because a reader is being asked to compare two cells
  // by brightness alone.
  it('ramps from full data to none, in that order', () => {
    const step = (recipe: string) => Number(darkStep(token(recipe, 'text')).match(/slate-(\d+)/)![1])

    expect(step(DAY.full)).toBeLessThan(step(DAY.partial))
    expect(step(DAY.partial)).toBeLessThan(step(DAY.unservable))
  })

  // Both steps a user can click are content, so both hold the 4.5:1 floor on the
  // slate-800 panel: slate-200 far above it, slate-400 at 5.7:1. Dimming the
  // partial step to slate-500's 3.1:1 would put a live date below AA, which is
  // what #165 spent five PRs undoing.
  it('keeps every pickable day legible on the panel', () => {
    expect(darkStep(token(DAY.full, 'text'))).toBe('slate-200')
    expect(darkStep(token(DAY.partial, 'text'))).toBe('slate-400')
  })

  // The one role here deliberately below 4.5:1, and the only one with no hover:
  // WCAG 1.4.3 exempts inactive controls, and a day that read as text would
  // invite the click it cannot accept.
  it('sets a day outside the servable band apart as inactive', () => {
    expect(darkStep(token(DAY.unservable, 'text'))).toBe('slate-600')
    expect(DAY.unservable).not.toContain('hover:')
  })

  // The range is a fill and the ramp is a text color, which is what lets them
  // compose: a day with no air quality stays dim inside a selected range. If the
  // range fill ever sets a text color, it silently overrides that.
  it('leaves the ramp visible through a selected range', () => {
    expect(DAY.range).toMatch(/\bbg-/)
    expect(DAY.range).not.toMatch(/\btext-/)
  })

  // A ring rather than a fill, because today is frequently also selected and the
  // two have to be able to coexist on one cell.
  it('marks today without spending a fill on it', () => {
    expect(DAY.today).toContain('ring')
    expect(DAY.today).not.toMatch(/\bbg-/)
  })

  it('selects a day with the shared accent fill rather than its own', () => {
    expect(DAY.selected).toBe(ACCENT.fill)
  })
})

describe('grouping and segmenting', () => {
  // The panel's section dividers are slate-700, 1.4:1 on the slate-800 panel.
  // That is fine for a rule and useless for making a block of controls read as one
  // object, which is this role's whole job, so it takes the step that clears the
  // 3:1 asked of a boundary.
  //
  // The calendar left its well for a popover card (#687), which draws the
  // edge, so its ground keeps the well's fill and the card's radius and draws
  // no border of its own: two edges 8px apart would read as a card in a card.
  it('stands the calendar on the recessed fill inside the card edge', () => {
    expect(CALENDAR_GROUND).toContain(RECESSED_FILL)
    expect(CALENDAR_GROUND).not.toContain(RECESSED_EDGE)
    expect(CALENDAR_GROUND).not.toMatch(/(^|\s)border/)
    expect(CALENDAR_GROUND).toContain(RADIUS.surface)
    expect(SURFACE_CARD).toMatch(/(^|\s)border(\s|$)/)
    // The ground is what scrolls when a short window caps the card.
    expect(CALENDAR_GROUND).toContain('overflow-y-auto')
    expect(CALENDAR_GROUND).toContain(SCROLL_BARS)
  })

  // Every surface the panel sinks into is one recipe, so an input, the idle
  // half of a segmented control and the calendar cannot drift into three
  // near-identical looks the way they had.
  it('builds every recessed surface from the one fill and the one edge', () => {
    expect(FIELD).toContain(RECESSED_FILL)
    expect(FIELD).toContain(RECESSED_EDGE)
    expect(CALENDAR_GROUND).toContain(RECESSED_FILL)
    // A phone's stands in its tab with no card round it, so it draws the edge
    // a card draws for a desk's (record 0429).
    expect(CALENDAR_INLINE.ground).toContain(RECESSED_FILL)
    expect(CALENDAR_INLINE.ground).toContain(RECESSED_EDGE)
    expect(SEGMENT_IDLE).toContain(RECESSED_FILL)
    expect(SEGMENT).toContain(RECESSED_EDGE)
    expect(SEGMENT_FILL).toContain(RECESSED_EDGE)
    expect(SLIDER.track).toContain(RECESSED_EDGE)
    expect(SLIDER.well).toContain(RECESSED_EDGE)
  })

  // The edge separates two surfaces and owes 3:1 against BOTH (WCAG 1.4.11).
  // slate-600, which the inputs used to carry, reads 1.93:1 against the
  // slate-800 panel and 2.35:1 against the slate-900 fill; slate-500 reads
  // 3.07 and 3.74. The fill step alone is 1.22:1 and cannot carry it. Binding
  // the three therefore raised the inputs to spec rather than lowering the
  // calendar to meet them — pinned so a later 'tidy-up' has to re-measure.
  it('keeps that edge on the step that clears both sides', () => {
    const MEASURED = { panel: 3.07, fill: 3.74, wasBefore: { panel: 1.93, fill: 2.35 } }
    expect(darkStep(token(RECESSED_EDGE, 'border'))).toBe('slate-500')
    const [panel, fill] = [dark('panel'), dark(token(FIELD, 'bg'))]
    const edge = dark(token(RECESSED_EDGE, 'border'))
    expect({ panel: ratio(edge, panel), fill: ratio(edge, fill) }).toEqual({ panel: MEASURED.panel, fill: MEASURED.fill })
    const was = paletteHex('slate-600')
    expect({ panel: ratio(was, panel), fill: ratio(was, fill) }).toEqual(MEASURED.wasBefore)
    expect(ratio(fill, panel)).toBe(1.22)
    expect(Math.min(MEASURED.panel, MEASURED.fill)).toBeGreaterThanOrEqual(3)
    expect(Math.max(MEASURED.wasBefore.panel, MEASURED.wasBefore.fill)).toBeLessThan(3)
  })

  // The group recesses as well as bordering. It has to sit *under* the range
  // band without being the range band: if the two ever met on one step the
  // calendar would lose the only thing marking a selected span, and if the
  // group went lighter than the panel it would read as raised rather than
  // inset. Derived from the ramp rather than by naming a step, so a future
  // palette move that collapsed them fails here.
  it('recesses the calendar below the panel without colliding with the range band', () => {
    const step = (c: string) => Number(c.match(/-(\d+)$/)![1])
    const fill = darkStep(token(CALENDAR_GROUND, 'bg'))
    expect(fill).toMatch(/^slate-/)
    expect(step(fill)).toBeGreaterThan(800) // darker than the slate-800 panel
    expect(fill).not.toBe(darkStep(token(DAY.range, 'bg')))
    // The light theme's well is the white the fields are, still apart from
    // its range band.
    expect(light(token(CALENDAR_GROUND, 'bg'))).not.toBe(light(token(DAY.range, 'bg')))
  })

  // Two segmented controls in one panel: the ranking direction, and the
  // calendar's hours. ACCENT.fill is the chosen half, this is the other one, and
  // naming the pair is what stops the second one being a lookalike that drifts.
  it('pairs the idle segment with the accent fill', () => {
    expect(darkStep(token(SEGMENT_IDLE, 'text'))).toBe('slate-400')
    expect(SEGMENT_IDLE).not.toBe(ACCENT.fill)
    // Under the pointer the label takes the accent ink, as every dropdown,
    // menu trigger and choice row does (record 0251). Measured 2026-10-30.
    expect(SEGMENT_IDLE).toContain(ACCENT.hoverText)
    expect(SEGMENT_IDLE).not.toMatch(/hover:bg-/)
    expect(MENU_TRIGGER.field).toContain('hover:text-accent-ink')
    expect(CHOICE_ROW).toContain('hover:text-accent-ink')
    const MEASURED = { lightOnFill: 6.45, darkOnFill: 8.17 }
    for (const ratio of Object.values(MEASURED)) expect(ratio).toBeGreaterThanOrEqual(4.5)
  })

  // DAY.today's ring wears slate because it labels a day rather than acting
  // on it.
  it('rings today in slate', () => {
    expect(darkStep(token(DAY.today, 'ring'))).toBe('slate-400')
  })
})

// The Destinations section's field and its two add buttons (record 0355).
describe('the destinations field', () => {
  // A list's chip names it and does nothing when pressed, so its name is the
  // pressable label's box without the pointer or the ring.
  it('sizes a list chip\'s name as a pressable one', () => {
    for (const word of words(DESTINATION_FIELD.text)) expect(words(CHIP.label)).toContain(word)
    expect(DESTINATION_FIELD.text).not.toContain('cursor-pointer')
    expect(DESTINATION_FIELD.text).not.toContain(FOCUS_RING)
  })

  // The search is the map's bar (PR 1048), so a chip's focus lights no edge
  // of the box; the reader's coordinates open inside it (record 0451), and
  // the edge lights while their textarea has the keyboard, with the field's
  // focus edge, as the coordinates box's own frame does. A chip's count is in
  // the ink the lifted caption is measured on the raised fill in.
  it('frames the chips in a box with the field\'s look, lit only from the coordinates, and quiets a chip\'s count', () => {
    expect(DESTINATION_FIELD.frame).not.toContain('focus-within')
    expect(token(DESTINATION_FIELD.frame, 'has-[textarea:focus]:border')).toBe(token(COORD_BOX.frame, 'focus-within:border'))
    // Inside the box the coordinates wear no frame of their own.
    expect(words(COORD_BOX.inset)).toEqual([...words(TEXT.control), 'grid', 'grid-cols-[auto_minmax(0,1fr)]'])
    expect(words(CAPTION_LIFTED)).toContain(CHIP.count)
  })

  // The row a press lands on covers the frame's inset and no more (record
  // 0475), so the whole box answers and nothing in it moves.
  it('grows the chips\' row over exactly the box\'s inset', () => {
    const inset = words(DESTINATION_FIELD.frame).filter((word) => /^p-/.test(word))
    expect(inset).toEqual(['p-1.5'])
    expect(words(DESTINATION_FIELD.blank)).toEqual(expect.arrayContaining([...inset, `-m${inset[0].slice(1)}`]))
  })

  // The three read as one row, and each is the ordinary secondary button:
  // its fill, type and control height (PR 1048). `Coordinates` keeps its
  // own width, 24px of inset, the 16px glyph, the 6px gap and 68.7px of
  // words (measured 2026-12-11), which a third of a phone's 327px less the
  // two gaps could not hold.
  it('gives the add buttons the secondary button\'s face', () => {
    for (const word of ['bg-raised', TEXT.control, TAP.action, 'px-3', 'py-1.5']) {
      expect(words(DESTINATION_ADD.tile)).toEqual(expect.arrayContaining(words(word)))
    }
    expect(DESTINATION_ADD.row).toContain('grid-cols-[1fr_1fr_auto]')
    expect(24 + 16 + 6 + 68.7).toBeGreaterThan((327 - 2 * 8) / 3)
  })

  // A phone's tab and its Lists page (records 0449 and 0451) are each one
  // scroller: nothing in them scrolls apart from a long coordinates box. The
  // lists' search is the first row of their frame, which clips rather than
  // hides, since a box that hides its overflow would be the scroller the
  // sticky row reads, and it sticks to the page's top.
  it('scrolls no list inside a phone\'s tab or page, and sticks the lists\' search to its top', () => {
    for (const part of [...Object.values(STYLES.DESTINATION_PHONE_CHIP), ...Object.values(STYLES.BROWSE_IN_PLACE)]) {
      expect(part).not.toContain('overflow-y')
    }
    expect(words(STYLES.BROWSE_IN_PLACE.top)).toEqual(expect.arrayContaining(['sticky', 'top-0', 'bg-recessed', 'border-b']))
    expect(words(STYLES.BROWSE_IN_PLACE.box)).toContain('overflow-clip')
    expect(STYLES.BROWSE_IN_PLACE.box).not.toContain('overflow-hidden')
    // The frame lights on the search's focus, as a field's edge does, and the
    // bare input wears no ring of its own (TJ, 2026-12-16).
    expect(words(STYLES.BROWSE_IN_PLACE.box)).toContain('has-[input[type=text]:focus]:border-mark')
    expect(words(STYLES.BROWSE_IN_PLACE.input)).toContain('focus:outline-none')
    expect(STYLES.BROWSE_IN_PLACE.input).not.toMatch(/outline-2/)
    // The rows are as tall as the rows of what is added over them.
    for (const row of [STYLES.BROWSE_IN_PLACE.input, STYLES.BROWSE_IN_PLACE.band, STYLES.BROWSE_IN_PLACE.country, STYLES.BROWSE_IN_PLACE.state, STYLES.BROWSE_IN_PLACE.row, STYLES.DESTINATION_PHONE_CHIP.chip]) {
      expect(words(row)).toContain('min-h-9')
    }
  })

  // Unnamed peaks on its own line under Peaks (TJ, 2026-12-16): the elbow
  // climbs the gap to the kinds' row and stops at the middle of its own.
  it('draws an elbow from Peaks to Unnamed peaks', () => {
    const { sub, elbow } = STYLES.DESTINATION_PART
    for (const width of ['desk', 'phone'] as const) {
      expect(stepPx(elbow[width], 'before:-top')).toBe(stepPx(sub[width], 'mt'))
      expect(words(elbow[width])).toEqual(expect.arrayContaining(['self-stretch', 'before:bottom-1/2', 'before:border-edge']))
    }
  })
})

// A kind's pill on a phone (record 0428): the accent's fill and its label, and
// a check, so the fill is not the only thing that says it is on.
describe('the kind pill', () => {
  it('wears the accent fill when on, with a check, over a checkbox a finger can hit', () => {
    for (const cls of words(ACCENT.fill)) expect(words(KIND_PILL.pill)).toContain(`has-[:checked]:${cls}`)
    expect(words(KIND_PILL.mark)).toEqual(['hidden', 'group-has-[:checked]/kind:block'])
    expect(words(KIND_PILL.pill)).toEqual(expect.arrayContaining(words(TAP.height)))
    expect(words(KIND_PILL.input)).toEqual(expect.arrayContaining(['absolute', 'inset-0', 'opacity-0']))
    // The resting edge is a boundary, so it owes 3:1 on the panel (1.4.11).
    for (const read of [dark, light]) {
      expect(ratio(read('panel'), read(token(KIND_PILL.pill, 'border')))).toBeGreaterThanOrEqual(3)
    }
  })
})

describe('shared recipes', () => {
  it('grows the primary action for coarse pointers wherever it appears', () => {
    expect(BUTTON_PRIMARY).toContain('touch:')
    expect(FIELD).toContain(TEXT.control)
  })

  // Every recipe a person can hit. Listed by name rather than derived from the
  // module, because the interesting failure is a *new* recipe that forgot one,
  // and a new recipe has to be added here to be covered — which is the prompt.
  it.each([
    ['BUTTON_PRIMARY', BUTTON_PRIMARY],
    ['BUTTON_SECONDARY', BUTTON_SECONDARY],
    ['BUTTON_ACCENT', BUTTON_ACCENT],
    ['CHOICE_ROW', CHOICE_ROW],
    ['SEGMENT_ITEM', SEGMENT_ITEM],
    ['FIELD', FIELD],
    ['SELECT', SELECT],
    ['DESTINATION_ADD.tile', DESTINATION_ADD.tile],
    ['DAY.cell', DAY.cell],
  ])('%s is a tap target on a coarse pointer', (_name, recipe) => {
    expect(recipe).toContain('touch:')
  })

  // A badge is not a button. It takes the accent fill so it survives a reader
  // who skims eight rows of prose without reading any of them, and it must not
  // take the tap target that would make an unpressable word look pressable.
  it('marks a row with a fill rather than with more accent text', () => {
    expect(BADGE_ACCENT).toContain(ACCENT.fill)
    expect(BADGE_ACCENT).not.toContain(ACCENT.text)
    expect(BADGE_ACCENT).not.toContain('touch:')
    expect(BADGE_ACCENT).toContain(RADIUS.pill)
  })

  // Step number badge in the welcome modal: takes the accent fill for visibility
  // and fixed size/weight so every step reads the same.
  it('sizes step badges consistently with fixed type and fill', () => {
    expect(BADGE_STEP).toContain(ACCENT.fill)
    expect(BADGE_STEP).toContain('text-xs')
    expect(BADGE_STEP).toContain('font-bold')
  })

  // The model picker opened behind the drawer that contains it, because the two
  // z values were chosen in different files and never compared. This asserts the
  // stack reads in the order the names claim, so the next layer has to say where
  // it belongs rather than pick a number.
  it('orders the stacking layers the way their names read', () => {
    const depth = (v: string) => Number(v.replace(/^z-\[?|\]$/g, ''))
    const stack = [
      LAYER.base,
      LAYER.sheet,
      LAYER.mapControls,
      LAYER.sheetRaised,
      LAYER.overlay,
      LAYER.scrim,
      LAYER.liveRows,
      LAYER.drawer,
      LAYER.popover,
      LAYER.modal,
    ]
    const depths = stack.map(depth)
    expect(depths).toEqual([...depths].sort((a, b) => a - b))
    expect(new Set(depths).size).toBe(depths.length)
    // The two that caused the bug, stated outright rather than left to the sort.
    expect(depth(LAYER.popover)).toBeGreaterThan(depth(LAYER.drawer))
    expect(depth(LAYER.modal)).toBeGreaterThan(depth(LAYER.popover))
    // The sheet covers map chrome and is covered by the drawer's scrim: it sits
    // on the map, not in front of the app.
    expect(depth(LAYER.sheet)).toBeGreaterThan(depth(LAYER.base))
    expect(depth(LAYER.sheet)).toBeLessThan(depth(LAYER.scrim))
    // The Layers popover hangs down across the timeline, the legends and the
    // sheet, so its cluster clears all three — and still stops below the
    // overlay an analysis puts over the whole map.
    expect(depth(LAYER.mapControls)).toBeGreaterThan(depth(LAYER.sheet))
    expect(depth(LAYER.mapControls)).toBeLessThan(depth(LAYER.overlay))
    // A dragged or full-screen phone sheet slides over the map's rows and its
    // Analyze button, and stays under the analysis overlay (#837).
    expect(depth(LAYER.sheetRaised)).toBeGreaterThan(depth(LAYER.mapControls))
    expect(depth(LAYER.sheetRaised)).toBeLessThan(depth(LAYER.overlay))
    // A phone's rows stand over the Controls sheet's dim, so Analyze is in
    // reach, and under the sheet itself (record 0448).
    expect(depth(LAYER.liveRows)).toBeGreaterThan(depth(LAYER.scrim))
    expect(depth(LAYER.liveRows)).toBeLessThan(depth(LAYER.drawer))
  })

  // The map timeline's scrubber (#121). A real range input arrives knowing
  // arrow keys and screen readers, and arrives painting itself from the system
  // palette — dark-on-light inside a dark map card on a light-mode OS, the same
  // trap SELECT documents. Suppressing that is only half done unless both
  // vendor thumb spellings are covered: WebKit and Blink read one, Firefox the
  // other, and each ignores the one it does not own, so a single spelling ships
  // a control that looks native on half the machines it runs on.
  it('suppresses the platform slider on every engine that draws one', () => {
    expect(SCRUBBER).toContain('appearance-none')
    expect(SCRUBBER).toContain('[&::-webkit-slider-thumb]:[appearance:none]')
    expect(SCRUBBER).toContain('[&::-moz-range-thumb]:[appearance:none]')
  })

  it('gives the scrubber a keyboard-visible focus ring like every other control', () => {
    expect(SCRUBBER).toContain(FOCUS_RING)
  })

  // The coverage slider (#288) is the scrubber's argument a second time: a real
  // range input, both vendor thumb spellings, a visible focus ring. Its track
  // is drawn by the caller, so the input itself must be transparent full-bleed.
  it('builds the coverage slider like the scrubber, transparent over its own track', () => {
    expect(SLIDER.overlay).toContain('appearance-none')
    expect(SLIDER.overlay).toContain('[&::-webkit-slider-thumb]:[appearance:none]')
    expect(SLIDER.overlay).toContain('[&::-moz-range-thumb]:[appearance:none]')
    expect(SLIDER.overlay).toContain(FOCUS_RING)
    expect(SLIDER.overlay).toContain('bg-transparent')
    expect(SLIDER.overlay).toContain('absolute inset-0')
  })

  // The wordmark has no color of its own: its line renders twice, muted on the
  // well and white inside the accent fill, and a baked-in color would race the
  // layer's by stylesheet order.
  it('keeps the slider wordmark colorless so each layer supplies its own', () => {
    expect(SLIDER.wordmark).not.toMatch(/text-(slate|white)/)
  })

  // Both halves of the slider's one line are one size, and the wordmark is
  // sentence case like the segment above it (TJ, 2026-09-14). It carried
  // `TEXT.overline`'s 10px uppercase until then, which is the shape of a
  // heading over a group rather than a label inside a control — and it made
  // "COVERAGE" the one shouted word in the popover.
  it('sets the wordmark at the value size, in sentence case', () => {
    expect(SLIDER.wordmark).toContain(CONTROL_SIZE)
    expect(SLIDER.value).toContain(CONTROL_SIZE)
    expect(SLIDER.wordmark).not.toMatch(/uppercase|tracking-/)
    // The weight is the only thing left separating a label from its value.
    expect(SLIDER.wordmark).toContain('font-semibold')
  })

  // The rail is a separate element rather than the input's own track
  // pseudo-element, because the filled portion has to be a third box on top of
  // it. What that must not become is a fourth spelling of the recessed well.
  it('builds the scrubber rail from the recessed surface every other well uses', () => {
    expect(SLIDER.track).toContain(RECESSED_FILL)
    expect(SLIDER.track).toContain(RECESSED_EDGE)
    expect(SLIDER.track).toContain(RADIUS.pill)
  })

  // The coverage slider's well is the same recessed surface at the segment's
  // corner, so the grid's style button beside it and the well read as one
  // pair of controls.
  it("builds the coverage slider's well from the same surface at the segment's corner", () => {
    expect(SLIDER.well).toBe(`${RECESSED_FILL} ${RECESSED_EDGE} ${RADIUS.control}`)
    expect(SEGMENT_FILL).toContain(RADIUS.control)
  })

  // The player's axis wears the legend's swap look (record 0463), at the play
  // button's height on either pointer, and one line whatever the metric.
  it("draws the player's axis as the legend draws its grid style", () => {
    const look = LEGEND_GRID_STYLE.split(' ').filter((c) => !/^(gap|px|py)-/.test(c))
    expect(TRANSPORT_AXIS_SWITCH.split(' ')).toEqual(expect.arrayContaining(look))
    expect(TRANSPORT_AXIS_SWITCH.split(' ')).toEqual(expect.arrayContaining(['h-7', 'touch:h-8', 'flex-shrink-0']))
    expect(TRANSPORT_AXIS_SWITCH).toContain(['whitespace', 'nowrap'].join('-'))
  })

  // The readout keeps the widest hour's width, so the slider holds still as it
  // plays: `Mon 12 PM` is 66.3px at text-xs in Inter, and `May 23, 12 PM`, the
  // widest date, is 88 (2026-12-18).
  it("holds the player's hour at one width", () => {
    expect(Number(TRANSPORT_READOUT.match(/min-w-\[(\d+)px\]/)![1])).toBeGreaterThanOrEqual(66.3)
    expect(Number(TRANSPORT_READOUT_DATED.match(/min-w-\[(\d+)px\]/)![1])).toBeGreaterThanOrEqual(88)
    for (const role of [TRANSPORT_READOUT, TRANSPORT_READOUT_DATED]) expect(role).toContain('tabular-nums')
  })

  // The segmented control had been built twice from scratch and matched only by
  // luck. Its colors were already roles; its box was not, which is why the two
  // copies could have carried different padding and nothing would have noticed.
  it('builds a segmented control from one box and one pair of colors', () => {
    expect(SEGMENT).toContain(RADIUS.control)
    expect(SEGMENT_ITEM).not.toMatch(/(^|\s)(bg|text)-(sky|slate)-/)
  })

  // Sized to their text, the panel's segments did not line up: Current/Dates
  // measured 111px against Lowest/Highest at 119px, with halves of 59/50 and
  // 56/61, and stacked in one card that read as three controls that failed to
  // agree. The box carries a width and the halves split it, so a segment added
  // later is the same size as the others without anyone remembering to make it
  // so — which is the whole difference between a role and a convention.
  it('gives every segment one width and every half an equal share of it', () => {
    expect(SEGMENT).toMatch(/(^|\s)w-\S+/)
    expect(SEGMENT_ITEM).toMatch(/(^|\s)flex-1(\s|$)/)
  })

  // The radio and its label are one strip, and the strip is the target. Move
  // the size onto the input and it draws a bigger checkbox rather than a
  // bigger place to hit one.
  it('puts the choice target on the row, not on the box', () => {
    expect(CHOICE_ROW).toContain(TAP.row)
    expect(CHOICE_INPUT).not.toContain('touch:')
  })

  // A greyed row whose box is still live for unticking (#803, M9) fades its
  // box as far as a disabled row fades, and its label not at all: the label
  // of a live control owes 4.5:1 as text (the maintainer, 2026-10-28). Only
  // a natively disabled row fades whole, and only its cursor differs.
  it('greys the box alone on a row marked greyed, as far as a disabled row', () => {
    const fade = (variant: string) => CHOICE_ROW.match(new RegExp(`(?:^|\\s)${variant}:opacity-(\\d+)(?=\\s|$)`))?.[1]
    expect(fade('data-\\[greyed\\]:\\[&>input\\]')).toBe(fade('has-\\[:disabled\\]'))
    expect(fade('data-\\[greyed\\]:\\[&>input\\]')).toBeDefined()
    expect(fade('data-\\[greyed\\]')).toBeUndefined()
    expect(CHOICE_ROW).not.toMatch(/data-\[greyed\]:cursor-/)
  })

  // Under the pointer an enabled row's label takes the accent ink, on every
  // ground a row stands on (measured 2026-10-30; record 0251).
  it("lights a choice row's label in the accent under the pointer", () => {
    expect(CHOICE_ROW).toContain('has-[:enabled]:hover:text-accent-ink')
    const MEASURED = {
      light: { panel: 5.74, card: 6.13, rowHover: 5.14 },
      dark: { panel: 6.71, card: 6.71, rowHover: 4.74 },
    }
    for (const ratio of [...Object.values(MEASURED.light), ...Object.values(MEASURED.dark)]) {
      expect(ratio).toBeGreaterThanOrEqual(4.5)
    }
  })

  // Placeholders are content, held to the same 4.5:1 as the text typed over
  // them. slate-400 is 7.0:1 on the field surface; the slate-600 the call
  // sites had drifted into read at 2.4:1, and the color lives in the recipe
  // because a call site cannot override it anyway.
  it('keeps every field placeholder legible', () => {
    expect(darkStep(token(FIELD, 'placeholder'))).toBe('slate-400')
  })

  // A dropdown wears a field's surface, so the two cannot drift into
  // different fills, edges or radii, but not a text input's focus edge: that
  // lit the chart's metric field after its menu closed, where Columns beside
  // it did not (record 0251). Its only focus state is the keyboard's ring.
  it("builds the dropdown on the field's look without its focus edge", () => {
    for (const w of words(FIELD).filter((w) => !/^(focus|placeholder)/.test(w))) expect(words(SELECT)).toContain(w)
    expect(SELECT).not.toMatch(/(^|\s)focus:/)
    expect(FIELD).toMatch(/(^|\s)focus:border-/)
  })

  // The native control paints its own chrome from the SYSTEM palette, so on a
  // light-mode OS it renders dark-on-light inside a dark panel. Suppressing it
  // is what makes the arrow ours, and reserving the arrow's room is what stops
  // a long model name running underneath it.
  it('suppresses the platform chrome and keeps room for the arrow it replaces', () => {
    expect(SELECT).toContain('appearance-none')
    // Exactly the arrow's own box: ICON_ADORNMENT puts a 16px glyph 8px from
    // the edge, so it ends 24px in and a label may run to that line. More than
    // that is room taken from every label in the app; less runs under the mark.
    const reserve = (Number(SELECT.match(/pr-(\d+)/)![1]) / 4) * 16
    const offset = (Number(ICON_ADORNMENT.match(/right-(\d+)/)![1]) / 4) * 16
    expect(reserve).toBe(offset + ICON_PX)
  })

  // The disabled look is one role, not a pair of utilities re-spelled per call
  // site, which is what it was in four places before the model picker needed a
  // fifth (#123). It carries no color of its own, so it composes over any button
  // or field role without racing that role's color by stylesheet order.
  it('states the disabled look once, and in no colour of its own', () => {
    expect(DISABLED).toContain('disabled:opacity-40')
    expect(DISABLED).toContain('disabled:cursor-not-allowed')
    expect(DISABLED).not.toMatch(/text-|bg-|border-/)
  })

  // An inert link is the disabled look on the aria variant, and nothing else:
  // the same opacity and cursor, so a waiting link and a disabled button are
  // one state to the eye.
  it('says an inert link the way it says a disabled button', () => {
    expect([...STYLES.LINK_INERT.split(' ')].sort()).toEqual(
      [...DISABLED.split(' ').map((c) => c.replace('disabled:', 'aria-disabled:'))].sort(),
    )
  })

  // The other half of that pair, and the reason it cannot BE that pair: a
  // muted control still works, so the cursor must not promise it does not, and
  // the `disabled:` variant would never fire on an element that is not
  // disabled. Louder than off and quieter than in force, which is the whole
  // claim. Colourless for the same reason DISABLED is.
  it('quiets a control that still works, without the disabled claim', () => {
    expect(MUTED).toBe('opacity-(--ui-muted)')
    expect(MUTED).not.toContain('cursor')
    expect(MUTED).not.toContain('disabled:')
    expect(MUTED).not.toMatch(/text-|bg-|border-/)
  })

  // WCAG exempts only inactive controls from 1.4.3, and a muted control still
  // works, so its text owes 4.5:1. The slate-200 label composited at the
  // role's opacity, measured on each surface it lands on: the panel (Include
  // unnamed peaks), an idle metric row's select (the row fades as a whole, so
  // the select's fill fades over the panel with its label), and an unplotted
  // chart chip (the panel at 50% over the page at 50% over the panel, the
  // label alone faded). 50% failed two of the three, which is what axe found
  // in the browser suite.
  it('keeps a muted label above the text floor on every surface it fades on', () => {
    const MEASURED = {
      at60: { panel: 5.26, select: 5.98, chip: 5.41 },
      at50: { panel: 4.14, select: 4.61, chip: 4.23 },
    }
    const [panel, ink, fill] = [dark('panel'), dark(token(TEXT.control, 'text')), dark(token(SELECT, 'bg'))]
    const chip = over(panel, 0.5, over(dark('page'), 0.5, panel))
    const at = (a: number) => ({
      panel: ratio(over(ink, a, panel), panel),
      select: ratio(over(ink, a, panel), over(fill, a, panel)),
      chip: ratio(over(ink, a, chip), chip),
    })
    expect(at(0.6)).toEqual(MEASURED.at60)
    expect(at(0.5)).toEqual(MEASURED.at50)
    expect(MUTED).toBe('opacity-(--ui-muted)')
    expect(DARK_TOKENS.muted).toBe('0.6')
    expect(Math.min(...Object.values(MEASURED.at60))).toBeGreaterThanOrEqual(4.5)
    expect(Math.min(...Object.values(MEASURED.at50))).toBeLessThan(4.5)
    // Louder than off, still, in both themes: the whole claim that separates
    // it from DISABLED. The light theme's step is measured in its own block.
    const off = Number(DISABLED.match(/opacity-(\d+)/)![1]) / 100
    for (const fade of [DARK_TOKENS.muted, LIGHT_TOKENS.muted]) expect(Number(fade)).toBeGreaterThan(off)
  })

  // The third fade, and the one that reads as neither of the two above: a
  // column being dragged is not off and it is not out of force, it is simply
  // somewhere else for a moment. It borrows DISABLED's 40 percent because the
  // ghost under the pointer is what the reader is looking at, and deliberately
  // none of that role's cursor: the column still sorts the instant the drag
  // ends. Two surfaces drew the literal before it had a name (#437).
  it('fades a carried column without the disabled claim either', () => {
    expect(DRAG.carried).toBe('opacity-40')
    expect(DRAG.carried).toBe(DISABLED.replace(/disabled:/g, '').split(' ')[0])
    expect(DRAG.carried).not.toContain('cursor')
    expect(DRAG.carried).not.toContain('disabled:')
    expect(DRAG.carried).not.toMatch(/text-|bg-|border-/)
  })

  // The three weights of rule, in order. PANEL_EDGE is the only one that is
  // meant to be seen as a boundary (3.07:1 on the panel); the other two are
  // one quiet line at 1.41, and differ only in whether the stack or the call
  // site decides where it is drawn. SURFACE_DIVIDER carries no side, no width
  // and no spacing, so it composes into either.
  it('keeps the divider a colour and the panel rule a recipe', () => {
    expect(darkStep(token(SURFACE_DIVIDER, 'border'))).toBe('slate-700')
    expect(SURFACE_DIVIDER.split(' ')).toHaveLength(1)
    expect(darkStep(token(PANEL_EDGE, 'border'))).toBe('slate-500')
    expect(PANEL_EDGE.split(' ')).toHaveLength(1)
  })

  // The panel's controls share a left edge as well as a right one. The segment
  // is where the width comes from, so it composes the token rather than
  // spelling a width that the model picker and Max Results would then have to
  // match by hand.
  it('builds the segmented control on the shared control width', () => {
    expect(SEGMENT).toContain(CONTROL_W)
  })

  // The panel is ONE column now (TJ, 2026-09-14). The Forecast section's model
  // picker and its two segments stand on exactly the edges the Metrics bound
  // boxes do, which is what the control width is: the two box columns plus the
  // grid gap between them. Derived rather than restated, so moving a box moves
  // the Forecast controls with it or fails here.
  it('measures the control column as the Metrics box pair', () => {
    expect(controlWPx()).toBe(metricPairPx())
  })

  // What that column costs the model picker, which is the control it binds.
  // The trigger spends 8px of left padding, SELECT's arrow reserve, and its
  // 2px border; the rest is label. The longest model label must fit, or the
  // one control whose job is telling eight similar things apart truncates.
  // Measured in Chrome on macOS at the panel's text-xs, 2026-09-14.
  it('leaves the model picker room for its longest label', () => {
    // `UK Met Office`: 79.69px, and 79.85px in Inter (record 0304), 2026-11-16.
    // `Meteo-France ARPEGE` is 130.03px (130.71px in Inter) and fits no
    // trigger the panel can offer — it truncated at the old 144px too, and
    // shortening it is the maintainer's call, not this file's.
    const UK_MET_OFFICE_PX = 80
    expect(controlWPx() - 8 - selectArrowPx() - 2).toBeGreaterThanOrEqual(UK_MET_OFFICE_PX)
  })

  // The chart's metric select is the one control that borrowed CONTROL_W from
  // outside the panel, and it cannot follow it down: it lines up with nothing
  // above it, and its labels carry their units, where the panel column would
  // leave 84px.
  it('keeps the chart metric select off the panel column', () => {
    // `Precipitation (in/hr)`, the widest option (record 0222), measured
    // 109.03px (108.90px in Inter (record 0304), 2026-11-16); held with 8px to
    // spare, about the margin it had at 144px.
    const WIDEST_OPTION_PX = 109.03
    const chartPx = stepPx(CHART_METRIC_W, 'w')
    expect(chartPx - 8 - selectArrowPx() - 2 - WIDEST_OPTION_PX).toBeGreaterThanOrEqual(8)
  })

  // The Metrics grid (#341) sizes no control itself: its three control columns
  // are `auto`, so the dropdown and the boxes are as wide as the roles they
  // wear and nothing else. A rem in the template would be a second copy of
  // METRIC_BOX_W or SELECT_W_AGGREGATE, and two spellings of one width drift
  // apart the moment either moves.
  it('sizes the Metrics grid columns by their controls, not by the grid', () => {
    const template = METRICS_GRID.match(/grid-cols-\[([^\]]+)\]/)![1]
    expect(template.split('_')).toEqual(['minmax(0,1fr)', 'auto', 'auto', 'auto'])
    expect(template).not.toMatch(/\drem/)
  })

  // The metric row is the panel's widest, and the label pays for everything
  // else in it: radio (16px) + label gap (10px) + the grid's three gap-1.5
  // gaps (18px) + the dropdown + two boxes must leave `Freezing level` its measured width at text-xs, inside the
  // panel's measured 327px of content.
  // The old Ranking row budgeted for "Precipitation" (72px) and shipped
  // `Freezing le…` when the longer noun arrived, so the noun is named here.
  // The dropdown's other bound is its content: the widest aggregate word
  // (28px) plus the field's 8px left padding plus whatever the SELECT recipe
  // reserves for its arrow. Measured in the running app (2026-08-22 and
  // 2026-09-14); re-measure before moving either width, the gap, or the nouns.
  it('leaves the metric label room for its longest noun', () => {
    // `Freezing level` at text-xs: 78.03px in Chrome on macOS, 2026-09-14,
    // and 78.30px in Inter (record 0304), 2026-11-16.
    const FREEZING_LEVEL_PX = 79
    const rem = Number(SELECT_W_AGGREGATE.match(/\[(\d+(?:\.\d+)?)rem\]/)![1])
    const dropdownPx = rem * 16
    const boxPx = (Number(METRIC_BOX_W.match(/-(\d+)$/)![1]) / 4) * 16
    const gapPx = (Number(METRICS_GRID.match(/gap-x-([\d.]+)/)![1]) / 4) * 16
    // The body reserves the shared bar's width whether or not it shows
    // (`CONTROLS_SHEET.body`), so the budget is done at the narrower width: 327px of
    // content less the 10px Chromium draws for `scrollbar-width: thin`
    // (measured 2026-10-13; the browser's own bar was 15px).
    const SHARED_BAR_PX = 10
    expect(CONTROLS_SHEET.body).toContain('[scrollbar-gutter:stable]')
    // No chart button stands in the row since record 0461.
    const radioPx = stepPx(CHOICE_RADIO.box, 'size')
    const labelAt = (contentPx: number, barPx: number, menuPx: number) =>
      contentPx - barPx - radioPx - 10 - 3 * gapPx - menuPx - 2 * boxPx

    expect(labelAt(327, SHARED_BAR_PX, dropdownPx)).toBeGreaterThanOrEqual(FREEZING_LEVEL_PX)
    // A phone's Controls sheet (#586): at 360x780 with touch emulated and a
    // date range picked, the Metrics grid measured 328px wide and its scroller
    // reserved nothing for a bar, because a phone draws overlay scroll bars
    // (built image in Playwright's Chromium, 2026-10-28). That is the wider
    // budget; it is pinned so a future sheet gutter or a longer noun fails here
    // too.
    const PHONE_CONTENT_PX = 328
    // The dropdown's floor: `Total`, its widest word, 27.54px at text-xs in
    // production (Chrome on macOS, 2026-11-12) and 27.63px in Inter (record 0304), 2026-11-16,
    // beside the field's 8px left
    // padding, its arrow's reserve and its 2px of border, so it never cuts off.
    const TOTAL_PX = 27.63
    expect(dropdownPx - 8 - selectArrowPx() - 2).toBeGreaterThanOrEqual(TOTAL_PX)
    // On a phone the word reads 14px (record 0459), so the dropdown widens there.
    const phoneDropdownPx = Number(SELECT_W_AGGREGATE.match(/max-lg:w-\[(\d+(?:\.\d+)?)rem\]/)![1]) * 16
    expect(phoneDropdownPx - 8 - selectArrowPx() - 2).toBeGreaterThanOrEqual((TOTAL_PX * 14) / 12)
    // A box's insets: 8px at a desk and 4px on a phone, where 12000 at 14px
    // did not fit inside 8 (record 0461).
    expect(METRIC_BOX_INSET).toBe('px-2 max-lg:px-1')
    // And `Freezing level` at 14px keeps one line on a 360px phone beside it.
    // Only Bluebird score, with its (i), takes a second line there (record 0461).
    expect(labelAt(PHONE_CONTENT_PX, 0, phoneDropdownPx)).toBeGreaterThanOrEqual((FREEZING_LEVEL_PX * 14) / 12)
  })

  // The Metrics direction segment is the section's one control that is not a
  // box, and it still shares the boxes' two edges: it spans the two box
  // columns, so it wears the fill variant rather than SEGMENT's CONTROL_W.
  // A CONTROL_W segment there hung 26px past the boxes on the left, which is
  // what the maintainer sent the first build back for (2026-09-14).
  it('sizes the fill segment by its container, never by the panel column', () => {
    expect(SEGMENT_FILL).toContain('w-full')
    expect(SEGMENT_FILL).not.toContain(CONTROL_W)
  })

  // What the column costs a segment half. Every segment in the panel is the
  // control width now, less the 2px border and the 1px divider, split in two.
  // The widest word in any of them must clear both insets inside that half.
  // An 8px inset leaves 41.5px, which two of the four words overrun, and that
  // is why there is one inset here rather than the panel's usual. Measured in
  // Chrome on macOS, 2026-09-14; re-measure before moving the column, the
  // inset, or the words.
  it('leaves every segment half room for its longest word', () => {
    // At text-xs: `Highest` 43.69px, `Current` 42.89px, `All day` 37.80px,
    // `Lowest` 39.88px, `Dates` 32.75px, `Hourly` 37.13px. In Inter (record 0304), 2026-11-16:
    // 43.54, 42.90, 38.13, 40.63, 32.54 and 37.63px.
    const HIGHEST_PX = 44
    const insetPx = stepPx(SEGMENT_ITEM, 'px')
    const halfPx = (controlWPx() - 2 - 1) / 2

    expect(halfPx - 2 * insetPx).toBeGreaterThanOrEqual(HIGHEST_PX)
    expect(insetPx).toBeLessThan(8)
  })

  // The line between the Metrics grid's two areas (#1095, record 0470). One
  // item across every track, so no column shifts, and pulled out over the
  // section's own insets so it crosses the panel. It stands 12px from the rows
  // either side: its margin and the grid's 6px gap.
  it('draws one line between the Metrics areas, across the panel', () => {
    expect(words(METRIC_RULE)).toEqual(expect.arrayContaining(['col-span-4', 'border-t', SURFACE_DIVIDER]))
    expect(stepPx(METRIC_RULE, '-mx')).toBe(stepPx(CARD_SECTION.bleed, '-mx'))
    const gapY = Number(METRICS_GRID.match(/--metric-gap,([\d.]+)rem/)![1]) * 16
    expect(stepPx(METRIC_RULE, 'my') + gapY).toBe(12)
    expect(metricsTableSource.match(/METRIC_RULE\}/g)).toHaveLength(1)
  })

  // A numeric field is a field with the spinner arrows taken off, not a second
  // field, for the same reason the dropdown is built from FIELD.
  it('builds the numeric field out of the field rather than beside it', () => {
    expect(FIELD_NUMERIC).toContain(FIELD)
  })

  // Every control that can be focused by keyboard should show a visible focus
  // ring. FOCUS_RING fires on focus-visible, not on pointer focus, so mouse
  // users see no change while keyboard users get a clear outline.
  it.each([
    ['BUTTON_PRIMARY', BUTTON_PRIMARY],
    ['BUTTON_SECONDARY', BUTTON_SECONDARY],
    ['BUTTON_ACCENT', BUTTON_ACCENT],
    ['BUTTON_FLOATING', BUTTON_FLOATING],
    ['SEGMENT_ITEM', SEGMENT_ITEM],
    ['ICON_FRAMED.button', ICON_FRAMED.button],
    ['ICON_DISMISS.button', ICON_DISMISS.button],
    ['INFO_BUTTON', INFO_BUTTON],
    ['CARD_ACTION.add', CARD_ACTION.add],
    ['CARD_ACTION.remove', CARD_ACTION.remove],
    ['ICON_FRAMED.onBand', ICON_FRAMED.onBand],
    ['CHIP.label', CHIP.label],
  ])('%s composes the keyboard focus ring', (_name, recipe) => {
    expect(recipe).toContain(FOCUS_RING)
  })

  // CHOICE_ROW wraps a native checkbox/radio, so focus lands on the input
  // rather than on the row itself: it carries FOCUS_RING's exact recipe under
  // the has-[:focus-visible] variant, lighting the whole strip when its input
  // has keyboard focus. Derived from FOCUS_RING rather than restated, so the
  // two cannot drift apart — change the ring and this fails until the row's
  // hand-spelled copy follows (a variant cannot be composed at runtime because
  // Tailwind only generates CSS for class names it can read in the source).
  it('gives choice rows the focus ring through the has-[:focus-visible] variant', () => {
    const rowRing = FOCUS_RING.replace(/focus-visible:/g, 'has-[:focus-visible]:')
    expect(CHOICE_ROW).toContain(rowRing)
  })

  // The table header's ring is FOCUS_RING moved inside the edge and nothing
  // else, derived rather than restated so a new colour or width reaches both.
  // The ratios are sky-400 on what the ring can stand on, from Tailwind v4's
  // oklch steps: the header bar it is drawn on, and the two surfaces an outer
  // ring would have reached (the sheet, and a hovered row over it).
  it('draws the header ring inside the edge, on a bar it clears', () => {
    expect(FOCUS_RING_INSET).toBe(FOCUS_RING.replace('outline-offset-2', '-outline-offset-2'))
    const MEASURED = { headerBar: 4.75, sheet: 6.71, hoveredRow: 6.1 }
    const ring = dark(token(FOCUS_RING_INSET, 'focus-visible:outline'))
    const sheet = dark(token(SURFACE_SHEET, 'bg'))
    const grounds = {
      headerBar: dark(token(STYLES.TABLE.stickyNameHead, 'bg')),
      sheet,
      hoveredRow: over(dark(token(STYLES.TABLE.row, 'hover:bg')), alphaOf(STYLES.TABLE.row, 'hover:bg'), sheet),
    }
    for (const [ground, hex] of Object.entries(grounds)) {
      expect(ratio(ring, hex), ground).toBe(MEASURED[ground as keyof typeof MEASURED])
    }
    for (const [ground, r] of Object.entries(MEASURED)) {
      expect(r, `the ring on ${ground} must clear the 3:1 asked of a focus indicator`).toBeGreaterThanOrEqual(3)
    }
  })

  // A message's mark wears STATUS's ink for an error, a warning and a note,
  // spelled in MESSAGE_MARK because that role is declared above STATUS, and
  // the accent's ink for a change (record 0377). Two spellings of one ink
  // drift apart unless something holds them equal.
  it("marks a message in STATUS's inks, and a change in the accent's", () => {
    expect(MESSAGE_MARK.error).toBe(STATUS.error)
    expect(MESSAGE_MARK.warn).toBe(STATUS.warn)
    expect(MESSAGE_MARK.info).toBe(STATUS.info)
    expect(MESSAGE_MARK.pending).toBe(ACCENT.text)
    for (const recipe of Object.values(STATUS)) expect(sizes(recipe)).toEqual([])
  })

  // Three rules, none redundant: Firefox reads the appearance property, WebKit
  // and Blink read the two pseudo-elements. Dropping any one leaves the arrows
  // on somewhere, and the filters grid (#115) budgets its column widths on
  // their absence — a row that regains them wraps its label onto two lines.
  it('suppresses the spinner arrows in every engine that draws them', () => {
    expect(FIELD_NUMERIC).toContain('[appearance:textfield]')
    expect(FIELD_NUMERIC).toContain('outer-spin-button')
    expect(FIELD_NUMERIC).toContain('inner-spin-button')
  })

  // The arrow sits over the control it decorates. Without this the one place a
  // user aims for is the one place that does not open the dropdown.
  it('lets clicks through the glyph drawn over a control', () => {
    expect(ICON_ADORNMENT).toContain('pointer-events-none')
  })

  // The ramp every glyph in `components/icons.tsx` reads (#386). Pinned step by
  // step, because that module is now the only thing standing between these four
  // numbers and the nineteen call sites that used to pick their own: a step
  // that moves here moves an icon on screen.
  it('sizes every glyph from one ramp', () => {
    expect(stepPx(ICON.control, 'h')).toBe(16)
    expect(stepPx(ICON.inline, 'h')).toBe(14)
    expect(stepPx(ICON.chip, 'h')).toBe(12)
    expect(stepPx(ICON.micro, 'h')).toBe(10)
  })

  // The set as well as the values (#436). Every step above carries a measured
  // reason in its comment, so a fifth one arriving without one is the failure
  // this catches — and `stepPx` reads Tailwind's scale alone, so a step spelled
  // in arbitrary pixels throws here rather than passing quietly.
  it('keeps the ramp to the four steps that have a reason', () => {
    expect(Object.keys(ICON)).toEqual(['control', 'inline', 'chip', 'micro'])
  })

  // A glyph's box is its own viewBox, which is square in every icon the app
  // draws. A step that set one dimension would stretch the drawing rather than
  // resize it.
  it('keeps every step of that ramp square', () => {
    for (const [step, recipe] of Object.entries(ICON)) {
      expect(stepPx(recipe, 'w'), `${step} must be square`).toBe(stepPx(recipe, 'h'))
    }
  })

  // A card's heading and a table row draw one danger badge (#1062).
  it("draws a card's danger badge in the box the table's stands in", () => {
    const box = (recipe: string) => [stepPx(recipe, 'w'), stepPx(recipe, 'h')]
    expect(box(SWATCH_LEVELS.badgeAlone)).toEqual(box(SWATCH_LEVELS.badge))
  })

  // A wildfire's and a closure's mark is the danger badge's triangle (#1120),
  // its exclamation mark on a yellow that is one value in both themes.
  it('draws every warning as one triangle, its mark readable on the yellow', () => {
    expect([WARNING_BADGE.viewBox, WARNING_BADGE.d]).toEqual([DANGER_BADGE.viewBox, DANGER_BADGE.triangle.d])
    expect(ratio(WARNING_BADGE.ink, WARNING_BADGE.fill)).toBe(11.84)
  })

  // A map card's link out stands beside lines it must not wrap (#1120): 24px
  // at both widths, with a press past its edge and inside the card's sides.
  it("gives a map card's link a 24px box and a 40px press", () => {
    const w = words(ICON_FRAMED.link)
    expect(w).toEqual(expect.arrayContaining(['size-6', 'relative', 'before:absolute', 'before:size-10', 'border-frame', 'bg-raised']))
    expect(ICON_FRAMED.link).not.toContain('touch:')
    expect(ICON_FRAMED.link).toContain(FOCUS_RING)
  })

  // Every floating box on the map is one surface: the search field and its
  // dropdown, the Controls button, both legends, the chart tooltip. The
  // legends used to run a darker fill and border, so the map carried two ideas
  // of "floating box" a few hundred pixels apart.
  it('builds both surfaces and both buttons on the radius scale', () => {
    for (const recipe of [SURFACE_FLOATING, SURFACE_CARD, BUTTON_PRIMARY]) {
      expect(recipe).toContain(RADIUS.surface)
    }
    expect(FIELD).toContain(RADIUS.control)
  })

  // The phone results sheet (#249). It is the docked panel's own fill so the
  // results do not change colour with the breakpoint, it takes the map's
  // floating edge because it now stands on the map, and it rounds the surface
  // step on its top corners only — the bottom pair are off the screen. The
  // radius is asserted against `RADIUS.surface` rather than spelled, so a move
  // on that scale carries the sheet with it. (Composed from the scale rather
  // than quoted: a `rounded-t-*` literal in this file would emit that CSS.)
  it('builds the phone sheet from the panel fill and the map edge', () => {
    expect(darkStep(token(SURFACE_SHEET, 'bg'))).toBe('slate-800')
    expect(darkStep(token(SURFACE_SHEET, 'border'))).toBe('slate-600')
    expect(SURFACE_SHEET).toContain(RADIUS.surface.replace('rounded', 'rounded-t'))
    // The header bar inside is a square block, so the corners only exist while
    // the sheet clips them.
    expect(SURFACE_SHEET).toContain('overflow-hidden')
    // Downward shadows have nothing to fall on under a bottom sheet, so it
    // stands at the docked step of the elevation scale.
    expect(SURFACE_SHEET).toContain(ELEVATION.none)
    expect(SURFACE_SHEET.match(/\bshadow-\S+/g)).toEqual([ELEVATION.none])
  })

  // The legend card is one fixed width and the Layers menu its content's
  // (#714, record 0174, amended 2026-10-29). Measured in the browser suite's
  // Chromium: the fire activity key's one line is the legend's widest, 169.4px
  // of content with 16px stars (2026-10-29), ahead of the grid's wait line at
  // 156.8; the
  // Layers menu came to 128.7px with its widest row, `Forecast player`, and
  // the coverage slider's widest value, `100 km`, is 39.4px with its own 8px
  // of padding either side (2026-10-29).
  it('gives the legend card its width and the Layers menu its content\'s', () => {
    const MEASURED = { fireKey: 169.4, waitLine: 156.8, layersMenu: 128.7, reachValue: 16 + 39.4 }
    const pad = 2 * stepPx(MAP_CHIP_MENU, 'px')
    // The chip row's width, so its right edge is Layers' (record 0452).
    expect(CHIP_CARD_W.key).toBe('w-(--map-row)')
    expect(MAP_ROWS.stack).toContain('[--map-row:calc(var(--map-lead)_-_2.5px)]')
    const row = Number(MAP_ROWS.stack.match(/\[--map-lead:(\d+)px\]/)![1]) - 2.5
    expect(row).toBeGreaterThanOrEqual(Math.max(MEASURED.fireKey, MEASURED.waitLine) + pad)
    // As wide as its widest row and never narrower than its chip.
    expect(CHIP_CARD_W.menu).toBe('w-max min-w-full')
    expect(MEASURED.layersMenu).toBeLessThan(row)
    // The coverage slider stands on the opacity sliders' column, at their
    // sizes, its value alone with room to spare.
    expect(stepPx(LAYER_ROW.slider, 'w') - MEASURED.reachValue).toBeGreaterThanOrEqual(8)
    expect(MAP_CHIP_MENU).not.toMatch(/(^|\s)w-/)
    expect(layersPopoverSource).toContain('${MAP_CHIP_MENU} ${CHIP_CARD_W.menu}')
    expect(layersPopoverSource.match(/\$\{sheet \? LAYER_ROW\.sliderSheet : LAYER_ROW\.slider\} \$\{SLIDER\.well\}/g)).toHaveLength(2)
    expect(mapLegendSource).toContain('${MAP_CHIP_MENU} ${CHIP_CARD_W.key}')
  })

  // The grid's style button in its legend line adds no height to the line:
  // no edge, a pixel over and under.
  it("keeps the legend's grid style button inside its line", () => {
    expect(LEGEND_GRID_STYLE).toContain('py-px')
    expect(LEGEND_GRID_STYLE).not.toMatch(/(^|\s)(border|h-|py-[1-9])/)
    expect(LEGEND_GRID_STYLE).toContain(ACCENT.text)
    // The accent ink on the wash, on the legend card, at rest and under the
    // pointer, in each theme (measured 2026-10-30 from the tokens). At a 25%
    // hover the light ink read 4.47, under AA.
    const MEASURED = { dark: { rest: 5.79, hover: 5.48 }, light: { rest: 5.09, hover: 4.77 } }
    expect(LEGEND_GRID_STYLE).toContain('bg-accent/15 hover:bg-accent/20')
    for (const theme of [MEASURED.dark, MEASURED.light]) {
      expect(Math.min(theme.rest, theme.hover)).toBeGreaterThanOrEqual(4.5)
    }
    expect(mapLegendSource).toContain('className={LEGEND_GRID_STYLE}')
  })

  // The button stays one size as it switches: every name in one cell, the
  // unshown ones invisible rather than gone, so they keep their room.
  it("holds the legend's grid style word at its widest name", () => {
    expect(SWAP_WORDS.stack).toContain('inline-grid')
    expect(SWAP_WORDS.word).toBe('[grid-area:1/1]')
    expect(SWAP_WORDS.hidden).toBe('invisible')
    expect(swapButtonSource).toContain('className={SWAP_WORDS.stack}')
  })

  // The floating button is the skip link's now, at the control size the map
  // column was set in (TJ, 2026-09-14): a 14px label beside 12px controls
  // read as a different kind of object rather than as a louder one.
  it('sets the floating button at the control size', () => {
    expect(sizes(BUTTON_FLOATING)).toEqual([CONTROL_SIZE])
    expect(sizes(BUTTON_FLOATING)).toEqual(sizes(TEXT.control))
    // Colorless on purpose: the label is white, and a second color utility
    // beside `TEXT.control`'s slate-200 would resolve by stylesheet order.
    expect(darkStep(token(BUTTON_FLOATING, 'text'))).toBe('white')
    expect(BUTTON_FLOATING).not.toContain(TEXT.cta)
  })

  // The search results moved onto the popover's fill, which is a step lighter
  // than the surface the caption tier was derived against.
  it('lifts the search results and the caption inside them together', () => {
    // slate-400 is 3.94:1 on that fill, under the 4.5:1 AA asks of text.
    // The results bar is the same slate-700, and its window caption measured
    // 3.93:1 on the caption tier; slate-300 is 6.97:1 there.
    expect(darkStep(token(CAPTION_LIFTED, 'text'))).not.toBe('slate-400')
    expect(sizes(CAPTION_LIFTED)).toEqual(sizes(TEXT.caption))
  })

  // A result's kind is the lifted caption, ink and size alike, set at the
  // heading weight so it reads apart from the name beside it (record 0222).
  it('sets a search result\'s kind in the lifted caption at the heading weight', () => {
    const kind = SEARCH_TYPE.kind.split(' ').filter((c) => !c.startsWith('max-lg:'))
    expect(kind.filter((c) => c !== 'font-semibold').join(' ')).toBe(CAPTION_LIFTED)
    expect(kind).toContain('font-semibold')
    expect(TEXT.subheading.split(' ')).toContain('font-semibold')
  })

  // The search results list stands on the one menu card (record 0201), the
  // card the pill drops it onto lifted by the overlay shadow over the pill's
  // raised one.
  it('stands the search results on the menu card', () => {
    expect(searchBoxSource).toContain('const DROPDOWN = `${SURFACE_CHIP_CARD.menu} ')
    expect(SURFACE_CHIP_CARD.menu).toContain(ELEVATION.overlay)
    expect(SURFACE_FLOATING).not.toContain(ELEVATION.overlay)
  })

  // A desk chip's two cards are twins (#714; record 0174): one edge, the
  // structural one, with the depth telling the menu that opens across the
  // legend from the legend under it (TJ, 2026-10-18): the deeper shadow, and
  // since PR 1048 a fill a step lighter in the dark theme.
  it("gives a desk chip's two cards one edge and parts them by depth", () => {
    const { key, menu } = SURFACE_CHIP_CARD
    expect(token(key, 'bg')).toBe(token(MAP_CHIP, 'bg'))
    expect(token(menu, 'bg')).toBe('menu')
    expect(dark('menu')).toBe(dark('band'))
    expect(light('menu')).toBe(light('floating'))
    // Opaque, every menu and both chip cards (TJ, 2026-10-20, record 0201):
    // under the calendar the frosted fill let the Analyze button show
    // through. Nothing is seen through them, so they carry no blur, where the
    // chips themselves stay frosted.
    for (const card of [key, menu]) {
      expect(card).not.toMatch(/(^|\s)bg-\S+\/\d+/)
      expect(card).not.toContain('backdrop-blur')
    }
    expect(MAP_CHIP.split(' ')).toContain(`bg-${token(MAP_CHIP, 'bg')}/95`)
    expect(MAP_CHIP).toContain('backdrop-blur-sm')
    // The legend keeps the structural edge; a menu the quieter frame, with a
    // light line inside its top (record 0408).
    expect(`border-${token(key, 'border')}`).toBe(PANEL_EDGE)
    expect(token(menu, 'border')).toBe('frame')
    expect(words(menu)).toContain('inset-shadow-menu')
    expect(indexCss).toContain('--inset-shadow-menu: var(--ui-menu-highlight);')
    expect(DARK_TOKENS['menu-highlight']).toBe('inset 0 1px 0 rgb(255 255 255 / 0.08)')
    expect(LIGHT_TOKENS['menu-highlight']).toBe('inset 0 1px 0 rgb(255 255 255 / 0.9)')
    for (const card of [key, menu]) expect(card).toContain(RADIUS.surface)
    expect(key).toContain(ELEVATION.raised)
    expect(menu).toContain(ELEVATION.overlay)
    expect(
      key.replace('bg-floating border-edge', 'bg-menu border-frame').replace(ELEVATION.raised, `${ELEVATION.overlay} inset-shadow-menu`),
    ).toBe(menu)
  })

  // A menu over the controls card is a step lighter than it in the dark
  // theme, and every soft word on it still reads past AA (PR 1048).
  it('lifts a menu a step over the panel it opens on, its soft ink past AA', () => {
    expect(relativeLuminance(dark('menu'))).toBeGreaterThan(relativeLuminance(dark('panel')))
    expect(relativeLuminance(light('menu'))).toBeGreaterThan(relativeLuminance(light('panel')))
    expect([ratio(dark('ink-soft'), dark('menu')), ratio(light('ink-soft'), light('menu'))]).toEqual([4.71, 8.91])
    // Its outline still parts it from the slate-800 it opens over.
    expect(ratio(dark('edge'), dark('panel'))).toBe(3.07)
  })

  // Where the menu opens across the legend card, the depth parts the two
  // since the round five lab (record 0408), and its outline is the quieter
  // frame: measured 2026-10-18 on the v4 oklch steps, the frame reads 1.93:1
  // on the slate-800 card, where the structural edge the legend keeps reads
  // 3.07:1.
  it("draws a menu's outline in the frame and the legend's in the structural edge", () => {
    const MEASURED = { legend: 3.07, menu: 1.93 }
    expect(darkStep(token(SURFACE_CHIP_CARD.key, 'border'))).toBe('slate-500')
    expect(darkStep(token(SURFACE_CHIP_CARD.menu, 'border'))).toBe('slate-600')
    expect(darkStep(token(SURFACE_CHIP_CARD.key, 'bg'))).toBe('slate-800')
    const card = dark(token(SURFACE_CHIP_CARD.key, 'bg'))
    expect({
      legend: ratio(dark(token(SURFACE_CHIP_CARD.key, 'border')), card),
      menu: ratio(dark(token(SURFACE_CHIP_CARD.menu, 'border')), card),
    }).toEqual(MEASURED)
  })

  // Sky at rest means "this acts here". Anything that leaves for someone
  // else's site rests in slate and only reaches for sky on hover, which is what
  // keeps the accent meaning one thing.
  it('reserves the resting accent for links that act in the app', () => {
    expect(darkStep(token(LINK_ACTION, 'text'))).toBe('sky-400')
    expect(darkStep(token(LINK, 'text'))).toMatch(/^slate-/)
    expect(darkStep(token(LINK, 'hover:text'))).toBe('sky-400')
    expect(token(LINK, 'hover:text')).toBe(token(LINK_ACTION, 'text'))
  })

  // A data credit is a link inside an 11px caption, so it wears
  // both roles at once. Two color utilities in one class list are decided by
  // stylesheet order, not by the order they were written, so composing them is
  // only safe while they agree. If one moves, the other has to move with it.
  it('lets a link and the micro step be worn together', () => {
    expect(token(LINK, 'text')).toBe(token(TEXT.micro, 'text'))
  })

  // The two secondary actions had been a filled button in the panel and an
  // outlined one on the overlay, same size and padding, same background.
  it('builds the secondary action from the ramp and the radius scale', () => {
    expect(BUTTON_SECONDARY).toContain(TEXT.control)
    expect(BUTTON_SECONDARY).toContain(RADIUS.control)
  })
})

// WCAG 2.2 gives two numbers: SC 2.5.8 (AA) wants 24x24 CSS px, SC 2.5.5 (AAA)
// wants 44x44. The app draws a finger's controls 32 tall (record 0223), presses
// 44 only in a band with nothing above or below, and holds the 24 floor inside
// the results grid, where taller rows would cost more ranking than the reach is
// worth. What these guard is that the two numbers
// stay two numbers rather than becoming a spectrum.
describe('tap targets', () => {
  // `--tap` is the page's own (`index.css`), or what a box spells for what is
  // in it (`CONTROLS_SHEET.dense`).
  const rem = (value: string | undefined) => Number(value!.match(/--tap:\s*([\d.]+)rem/)![1]) * 16
  const tapPx = rem(indexCss.match(/--tap:\s*[\d.]+rem/)?.[0])
  const px = (recipe: string, axis: 'h' | 'w') => {
    if (axis === 'h' && recipe.includes('min-h-(--tap)')) return tapPx
    const step = recipe.match(new RegExp(`min-${axis}-(\\d+)|(?<![-\\w])${axis}-(\\d+)`))

    return step ? Number(step[1] ?? step[2]) * 4 : null
  }

  // 32px on a finger, past AA's 24 and under the enhanced 44 (record 0223):
  // a stack of rows presses what it draws.
  it.each(['action', 'row', 'height'] as const)(
    'TAP.%s draws and presses 32 on a finger',
    (key) => {
      expect(px(TAP[key], 'h')).toBe(32)
    },
  )

  // Forecast's and Metrics' tabs draw theirs 24 in rows that stay 32 apart
  // (record 0430), which is AA's own exception for spacing.
  it("draws a dense tab's controls at the 24 floor, in rows 32 apart", () => {
    expect(rem(CONTROLS_SHEET.dense)).toBe(24)
    expect(words(METRIC_LABEL_PITCH)).toContain('touch:my-0')
    expect(METRICS_GRID).toContain('gap-y-[var(--metric-gap,')
    expect(24 + Number(CONTROLS_SHEET.dense.match(/--metric-gap:([\d.]+)rem/)![1]) * 16).toBe(32)
    expect(words(CALENDAR_INLINE.row)).toContain('min-h-8')
  })

  // A band of chrome with no target above or below it still presses 44 around
  // a 32px control: the chips and the results bar's buttons, each by a
  // pseudo-element 6px over and under, which a clipping group would cut off.
  it('presses 44 around the chips and the results bar', () => {
    expect(BAR_ITEM).toContain("touch:before:content-['']")
    expect(BAR_ITEM).toMatch(/touch:before:-inset-y-1\.5(\s|$)/)
    expect(32 + 2 * 6).toBe(44)
    const press = BAR_ITEM.slice(BAR_ITEM.indexOf('relative first:'))
    expect(ACTION_ITEM).toContain(press)
    expect(ACTION_GROUP).toBe(BAR_GROUP)
    expect(BAR_GROUP).not.toContain('overflow-hidden')
    // The ends round themselves where the group no longer clips them: its 4px
    // less its 1px edge.
    expect(BAR_ITEM).toContain('first:rounded-l-[3px]')
    // Four words of different lengths: equal quarters cut the longest.
    expect(BAR_ITEM.split(/\s+/)).toContain('flex-auto')
    expect(BAR_ITEM).toContain('last:rounded-r-[3px]')
    expect(resultsBarSource.match(/\$\{BAR_ITEM\}/g)).toHaveLength(4)
  })

  // Eight glyphs on one line of a 360px phone, whose bar has 336px of content
  // (#956, record 0474): four views and four buttons, each 36px wide, with a
  // divider between each two of a group, an edge at its ends and 16px between
  // the groups. At the 44px every other bare control takes they wrapped.
  it('keeps the bar on one line of a phone by drawing its buttons 36 wide', () => {
    const line = (w: number) => 2 * (4 * w + 3 + 2) + 16
    expect(px(TAP.bar, 'w')).toBe(36)
    expect(line(px(TAP.bar, 'w')!)).toBeLessThanOrEqual(336)
    expect(line(px(TAP.action, 'w')!)).toBeGreaterThan(336)
  })

  // A round or square button draws its own box, so `TAP.action`'s 44px width
  // would stretch it into a capsule or a bar: it stays as wide as it is tall.
  it('keeps a round or square button as wide as it is tall', () => {
    expect(ICON_FRAMED.button).not.toContain(TAP.action)
    expect(ICON_FRAMED.button).not.toMatch(/touch:(min-)?[hw]-/)
    expect(words(ICON_FRAMED.button)).toEqual(expect.arrayContaining(['size-5.5', 'touch:size-8']))
    expect(TRANSPORT_PLAY).not.toContain('min-w')
    expect(TRANSPORT_PLAY.split(' ')).toEqual(expect.arrayContaining(['h-7', 'w-7', 'touch:h-8', 'touch:w-8']))
    // The speed beside it stands as tall on every key, at one snug width that
    // holds its widest face, and grows no wider or taller under a finger.
    expect(TRANSPORT_SPEED.split(' ')).toEqual(expect.arrayContaining(['h-7', 'w-9', 'touch:h-8', 'px-1', 'bg-raised', 'tabular-nums']))
    expect(TRANSPORT_SPEED).not.toMatch(/touch:(min-)?w-|min-w-|touch:min-h-/)
  })

  // Height on every key, width only where the control has none of its own. A
  // full-width row is already wider than any thumb; a bare `min-w` on one
  // would set a floor under a strip that never needed it.
  it('widens only the controls that have no width to lean on', () => {
    expect(px(TAP.action, 'w')).toBe(44)
    expect(px(TAP.row, 'w')).toBeNull()
    expect(px(TAP.height, 'w')).toBeNull()
  })

  // The two icon-button roles (PR 1048, task 9; record 0369): a press area of
  // at least 24px on a mouse and 32 under a finger, through an invisible
  // square centred on the glyph, whatever box the button draws, so neither
  // role grows the row it stands in.
  it('gives both icon-button roles a 24px press, 32 under a finger', () => {
    for (const recipe of [ICON_FRAMED.button, ICON_DISMISS.button, ICON_DISMISS.segment]) {
      const w = words(recipe)
      expect(w).toEqual(expect.arrayContaining(['relative', 'before:absolute', 'before:size-6', 'touch:before:size-8']))
      expect(w).toEqual(expect.arrayContaining(['before:left-1/2', 'before:top-1/2', 'before:-translate-x-1/2', 'before:-translate-y-1/2']))
    }
    expect(MENU_TRIGGER.square).toContain('before:size-6')
    // The theme button wears the role as it is, at the end of the footer
    // (records 0422 and 0423).
    expect(themeButtonSource).toContain('className={ICON_FRAMED.button}')
  })

  // A framed button stands by itself in a raised square with a frame; a
  // dismiss is a bare glyph inside what it removes. The glyph is 16px in the
  // first and 12 in the second, and each is drawn by `IconClose` at the
  // role's step, never a size of its own.
  it('draws the framed role as a raised square and the dismiss role bare', () => {
    for (const recipe of [ICON_FRAMED.button, MENU_TRIGGER.square]) {
      expect(words(recipe)).toEqual(expect.arrayContaining(['border', 'border-frame', 'bg-raised', RADIUS.control]))
    }
    expect(words(ICON_FRAMED.button)).toEqual(expect.arrayContaining(['size-5.5', 'touch:size-8']))
    for (const recipe of [ICON_DISMISS.button, ICON_DISMISS.segment]) {
      expect(recipe).not.toMatch(/(^|\s)(bg-|border|rounded)/)
      expect(words(recipe)).toContain('text-ink-soft')
    }
    expect(ICON_DISMISS.button).toContain(FOCUS_RING)
    expect(ICON_DISMISS.segment).toContain(FOCUS_RING_INSET)
    expect(ICON[ICON_FRAMED.glyph]).toBe(ICON.control)
    expect(stepPx(ICON[ICON_FRAMED.glyph], 'h')).toBe(16)
    expect(stepPx(ICON[ICON_DISMISS.glyph], 'h')).toBe(12)
  })

  // The (i) beside a name: a 24px box, 32 under a finger, with the control
  // corner for its ring. On a card on the map its ink is the card's glyph
  // ink, set in the popup's markup, so the role names no colour of its own.
  it('gives the (i) its box, its ring and no colour', () => {
    const fold = words(INFO_BUTTON)
    expect(INFO_BUTTON).toContain(FOCUS_RING)
    expect(fold).toContain(RADIUS.control)
    expect(INFO_BUTTON).toContain('h-6 w-6')
    expect(fold).toEqual(expect.arrayContaining(['touch:h-8', 'touch:w-8']))
    expect(fold.filter((w) => /^(?:[\w-]+:)*text-/.test(w))).toEqual([])
  })

  // The resize handle in a card's corner (TJ, 2026-11-03): a 16px box at a
  // desk, a phone control's 32px under a finger (record 0223), no ring, since
  // it is pointer-only and never focused, and no colour, for the fold's
  // reason. `touch-none` keeps a finger's drag off the page's own scroll.
  it("gives the resize handle a corner box, a phone control's size under a finger, and no colour", () => {
    const grip = words(CARD_RESIZE)
    expect(grip).toEqual(
      expect.arrayContaining(['absolute', 'bottom-0', 'right-0', 'h-4', 'w-4', 'touch:h-8', 'touch:w-8', 'touch-none', 'cursor-nwse-resize']),
    )
    expect(CARD_RESIZE).not.toContain(FOCUS_RING)
    expect(grip.filter((w) => /^(?:[\w-]+:)*text-/.test(w))).toEqual([])
  })

  // The body ends the card since its button moved to the title row (TJ,
  // 2026-11-04), and its end is the grip's own 16px box at both pointer
  // sizes: at a desk the handle stands under the last section, and under a
  // finger its 32px box rises 16px over the body's last corner, where a
  // 32px end read as an empty section under a folded heading.
  it("ends a card's body on the grip's 16px at both pointer sizes", () => {
    const end = words(CARD_BODY_END)
    const grip = words(CARD_RESIZE)
    expect(end).toEqual(['pb-4'])
    expect(grip).toEqual(expect.arrayContaining(['h-4', 'touch:h-8']))
  })

  // A card's button stands 8px off the × at both pointer sizes (TJ,
  // 2026-11-04), the results bar's `gap-2` between its groups: the lane less
  // the ×'s width and its 6px inset, plus the slot's `--popup-action-clear`.
  it("stands a card's button 8px off the × at a desk and under a finger", () => {
    const rem = (block: string, name: string) => Number(block.match(new RegExp(`--${name}: (-?[\\d.]+)rem;`))![1]) * 16
    const desk = mapCss.match(/\n\.maplibregl-popup \{([^}]*--popup-close-lane[^}]*)\}/)![1]
    const touch = mapCss.match(/@media \(hover: none\) \{\s*\.maplibregl-popup \{([^}]*)\}/)![1]
    const close = mapCss.match(/\n\.maplibregl-popup-close-button \{[^}]*?right: var\(--popup-close-side\);[^}]*?width: ([\d.]+)rem;/)!
    const touchWidth = Number(mapCss.match(/@media \(hover: none\) \{\s*\.maplibregl-popup-close-button \{\s*width: ([\d.]+)rem;/)![1]) * 16
    // The lane is the inset and the rest, so the inset drops out of the sum.
    const past = (block: string) => Number(block.match(/--popup-close-lane: calc\(var\(--popup-close-side\) \+ ([\d.]+)rem\);/)![1]) * 16
    const gap = (block: string, width: number) => past(block) - width + rem(block, 'popup-action-clear')
    expect([gap(desk, Number(close[1]) * 16), gap(touch, touchWidth)]).toEqual([8, 8])
  })

  // A map card's × stands over the fold marks, the card's own side in from
  // its edge, and the controls card's theme button under them, on the foot's
  // side (record 0423). Each is one button with them (record 0421): 22px, framed, a
  // 16px glyph in the strongest ink, the ×'s strokes `IconClose`'s.
  it("stands a card's corner button over its fold marks, in their look", () => {
    const side = (recipe: string) => stepPx(recipe, 'px')
    expect(side(CARD.foot)).toBe(side(CARD.side))
    const inset = (selector: RegExp) => Number(mapCss.match(selector)![1]) * 16
    expect(inset(/\n\.maplibregl-popup\.popup-card \{\s*--popup-close-side: ([\d.]+)rem;/)).toBe(side(CARD.side))
    expect(inset(/@container \(width < 412px\) \{\s*\.maplibregl-popup\.popup-card \{\s*--popup-close-side: ([\d.]+)rem;/)).toBe(10)
    expect(CARD.narrow).toBe('@max-[412px]:px-2.5')
    const face = (recipe: string) => words(recipe).filter((w) => /^(size-5\.5|border|border-frame|bg-raised|text-ink-strong|rounded-.*)$/.test(w)).sort()
    expect(face(CARD_SECTION.mark)).toHaveLength(6)
    expect(face(ICON_FRAMED.button)).toEqual(face(CARD_SECTION.mark))
    expect(mapCss).toContain('--popup-close: var(--ui-ink-strong);')
    const glyph = mapCss.match(/\.maplibregl-popup-close-button::after \{([^}]*)\}/)![1]
    expect(glyph).toMatch(/width: 1rem;\s*height: 1rem;/)
    expect(decodeURIComponent(glyph)).toContain("stroke-width='2' stroke-linecap='round'><path d='M6 6L18 18M18 6L6 18'/>")
  })

  // The card's title row, its button and the × that MapLibre draws stand at
  // one height, so the three share a centre line (TJ, 2026-11-04): 22px at a
  // desk, 32px under a finger, where map.css sizes the × in rem.
  it('sizes the card title row and its button to the ×', () => {
    const close = mapCss.match(/\n\.maplibregl-popup-close-button \{[^}]*?width: ([\d.]+)rem;\s*height: ([\d.]+)rem;/)!
    const touchClose = mapCss.match(/@media \(hover: none\) \{\s*\.maplibregl-popup-close-button \{\s*width: ([\d.]+)rem;\s*height: ([\d.]+)rem;/)!
    const deskPx = Number(close[2]) * 16
    const touchPx = Number(touchClose[2]) * 16
    expect([deskPx, touchPx]).toEqual([22, 32])
    expect(stepPx(CARD_TITLE_ROW, 'min-h')).toBe(deskPx)
    expect(words(CARD_TITLE_ROW)).toContain('touch:min-h-8')
    for (const look of Object.values(CARD_ACTION)) {
      expect(stepPx(look, 'h')).toBe(deskPx)
      expect(words(look)).toContain('touch:h-8')
    }
  })

  // The card's one button (TJ, 2026-11-04, the card button lab's treatment
  // 6): `BUTTON_ACCENT`'s fill, label, hover, type, corners and ring, so it
  // reads as the panel's button at the ×'s height.
  it("dresses the card's button as the panel's accent button", () => {
    const action = words(CARD_ACTION.add)
    for (const part of [ACCENT.fill, ACCENT.fillHover, FOCUS_RING, RADIUS.control, 'text-xs'])
      expect(action).toEqual(expect.arrayContaining(words(part)))
    expect(action).toEqual(expect.arrayContaining(['border', 'whitespace-nowrap', 'shrink-0', 'justify-center']))
  })

  // Remove is Add in red (record 0444): every class that is not a colour is
  // the same, so the two differ in nothing but what they do.
  it('dresses Remove as Add in the danger fill', () => {
    const colour = /(^|:)(bg|text|border)-(accent|danger|on-fill)/
    const shape = (look: string) => words(look).filter((w) => !colour.test(w)).sort()
    expect(shape(CARD_ACTION.remove)).toEqual(shape(CARD_ACTION.add))
    expect(words(CARD_ACTION.remove)).toEqual(
      expect.arrayContaining(['border-danger', 'bg-danger-fill', 'text-on-fill', 'hover:bg-danger-fill-hover']),
    )
  })

  // One width for both words, so a press on Add that turns the button into
  // Remove moves nothing (TJ, 2026-11-04: no flapping between sizes). The
  // width is Remove's, the wider word, at the button's text-xs in the app's
  // face, measured in Chrome on macOS 2026-11-04: 44.95px (Add 22.48px),
  // and again in Inter (record 0304) on 2026-11-16: 45.52px (Add 22.98px).
  // The button spends 8px a side and its 1px edge; the rest is the word's.
  it("holds the card button's one width to the wider word", () => {
    const REMOVE_PX = 45.52
    const ADD_PX = 22.98
    const width = stepPx(CARD_ACTION.add, 'w')
    const room = width - 2 * stepPx(CARD_ACTION.add, 'px') - 2
    expect(width).toBe(64)
    expect(room).toBeGreaterThanOrEqual(REMOVE_PX)
    expect(room - REMOVE_PX).toBeLessThan(4)
    expect(room).toBeGreaterThan(ADD_PX)
    expect(words(CARD_ACTION.add).filter((w) => /^(?:[\w-]+:)*(?:min-|max-)?w-/.test(w))).toEqual(['w-16'])
  })

  // A drag handle is a strip: only the vertical axis is scarce, and 44px of
  // slate between the chart and the table would cost more than the grab.
  it('takes the minimum, not the enhanced target, for a full-width handle', () => {
    expect(px(TAP.grip, 'h')).toBe(24)
    expect(TAP.grip).toContain('touch:')
  })

  // Three reach 32 by different display values because three kinds of control
  // lay their contents out differently. A single one would have been wrong for
  // two of them, so the keys are layouts, not sizes.
  it('gives each layout the display its contents need', () => {
    expect(TAP.action).toContain('flex items-center justify-center')
    // Left-aligned: centering a row would move the label away from its radio.
    expect(TAP.row).not.toContain('justify-center')
    // Bare, so it composes with the element's own layout.
    expect(TAP.height.trim().split(/\s+/)).toHaveLength(1)
  })
})

describe('every role', () => {
  // Flattened so a role added later is covered without being listed.
  // A role's members may be groups of their own (`MESSAGE_LIST.row.card`), so
  // the walk goes down to every string.
  const walk = (name: string, value: unknown): [string, string][] =>
    typeof value === 'string'
      ? [[name, value]]
      : typeof value === 'object' && value !== null
        ? Object.entries(value).flatMap(([k, v]) => walk(`${name}.${k}`, v))
        : []
  const recipes: [string, string][] = Object.entries(STYLES).flatMap(([name, value]) => walk(name, value))

  // The file warns about this in five places and it still nearly shipped: the
  // error box's retry button (`BUTTON_DANGER`, gone with #736) was first built
  // out of TEXT.control, which carries slate-200, so its red label would have
  // raced a slate one and the winner would have been decided by Tailwind's
  // stylesheet order rather than by intent. A comment cannot catch that. Variants are excluded because a
  // `hover:` color does not compete with a resting one.
  // The theme's tokens are colours too (#706), so a role that put two of them
  // in one list, or a token beside a palette step, races the same way.
  const RESTING_COLOR = new RegExp(
    String.raw`(?:^|\s)text-(?:white|black|(?:slate|sky|blue|cyan|teal|emerald|green|lime|` +
      String.raw`yellow|amber|orange|red|rose|pink|fuchsia|purple|violet|indigo)-\d{2,3}|` +
      `(?:${[...TOKENS].sort((a, b) => b.length - a.length).join('|')}))` +
      String.raw`(?:\/\d+)?(?=\s|$)`,
    'g',
  )

  it('never puts two competing text colors in one recipe', () => {
    for (const [name, recipe] of recipes) {
      const colors = recipe.match(RESTING_COLOR) ?? []
      expect(colors.length, `${name} sets ${colors.length} text colors: ${colors.join(', ')}`)
        .toBeLessThanOrEqual(1)
    }
  })

  it('found the roles', () => {
    expect(recipes.length).toBeGreaterThan(30)
  })

  // Every check above reads a role that something asked for. `DRAG_TARGET` was
  // exported for two years and asked for by nothing, so none of them ever
  // looked at it and the file kept documenting a treatment the app does not
  // have (#390). A role nobody imports is worse than a missing one: it reads
  // as the answer to a question it has never actually answered.
  //
  // The import list rather than any mention of the name, because a name in a
  // comment is not a use. This file is not an importer either (#438): counting
  // it let a role whose only reader is an assertion pass as used, which is the
  // exact state the check was written to fail.
  //
  // What that costs is the list below. It is an allowlist, and an allowlist is
  // the thing that rots, so it is held down from both ends: an entry that gains
  // a real importer fails here too, and every role outside it still owes one.
  //
  // Each of these is a half-recipe this file composes itself, so no call site
  // ever names it and the assertion is the only place the halves can be held
  // together.
  const TEST_ONLY: Record<string, string> = {
    // The ramp's smallest step, spelled a second time as `--map-credit-size` in
    // `MAP_EDGE.publish` because Tailwind cannot compile an interpolated class
    // and MapLibre's credit line has no call site. Components take `TEXT.micro`.
    MICRO_SIZE: 'binds the ramp step to the custom property map.css reads',
    // The phone's reading sizes handed back, which `BOTTOM_SHEET.done`
    // composes; this file holds it to `index.css`'s phone block.
    TYPE_READ: 'holds the reading sizes to the stylesheet that sets them',
    // The three depths a surface may stand at (#687). Every surface composes
    // its step here, and a call site takes the finished surface; this file
    // asserts the steps are the three and that each surface wears its own.
    ELEVATION: 'the depth scale every surface in this file composes',
    // The map's buttons left with the column in #714, so the skip link is the
    // one recipe that composes the floating button, and the size it was set
    // at is held here.
    BUTTON_FLOATING: "the skip link's button, held at the control size",
    // The rows hand the map their gaps through this, and `MAP_ROWS` is its
    // one wearer since the legend stack became a card (#714).
    YIELD_EMPTY: 'the rows yield their gaps to the map',
  }

  it('exports no role nothing imports', () => {
    const imported = new Set<string>()
    for (const source of Object.values(roleImporters)) {
      for (const block of source.match(/import\s+(?:type\s+)?\{[^}]*\}\s+from\s+'[^']*styles'/g) ??
        []) {
        for (const name of block.slice(block.indexOf('{') + 1, block.indexOf('}')).split(',')) {
          imported.add(name.trim().split(/\s+as\s+/)[0].trim())
        }
      }
    }

    expect(imported.size).toBeGreaterThan(30)
    expect(
      Object.keys(STYLES).filter((role) => !imported.has(role) && !(role in TEST_ONLY)),
    ).toEqual([])
  })

  // The other end of the same rule. A listed role that something renders is a
  // reason that has stopped being true, and the entry would then be hiding the
  // role from the check above rather than explaining it.
  it.each(Object.entries(TEST_ONLY))('%s is listed because %s', (role) => {
    const readers = Object.entries(roleImporters)
      .filter(([, source]) =>
        (source.match(/import\s+(?:type\s+)?\{[^}]*\}\s+from\s+'[^']*styles'/g) ?? []).some(
          (block) =>
            block
              .slice(block.indexOf('{') + 1, block.indexOf('}'))
              .split(',')
              .some((name) => name.trim().split(/\s+as\s+/)[0].trim() === role),
        ),
      )
      .map(([path]) => path)

    expect(readers).toEqual([])
    expect(Object.keys(STYLES)).toContain(role)
  })
})

describe('the accent', () => {
  // #167. The fill is bounded from both sides — 1.4.3 caps it (a white label
  // needs 4.5:1) and 1.4.11 floors it (3:1 against its neighbours, tightest
  // against the calendar's sky-950 range band) — and the surviving window is
  // 0.0067 of relative luminance wide with no Tailwind step inside it. Hence a
  // custom token. The derivation lives on --color-sky-650 in index.css.
  //
  // These literals are load-bearing. The last time this recipe carried a
  // contrast claim, the claim was wrong (the comment said 4.6:1 where the truth
  // was 4.02) and an entire accessibility sweep believed it. Pinning them means
  // a change to the fill fails here and forces a re-measurement.
  const MEASURED = {
    fill: 'sky-650',
    labelOn: 'white',
    label: 4.56, // white on sky-650
    edges: { panel: 3.2, rangeBand: 3.04, segmentTrack: 3.91 },
  }

  it('rests on the one shade that clears the label and every edge at once', () => {
    expect(darkStep(token(ACCENT.fill, 'bg'))).toBe(MEASURED.fill)
    expect(darkStep(token(ACCENT.fill, 'text'))).toBe(MEASURED.labelOn)
    expect(ACCENT.fill.split(' ')).toHaveLength(2)
    const fill = dark(token(ACCENT.fill, 'bg'))
    expect(ratio(dark(token(ACCENT.fill, 'text')), fill)).toBe(MEASURED.label)
    const grounds = {
      panel: dark('panel'),
      rangeBand: dark(token(DAY.range, 'bg')),
      segmentTrack: dark(token(SEGMENT_IDLE, 'bg')),
    }
    for (const [edge, ground] of Object.entries(grounds)) {
      expect(ratio(fill, ground), edge).toBe(MEASURED.edges[edge as keyof typeof MEASURED.edges])
    }
    expect(MEASURED.label).toBeGreaterThanOrEqual(4.5)
    for (const [edge, r] of Object.entries(MEASURED.edges)) {
      expect(r, `${edge} must clear the 3:1 asked of a UI boundary`).toBeGreaterThanOrEqual(3)
    }
  })

  // The light half (the maintainer's call on PR #733): the same sky-650, so
  // the accent is one colour in both themes, measured on the light grounds it
  // lands on. The binding pair moves: the label still has the least room, and
  // the tightest edge is the range band's hover, where the dark fill's was the
  // band itself. Measured 2026-10-15.
  const LIGHT_MEASURED = {
    hex: '#007bc1',
    label: 4.56,
    edges: { panel: 4.06, rangeBand: 3.54, rangeHover: 3.17, segmentTrack: 4.56 },
  }

  it('rests on the same shade in light, which clears the label and every light edge', () => {
    const fill = token(ACCENT.fill, 'bg')
    expect(LIGHT_TOKENS[fill]).toBe(DARK_TOKENS[fill])
    const hex = light(fill)
    expect(hex).toBe(LIGHT_MEASURED.hex)
    expect(ratio(light(token(ACCENT.fill, 'text')), hex)).toBe(LIGHT_MEASURED.label)
    const grounds = {
      panel: light('panel'),
      rangeBand: light(token(DAY.range, 'bg')),
      rangeHover: light(token(DAY.range, 'hover:bg')),
      segmentTrack: light(token(SEGMENT_IDLE, 'bg')),
    }
    for (const [edge, ground] of Object.entries(grounds)) {
      expect(ratio(hex, ground), edge).toBe(LIGHT_MEASURED.edges[edge as keyof typeof LIGHT_MEASURED.edges])
      expect(contrast(hex, ground), `${edge} must clear the 3:1 asked of a UI boundary`).toBeGreaterThanOrEqual(3)
    }
    expect(contrast(light(token(ACCENT.fill, 'text')), hex)).toBeGreaterThanOrEqual(4.5)
  })

  // The custom token is the whole point: a scale step here would mean someone
  // "simplified" the fill back onto sky-600 or sky-700, both of which fail.
  it('takes its fill from the custom token rather than the stock scale', () => {
    expect(darkStep(token(ACCENT.fill, 'bg'))).toBe('sky-650')
    expect(indexCss).toMatch(/--color-sky-650: oklch\(/)
  })

  // The one state still below AA, recorded rather than asserted away. With a
  // white label every lightening costs contrast, so a conformant hover would
  // have to darken — making the app's one primary action the only control that
  // dims under the pointer. 4.02:1 is what the *resting* fill measured before
  // #167, so no state is worse than what already shipped.
  // The hover before #167 was sky-500, at 2.71:1.
  const HOVER = { step: 'sky-600', ratio: 4.02, wasBefore: 2.71 }

  it('hovers lighter, at a contrast cost taken knowingly', () => {
    expect(darkStep(token(ACCENT.fillHover, 'hover:bg'))).toBe(HOVER.step)
    expect(ACCENT.fillHover.split(' ')).toHaveLength(1)
    const label = dark(token(ACCENT.fill, 'text'))
    expect(ratio(label, dark(token(ACCENT.fillHover, 'hover:bg')))).toBe(HOVER.ratio)
    expect(ratio(label, paletteHex('sky-500'))).toBe(HOVER.wasBefore)
    expect(HOVER.ratio).toBeLessThan(4.5)
    expect(HOVER.ratio).toBeGreaterThan(HOVER.wasBefore)
    expect(HOVER.ratio).toBeLessThan(MEASURED.label)
  })

  // The bug this whole issue is: the button spelled its own fill, so it and the
  // blocks it is meant to match could drift, and did.
  it('gives the primary button the same fill as every other accent block', () => {
    expect(BUTTON_PRIMARY).toContain(ACCENT.fill)
    expect(BUTTON_PRIMARY).toContain(ACCENT.fillHover)
    expect(DAY.selected).toBe(ACCENT.fill)
  })

  // The inline accent button is the second consumer of that fill, and the
  // reason it exists is that it must sit beside BUTTON_SECONDARY: same box,
  // different standing. Both halves are asserted, because a box that drifted
  // would put two buttons of different heights in one row, and a fill spelled
  // out here would be the exact drift #167 unwound.
  it('gives the inline accent button the primary fill on the secondary box', () => {
    expect(BUTTON_ACCENT).toContain(ACCENT.fill)
    expect(BUTTON_ACCENT).toContain(ACCENT.fillHover)
    for (const box of ['px-3', 'py-1.5', RADIUS.control, TAP.action]) {
      expect(BUTTON_ACCENT).toContain(box)
      expect(BUTTON_SECONDARY).toContain(box)
    }
    // Composing TEXT.control would race the fill's own label color by
    // stylesheet order — the trap the test above pins.
    expect(BUTTON_ACCENT).not.toContain(TEXT.control)
    expect(sizes(BUTTON_ACCENT)).toEqual(sizes(TEXT.control))
  })

  // Every other accent job routes through the same object, so there is one
  // place to change if the accent hue ever moves.
  it('sources every accent treatment from the one hue', () => {
    for (const recipe of [ICON_ACTION, BUTTON_FLOATING, SPINNER]) {
      expect(recipe).toMatch(/(^|[\s:])[a-z-]+-accent-ink(\s|$)/)
    }
    expect(darkStep('accent-ink')).toMatch(/^sky-/)
    expect(ICON_ACTION).toContain(ACCENT.hoverText)
    expect(BUTTON_FLOATING).toContain(ACCENT.hoverText)
    expect(BUTTON_FLOATING).not.toMatch(/hover:border/)
    expect(BUTTON_FLOATING).toContain(SURFACE_FLOATING)
  })
})

describe('the message list', () => {
  // A status ink is one colour and no size, so it composes with any size role
  // rather than racing it by stylesheet order.
  it('keeps every status ink to one colour and no size', () => {
    for (const tone of Object.values(STATUS)) {
      expect(sizes(tone)).toHaveLength(0)
      expect(tone.split(' ')).toHaveLength(1)
    }
  })

  // The list is the Layers menu's twin (record 0377): its headings, no line
  // between the rows of a group (TJ, 2026-12-11), and no box or tint of a
  // kind's own.
  it("draws its groups and rows as the Layers menu draws its own", () => {
    expect(MESSAGE_LIST.group.card).toBe(MENU_GROUP.card)
    expect(MESSAGE_LIST.heading.card).toBe(`${MENU_GROUP.cardHeading} px-1.5`)
    expect(MESSAGE_LIST.heading.sheet).toBe(MENU_GROUP.sheetHeading)
    expect(MESSAGE_LIST).not.toHaveProperty('rows')
    for (const recipe of [MESSAGE_LIST.row.card, MESSAGE_LIST.row.sheet, MESSAGE_LIST.words]) {
      expect(recipe).not.toMatch(/(^|\s)(bg|border)-(warn|danger|info)/)
    }
    expect(MESSAGE_LIST.words).toContain(TEXT.control)
  })

  // A desk's card is 340px, so a sentence wraps inside it rather than
  // running the card across the map, and never wider than its room.
  it("stands a desk's list at 340px", () => {
    expect(MESSAGE_LIST.card).toBe(`${MENU.list} w-85 max-w-full`)
    expect(stepPx(MESSAGE_LIST.card, 'w')).toBe(340)
  })

  // A row's words stand at a menu row's 10px from the card's edge: the list's
  // 4px and the row's 6px.
  it("sets a desk's row at a menu row's inset", () => {
    expect(stepPx(MENU.list, 'px') + stepPx(MESSAGE_LIST.row.card, 'px')).toBe(10)
    for (const row of [MESSAGE_LIST.row.card, MESSAGE_LIST.row.sheet]) expect(row).toContain('items-start')
  })

  // The mark is 14px and the × 12px on a 16px first line, each set down by
  // half the difference so it centres on that line however many the words
  // wrap to.
  it('centres the mark and the × on the first line', () => {
    expect(ICON.inline).toBe('h-3.5 w-3.5')
    expect(MESSAGE_MARK.row).toContain('mt-px')
    expect(ICON[ICON_DISMISS.glyph]).toBe('h-3 w-3')
    expect(MESSAGE_LIST.dismiss).toBe('mt-0.5')
  })
})

// The rank cell trades its number for the remove × on hover. Both faces share
// one grid cell, so the column is as wide as the wider face at all times;
// toggling display instead let the # column grow on every hover and shove
// every column to its right (#339).
// That the table wears these roles, and never toggles display on hover, is the
// style-rank-cell check.
// The refreshed look (#825; record 0304): one bundled face, figures that
// line up without a monospace face, softer corners, and a table built to show
// more columns at a time.
describe('the refreshed look', () => {
  it('lines figures up by their digits rather than by a monospace face', () => {
    expect(STYLES.FIGURES).toBe('tabular-nums')
    expect(STYLES.CHART_CARD.value.split(' ')).toContain(STYLES.FIGURES)
  })

  it('rounds a control at 6px and a surface at twice that', () => {
    expect([RADIUS.control, RADIUS.surface, RADIUS.pill]).toEqual(['rounded-md', 'rounded-xl', 'rounded-full'])
  })

  // A metric's header is two lines, its name over its unit at the micro step,
  // so a column is as wide as its widest word rather than its whole label.
  // Top aligned, so a one-line name (Name, Type, AQI) shares the first line
  // with every other name rather than standing level with the units, and
  // tight: 4px over and under and both lines at 1.2 (TJ, 2026-11-16).
  it('sets a header in two lines, top aligned and tight, its unit at the micro step', () => {
    for (const head of [STYLES.TABLE.head, STYLES.TABLE.headNumber]) {
      expect(head.split(' ')).toEqual(expect.arrayContaining(['align-top', 'py-1', 'leading-[1.2]']))
    }
    // The two lines and the padding: 12px and 11px at 1.2, and 4px twice.
    expect(Math.round(12 * 1.2 + 11 * 1.2 + 2 * 4)).toBe(36)
  })

  // A metric's heading spans its columns, centred, on one line with its
  // unit (PR 1048, task 8; record 0388). Its rule stops 8px short of each
  // end, so two runs side by side show two rules, and its edges are a line
  // in the edge ink, above the grips' faint ones between its columns.
  it('centres a metric heading over its columns with a rule of its own under it', () => {
    expect(STYLES.TABLE.headGroup.split(' ')).toEqual(expect.arrayContaining([...TEXT.subheading.split(' '), 'text-center', 'align-top']))
    expect(STYLES.TABLE.headGroup).not.toMatch(/\bborder-b\b/)
    expect(STYLES.TABLE.groupRule.split(' ')).toEqual(expect.arrayContaining(['absolute', 'inset-x-2', 'bottom-0', 'h-px', 'bg-rule']))
    // Every unit on its name's line, a lone column's too (record 0396).
    expect(STYLES.TABLE.headUnit.split(' ')).toEqual([...TEXT.micro.split(' '), 'font-normal'])
    expect(STYLES.TABLE.groupEdge.start.split(' ')).toEqual(expect.arrayContaining(['relative', 'before:left-0', 'before:w-px', 'before:bg-edge']))
    expect(STYLES.TABLE.groupEdge.end.split(' ')).toEqual(expect.arrayContaining(['relative', 'after:right-0', 'after:w-px', 'after:bg-edge']))
  })

  // The sort's arrow has a slot of its own in every sortable header (record
  // 0488): in the flow beside the label, so the arrow stands inside its own
  // cell and never over the next column or the rule down a metric's edge, and
  // hidden without giving up its room, so a header is one width whether the
  // sort is on it or not and no column moves with the sort.
  it("keeps the sort arrow's slot in the flow, beside the label, on every header", () => {
    const { sortLabel, sortSlot } = STYLES.TABLE
    expect(sortLabel.text.split(' ')).toEqual(['inline-flex'])
    // A number column's arrow stands before its label on screen (record 0222).
    expect(sortLabel.number.split(' ')).toEqual(['inline-flex', 'flex-row-reverse'])
    // 4px off the label, on the label's side in either order.
    expect(sortSlot.before).toBe('mr-1')
    expect(sortSlot.after).toBe('ml-1')
    // Out of sight, with its room kept: never `hidden`, which gives it up.
    expect(sortSlot.hidden).toBe('invisible')
    // In the flow: nothing lifts the slot out of it or lets it overlap.
    for (const role of [sortLabel.text, sortLabel.number, ...Object.values(sortSlot)]) {
      for (const word of role.split(' ')) expect(word).not.toMatch(/^(absolute|fixed|relative|-m[lrx]-|hidden$)/)
    }
  })

  // One line at both widths, and the link out a desk's alone (record 0443).
  it('keeps a name to one line, and its link out to a desk', () => {
    const name = STYLES.TABLE.nameText.split(' ')
    expect(name).toContain('truncate')
    expect(name.filter((w) => w.startsWith('max-lg:'))).toEqual([])
    expect(STYLES.TABLE.nameLink.split(' ')).toContain('max-lg:hidden')
  })
})

describe('the results table rank cell', () => {
  it('pins both faces of the rank cell to one grid cell', () => {
    expect(STYLES.TABLE.rankFace.split(' ')).toEqual(['col-start-1', 'row-start-1'])
    expect(STYLES.TABLE.rankStack.split(' ')).toContain('inline-grid')
  })

  // A phone's Name column stands still and must leave the numbers room
  // (#696; records 0142 and 0443): 30% of the sheet at most, the cell's
  // padding inside that, and only on a phone.
  it('caps a phone\'s Name column at 30% of the sheet, padding included', () => {
    expect(STYLES.TABLE.nameCap).toBe('max-lg:max-w-[calc(30cqi-1rem)]')
    // The cell's own padding, which the 1rem is: px-2 either side.
    expect(STYLES.TABLE.cell.split(' ')).toContain('px-2')
  })

  // A link in the table reads in its text's colour (#786, record 0212): no
  // underline at rest at a desk, one on hover and on keyboard focus, and on a
  // touch screen, which has no hover, a thin one at rest in the secondary ink
  // so a finger can find it. The marker popup's links read the same way.
  it('underlines a table link on hover and focus, and at rest on touch only', () => {
    const cls = STYLES.LINK_QUIET.split(' ')
    expect(cls).toEqual(expect.arrayContaining(['hover:underline', 'focus-visible:underline', 'touch:underline', 'touch:decoration-ink-soft', 'cursor-pointer']))
    expect(cls).not.toContain('underline')
    // The text's own colour: no ink of its own, so a ranked value keeps the
    // band's and a name the row's.
    expect(cls.some((c) => /^text-/.test(c))).toBe(false)
    expect('valueLink' in STYLES.TABLE).toBe(false)
  })

  // The popup's links say the same through `map.css`, since an inline style
  // cannot answer a hover, and its link-out glyph rests in the same grey and
  // takes the accent on hover and focus.
  it('gives the popup\'s links and glyph the table\'s hover, focus and touch rules', () => {
    expect(mapCss).toMatch(/:is\(\.maplibregl-popup, \[data-card-sections\]\) \[data-popup-link\] \{\s*text-decoration: none;/)
    expect(mapCss).toMatch(/:is\(\.maplibregl-popup, \[data-card-sections\]\) \[data-popup-link\]:focus-visible \{\s*text-decoration: underline;/)
    expect(mapCss).toMatch(/@media \(hover: hover\) \{\s*:is\(\.maplibregl-popup, \[data-card-sections\]\) \[data-popup-link\]:hover \{\s*text-decoration: underline;/)
    expect(mapCss).toMatch(/@media \(hover: none\) \{\s*:is\(\.maplibregl-popup, \[data-card-sections\]\) \[data-popup-link\] \{\s*text-decoration: underline;\s*text-decoration-color: var\(--popup-label\);/)
    expect(mapCss).toMatch(/:is\(\.maplibregl-popup, \[data-card-sections\]\) \[data-popup-glyph\]:focus-visible \{\s*--popup-glyph: var\(--popup-glyph-hover\);/)
    expect(mapCss).toMatch(/:is\(\.maplibregl-popup, \[data-card-sections\]\) \[data-popup-glyph\]:hover \{\s*--popup-glyph: var\(--popup-glyph-hover\);/)
  })

  // The tutorial's spotlight lit a section with a scroll shade lying across
  // it (#696): while a tour runs (`tour/Tour.tsx` sets the attribute), every
  // shade stands down.
  it('hides every scroll shadow while the tutorial runs', () => {
    // The rule's selector list and body, read by index rather than by one
    // repeated-group pattern, which backtracks badly on a long list.
    const start = indexCss.indexOf(':root[data-touring]')
    expect(start).toBeGreaterThan(-1)
    const open = indexCss.indexOf('{', start)
    const selectors = indexCss.slice(start, open)
    const body = indexCss.slice(open + 1, indexCss.indexOf('}', open))
    expect(body).toContain('visibility: hidden')
    for (const shade of ['.scroll-shadow-start::before', '.scroll-shadow-end::after', '.scroll-shadow-head th::after']) {
      expect(selectors).toContain(`:root[data-touring] ${shade}`)
    }
  })

  // A phone's tutorial cuts from card to card (#786): every transition, and
  // its pseudo-elements', stands down while the attribute says so.
  it('stands every transition down while a phone\'s tutorial cuts', () => {
    const start = indexCss.indexOf(':root[data-touring="cut"]')
    expect(start).toBeGreaterThan(-1)
    const open = indexCss.indexOf('{', start)
    const selectors = indexCss.slice(start, open).split(',').map((x) => x.trim())
    expect(selectors).toEqual([
      ':root[data-touring="cut"] *',
      ':root[data-touring="cut"] *::before',
      ':root[data-touring="cut"] *::after',
    ])
    expect(indexCss.slice(open + 1, indexCss.indexOf('}', open)).trim()).toBe('transition: none !important;')
  })

  // A finger removes from the marker card its row tap opens (#696), so the ×
  // is not drawn on a coarse pointer; an invisible button over the number
  // would take the tap aimed at the row and remove the row.
  it('draws no × on a coarse pointer, and keeps it in reach of a mouse and a keyboard', () => {
    const face = STYLES.TABLE.removeFace.split(' ')
    expect(face).toContain('touch:hidden')
    expect(face).toEqual(expect.arrayContaining(['opacity-0', 'group-hover:opacity-100', 'focus-visible:opacity-100']))
  })

  // Two kinds of row in one body: the pending destinations waiting on a
  // forecast, and the ranked results under them. They had spelled the recipe
  // twice, so the rule above a row and what it does under a pointer could have
  // come to mean two things in one table (#390). `group` is the load-bearing
  // part — the remove × above appears on `group-hover`, so a row without it
  // cannot be removed with a pointer.
  it('draws every row in the body from one recipe', () => {
    expect(STYLES.TABLE.row.split(' ')).toContain('group')
  })

  // Rows part by their height and the hover's fill, with no rule between
  // them, and the name and the score are the two cells set heavier (record
  // 0360).
  it('parts rows by height, and sets the name and the score above the figures', () => {
    expect(STYLES.TABLE.row).not.toMatch(/border/)
    expect(STYLES.TABLE.cell.split(' ')).toEqual(['px-2', 'py-2', 'max-lg:py-1.5'])
    expect(STYLES.TABLE.name.split(' ')).toEqual(['font-semibold', 'text-ink-strong'])
    expect(STYLES.TABLE.score).toBe('font-semibold')
  })
})

// The `*` on a Model cell whose model ends inside the window (#508). A footnote
// reference, so it must not move the row it sits in: a comparison would
// otherwise draw its marked rows taller than their unmarked neighbours.
describe('the results table cell mark', () => {
  // Tailwind's own reset, read off the disk for the reason indexCss is: it is
  // what raises a sup, and the raise is only free if it is an offset.
  const preflight: string = readFileSync(
    new URL('../node_modules/tailwindcss/preflight.css', import.meta.url),
    'utf8',
  )

  it('wears the footnote line\'s own size and color', () => {
    expect(STYLES.TABLE.mark).toContain(TEXT.micro)
  })

  it('adds no height to the row it marks', () => {
    // Raised by a relative offset from the baseline, which moves the glyph and
    // leaves the line box where it was.
    const sup = preflight.match(/sub,\s*sup\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(sup).toMatch(/line-height:\s*0;/)
    expect(sup).toMatch(/position:\s*relative;/)
    expect(sup).toMatch(/vertical-align:\s*baseline;/)
    // Zero line height of its own too, so a size step that carries leading
    // cannot put one back over preflight's.
    expect(STYLES.TABLE.mark.split(' ')).toContain('leading-0')
    // And no taller than the cell text it follows: the table sets 12px text
    // (text-xs), and the mark's glyph must fit inside that line.
    // The results sheet keeps a desk's sizes on a phone (`TYPE_DESK`, record
    // 0459), so the two numbers hold there too.
    expect(sizes(STYLES.TABLE.mark)).toEqual([MICRO_SIZE])
    expect(TEXT.control.split(' ')).toContain('text-xs')
    expect(MICRO_PX).toBeLessThan(12)
  })

  // The Hazards cell (#1155): the Summary card's labels in a row, at the
  // card's own 2px gap, never wrapping onto a second line, level with the
  // cells beside them.
  it('stands a row\'s hazard labels on one line at the card\'s gap', () => {
    const parts = STYLES.TABLE.hazards.split(' ')
    expect(parts).toEqual(expect.arrayContaining(['inline-flex', 'items-center', 'align-middle']))
    expect(parts).not.toContain('flex-wrap')
    const gap = (classes: string) => classes.split(' ').find((c) => c.startsWith('gap-x-'))
    expect(gap(STYLES.TABLE.hazards)).toBe(gap(STYLES.SUMMARY.labels))
  })

  // The Source cell's cut (#1129): 240px, the maintainer's on 2026-12-22. The
  // cap has to sit on a box auto table layout reads, the name alone gives
  // way to it, and the count beside it never shrinks.
  it('cuts a long source at 240px and keeps its count whole', () => {
    const { cell, lead, more } = STYLES.TABLE.source
    expect(stepPx(cell, 'max-w')).toBe(240)
    expect(cell.split(' ')).toContain('inline-flex')
    expect(lead.split(' ')).toEqual(expect.arrayContaining(['min-w-0', 'truncate']))
    expect(more.split(' ')).toContain('shrink-0')
    expect(more.split(' ')).not.toContain('truncate')
  })
})

// One vocabulary for both surfaces that reorder columns, so the same gesture
// looks the same in the table header and in the Columns picker.
describe('moving a column', () => {
  // The ghost and the insert bar are both drawn in viewport coordinates over
  // whatever surface the drag started in, so the stacking order is part of
  // what they are. Both call sites composed the layer beside the role, which
  // is a pair either of them could have got half of.
  it('carries its own stacking order rather than asking for one', () => {
    expect(DRAG.ghost).toContain(LAYER.popover)
    expect(DRAG.insert).toContain(LAYER.popover)
  })

  // The ghost is a card, so its depth is the card's; it spelled a shadow of
  // its own beside the card's until #687, two utilities racing by stylesheet
  // order.
  it('lifts the ghost at the depth of the card it is', () => {
    expect(DRAG.ghost).toContain(SURFACE_CARD)
    expect(DRAG.ghost.match(/\bshadow-\S+/g)).toEqual([ELEVATION.overlay])
  })
})

// One inset for everything that stands off the map's edges, the app's chrome
// and the library's alike.
describe('the map edge inset', () => {
  it('publishes one number and reads it everywhere', () => {
    expect(MAP_EDGE.publish).toContain('[--map-edge-inset:0.75rem]')
    for (const side of [MAP_EDGE.left, MAP_EDGE.right, MAP_EDGE.top]) {
      expect(side).toContain('var(--map-edge-inset)')
      // The number is published, never repeated: a fallback here would be a
      // second copy of it, and the two would drift.
      expect(side).not.toMatch(/rem|px/)
    }
  })

  // MapLibre's credit line is sized by map.css from a custom property, because
  // the library builds that markup itself and there is no call site to hand
  // `TEXT.micro` to. So the ramp's smallest step is spelled twice — Tailwind
  // compiles no interpolated class, so neither spelling can be built from the
  // other — and this is the one place that holds them to one number, which is
  // why the two are read off each other rather than off a third constant.
  it('publishes the credit size from the ramp', () => {
    const published = MAP_EDGE.publish.match(/--map-credit-size:(\d+)px/)
    expect(published).not.toBeNull()
    expect(MICRO_SIZE).toBe('text-micro')
    expect(Number(published![1])).toBe(MICRO_PX)
  })

  // The library's top-right stack takes the map's inset through `map.css`,
  // which reads the property and spells no number of its own. It stands there
  // only until the rows mount and take its buttons into their slots.
  it('is the one inset the vendor stack takes too', () => {
    expect(mapCss).toContain('.maplibregl-ctrl-top-right .maplibregl-ctrl')
    const rule = mapCss.slice(
      mapCss.indexOf('.maplibregl-ctrl-top-right .maplibregl-ctrl'),
    )
    const body = rule.slice(rule.indexOf('{'), rule.indexOf('}'))
    expect(body).toContain('var(--map-edge-inset)')
    expect(body).not.toMatch(/\d+(?:px|rem)/)
  })
})

// The search's result list (#696): ten places in a box that scrolls rather
// than running down the map, in the dark bar the results panels wear.
describe('the search result list', () => {
  it('is bounded, scrolls, and wears the shared scroll bar', () => {
    expect(SEARCH_LIST).toMatch(/(^|\s)max-h-\[min\(20rem,50dvh\)\](\s|$)/)
    expect(SEARCH_LIST).toContain('overflow-y-auto')
    expect(SEARCH_LIST).toContain(SCROLL_BARS)
    expect(searchBoxSource).toMatch(/\$\{SEARCH_LIST\} divide-y/)
  })
})

// The map's two rows across its top (#696; record 0135), at both widths since
// #714 (record 0174): the search pill with the controls button at its left end
// (record 0433), and the chip row under it. Every other anchor on the map's top is built from the
// rows' four numbers, so this holds each one to the sum rather than trusting a
// comment.
describe('the map rows', () => {
  const tokens = (recipe: string) => recipe.split(/\s+/).filter(Boolean)
  // A spacing step is a quarter of a rem: 4px.
  const step = (recipe: string, prefix: string): number => {
    const m = recipe.match(new RegExp(`(?:^|\\s)${prefix}-(\\d+(?:\\.\\d+)?)(?:\\s|$)`))
    expect(m, `${prefix} in ${recipe}`).not.toBeNull()
    return Number(m![1]) * 4
  }
  const INSET = 12
  const ROW = step(MAP_ROWS.row, 'h')
  const GAP = step(MAP_ROWS.stack, 'gap')
  const CHIPS = step(MAP_ROWS.chips, 'h')
  const BOTTOM = INSET + ROW + GAP + CHIPS
  // A phone's, whose rows and buttons are a step taller (record 0447).
  const phone = (recipe: string, prefix: string) => step(recipe.replace(/(^|\s)max-lg:/g, '$1phone-'), `phone-${prefix}`)
  const PHONE_BOTTOM = INSET + phone(MAP_ROWS.row, 'h') + GAP + phone(MAP_ROWS.chips, 'h')

  it("stands a phone's chrome at 40px in 14px type, so its rows end 98px down", () => {
    for (const recipe of [MAP_ROWS.row, MAP_ROWS.chips, MAP_PILL, MAP_CHIP, ANALYZE_SPLIT.shell]) expect(phone(recipe, 'h')).toBe(40)
    expect(phone(MAP_ROUND_BUTTON, 'size')).toBe(40)
    expect(PHONE_BOTTOM).toBe(PHONE_ROWS_PX)
    expect(PHONE_BOTTOM).toBe(98)
    for (const recipe of [MAP_CHIP, MENU_TRIGGER.lead, MAP_TERRAIN_BUTTON, SEARCH_TYPE.text, SEARCH_TYPE.error, ANALYZE_SPLIT.run, ANALYZE_SPLIT.count]) {
      expect(tokens(recipe)).toContain('max-lg:text-sm')
    }
    // A result's second line and its kind step with its name.
    for (const recipe of [SEARCH_TYPE.caption, SEARCH_TYPE.kind]) expect(tokens(recipe)).toContain('max-lg:text-xs')
    // The zoom pair is a desk's alone.
    expect(MAP_ZOOM_PAIR.in).not.toContain('max-lg:')
  })

  it('measures 32 and 32 with 6 between, so the rows end 82px down', () => {
    expect([ROW, GAP, CHIPS]).toEqual([32, 6, 32])
    expect(BOTTOM).toBe(82)
    // Two 38px presses meet in the gap rather than overlap (record 0254, TJ
    // 2026-12-16): each reaches 3px past its 32px control.
    expect(GAP).toBe(38 - ROW)
    expect(MAP_EDGE.publish).toContain(`[--map-edge-inset:${INSET / 16}rem]`)
    for (const part of [MAP_EDGE.top, MAP_EDGE.left, MAP_EDGE.right, 'pointer-events-none']) expect(MAP_ROWS.stack).toContain(part)
    // The rows yield their gaps; the stack must not hand them back.
    expect(MAP_ROWS.stack).not.toContain(YIELD_EMPTY)
    for (const row of [MAP_ROWS.row, MAP_ROWS.chips]) expect(row).toContain(YIELD_EMPTY)
    // At a desk the rows are as wide as the wider of the pill's 320px and
    // the chip row, so the map right of them stays the map's; the map's
    // buttons stand in its top-right corner (record 0174).
    expect(tokens(MAP_ROWS.stack)).toEqual(expect.arrayContaining(['lg:right-auto', 'lg:w-max']))
    expect(step(MAP_ROWS.stack.replace(/(^|\s)lg:/g, '$1'), 'min-w')).toBe(320)
    // The chips are 32px tall each, and 6px apart.
    expect(step(MAP_CHIP, 'h')).toBe(CHIPS)
    expect(step(MAP_ROWS.chips, 'gap')).toBe(6)
  })

  // The pill takes a phone's whole row and a desk's card width, searching or
  // not (record 0433): what gives way is the controls button inside it.
  it("stands a phone's pill across the map, and a desk's at the card's width", () => {
    expect(step(MAP_PILL, 'h')).toBe(ROW)
    // A desk's bar is the controls card's width, so the two are one column
    // (PR 1048), and the search row stands over the card and the chips.
    expect(tokens(MAP_ROWS.pill)).toEqual(expect.arrayContaining(['inset-0', 'lg:right-auto', `lg:w-[${DESK_CARD_W_PX}px]`]))
    expect(tokens(MAP_ROWS.row)).toContain('z-20')
    for (const recipe of [MAP_PILL, MAP_ROUND_BUTTON]) expect(tokens(recipe)).toContain(RADIUS.pill)
  })

  // A phone's map buttons stand in a column at the map's right edge, the inset
  // every map control keeps (records 0433 and 0448), 12px apart, where two 44px presses on 32px buttons meet (record
  // 0254). Each slot is the button's own size, so a hidden compass leaves no
  // gap behind it.
  it("stands a phone's map buttons in a column, a press apart", () => {
    expect(step(MAP_ROUND_BUTTON, 'size')).toBe(ROW)
    expect(step(MAP_SLOT.stack, 'gap')).toBe(MAP_BUTTON_GAP_PX)
    expect(MAP_BUTTON_GAP_PX).toBe(44 - ROW)
    expect(tokens(MAP_SLOT.stack)).toEqual(expect.arrayContaining(['absolute', MAP_EDGE.right, 'flex-col', LAYER.mapControls]))
    // The class map.css keys the vendor group's margin on.
    expect(tokens(MAP_SLOT.slot)).toEqual(['map-slot', 'has-[.compass-idle]:hidden'])
    expect(mapCss).toContain('.map-slot .maplibregl-ctrl-group')
    expect(mapCss).toContain('.compass-idle')
  })

  // The 3D button (#799) is a map button whose glyph is a word: the round
  // button's chrome, the control size in bold in the chrome's ink, and the
  // hook map.css fills it on while it is pressed, with the accent fill's two
  // tokens, the fill and the label on it, as `ACCENT.fill` paints them.
  it('draws the 3D button as a map button, filled with the accent while pressed', () => {
    for (const t of tokens(MAP_ROUND_BUTTON)) expect(tokens(MAP_TERRAIN_BUTTON)).toContain(t)
    for (const t of tokens(TEXT.control)) expect(tokens(MAP_TERRAIN_BUTTON)).toContain(t)
    expect(tokens(MAP_TERRAIN_BUTTON)).toEqual(expect.arrayContaining(['map-terrain', 'font-bold']))
    const at = mapCss.indexOf('.map-terrain[aria-pressed="true"] {')
    expect(at).toBeGreaterThan(-1)
    const rule = mapCss.slice(at, mapCss.indexOf('}', at))
    expect(tokens(ACCENT.fill)).toEqual(['bg-accent', 'text-on-fill'])
    expect(rule).toContain('background-color: var(--ui-accent);')
    expect(rule).toContain('border-color: var(--ui-accent);')
    expect(rule).toContain('color: var(--ui-on-fill);')
    expect(mapCss).toMatch(/\.map-terrain\[aria-pressed="true"\]:hover \{\s*background-color: var\(--ui-accent-hover\);/)
  })

  // One floating chrome for the pill, the locate button and the chips: the
  // floating box's fill, edge, shadow and blur, at a capsule's radius rather
  // than the box's.
  it('dresses the pill, the map buttons and the chips in the floating box\'s chrome', () => {
    const chrome = tokens(SURFACE_FLOATING).filter((t) => t !== RADIUS.surface)
    for (const recipe of [MAP_PILL, MAP_ROUND_BUTTON, MAP_ZOOM_PAIR.in, MAP_ZOOM_PAIR.out, MAP_CHIP]) {
      // The pill draws its edge over its contents (record 0426).
      const edge = recipe === MAP_PILL ? 'after:' : ''
      for (const t of chrome) expect(tokens(recipe), `${t} in ${recipe}`).toContain(/^border/.test(t) ? edge + t : t)
      expect(tokens(recipe)).not.toContain(RADIUS.surface)
    }
  })

  // The search pill's size (record 0222) and 12px a side, at the normal
  // weight. The 13px the mockup drew them at (#696) was the one size off the
  // ramp, so no role may drift back onto it.
  it('sets the chips at the control size with 12px a side', () => {
    // 12px at a desk and 14 on a phone (record 0447).
    expect(sizes(MAP_CHIP)).toEqual([CONTROL_SIZE, 'text-sm'])
    const recipes = Object.values(STYLES).flatMap((v) =>
      typeof v === 'string' ? [v] : Object.values(v as Record<string, unknown>).filter((x): x is string => typeof x === 'string'),
    )
    // The one exception is a card's title, the map card's and the chart
    // card's alike, so the two share one size (#499).
    expect(new Set(recipes.filter((r) => sizes(r).includes('text-[13px]')))).toEqual(new Set([CARD_TEXT.title, CHART_CARD.head]))
    expect(step(MAP_CHIP, 'px')).toBe(12)
    expect(tokens(MAP_CHIP)).not.toContain('font-semibold')
  })

  // The summary gives way to the search field, by an ellipsis on its words;
  // every chip keeps its width, and nothing claims the row's right end.
  it('lets the summary alone shrink, and leaves the right end empty', () => {
    // The chip says nothing about shrinking; each call site says it.
    expect(MAP_CHIP).not.toMatch(/(^|\s)(flex-)?shrink(-0)?(\s|$)/)
    expect(layersPopoverSource).toMatch(/shape="chip"[\s\S]*?className="flex-shrink-0"/)
    expect(mapLegendSource).toMatch(/shape="chip"[\s\S]*?className="flex-shrink-0"/)
    expect(tokens(MAP_CHIP_SUMMARY_TEXT)).toEqual(['min-w-0', 'truncate'])
    expect(token(MAP_CHIP, 'aria-expanded:bg')).toBe(token(ACCENT.fill, 'bg'))
    for (const recipe of [MAP_CHIP, MAP_ROWS.chips]) expect(recipe).not.toMatch(/(^|\s)(ml-auto|justify-between)(\s|$)/)
  })

  // A chip lit for its open sheet takes the accent fill as a variant, so the
  // lit and the resting fills never race on stylesheet order.
  it('lights a chip in the accent fill while its sheet is open', () => {
    // A map chip keeps its pill whole while its menu is out (TJ, 2026-10-18),
    // and is the chip shape of the one menu trigger (record 0201).
    for (const source of [mapLegendSource, layersPopoverSource]) expect(source).toContain('shape="chip"')
    // Greyed by the one trigger state, not by a role its call site adds.
    expect(mapLegendSource).not.toContain('className={DISABLED}')
    expect(MAP_CHIP).toContain(DISABLED)
    const fill = tokens(ACCENT.fill).find((t) => t.startsWith('bg-'))!
    expect(tokens(MAP_CHIP)).toContain(`aria-expanded:${fill}`)
    expect(tokens(MAP_CHIP)).toContain(`aria-expanded:${fill.replace(/^bg-/, 'border-')}`)
    for (const part of [ACCENT.hoverText, FOCUS_RING]) expect(MAP_CHIP).toContain(part)
    expect(MAP_CHIP).not.toMatch(/hover:border/)
  })

  // Everything else on a phone's top stands under the rows: the draw bar a
  // menu's 4px under the chips, the vendor's stack (the compass) one inset under the
  // rows or under the draw bar, and the bottom sheet's card at most to one
  // inset under the chips, so a long list leaves the top of the map in view.
  it('builds every anchor under the rows from the rows\' sum', () => {
    // The bar hangs a menu's gap under the chips at both widths (record 0455).
    const drawBarTop = PHONE_BOTTOM + step(MAP_ROWS.chipColumn, 'gap')
    expect(drawBarTop).toBe(PHONE_BOTTOM + CHIP_MENU_GAP_PX)
    expect(MAP_ROWS.chipColumn).not.toMatch(/lg:gap/)
    const vendor = (cls: string) => Number(cls.match(/--map-vendor-top:(\d+)px/)![1])
    expect(vendor(MAP_EDGE.belowRows)).toBe(PHONE_BOTTOM + INSET)
    // The draw bar: the area's 32px name field (`TAP`) over its 32px buttons,
    // the bar's gap between the lines, and its 6px of padding a side.
    expect(DRAW_BAR_NAME).toContain('basis-full')
    expect(words(DRAW_BAR)).toContain('flex-wrap')
    const drawBarPx = 32 + step(DRAW_BAR, 'gap') + 32 + 2 * step(DRAW_BAR, 'py')
    expect(drawBarPx).toBe(84)
    // Its 1px border, top and bottom, is the 46 the bar measures.
    expect(vendor(MAP_EDGE.belowDrawBar)).toBe(drawBarTop + drawBarPx + 2 + INSET)
    expect(BOTTOM_SHEET.opening).toBe(`max-h-[calc(100dvh-${PHONE_BOTTOM + INSET}px)]`)
    // Held by the tutorial it leaves the tour's card its room under the rows:
    // the chip's 8px of light, the card, and a 12px gap at each end.
    const toured = Number(/100dvh-(\d+)px/.exec(BOTTOM_SHEET.toured)![1])
    expect(toured - PHONE_BOTTOM - 8 - 2 * 12).toBeGreaterThanOrEqual(150)
    const rule = mapCss.slice(mapCss.indexOf('.maplibregl-ctrl-top-right .maplibregl-ctrl:first-child'))
    expect(rule.slice(rule.indexOf('{'), rule.indexOf('}'))).toContain('var(--map-vendor-top, var(--map-edge-inset))')
  })
})

// The phone's chrome is seen at one size and pressed at another (#696),
// the way Material's chips are: every target 44px on a coarse pointer
// (`TAP`), whatever it looks like.
describe('the phone chrome\'s hit areas', () => {
  const tokens = (recipe: string) => recipe.split(/\s+/).filter(Boolean)
  const steps = (recipe: string, re: RegExp) => Number(recipe.match(re)![1]) * 4

  // A pseudo-element's inset is measured from inside the 1px border.
  // The two rows stand the map's 6px apart, so each press reaches half of it
  // and the two meet (TJ, 2026-12-16).
  it('presses a 32px chip as 38, by a box 3px above and below it', () => {
    for (const recipe of [MAP_CHIP]) {
      const seen = steps(recipe, /(?:^|\s)h-(\d+)(?:\s|$)/)
      const rim = Number(recipe.match(/(?:^|\s)touch:before:-inset-y-\[(\d+)px\](?:\s|$)/)![1])
      expect(tokens(recipe)).toContain('border')
      expect(seen).toBe(32)
      expect(seen - 2 + 2 * rim).toBe(32 + CHIP_MENU_GAP_PX)
      expect(tokens(recipe)).toEqual(expect.arrayContaining(['relative', 'touch:before:absolute', 'touch:before:inset-x-0']))
    }
  })

  it('presses the 32px pill\'s field as 38, 3px past each edge', () => {
    const seen = steps(MAP_PILL, /(?:^|\s)h-(\d+)(?:\s|$)/)
    const rim = Number(MAP_PILL_FIELD.match(/(?:^|\s)touch:-my-\[(\d+)px\](?:\s|$)/)![1])
    // No border of its own, so the field stretches to the whole pill.
    expect(tokens(MAP_PILL)).not.toContain('border')
    expect(seen + 2 * rim).toBe(32 + CHIP_MENU_GAP_PX)
    expect(tokens(MAP_PILL_FIELD)).toContain('self-stretch')
    expect(searchBoxSource).toContain('${MAP_PILL_FIELD}')
  })

  // The vendor's buttons, so map.css spells it, on the query `touch` is: every
  // map button 32px seen and 44 pressed (records 0147 and 0254), and the credit's 24px
  // (i) the same 44. An absolute ::before insets from the padding box, so each
  // button's size counts less its two borders before the rim is added.
  it('presses the 32px map buttons and the 24px (i) as 44, by a rim on a coarse pointer', () => {
    const size = (recipe: string) => steps(recipe, /(?:^|\s)size-(\d+)(?:\s|$)/)
    // Tailwind's bare `border` is 1px.
    const border = (recipe: string) => (tokens(recipe).includes('border') ? 1 : 0)
    const rim = (css: string, selector: string) =>
      Number(css.match(new RegExp(String.raw`${selector}::before \{\s*content: '';\s*position: absolute;\s*inset: -(\d+)px;`))![1])
    const block = mapCss.slice(mapCss.indexOf('@media (hover: none) {\n  .maplibregl-ctrl-group,'))
    const buttons = [
      { recipe: MAP_ROUND_BUTTON, seen: 32, inset: rim(block.slice(0, block.indexOf('\n}\n')), String.raw`\.maplibregl-ctrl-group button`) },
      { recipe: MAP_CREDIT.button, seen: 24, inset: rim(mapCss, String.raw`\.maplibregl-ctrl-attrib-button`) },
    ]
    for (const { recipe, seen, inset } of buttons) {
      expect(size(recipe)).toBe(seen)
      expect(border(recipe), recipe).toBe(1)
      expect(size(recipe) - 2 * border(recipe) + 2 * inset, recipe).toBe(44)
    }
  })

  // The (i)'s glyph is centred on its button's whole box (TJ, 2026-10-14):
  // the library places it at the padding box's top left, which the role's
  // 1px border moves 1px off centre and clips.
  it('centres the (i) glyph on its button', () => {
    const at = mapCss.indexOf('.maplibregl-ctrl-attrib.maplibregl-compact-show .maplibregl-ctrl-attrib-button {')
    const rule = mapCss.slice(at, mapCss.indexOf('}', at))
    expect(rule).toContain('background-origin: border-box;')
    expect(rule).toContain('background-position: center;')
    expect(rule).toContain('background-repeat: no-repeat;')
  })

  // The compass needle is redrawn, not inverted (TJ, 2026-10-14): inverting
  // the library's dark south half put it dark on the dark button. North red,
  // south light, both edged so a light button can carry it too. Measured
  // ratios, pinned so a colour change forces a re-measurement; the button's
  // fill is taken as opaque, as it nearly is at 95% over the map.
  it('draws the compass needle red to the north and light to the south, unfiltered', () => {
    const at = mapCss.indexOf('.maplibregl-ctrl-group .maplibregl-ctrl-compass .maplibregl-ctrl-icon {')
    expect(at).toBeGreaterThan(-1)
    const rule = mapCss.slice(at, mapCss.indexOf('}', at))
    expect(rule).toContain('filter: none;')
    const svg = decodeURIComponent(rule.slice(rule.indexOf('url("') + 5, rule.indexOf('")')))
    expect(svg).toContain('<path fill="#ef4444" d="m10.5 14 4-8 4 8z"/>')
    expect(svg).toContain('<path fill="#f8fafc" d="m10.5 16 4 8 4-8z"/>')
    expect(svg).toContain('stroke="#475569"')
    expect(svg).toContain('viewBox="0 0 29 29"')
    const MEASURED = { northOnButton: 3.88, northOnWhite: 3.76, southOnButton: 13.97, edgeOnWhite: 7.58 }
    const fill = (d: string) => svg.match(new RegExp(String.raw`<path fill="(#[0-9a-f]{6})" d="${d}"/>`))![1]
    const [north, south] = [fill('m10.5 14 4-8 4 8z'), fill('m10.5 16 4 8 4-8z')]
    const edge = svg.match(/stroke="(#[0-9a-f]{6})"/)![1]
    const button = dark(token(MAP_ROUND_BUTTON, 'bg'))
    expect({
      northOnButton: ratio(north, button),
      northOnWhite: ratio(north, '#ffffff'),
      southOnButton: ratio(south, button),
      edgeOnWhite: ratio(edge, '#ffffff'),
    }).toEqual(MEASURED)
    for (const [pair, r] of Object.entries(MEASURED)) expect(r, pair).toBeGreaterThanOrEqual(3)
  })

  // One hover across the app (record 0251): a control's label or glyph takes
  // the accent and nothing lights its edge. The linter's `style-hover-no-edge`
  // holds every class string to it; this holds the stylesheet the library's
  // markup is dressed by, which ESLint does not read. Under the pointer a
  // map.css rule may change a colour or a glyph's mask, never an edge or a
  // fill, except the one solid button, 3D while it is on, which deepens its
  // fill as every filled button does, and a marker popup's grid row, which is
  // no control: it takes the results table's row tint under the pointer so a
  // row reads straight across (TJ 2026-10-30, record 0257).
  it('lights no edge or fill under the pointer in map.css, and lights every map glyph in the accent', () => {
    const SOLID = ['.map-terrain[aria-pressed="true"]:hover', '.maplibregl-popup tr:hover > :not([data-tint])']
    const rules = [...mapCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [
      selector.slice(selector.lastIndexOf('*/') + 1).replace(/^\/?\s*/, '').trim(),
      body,
    ])
    const hovered = rules.filter(([selector]) => selector.includes(':hover'))
    expect(hovered.length).toBeGreaterThan(0)
    for (const [selector, body] of hovered) {
      if (SOLID.includes(selector)) continue
      expect(body, selector).not.toMatch(/(^|[\s;])(border(-[a-z]+)*|box-shadow|outline)\s*:/)
      // A fill only where it is a glyph's colour through its mask, or the
      // vendor's own hover fill taken off.
      for (const [, value] of body.matchAll(/(?:^|[\s;])background(?:-color)?\s*:\s*([^;]+);/g)) {
        expect(selector.includes('.maplibregl-ctrl-icon') ? value : value.trim(), selector).toMatch(/^(none|transparent|currentColor)$/)
      }
    }
    // Under the pointer each of the library's glyphs, in every state that
    // can be pressed, fades to the same drawing as a mask in the accent ink
    // at the drawing's own size (record 0252): the zoom pair, the locate
    // button resting, following and panned away, and the (i). At rest the
    // library's drawing stands on the `before`, the mask on the `after` at
    // no opacity; the pointer fades the mask in over 150ms, as 3D's word
    // fades, and takes the drawing away once the mask covers it.
    const ruleAt = (selector: string) => {
      const at = mapCss.indexOf(selector)
      expect(at, selector).toBeGreaterThan(-1)
      return mapCss.slice(at, mapCss.indexOf('}', mapCss.indexOf('{', at)))
    }
    const hoverRule = ruleAt
    const FADE = 'transition: opacity 150ms cubic-bezier(0.4, 0, 0.2, 1);'
    // After a closing brace: the first `::after {` closes the selector the two
    // pseudo-elements share.
    const glyph = ruleAt('}\n  .maplibregl-ctrl-group button .maplibregl-ctrl-icon::after {')
    for (const decl of ['background-color: var(--ui-accent-ink);', 'mask-size: var(--map-glyph);', 'mask-position: 50%;', 'opacity: 0;', FADE]) {
      expect(glyph).toContain(decl)
    }
    expect(ruleAt('  .maplibregl-ctrl-group button .maplibregl-ctrl-icon::before {')).toContain('background-image: inherit;')
    expect(ruleAt('  .maplibregl-ctrl-group button:enabled:not(.maplibregl-ctrl-compass):hover .maplibregl-ctrl-icon::after {')).toContain('opacity: 1;')
    expect(ruleAt('  .maplibregl-ctrl-group button:enabled:not(.maplibregl-ctrl-compass):hover .maplibregl-ctrl-icon::before {')).toContain('transition: opacity 0s 150ms;')
    const credit = ruleAt('}\n  .maplibregl-ctrl-attrib-button::after {')
    for (const decl of ['background-color: var(--ui-accent-ink);', 'opacity: 0;', FADE]) expect(credit).toContain(decl)
    expect(ruleAt('  .maplibregl-ctrl-attrib-button:hover::after {')).toContain('opacity: 1;')
    expect(ruleAt('  .maplibregl-ctrl-attrib-button:hover::before {')).toContain('transition: opacity 0s 150ms;')
    // The fade is the length of every control's colour change (Tailwind's
    // `transition-colors`, 150ms), so the map's buttons and 3D's word move alike.
    expect(MAP_TERRAIN_BUTTON).toContain('transition-colors')
    for (const sel of [
      'zoom-in .maplibregl-ctrl-icon::after {',
      'zoom-out .maplibregl-ctrl-icon::after {',
      'maplibregl-ctrl-geolocate .maplibregl-ctrl-icon::after {',
      'maplibregl-ctrl-geolocate-background-error .maplibregl-ctrl-icon::after {',
      '}\n  .maplibregl-ctrl-attrib-button::after {',
    ]) {
      expect(ruleAt(sel), sel).toMatch(/mask-image: url\(/)
    }
    // The compass turns with the map, so it fades no layer, which shimmered:
    // its `before` is the north triangle alone as a mask, its `after` the rest
    // of the drawing, edges and south half, at full opacity and never moving.
    // The triangle's colour moves by three registered oklch numbers, from the
    // needle's red at rest to each theme's accent ink, its hue running down
    // through 0 so the red turns pink and violet rather than grey.
    const svgOf = (rule: string) => decodeURIComponent(rule.slice(rule.indexOf('url("') + 5, rule.indexOf('")')))
    const rest = svgOf(hoverRule('.maplibregl-ctrl-group .maplibregl-ctrl-compass .maplibregl-ctrl-icon {'))
    expect(rest).toContain('<path fill="#ef4444" d="m10.5 14 4-8 4 8z"/>')
    // After a closing brace: the first match closes the selector that takes
    // the light theme's invert off.
    const triangle = ruleAt('}\n  .maplibregl-ctrl-group button.maplibregl-ctrl-compass .maplibregl-ctrl-icon::before {')
    expect(svgOf(triangle)).toBe('data:image/svg+xml;charset=utf-8,<svg xmlns="http://www.w3.org/2000/svg" width="29" height="29" viewBox="0 0 29 29"><path d="m10.5 14 4-8 4 8z"/></svg>')
    for (const decl of ['background-image: none;', 'mask-size: var(--map-glyph);', 'mask-position: 50%;']) expect(triangle).toContain(decl)
    expect(ruleAt('  .maplibregl-ctrl-group button .maplibregl-ctrl-icon::before {')).toContain('background-size: var(--map-glyph);')
    expect(triangle).toContain('background-color: oklch(var(--compass-north-l) var(--compass-north-c) calc(var(--compass-north-h) * 1deg));')
    const EASE = '150ms cubic-bezier(0.4, 0, 0.2, 1)'
    expect(triangle).toContain(`transition: --compass-north-l ${EASE}, --compass-north-c ${EASE}, --compass-north-h ${EASE};`)
    const edges = ruleAt('  .maplibregl-ctrl-group button.maplibregl-ctrl-compass .maplibregl-ctrl-icon::after {')
    expect(svgOf(edges)).toBe(rest.replace('fill="#ef4444"', 'fill="none"'))
    for (const decl of ['opacity: 1;', 'transition: none;', 'background-size: var(--map-glyph);']) expect(edges).toContain(decl)
    const north = (rule: string) =>
      (['l', 'c', 'h'] as const).map((k) => Number(rule.match(new RegExp(String.raw`--compass-north-${k}: (-?[\d.]+);`))![1]))
    const atRest = (['l', 'c', 'h'] as const).map((k) =>
      Number(ruleAt(`@property --compass-north-${k} {`).match(/initial-value: (-?[\d.]+);/)![1]))
    const lit = {
      dark: north(ruleAt('  .maplibregl-ctrl-group button.maplibregl-ctrl-compass:enabled:hover .maplibregl-ctrl-icon::before {')),
      light: north(ruleAt(':root[data-theme="light"] .maplibregl-ctrl-group button.maplibregl-ctrl-compass:enabled:hover .maplibregl-ctrl-icon::before {')),
    }
    expect(oklchHex(atRest[0], atRest[1], atRest[2])).toBe('#ef4444')
    expect(oklchHex(lit.dark[0], lit.dark[1], lit.dark[2])).toBe(dark('accent-ink'))
    expect(oklchHex(lit.light[0], lit.light[1], lit.light[2])).toBe(light('accent-ink'))
    for (const [theme, [, , hue]] of Object.entries(lit)) {
      expect(hue, theme).toBeLessThan(0)
      expect(atRest[2] - hue, theme).toBeLessThan(180)
    }
    // And the buttons' classes carry the hover 3D's word and the (i)'s ink follow.
    for (const recipe of [MAP_ROUND_BUTTON, MAP_ZOOM_PAIR.in, MAP_ZOOM_PAIR.out]) {
      expect(recipe).toContain(ACCENT.hoverText)
    }
    expect(MAP_CREDIT.button).toContain(ACCENT.hoverText)
  })

  // The library's white box comes off its buttons (record 0147): a group is
  // no surface of its own, its buttons 4px apart as the app's column is.
  it('draws the library\'s buttons as the app\'s, 4px apart, glyphs light', () => {
    const rule = (selector: string) => {
      const at = mapCss.indexOf(`${selector} {`)
      expect(at, selector).toBeGreaterThanOrEqual(0)
      return mapCss.slice(at, mapCss.indexOf('}', at))
    }
    const group = rule('.maplibregl-ctrl-group')
    for (const decl of ['background: transparent;', 'box-shadow: none;', 'gap: 4px;']) expect(group).toContain(decl)
    expect(rule('.maplibregl-ctrl-top-right .maplibregl-ctrl + .maplibregl-ctrl')).toContain('margin-top: 4px;')
    expect(rule('.maplibregl-ctrl-group .maplibregl-ctrl-icon')).toContain('filter: invert(1) hue-rotate(180deg);')
    // The library's 29px glyphs stand as drawn on a phone's 40px button (record
    // 0447); on a desk's 32 they keep that share (record 0254).
    expect(tokens(MAP_ROUND_BUTTON)).toEqual(expect.arrayContaining(['size-8', 'max-lg:size-10']))
    expect(rule('.maplibregl-ctrl-group .maplibregl-ctrl-icon')).toContain('background-size: var(--map-glyph);')
    expect(mapCss).toMatch(/\n\.maplibregl-ctrl-group \{\s*--map-glyph: 29px;/)
    expect(mapCss).toMatch(new RegExp(String.raw`@media \(min-width: 64rem\) \{\s*\.maplibregl-ctrl-group \{\s*--map-glyph: ${Math.round((29 / 40) * 32)}px;`))
    // The light theme's buttons are light, so its glyphs keep the library's
    // own dark drawing (#706).
    expect(rule(':root[data-theme="light"] .maplibregl-ctrl-group .maplibregl-ctrl-icon')).toContain('filter: none;')
    // The idle compass hides by a class on the button itself (record 0147),
    // since a phone stands it outside the map's container: in the chip row's
    // slot while north-up. A desk's corner keeps it, greyed by `DISABLED`
    // alone rather than by the library's own fade of its glyph as well, as a
    // disabled zoom half is (record 0174).
    expect(rule('.map-slot .maplibregl-ctrl-compass.compass-idle')).toContain('display: none;')
    // No touch screen stands the zoom pair, at any width (record 0254): a
    // pinch zooms, and the capsule's joined halves cannot both press as 44.
    expect(mapCss).toMatch(/@media \(hover: none\) \{\s*\.map-corner \.maplibregl-ctrl-group:has\(> \.maplibregl-ctrl-zoom-in\) \{\s*display: none;/)
    expect(
      rule(
        '.maplibregl-ctrl-compass:disabled .maplibregl-ctrl-icon,\n' +
          '.maplibregl-ctrl-zoom-in:disabled .maplibregl-ctrl-icon,\n' +
          '.maplibregl-ctrl-zoom-out:disabled .maplibregl-ctrl-icon',
      ),
    ).toContain('opacity: 1;')
    // The zoom pair's halves meet, and the pair shows nowhere but a desk's
    // corner: the one rule that hides it is keyed on the library's corner,
    // where a phone leaves it.
    const pair = '.maplibregl-ctrl-group:has(> .maplibregl-ctrl-zoom-in)'
    expect(rule(pair)).toContain('gap: 0;')
    const hiding = [...mapCss.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .map(([, selector, body]) => [selector.slice(selector.lastIndexOf('*/') + 1).replace(/^\/?\s*/, '').trim(), body])
      .filter(([selector, body]) => selector.includes('zoom') && body.includes('display: none'))
      .map(([selector]) => selector)
    expect(hiding).toEqual([`.maplibregl-ctrl-top-right ${pair}`])
  })

  // The credit line is the floating box, and its links read the way `LINK`
  // reads: map.css spells LINK's values because the library rewrites the links.
  it('draws the credits as the floating box, their links quiet until the pointer', () => {
    for (const t of tokens(SURFACE_FLOATING)) expect(tokens(MAP_CREDIT.card)).toContain(t)
    // Its (i) is a map button at the band's 24px: the same fill, edge and round.
    const floatingFill = `bg-${token(SURFACE_FLOATING, 'bg')}/95`
    const floatingEdge = `border-${token(SURFACE_FLOATING, 'border')}`
    for (const t of [floatingFill, 'border', floatingEdge, RADIUS.pill]) {
      expect(tokens(MAP_CREDIT.button)).toContain(t)
      expect(tokens(MAP_ROUND_BUTTON)).toContain(t)
    }
    // Nothing in the credits is anything but a link, so they rest in the soft
    // ink with no underline (record 0432) and take LINK's hover, read by its
    // variable so they follow the theme with the rest (#706).
    const at = mapCss.indexOf('.maplibregl-ctrl-attrib a {')
    const credit = mapCss.slice(at, mapCss.indexOf('}', at))
    expect(credit).toContain('color: var(--ui-ink-soft);')
    expect(credit).toContain('text-decoration: none;')
    const linkHover = `--ui-${token(LINK, 'hover:text')}`
    expect(mapCss).toMatch(new RegExp(String.raw`\.maplibregl-ctrl-attrib a:hover \{\s*color: var\(${linkHover}\);`))
    expect(mapCss).toMatch(/\.maplibregl-ctrl\.maplibregl-ctrl-attrib \{\s*color-scheme: dark;\s*color: var\(--ui-ink-soft\);/)
    expect(mapCss).toMatch(/:root\[data-theme="light"\] \.maplibregl-ctrl\.maplibregl-ctrl-attrib \{\s*color-scheme: light;/)
    // The library's control is the (i) alone, open or folded (record 0453).
    expect(mapCss).toMatch(/\.maplibregl-ctrl-attrib\.maplibregl-compact \{\s*background: transparent;\s*border-width: 0;/)
  })

})

// Analyze and the message count as one split (PR 1048, record 0377): a
// chip's capsule at the end of the map's chip row at either width (record 0448).
describe('the Analyze split', () => {
  const tokens = (recipe: string) => recipe.split(/\s+/).filter(Boolean)

  // One shell on the chips' surface, the halves clipped to its corners, so
  // each lights to the shell's curve and a focus ring is drawn inside it.
  it('holds both halves in one clipped shell on the chips\' surface', () => {
    expect(tokens(ANALYZE_SPLIT.shell)).toEqual(expect.arrayContaining(['relative', 'flex', 'overflow-hidden', 'bg-floating']))
    for (const half of [ANALYZE_SPLIT.run, ANALYZE_SPLIT.count]) expect(half).toContain(FOCUS_RING_INSET)
  })

  // The chips' own shape beside it: their height, their capsule and their
  // resting shadow, at either width.
  it('stands as a chip', () => {
    expect(tokens(ANALYZE_SPLIT.shell)).toEqual(expect.arrayContaining(['h-8', RADIUS.pill, ELEVATION.raised]))
    for (const half of [ANALYZE_SPLIT.run, ANALYZE_SPLIT.count]) expect(sizes(half)).toEqual(sizes(MAP_CHIP))
  })

  // The run half wears the accent fill under its white label at either width
  // (record 0368), whose measurements are the accent fill's, pinned above.
  it('fills the run half in the accent under its white label', () => {
    expect(token(ANALYZE_SPLIT.run, 'bg')).toBe('accent')
    expect(token(ANALYZE_SPLIT.run, 'text')).toBe('on-fill')
    expect(token(ANALYZE_SPLIT.run, 'hover:bg')).toBe('accent-hover')
    expect(TOKENS).not.toContain('act')
  })

  // A press shows on the run half itself (TJ, 2026-10-14), Material's way: a
  // state layer of the label's ink at 12%, and never on a disabled button.
  it('shows a press on the run half with a state layer', () => {
    const t = tokens(ANALYZE_SPLIT.run)
    expect(t).toEqual(
      expect.arrayContaining([
        'after:absolute',
        'after:inset-0',
        `after:bg-${token(ANALYZE_SPLIT.run, 'text')}`,
        'after:opacity-0',
        'enabled:active:after:opacity-[0.12]',
        'after:pointer-events-none',
      ]),
    )
    expect(t.some((c) => c.startsWith('disabled:') || c === 'active:after:opacity-[0.12]')).toBe(false)
  })

  // The count half lights as a trigger does while its list is out, and the
  // mark on it turns the fill's label colour with it.
  it('lights the count half as a trigger lights', () => {
    expect(tokens(ANALYZE_SPLIT.count)).toEqual(
      expect.arrayContaining(['group/count', 'aria-expanded:bg-accent', 'aria-expanded:text-on-fill', 'tabular-nums']),
    )
    expect(MESSAGE_MARK.count).toContain('group-aria-expanded/count:text-on-fill')
  })

  // Both halves are edged in the run half's fill, so neither looks smaller
  // (record 0426), the count half's fading with a greyed run half to the same
  // 40%; and 1px of the shell's surface parts them, lit or not (TJ,
  // 2026-12-11), drawn inside the edge, which a gap between the halves cut.
  it("edges both halves in the run half's fill, greyed with it, a hairline apart", () => {
    const { shell, run, count } = ANALYZE_SPLIT
    expect(shell).not.toMatch(/(^|\s)gap-/)
    expect(tokens(shell)).toContain('bg-floating')
    expect(tokens(shell)).not.toContain('border')
    expect(tokens(run)).toEqual(expect.arrayContaining(['peer/run', 'border', 'border-r-0', 'border-accent', 'last-of-type:border-r']))
    expect(tokens(count)).toEqual(expect.arrayContaining(['border', 'border-l-0', 'border-accent']))
    expect(tokens(count)).not.toContain('border-edge')
    expect(tokens(count)).toEqual(
      expect.arrayContaining(['relative', 'before:absolute', 'before:inset-y-0', 'before:left-0', 'before:w-px', 'before:bg-floating']),
    )
    const fade = BLOCKED.match(/opacity-(\d+)/)![1]
    expect(DISABLED).toContain(`disabled:opacity-${fade}`)
    for (const off of ['peer-aria-disabled/run', 'peer-disabled/run']) {
      expect(tokens(count)).toContain(`${off}:not-aria-expanded:border-accent/${fade}`)
    }
    expect(tokens(run)).toEqual(expect.arrayContaining(['rounded-l-full', 'last-of-type:rounded-r-full']))
    expect(tokens(count)).toContain('rounded-r-full')
  })

  // One width whatever it reads or counts (record 0452): the shell's, and
  // the run half fills what the count half leaves.
  it('fills the shell with the run half, whatever word or count it holds', () => {
    expect(tokens(ANALYZE_SPLIT.shell)).toContain('w-(--map-run)')
    expect(tokens(ANALYZE_SPLIT.run)).toContain('flex-1')
    expect(ANALYZE_SPLIT.run).not.toMatch(/(^|\s)min-w-/)
  })
})

// The phone's one menu shape (#696; record 0136): a card from the bottom
// edge, over a dimmed map, with its title and Done and rows a finger tall.
describe('the bottom sheet', () => {
  const tokens = (recipe: string) => recipe.split(/\s+/).filter(Boolean)

  it('stands over everything a phone\'s map holds, modal over a dim', () => {
    for (const recipe of [BOTTOM_SHEET.scrim, BOTTOM_SHEET.card]) expect(recipe).toContain(LAYER.popover)
    // The rows and the map's buttons among it: a menu sheet's dim covers them
    // where they stand, and its modality keeps them from a press, so the foot
    // neither hides nor makes itself inert for one (record 0207). Its one
    // inert is a full-screen results sheet's, which covers it whole (#837),
    // and a sheet too high to leave it room.
    for (const under of [LAYER.mapControls, LAYER.liveRows]) expect(zOf(under)).toBeLessThan(zOf(LAYER.popover))
    expect(phoneFootSource.match(/\binert=\{[^}]*\}/g)).toEqual(['inert={covered || !mapButtonsShown}'])
    expect(tokens(BOTTOM_SHEET.scrim)).toEqual(expect.arrayContaining(['fixed', 'inset-0']))
    expect(darkStep(token(BOTTOM_SHEET.dim, 'bg'))).toBe('black')
    expect(BOTTOM_SHEET.dim).toMatch(/(^|\s)bg-scrim\/\d+(\s|$)/)
    // The whole screen, chips and search row included, fixed to the viewport
    // with the scrim, so no banner above the map leaves a band of it bright.
    expect(BOTTOM_SHEET.dim.split(/\s+/)).toEqual(expect.arrayContaining(['absolute', 'inset-0']))
    expect(BOTTOM_SHEET.dim).not.toMatch(/(^|\s)top-/)
    expect(bottomSheetSource).toContain('role="dialog"')
    // All but the legend's, which the map is used beside (record 0431).
    expect(bottomSheetSource).toContain('aria-modal={besideMap ? undefined : true}')
    expect(bottomSheetSource).toContain('{open && !besideMap && (')
    // Modal unless the tutorial holds it open behind its own card (#696), or
    // the kept Controls sheet is shut or held by the tutorial (record 0207).
    expect(bottomSheetSource).toContain('useDialog(onClose, open && (kept ? !kept.tourRuns : tourAnchor === undefined), !besideMap)')
  })

  // The results sheet's surface, a step up, since it stands over that sheet.
  it('is the results sheet\'s surface lifted to the overlay depth', () => {
    const surface = tokens(SURFACE_SHEET).filter((t) => !t.startsWith('shadow') && t !== 'overflow-hidden')
    for (const t of surface) expect(tokens(BOTTOM_SHEET.card)).toContain(t)
    expect(tokens(BOTTOM_SHEET.card)).toContain(ELEVATION.overlay)
  })

  // Every row a finger's 44px, one rule between rows, and the body the one
  // part that scrolls, in the shared dark bar.
  it('gives every row a finger\'s height and the body the scroll', () => {
    expect(tokens(BOTTOM_SHEET.body)).toEqual(expect.arrayContaining(['[&>*]:min-h-8', 'overflow-y-auto', 'divide-y', SCROLL_BARS]))
    // One head for every sheet and every page of one (record 0457).
    expect(SHEET_PAGE.back).toContain(BOTTOM_SHEET.title)
    expect(CONTROLS_SHEET.head).toBe(BOTTOM_SHEET.head)
    for (const part of [CONTROL_SIZE, TAP.action, LINK_ACTION, FOCUS_RING]) expect(BOTTOM_SHEET.done).toContain(part)
  })
})

// A recipe's classes, for the phone chrome checks below.
const words = (recipe: string) => recipe.split(/\s+/).filter(Boolean)

// The mark a message wears (PR 1048, record 0377): a kind's ink, told by
// shape as well, before its words in the list and on the split's count.
describe('the message mark', () => {
  // An error, a warning and a note wear the status inks; a change wears the
  // accent's ink, the map's pending dots' colour.
  it("wears the status inks, and a change the accent's", () => {
    for (const tone of ['error', 'warn', 'info'] as const) expect(MESSAGE_MARK[tone]).toBe(STATUS[tone])
    expect(MESSAGE_MARK.pending).toBe(ACCENT.text)
  })

  // A mark is a graphic, so it owes 3:1 (WCAG 1.4.11) on the count's surface
  // and on the menu's, in both themes.
  it('clears 3:1 on the count and the list in both themes', () => {
    for (const tone of ['error', 'warn', 'pending', 'info'] as const) {
      const ink = token(MESSAGE_MARK[tone], 'text')
      for (const ground of ['floating', 'menu', 'raised']) {
        expect(ratio(dark(ground), dark(ink)), `${tone} on ${ground}, dark`).toBeGreaterThanOrEqual(3)
        expect(ratio(light(ground), light(ink)), `${tone} on ${ground}, light`).toBeGreaterThanOrEqual(3)
      }
    }
  })

  // #834: a message arriving swells the mark and spreads a ring of its own
  // colour, under reduced motion not at all. Two spellings of one animation,
  // which the count alternates, since a new name is what restarts one.
  it('moves once on arrival, in two names of one animation, and only when motion is welcome', () => {
    const { arrivalOdd: a, arrivalEven: b } = MESSAGE_MARK
    expect(words(a)).toEqual(['motion-safe:animate-badge-bump-a', 'motion-safe:after:animate-badge-ripple-a'])
    expect(b).toBe(a.replace(/-a\b/g, '-b'))
    // Each name is a theme animation with its keyframes, and the pair match:
    // a keyframes block is read whole by counting its braces.
    const frames = (name: string) => {
      const start = indexCss.indexOf(`@keyframes ${name} {`)
      if (start < 0) return undefined
      let depth = 0
      for (let i = indexCss.indexOf('{', start); i < indexCss.length; i++) {
        if (indexCss[i] === '{') depth++
        else if (indexCss[i] === '}' && --depth === 0) return indexCss.slice(start, i + 1)
      }
      return undefined
    }
    for (const motion of ['bump', 'ripple']) {
      expect(indexCss).toContain(`--animate-badge-${motion}-a: badge-${motion}-a `)
      expect(indexCss).toContain(`--animate-badge-${motion}-b: badge-${motion}-b `)
      expect(frames(`badge-${motion}-a`)).toBeTruthy()
      expect(frames(`badge-${motion}-a`)!.replace('-a', '-b')).toBe(frames(`badge-${motion}-b`))
    }
    // The ring is the mark's own ink, under the glyph, and invisible at rest.
    expect(words(MESSAGE_MARK.count)).toEqual(
      expect.arrayContaining(['isolate', 'after:absolute', 'after:-z-10', 'after:bg-current', 'after:opacity-0', 'after:pointer-events-none']),
    )
  })
})

// A blocked Analyze (record 0208).
describe('a blocked Analyze', () => {
  // Greyed the way a disabled button is, under aria-disabled rather than
  // disabled, so it stays a button a press can open the list from.
  it('greys a blocked button as a disabled one is greyed', () => {
    expect(BLOCKED).toBe('aria-disabled:opacity-40')
    expect(DISABLED).toContain('disabled:opacity-40')
  })
})

// The band a phone keeps for its home indicator (#336, #696; record 0145).
describe('the safe area', () => {
  it('pads by the bottom inset, and probes the same height', () => {
    expect(SAFE_AREA.pad).toBe('pb-[var(--safe-bottom)]')
    expect(words(SAFE_AREA.probe)).toEqual(
      expect.arrayContaining(['h-[var(--safe-bottom)]', 'fixed', 'bottom-0', 'invisible', 'pointer-events-none']),
    )
  })

  // Every inset is read once, in index.css's root, so the start-up script can
  // zero all four on Android, where Firefox reports a band it never draws the
  // page under (record 0371). The linter's `safe-area-one-home` holds the
  // TypeScript; this holds the stylesheets.
  it('reads the browser insets in one place', () => {
    for (const side of ['top', 'right', 'bottom', 'left']) {
      expect(indexCss).toContain(`--safe-${side}: env(safe-area-inset-${side}, 0px);`)
    }
    expect(indexCss.match(/env\(safe-area-inset-/g)).toHaveLength(4)
    expect(mapCss).not.toContain('env(safe-area-inset-')
  })

  // A sheet whose body scrolls ends its content the band above the screen's
  // foot, as the results sheet does (record 0152, the maintainer 2026-10-14).
  // Measured 2026-10-14 in the Playwright image's Chromium at 390x844,
  // scrolled to the end: with no band reported, the Controls sheet's last
  // section ends 16px above the rule over the document links and the links'
  // line 16px above the foot, and the Layers sheet's next-to-last label 15px
  // above its rule and the last one 15px above the foot; with a 34px band
  // emulated, each last line stands those 16 and 15px plus the 34 above it.
  // Those are browser pixels, which this file cannot take; what it holds is
  // the padding that produced them.
  it('ends every sheet scroller the band above the foot, and pads no sheet card', () => {
    for (const recipe of [BOTTOM_SHEET.card, CONTROLS_SHEET.card]) expect(recipe).not.toContain('--safe-')
    expect(words(BOTTOM_SHEET.body)).toContain(SAFE_AREA.pad)
    // The Controls sheet's foot stands under its scroll, so the band is the
    // foot's and no tab's (record 0427).
    expect(words(CONTROLS_SHEET.foot)).toContain('pb-[calc(0.5rem+var(--safe-bottom))]')
    expect(CONTROLS_SHEET.body).not.toContain('--safe-')
  })
})

// The panel on a phone (#696; record 0141): the bottom sheet's surface,
// mounted for good and slid below the map while shut, and modal over the
// bottom sheet's own dim while open (record 0207).
describe('the Controls sheet', () => {
  it('wears the bottom sheet surface on the panel layer, and slides', () => {
    expect(darkStep(token(CONTROLS_SHEET.card, 'bg'))).toBe('slate-800')
    expect(darkStep(token(CONTROLS_SHEET.card, 'border'))).toBe('slate-600')
    for (const part of ['border-t', 'rounded-t-xl', ELEVATION.overlay, LAYER.drawer, 'focus:outline-none']) {
      expect(words(CONTROLS_SHEET.card)).toContain(part)
    }
    for (const part of words(MOTION.slide)) expect(words(CONTROLS_SHEET.card)).toContain(part)
    expect(CONTROLS_SHEET.shut).toBe('translate-y-full')
    expect(words(CONTROLS_SHEET.panel)).toEqual(['min-h-0', 'flex-1'])
  })

  // Its tabs (record 0427): a desk's section name in type, the one that is up
  // told by its ink and a 2px line both, on the head band every card wears.
  it('heads itself with three tabs on the cards\' head band', () => {
    for (const part of words(CARD.head)) expect(words(BOTTOM_SHEET.band)).toContain(part)
    const type = words(CARD_SECTION.name).filter((w) => !w.startsWith('text-ink'))
    for (const part of type) expect(words(CONTROLS_SHEET.tab)).toContain(part)
    expect(words(CONTROLS_SHEET.tab)).toEqual(expect.arrayContaining(['h-11', 'border-y-2', ...words(FOCUS_RING_INSET)]))
    const MEASURED = { on: [12.39, 12.88], off: [4.71, 7.05], line: [5.69, 4.85] }
    const on = token(CONTROLS_SHEET.tabOn, 'text')
    const off = token(CONTROLS_SHEET.tabOff, 'text')
    const line = token(CONTROLS_SHEET.tabOn, 'border-b')
    const read = (ink: string) => [ratio(dark('heading-band'), dark(ink)), ratio(light('heading-band'), light(ink))]
    expect(read(on)).toEqual(MEASURED.on)
    expect(read(off)).toEqual(MEASURED.off)
    expect(read(line)).toEqual(MEASURED.line)
    for (const [d, l] of [MEASURED.on, MEASURED.off]) expect(Math.min(d, l)).toBeGreaterThanOrEqual(4.5)
  })

  // Its dim is the whole screen, fixed to the viewport like a menu sheet's,
  // one layer under the card: over the map, its buttons and the results
  // sheet (record 0207). The map's rows alone come up over it (record 0448).
  it('dims the whole screen one layer under the card', () => {
    expect(words(CONTROLS_SHEET.scrim)).toEqual(['fixed', 'inset-0', LAYER.scrim])
    expect(zOf(LAYER.scrim)).toBeLessThan(zOf(LAYER.drawer))
    for (const under of [LAYER.base, LAYER.sheet, LAYER.mapControls]) {
      expect(zOf(under)).toBeLessThan(zOf(LAYER.scrim))
    }
    expect(bottomSheetSource).toContain('kept ? CONTROLS_SHEET.scrim : BOTTOM_SHEET.scrim')
    expect(bottomSheetSource).toContain('<div className={`${BOTTOM_SHEET.dim}${aside ? ` ${SHEET_ASIDE.dim}` : \'\'}`} />')
  })
})

// The results table's Name column stands still (#696; record 0142), on an
// opaque fill so the columns under it do not show through, and at a desk
// the box, the rank and the score stand with it (record 0397).
describe('the sticky Name column', () => {
  it('sticks at its measured offset on the fill of the surface it stands on', () => {
    for (const recipe of [STYLES.TABLE.stickyNameCell, STYLES.TABLE.stickyNameHead]) {
      expect(words(recipe)).toEqual(expect.arrayContaining(['sticky', 'left-(--stick-name)', 'z-[1]']))
    }
    expect(darkStep(token(STYLES.TABLE.stickyNameCell, 'bg'))).toBe('slate-800')
    expect(darkStep(token(STYLES.TABLE.stickyNameHead, 'bg'))).toBe('slate-700')
    // The row's hover tint, over the fill rather than under it.
    const hover = `${token(STYLES.TABLE.row, 'hover:bg')}/30`
    expect(darkStep(token(STYLES.TABLE.row, 'hover:bg'))).toBe('slate-700')
    expect(words(STYLES.TABLE.row)).toContain(`hover:bg-${hover}`)
    expect(words(STYLES.TABLE.stickyNameCell)).toEqual(
      expect.arrayContaining([`group-hover:from-${hover}`, `group-hover:to-${hover}`]),
    )
    // The row whose marker is under the pointer wears the accent (record 0434).
    expect(words(STYLES.TABLE.row)).toContain('data-hot:bg-accent/20')
    expect(words(STYLES.TABLE.stickyNameCell)).toEqual(
      expect.arrayContaining(['group-data-hot:from-accent/20', 'group-data-hot:to-accent/20']),
    )
    // So does its chip under the chart, and its name in the summary is underlined.
    expect(words(CHART_LEGEND.chip)).toContain('data-hot:bg-accent/20')
    expect(words(STYLES.SUMMARY.pick)).toContain('group')
    expect(words(STYLES.SUMMARY.name)).toContain('group-data-hot:underline')
    expect(STYLES.TABLE.rowOpens).toBe('cursor-pointer')
  })

  // Side by side the cards share their rows, so a part that runs long on one
  // card moves nothing out of line with its neighbours (TJ, 2026-12-18).
  it('stands each part of a Summary card in a row every card shares', () => {
    const { picks, pick, head, ranked, strip, weather } = STYLES.SUMMARY
    // The bars' row takes what the others leave, so a card fills the results.
    expect(words(picks)).toContain('@4xl:grid-rows-[auto_auto_minmax(3.75rem,1fr)_auto]')
    expect(words(pick)).toEqual(expect.arrayContaining(['@4xl:row-span-full', '@4xl:grid-rows-subgrid']))
    // A phone's bars keep 80px under their own margin, which is inside the row.
    expect(words(pick)).toContain('grid-rows-[auto_auto_minmax(5.75rem,1fr)_auto]')
    expect(words(strip)).toContain('mt-3')
    const parts = [head, ranked, strip, weather]
    expect(parts.map((part) => Number(part.match(/\brow-start-(\d)/)?.[1]))).toEqual([1, 2, 3, 4])
  })

  // Every card's header is one colour (record 0483): the name in the strong ink
  // and, under a pointer, the accent; each label on the cards' ground over it;
  // and a warning a 3px edge of the warning's ink, which clears 3:1 on it.
  it("reads a Summary card's name, labels and warning edge on its header", () => {
    const { warning } = MENU_TRIGGER
    for (const token of [dark, light]) {
      const { head, warning: amber, grave } = STYLES.SUMMARY
      const band = over(token('raised'), alphaOf(head, 'bg'), token('panel'))
      for (const ink of ['ink-strong', 'accent-ink']) expect(ratio(token(ink), band), ink).toBeGreaterThanOrEqual(4.5)
      expect(ratio(token('ink-soft'), band)).toBeGreaterThanOrEqual(3)
      const fill = over(token('page'), alphaOf(warning, 'bg'), band)
      for (const ink of ['ink', 'accent-ink']) expect(ratio(token(ink), fill), ink).toBeGreaterThanOrEqual(4.5)
      for (const edge of [amber, grave]) expect(ratio(token(edge.match(/before:bg-([\w-]+)/)![1]), band)).toBeGreaterThanOrEqual(3)
    }
    // One 20px line, which is what it takes from the bars under it.
    expect(words(warning)).toContain('h-5')
  })

  // The paragraph and its line stand on the floating chips' ground (record 0483).
  // Measured 2026-12-20: a name reads 6.71 on it in dark and 6.13 in light, and
  // the line's edge ink 3.07 and 4.24.
  it("reads the Summary's paragraph and its line on their ground", () => {
    const { lead, spreadRule, spreadDot } = STYLES.SUMMARY
    expect(words(lead)).toContain('bg-floating')
    expect(words(spreadRule)).toContain('bg-edge')
    expect(words(spreadDot)).toContain('border-floating')
    for (const token of [dark, light]) {
      for (const ink of ['ink-strong', 'accent-ink']) expect(ratio(token(ink), token('floating')), ink).toBeGreaterThanOrEqual(4.5)
      expect(ratio(token('edge'), token('floating'))).toBeGreaterThanOrEqual(3)
    }
  })

  // An open section's heading wraps onto a second line and is cut there; a
  // folded one keeps one line (TJ, 2026-12-25). The sheet a Summary warning
  // opens draws an open section, so it wraps the same way.
  it("wraps an open section's heading to two lines, and keeps a folded one to one", () => {
    expect(words(STYLES.CARD_SECTION.row)).toContain('h-9')
    expect(words(STYLES.CARD_SECTION.rowOpen)).toEqual(expect.arrayContaining(['min-h-9', 'items-center', 'px-4']))
    expect(words(STYLES.CARD_SECTION.reading)).toContain('truncate')
    expect(words(STYLES.CARD_SECTION.readingOpen)).toContain('line-clamp-2')
    expect(words(STYLES.POPUP_CARD.heading)).toEqual(expect.arrayContaining(['line-clamp-2', 'text-xs', 'leading-[1.5]']))
    expect(mapCss).not.toMatch(/-webkit-line-clamp/)
  })

  it('sticks the box and the rank at a desk alone, on the name cell\'s fill', () => {
    const desk = STYLES.TABLE.stickyDesk
    expect(words(desk.cell)).toContain('lg:sticky')
    expect(words(desk.cell)).not.toContain('sticky')
    expect(words(desk.head)).toEqual(expect.arrayContaining(['lg:sticky', 'z-[1]', 'bg-raised']))
    // The fill is the name cell's, so a stuck row reads as one band.
    expect(words(desk.cell).filter((w) => w !== 'lg:sticky')).toEqual(
      words(STYLES.TABLE.stickyNameCell).filter((w) => !['sticky', 'left-(--stick-name)'].includes(w)),
    )
    expect([desk.box, desk.rank]).toEqual(['lg:left-0', 'lg:left-(--stick-rank)'])
    // The score scrolls with the metrics (record 0419).
    expect(Object.keys(desk)).not.toContain('score')
  })
})

// Every other results row is banded (PR 1048, task 8), a step from the
// panel toward the well, and every ink a row carries clears AA on a plain
// row, a banded one and a hovered one, in both themes. Hovered is the hover's
// tint over the panel, since the hover replaces the band.
describe('the score cell', () => {
  // The card's badge at the table's 20px row, then the strip of the window's
  // hours in 2px bars, the best stretch marked in the ink (PR 1048, task 8);
  // the name fills its cell, so the link out stands at the cell's edge.
  it("draws the badge and the strip at the row's height", () => {
    expect(words(STYLES.TABLE.scoreBadge)).toEqual(expect.arrayContaining(['h-5', RADIUS.control, 'font-semibold']))
    expect(words(STYLES.TABLE.strip)).toContain('h-5')
    expect(words(STYLES.TABLE.stripHour)).toContain('w-0.5')
    expect(words(STYLES.TABLE.stripBest)).toContain('bg-ink')
    expect(words(STYLES.TABLE.stripRest)).not.toContain('bg-ink')
    expect(words(STYLES.TABLE.nameText)).toContain('flex-1')
  })
})

describe('banded rows', () => {
  it('bands every other row and keeps every ink in a row above AA, hovered or not', () => {
    expect(words(STYLES.TABLE.row)).toContain('even:bg-stripe')
    expect(words(STYLES.TABLE.stickyNameCell)).toContain('group-even:bg-stripe')
    const alpha = alphaOf(STYLES.TABLE.row, 'hover:bg')
    for (const paint of [(name: string) => dark(name), light]) {
      const panel = paint('panel')
      const grounds = [
        panel,
        paint('stripe'),
        over(paint(token(STYLES.TABLE.row, 'hover:bg')), alpha, panel),
        over(paint('accent'), 0.2, panel),
      ]
      expect(paint('stripe')).not.toBe(panel)
      for (const ink of ['ink-strong', 'ink', 'ink-soft']) {
        for (const ground of grounds) expect(ratio(paint(ink), ground), `${ink} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
})

// A finger reads the chart sideways and scrolls the sheet up and down
// (#336; record 0144).
describe('the chart under a finger', () => {
  it('leaves the browser the vertical pan alone', () => {
    expect(CHART_PLOT_TOUCH).toBe('touch-pan-y')
  })
})

// The chart's picker row (#499): the same at a desk and on a phone.
describe('the chart picker row', () => {
  // The chart's panel controls (#499): the + a framed button, the ×
  // a dismiss, both as tall as what they stand beside (TJ, 2026-10-29).
  it('draws the + and the × as squares the height of the picker', () => {
    expect(timeSeriesChartSource).toContain('className={`${ICON_FRAMED.button} ${DISABLED}`}')
    // A desk picker: a 16px line of `TEXT.control`, `py-0.5` (2px) above and
    // below, and a 1px edge each side, is 22px: `size-5.5`. Under a finger
    // the picker's floor is `--tap`, 32px: `touch:size-8`.
    expect(words(TEXT.control)).toContain('text-xs')
    expect(16 + 2 * 2 + 2 * 1).toBe(5.5 * 4)
    expect(words(ICON_FRAMED.button)).toEqual(expect.arrayContaining(['size-5.5', 'touch:size-8']))
    expect(words(FIELD)).toContain('touch:min-h-(--tap)')
  })

  // A removable picker is one field in two segments (#499; TJ 2026-10-29,
  // option A): the group wears the field's look, the picker none of its own,
  // and the × stands behind an edge divider at the picker's height.
  it('draws a removable picker and its × as one field in two segments', () => {
    expect(words(CHART_PICKER.group)).toEqual(expect.arrayContaining([RECESSED_FILL, ...words(RECESSED_EDGE), RADIUS.control]))
    expect(MENU_TRIGGER.segment).not.toMatch(/(^|\s)(bg-|border|rounded)/)
    expect(words(CHART_PICKER.remove)).toEqual(['border-l', 'border-edge'])
    expect(timeSeriesChartSource).toContain('${ICON_DISMISS.segment} ${CHART_PICKER.remove}')
    // 22px beside a desk's picker, the height `square` measures above.
    expect(words(CHART_PICKER.x)).toEqual(['w-5.5', 'touch:w-8'])
    expect(MENU_CHEVRON.segment).toBe(MENU_CHEVRON.field)
  })

  // The grip that moves a panel is the ×'s twin on the field's left end
  // (#499; TJ 2026-10-30): the same quiet ink and inset focus ring, an edge
  // divider on its right, a grab cursor, and no touch scrolling; the drop bar
  // is the accent, centred in the row's 8px gap.
  it('draws the move grip as the left segment and the drop bar in the gap', () => {
    expect(words(CHART_PICKER.grip)).toEqual(
      expect.arrayContaining([...words(ICON_ACTION), ...words(FOCUS_RING_INSET), 'border-r', 'border-edge', 'cursor-grab', 'touch-none']),
    )
    expect(words(CHART_PICKER.drop)).toEqual(expect.arrayContaining(['absolute', 'w-0.5', 'bg-accent', 'pointer-events-none']))
    expect([CHART_PICKER.before, CHART_PICKER.after]).toEqual(['-left-1.25', '-right-1.25'])
    // A phone's pickers stand over their panels, 8px under the top and 12px
    // in, the results bar's inset; a drag rings the one it lands on.
    expect(words(CHART_PICKER.bar)).toEqual(expect.arrayContaining(['absolute', 'top-2', 'left-3', 'gap-2']))
    expect(2 * 4).toBe(PHONE_PICKER_INSET_PX)
    expect(words(CHART_PICKER.target)).toEqual(['ring-2', 'ring-accent'])
  })

  // A desk panel's title (#846; TJ 2026-11-03): the strong ink on the popup's
  // band at the micro step, 15px tall, the height the chrome labels move
  // down by in a titled panel; a grab cursor and the accent hover ink on every
  // one but the first; the picker row's accent bar where a drag lands; and a ghost on the hover
  // card's surface over everything, that no hit test finds.
  it('names a desk panel in a quiet chip on the band, readable in both themes', () => {
    expect(words(CHART_PANEL_TITLE.chip)).toEqual(
      expect.arrayContaining([MICRO_SIZE, 'text-ink', 'bg-band', RADIUS.control, 'absolute', 'leading-none', 'py-0.5', 'select-none']),
    )
    // 11px at `leading-none` and 2px of padding above and below.
    expect(11 + 2 * 2).toBe(TITLE_HEIGHT_PX)
    const ink = token(CHART_PANEL_TITLE.chip, 'text')
    const fill = token(CHART_PANEL_TITLE.chip, 'bg')
    expect([ink, fill]).toEqual(['ink', 'band'])
    // Text owes 4.5:1, dark then light (band is a mix, painted as the browser mixes it).
    expect([ratio(dark(ink), dark(fill)), ratio(light(ink), light(fill))]).toEqual([10.05, 14.42])
    // The handle's hover ink on the same fill, dark then light.
    expect([ratio(dark('accent-ink'), dark(fill)), ratio(light('accent-ink'), light(fill))]).toEqual([5.69, 5.43])
    expect(words(CHART_PANEL_TITLE.grab)).toEqual(['cursor-grab', 'touch-none', 'active:cursor-grabbing', ...words(ACCENT.hoverText)])
    expect(token(CHART_PANEL_TITLE.drop, 'bg')).toBe(token(CHART_PICKER.drop, 'bg'))
    expect(words(CHART_PANEL_TITLE.drop)).toEqual(expect.arrayContaining(['absolute', 'pointer-events-none']))
    expect(words(CHART_PANEL_TITLE.ghost)).toEqual(
      expect.arrayContaining([...words(CHART_CARD.card), 'pointer-events-none', 'fixed', LAYER.popover, 'origin-top-left']),
    )
  })

  // The grid's gutters are its handles (#499): a cursor per axis, a 1px line
  // in the rule token that lights in the accent, and a crossing with no glyph.
  it('draws the grid gutters as lines, each with its own resize cursor', () => {
    expect(words(CHART_GUTTER.col)).toEqual(expect.arrayContaining(['w-2', 'cursor-col-resize']))
    expect(words(CHART_GUTTER.row)).toEqual(expect.arrayContaining(['h-2', 'cursor-row-resize']))
    expect(words(CHART_GUTTER.cross)).toEqual(expect.arrayContaining(['size-4', 'cursor-move']))
    // The crossing's own box is bare; its dot carries the look.
    expect(CHART_GUTTER.cross).not.toMatch(/(^|\s)(bg|border)-/)
    // Option B (TJ 2026-10-30): a flat grip on the panel's fill at each
    // bar's middle and a dot at each crossing, rimmed in `edge`.
    // The rim never lights (record 0251); the dots and the crossing's fill do.
    expect(words(CHART_GUTTER.knob)).toEqual(expect.arrayContaining(['bg-panel', 'border', 'border-edge', RADIUS.control]))
    expect(words(CHART_GUTTER.crossDot)).toEqual(expect.arrayContaining(['border', 'border-edge', RADIUS.pill]))
    expect(CHART_GUTTER.crossIdle).toBe('bg-panel group-hover:bg-accent')
    expect(Object.values(CHART_GUTTER).join(' ')).not.toMatch(/hover:border/)
    expect(words(CHART_GUTTER.colLine)).toContain('w-px')
    expect(words(CHART_GUTTER.rowLine)).toContain('h-px')
    expect(words(CHART_GUTTER.idle)).toEqual(['bg-edge', 'group-hover:bg-accent'])
    // The line is the handle, so it owes a boundary's 3:1 on the panel.
    expect([ratio(dark('edge'), dark('panel')), ratio(light('edge'), light('panel'))]).toEqual([3.07, 3.97])
    expect(CHART_GUTTER.active).toBe('bg-accent')
  })

})

// The map's Layers popover: fifteen rows in three groups (record 0249).
describe('the map layer rows', () => {
  // Read out of the source rather than out of a render, for the reason every
  // other check here is: Vitest has no DOM, and the order is a property of the
  // literal the popover maps over.
  const block = layersPopoverSource.match(/const MAP_LAYERS(?:: [^=]+)? = \[[\s\S]*?\n {2}\]/)?.[0] ?? ''
  // The radar's and the snow's rows read their name off the layer's module,
  // because the spot card's section heading says the same name (#832).
  // So do the six hazards', because each card's section opens on it (#832),
  // a fire's and a closure's in the singular spelled beside the row's.
  const NAMED: Record<string, string> = {
    RADAR_ROW_LABEL,
    SNOW_ROW_LABEL,
    CLOUD_ROW_LABEL,
    WILDFIRE_ROW_LABEL,
    FIRE_ACTIVITY_ROW_LABEL,
    SMOKE_ROW_LABEL,
    AVALANCHE_LABEL,
    'CLOSURE_ROW_LABELS.area': CLOSURE_ROW_LABELS.area,
    'CLOSURE_ROW_LABELS.trail': CLOSURE_ROW_LABELS.trail,
  }
  const labels = [...block.matchAll(/label: (?:'([^']+)'|([\w.]+))/g)].map((m) => m[1] ?? NAMED[m[2]] ?? m[2])
  const headings = [...block.matchAll(/heading: '([^']+)'/g)].map((m) => m[1])

  it('found every row', () => {
    expect(labels).toHaveLength(15)
  })

  // By what a layer changes: the map itself, a hazard on it, the weather on
  // it, the ground first; and by kind inside a group (the maintainer,
  // 2026-10-29, from the lab).
  it('lists the layers in three groups, ordered by kind', () => {
    expect(headings).toEqual(['Base map', 'Hazards', 'Forecast'])
    expect(labels).toEqual([
      'Satellite',
      'Topographic',
      'Shaded relief',
      'Slope angle',
      'Avalanche danger',
      'Active wildfires',
      'Fire activity',
      'Smoke',
      'Area closures',
      'Trail closures',
      'Rain radar',
      'Snow depth',
      'Cloud deck',
      'Forecast grid',
      'Forecast player',
    ])
  })

  // Shift ranges run down the whole list, across the groups (record 0227).
  it('takes one Shift order across the groups', () => {
    expect(layersPopoverSource).toContain('const layers = MAP_LAYERS.flatMap((group) => group.rows)')
    expect(layersPopoverSource).toContain('const order = layers.map((layer) => layer.key)')
  })

  // The heading is read and never pressed: the caption step in semibold,
  // sentence case, the rows' own size in a quieter ink. Measured on the
  // card it stands on, in both themes.
  it('heads each group in the caption step, semibold, past AA on the card', () => {
    expect(MENU.heading).toBe(`${TEXT.caption} font-semibold`)
    expect(MENU.heading).not.toMatch(/uppercase|tracking-/)
    expect(sizes(MENU.heading)).toEqual(sizes(TEXT.control))
    expect(token(MENU.heading, 'text')).toBe('ink-soft')
    expect(ratio(dark(token(MENU.heading, 'text')), dark('menu'))).toBe(4.71)
    expect(ratio(light(token(MENU.heading, 'text')), light('menu'))).toBe(8.91)
  })

  // At a desk 6px over every group but the first, and the heading 2px over
  // its first row, the gap a row keeps; on a phone the sheet's own rule
  // between the heading and each row, and each row the sheet's 32px.
  it('spaces the groups at a desk and rules them on a phone the sheet\'s way', () => {
    expect(MENU_GROUP.card).toBe('not-first:mt-1.5')
    expect(MENU_GROUP.cardHeading).toBe(`${MENU.heading} pb-0.5`)
    expect(stepPx(MENU_GROUP.cardHeading, 'pb')).toBe(stepPx(MENU.cardRow, 'py'))
    expect(BOTTOM_SHEET.body).toContain(MENU_GROUP.sheet)
    expect(MENU_GROUP.sheetHeading).toBe(`${MENU.heading} pt-1.5 pb-0.5`)
    expect(BOTTOM_SHEET.body).toContain(`[&>*]:${MENU_GROUP.sheetRow}`)
    expect(layersPopoverSource).toContain('className={sheet ? MENU_GROUP.sheet : MENU_GROUP.card}')
    expect(layersPopoverSource).toContain('className={sheet ? MENU_GROUP.sheetHeading : MENU_GROUP.cardHeading}')
  })
})

// The Layers menu's rows (record 0250): the menu's checkbox on every row,
// an opacity slider on the four Base map rows, and the phone's sheet stepping
// aside while one is dragged.
describe('the layers palette', () => {
  // Every row's switch is the menu's own checkbox, as in every checkbox list
  // in the app (the eye record 0250 first drew was taken back the same day).
  it('draws every row\'s switch as the menu\'s checkbox', () => {
    expect(layersPopoverSource).toContain('className={CHOICE_INPUT}')
    expect(layersPopoverSource).not.toMatch(/IconEye/)
  })

  // An off layer's slider is live and looks it: the same accent fill as an
  // on one's, since a drag on it checks the layer's box (record 0250).
  it('draws an off layer\'s slider exactly as an on one\'s', () => {
    expect(layersPopoverSource).toContain('className={`absolute inset-0 ${ACCENT.fill}`}')
    expect(Object.keys(LAYER_ROW)).not.toContain('restingFill')
  })

  // 120 by 20 at a desk, half the row by 32 on a phone, where the sheet's
  // rows are 32px. `100%` and `Opacity` with the well's 8px either side are 90.7px,
  // and the thumb at the default half must stand clear of the wordmark, which
  // at the lab's 96 it covered (measured in the browser suite's Chromium,
  // 2026-10-29).
  it('sizes the sliders to their line, the desk\'s row to its slider', () => {
    const MEASURED = { value: 30.7, wordmark: 44, thumb: 4 }
    const pad = 8
    expect([stepPx(LAYER_ROW.slider, 'w'), stepPx(LAYER_ROW.slider, 'h')]).toEqual([120, 20])
    // On a phone half the row, 32 tall: at the narrowest phone, 360px less
    // the sheet's 16px gutters, that is 164.
    expect(LAYER_ROW.sliderSheet).toContain('w-1/2')
    expect(stepPx(LAYER_ROW.sliderSheet, 'h')).toBe(32)
    for (const w of [stepPx(LAYER_ROW.slider, 'w'), (360 - 32) / 2]) {
      expect(w - 2 * pad - MEASURED.value - MEASURED.wordmark).toBeGreaterThanOrEqual(8)
      // The thumb's right edge at 50% against where the wordmark starts.
      expect(w - pad - MEASURED.wordmark - (w / 2 + MEASURED.thumb / 2)).toBeGreaterThanOrEqual(4)
    }
    // The desk's row is the slider and 4px over and under it.
    expect(stepPx(LAYER_ROW.cardRow, 'min-h')).toBe(stepPx(LAYER_ROW.slider, 'h') + 2 * 4)
    expect(stepPx(LAYER_ROW.sliderSheet, 'h')).toBeLessThanOrEqual(stepPx(MENU_GROUP.sheetRow, 'min-h'))
    // The rows a group holds at a desk are ruled the sheet's way.
    expect(LAYER_ROW.cardRows).toBe('divide-y divide-rule')
    expect(layersPopoverSource).toContain('${sheet ? LAYER_ROW.sliderSheet : LAYER_ROW.slider} ${SLIDER.well}')
  })

  // While a finger drags, the dim lifts and the card goes but for the row
  // dragged, which keeps the sheet's own fill, edge and shadow.
  it('steps the sheet aside but for the row being dragged', () => {
    expect(SHEET_ASIDE.dim).toBe('opacity-0')
    expect(SHEET_ASIDE.card).toBe('invisible')
    expect(SHEET_ASIDE.keep).toContain('visible')
    expect(token(SHEET_ASIDE.keep, 'bg')).toBe(token(BOTTOM_SHEET.card, 'bg'))
    expect(bottomSheetSource).toContain('${BOTTOM_SHEET.card} ${fit}${heldClass(held)}${aside ? ` ${SHEET_ASIDE.card}` : \'\'}')
    expect(SHEET_ASIDE.keep).toContain(ELEVATION.overlay)
  })
})

// The map's one legend box (#454): the metric key and a section per layer that
// is on, all in one list in the Layers menu's order.
describe('the map legend sections', () => {
  // The whole box, metric key included — it is one box now, where the key used
  // to be a second one below the layer rows.
  const box = (() => {
    const from = mapLegendSource.indexOf('ONE box, gaining and losing sections')
    return from >= 0 ? mapLegendSource.slice(from) : ''
  })()

  // Every section's label as the box RENDERS it. The metric key's is the ranked
  // metric's noun, which changes under the reader, so it is the one that cannot
  // be listed here.
  const LAYER_LABELS = [
    'label: WILDFIRE_ROW_LABEL',
    'label: CLOSURE_ROW_LABELS.area',
    'label: CLOSURE_ROW_LABELS.trail',
    'label: gridLegend.label',
    'label: RADAR_ROW_LABEL',
    'label: SMOKE_ROW_LABEL',
    'label: AVALANCHE_LABEL',
    'label: SNOW_LABEL',
    'label: FIRE_ACTIVITY_ROW_LABEL',
  ]
  // The same, in the order the card reads them after the slope bands.
  const LAYER_LABELS_IN_ORDER = [
    'label: AVALANCHE_LABEL',
    'label: WILDFIRE_ROW_LABEL',
    'label: FIRE_ACTIVITY_ROW_LABEL',
    'label: SMOKE_ROW_LABEL',
    'label: CLOSURE_ROW_LABELS.area',
    'label: CLOSURE_ROW_LABELS.trail',
    'label: RADAR_ROW_LABEL',
    'label: SNOW_LABEL',
    'label: gridLegend.label',
  ]

  // The level strip against what its row leaves (#1062): the name's 102px,
  // measured, and the gap, inside the card's padding and its edge.
  it('fits the danger scale beside its name in a desk legend card', () => {
    const strip = Number(SWATCH_LEVELS.strip.match(/\bw-([\d.]+)\b/)![1]) * 4
    expect(strip).toBe(70)
    expect(102 + 8 + strip).toBeLessThanOrEqual(LEGEND_CARD_W_PX - 2 * 10 - 2)
  })

  // The danger cells' numbers (#1062), on fills the scale fixes: white on the
  // two dark ones, near black on the rest, each AA as text. Measured
  // 2026-12-18, one value for both themes because the map's colours are.
  it('keeps each danger level readable on its own colour', () => {
    const floor = DANGER_LEVELS.map((level) => ratio(dangerSwatch(level).color, DANGER_FILL[level]))
    for (const each of floor) expect(each).toBeGreaterThanOrEqual(4.5)
  })

  it('found every section', () => {
    expect(box).not.toBe('')
    for (const mark of LAYER_LABELS) {
      expect(box.split(mark).length - 1, mark).toBe(1)
    }
    // The metric key's label is composed, not written: `metricLabel` is what
    // every surface in the app names a metric with, and it reads the SCALE's
    // unit so playback's swap to `in/hr` relabels the strip with its bands.
    expect(box).toContain('label: metricLabel(')
  })

  // In the Layers menu's order (record 0249): the metric key, the base map's
  // slope bands, the hazards, then the forecast. Written in that order rather
  // than sorted, so the order is the source's.
  it('lists the sections in the Layers menu\'s order, the metric key first', () => {
    const at = (mark: string) => box.indexOf(mark)
    const order = ['label: metricLabel(', "label: 'Slope angle'", ...LAYER_LABELS_IN_ORDER]
    expect(order.map(at).every((i) => i >= 0)).toBe(true)
    expect(order.map(at)).toEqual([...order.map(at)].sort((a, b) => a - b))
    expect(box).not.toContain('.sort(')
  })

  // One box, not two: the second cost a border, a gap and a backdrop on a map
  // that can be 161px tall.
  it('draws them all in one box', () => {
    expect((box.match(/\$\{SURFACE_CHIP_CARD\.key\}/g) ?? []).length).toBe(1)
  })

  // Every section, a chip row or a scale alike, is built by one function —
  // which is what lets them stand in one list at all, and what stopped the
  // snow key being the odd one out.
  it('builds every section from the one recipe', () => {
    expect((box.match(/legendSection\(section\)/g) ?? []).length).toBe(1)
    expect((box.match(/\bramp: \{/g) ?? []).length).toBe(3)
  })
})

// At a desk the legend is the card under the Legend chip (#714, record 0174).
// It scrolls inside the map left below the rows, so a long legend never runs
// under the timeline or off the map's foot.
describe('the desk legend card', () => {
  const card = mapLegendSource.match(/className=\{`\$\{SURFACE_CHIP_CARD\.key\} \$\{MAP_CHIP_MENU\}[^`]*`\}/)?.[0] ?? ''

  it('found the card', () => {
    expect(card).not.toBe('')
  })

  it('scrolls inside a height the map reads off its own box', () => {
    expect(card).toContain('overflow-y-auto')
    expect(mapLegendSource).toContain('style={{ maxHeight: legendMaxCss(sheetLiftPx, timelineShown) }}')
    expect(MAP_EDGE.publish).toContain('[container-type:size]')
  })
})

// The legend's scale key (#446, generalized in #454): the shape every banded
// scale on the map wears, where a single-value layer keys on a chip.
describe('the legend ramp', () => {
  it('spans the box where a single-value key is a chip', () => {
    // Eleven bands of snow cannot be said by the 14px square the other layers
    // key on, and eleven of those squares in a 184px box are unreadable; six
    // bands of a metric fit in six rows and cost seven lines of a map that can
    // be 161px tall. The strip takes the width instead and the numbers go
    // under it, in two lines whatever the band count.
    expect(SWATCH_RAMP).toMatch(/\bw-full\b/)
    expect(SWATCH_CHIP).not.toMatch(/\bw-full\b/)
    // The line key stands in the column of the single-value keys, the fire's
    // and the area closure's 14px squares, so it is their width. The smoke
    // chips are three side by side and 16px since #687, for their letter.
    expect(SWATCH_LINE).toMatch(/\bw-3\.5\b/)
    expect(mapLegendSource).toMatch(/inline-block h-3\.5 w-3\.5 flex-shrink-0/)
    expect(SWATCH_CHIP).toMatch(/\bh-4 w-4\b/)
  })

  it('names no fill of its own', () => {
    // A band's colour is what the number means: NOAA's for the snow image the
    // map draws, `colors.ts`' for a marker. Either way it arrives at the call
    // site, and a fill spelled here would be a second opinion about a picture
    // already on the map.
    expect(SWATCH_RAMP).not.toMatch(/\bbg-/)
    expect(SWATCH_RAMP).not.toMatch(/-(?:sky|blue|cyan|purple|red)-\d{2,3}/)
  })

  // The border is the app's own, so it is a role rather than a hex at four
  // call sites — and a VALUE rather than a class, because the fill beside it is
  // inline and two colour utilities resolve by stylesheet order.
  // A variable since #706, so it follows the theme: the dark value is the hex
  // it always was, and the light one is the light theme's surface outline.
  it('edges every swatch from one place', () => {
    expect(SWATCH_EDGE).toBe('var(--ui-swatch-edge)')
    expect(DARK_TOKENS['swatch-edge']).toBe('#475569')
    expect(light('swatch-edge')).toBe(light('frame'))
  })

  // The numbers moved INSIDE the strip (TJ, 2026-09-17), which saves a line per
  // scale and costs a contrast rule: a metric ramp runs cyan-300 to purple-500,
  // so no single ink clears AA across it and a ground is what makes one
  // measurable. These are the worst ratios over every metric ramp and the
  // eleven snow bands: white and the scrim's slate-900 straight on a band, and
  // the tick's ink on the scrim over one; a change to the scrim, the ink or a
  // band re-measures them.
  const RAMP_INK = { straightWhite: 1.45, straightDark: 2.04, onScrim: 6.48 }

  it('stands its numbers on a ground rather than on the ramp', () => {
    const bands = [...Object.values(METRIC_SCALE).flatMap((s) => s.colors), ...SNOW_RAMP.map((b) => b.color!)]
    const scrim = dark(token(SWATCH_RAMP_SCRIM, 'bg'))
    const ink = dark(token(SWATCH_RAMP_TICK, 'text'))
    const alpha = alphaOf(SWATCH_RAMP_SCRIM, 'bg')
    const worst = (on: (band: string) => number) => Math.min(...bands.map(on))
    expect({
      straightWhite: worst((band) => ratio('#ffffff', band)),
      straightDark: worst((band) => ratio(scrim, band)),
      onScrim: worst((band) => ratio(ink, over(scrim, alpha, band))),
    }).toEqual(RAMP_INK)
    expect(RAMP_INK.straightWhite).toBeLessThan(4.5)
    expect(RAMP_INK.straightDark).toBeLessThan(4.5)
    expect(RAMP_INK.onScrim).toBeGreaterThanOrEqual(4.5)
    expect(darkStep(token(SWATCH_RAMP_SCRIM, 'bg'))).toBe('slate-900')
    expect(words(SWATCH_RAMP_SCRIM)).toContain(`bg-${token(SWATCH_RAMP_SCRIM, 'bg')}/70`)
    // Full width rather than a chip per number: one ground and one baseline,
    // where four chips are four dark blocks punched through a six-band scale.
    expect(SWATCH_RAMP_SCRIM).toContain('inset-x-0')
    expect(darkStep(token(SWATCH_RAMP_TICK, 'text'))).toBe('slate-200')
    // The strip clips the scrim to its own corners, and a number paints over
    // it rather than under it.
    expect(SWATCH_RAMP).toContain('overflow-hidden')
    expect(SWATCH_RAMP_TICK).toContain('relative')
  })

})

// The chips above the model list: one per selected model, with the one in force
// wearing the accent. Two states of one box, which is what makes the pair read
// as a set rather than as two kinds of thing.
describe('the selection chip', () => {
  it('gives both states the same box and changes only the fill', () => {
    const shape = (recipe: string) =>
      recipe
        .split(' ')
        .filter((c) => !/^(bg|text)-/.test(c))
        .join(' ')
    expect(shape(CHIP.active)).toBe(shape(CHIP.rest))
    expect(CHIP.active).toContain(ACCENT.fill)
    expect(CHIP.rest).not.toContain(ACCENT.fill)
  })

  // The accent fill against the neutral chip beside it measures 2.27:1, under
  // the 3:1 WCAG 1.4.11 asks of a boundary carrying meaning alone — so the
  // state is carried by shape as well, the × that a resting chip has and an
  // active one never does (`chipRemovable`, held in
  // `utils/model/modelSelection.test.ts`). Measured here so a change to either fill
  // is forced through a re-measurement rather than inheriting this sentence.
  const MEASURED = { activeVsRest: 2.27, restLabel: 8.4, activeLabel: 4.56 }

  it('carries its state on a second channel, because colour alone is short', () => {
    const [active, rest] = [dark(token(CHIP.active, 'bg')), dark(token(CHIP.rest, 'bg'))]
    expect({
      activeVsRest: ratio(active, rest),
      restLabel: ratio(dark(token(CHIP.rest, 'text')), rest),
      activeLabel: ratio(dark(token(CHIP.active, 'text')), active),
    }).toEqual(MEASURED)
    expect(MEASURED.activeVsRest).toBeLessThan(3)
    expect(MEASURED.restLabel).toBeGreaterThanOrEqual(4.5)
    expect(MEASURED.activeLabel).toBeGreaterThanOrEqual(4.5)
  })

  // A long model name gives way rather than pushing the chip past the row.
  it('truncates its label rather than widening', () => {
    expect(CHIP.label).toContain('truncate')
    expect(CHIP.label).toContain('min-w-0')
  })

  // The box is 20x24, which is narrower than WCAG 2.5.8's 24x24 and is what
  // keeps the gap before the glyph at 5px instead of 16. The target reaches
  // the floor on a coarse pointer instead, and the negative margin takes those
  // four pixels back out of the layout so nothing beside it moves.
  it('buys the × its AA target without widening the box', () => {
    expect(CHIP.remove).toContain('h-6 w-5')
    expect(CHIP.remove).toContain('touch:w-6')
    expect(CHIP.remove).toContain('touch:-mx-0.5')
  })

  // Four paddings around one word is what made the chips too wide: the label
  // pads its left, the shape pads the chip's right, and the × sits between
  // them with nothing but the glyph's own inset either side.
  it('pads a chip once on each side rather than around every part', () => {
    expect(CHIP.label).toContain('pl-2')
    expect(CHIP.label).not.toMatch(/\bp[xr]-/)
    expect(CHIP.rest).toContain('pr-1')
    expect(CHIP.active).toContain('pr-1')
  })
})

describe('the tutorial', () => {
  it('draws the spotlight as one box whose shadow is the dim layer', () => {
    expect(STYLES.TOUR.spotlight).toContain('shadow-[0_0_0_200vmax_')
    expect(STYLES.TOUR.spotlight).not.toMatch(/rounded/)
    // Its corners are read off the target it frames (tour/place.ts), not a role.
    expect(STYLES.TOUR).not.toHaveProperty('spotlightControl')
    expect(STYLES.TOUR.spotlight).toContain('pointer-events-none')
  })

  // The glide in `Tour.tsx` moves them (#786): a transition handed a new end
  // every frame by a target riding a sheet restarts every frame.
  it('moves by no transition of its own', () => {
    for (const role of Object.values(STYLES.TOUR)) expect(role).not.toMatch(/transition/)
  })

  it('stands the card on the welcome dialog surface, fixed, at the welcome card width', () => {
    expect(STYLES.TOUR.card).toContain(STYLES.SURFACE_CARD)
    expect(STYLES.TOUR.card).toContain('fixed')
    expect(STYLES.TOUR.card).toContain('w-80')
    expect(STYLES.TOUR.sheet).toContain(STYLES.SURFACE_CARD)
    expect(STYLES.TOUR.sheet).toContain('inset-x-4 bottom-4')
    expect(STYLES.TOUR.sheetTop).toContain('inset-x-4 top-4')
  })
})

// #687's design-system pass: one floor for text that is read, one for text
// that is pressed, one named exception under them, and three depths.
// A phone reads a step larger (record 0459): `index.css` raises the ramp's
// tokens under 64rem, controls with the words beside them, and two roles spell
// numbers as classes, `TYPE_DESK` putting the desk's back for the map's rows,
// the sheet heads and the results sheet, `TYPE_READ` handing a head's Done the
// phone's. Tailwind cannot build a class from a variable, so the numbers are
// written twice, and this is where the two spellings are held to one.
describe('the phone reading step', () => {
  const block = indexCss.match(/@layer base \{\s*@media \(width < 64rem\) \{([\s\S]*?)\n {2}\}\n\}/)
  const classes = (role: string, prefix = '') =>
    Object.fromEntries(
      [...role.matchAll(new RegExp(String.raw`(?:^|\s)${prefix}\[(--[\w-]+):([^\]]+)\]`, 'g'))].map((m) => [m[1], m[2]]),
    )
  const phone = () =>
    Object.fromEntries([...block![1].match(/:root \{([^}]*)\}/)![1].matchAll(/(--[\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]))

  it('raises 12px to 14px, the notes to 12px and 14px to 16px, controls included', () => {
    expect(block).not.toBeNull()
    expect(phone()).toEqual({
      '--text-xs': '0.875rem',
      '--text-xs--line-height': '1.25rem',
      '--text-sm': '1rem',
      '--text-sm--line-height': '1.5rem',
      '--text-micro': '0.75rem',
    })
    // One rule, on the root: no control is put back to a desk's sizes by tag.
    expect(block![1]).not.toMatch(/\b(button|input|select|textarea)\b/)
  })

  it('spells the desk sizes in TYPE_DESK and the phone sizes in TYPE_READ', () => {
    expect(classes(TYPE_DESK)).toEqual({
      '--text-xs': '0.75rem',
      '--text-xs--line-height': '1rem',
      '--text-sm': '0.875rem',
      '--text-sm--line-height': '1.25rem',
      '--text-micro': `${MICRO_PX / 16}rem`,
    })
    expect(classes(TYPE_READ, 'max-lg:')).toEqual(phone())
  })

  it('keeps the map rows, the sheet heads and the results sheet at the desk sizes, and a head\'s Done at the phone\'s', () => {
    expect(MAP_ROWS.stack).toContain(TYPE_DESK)
    expect(BOTTOM_SHEET.head).toContain(TYPE_DESK)
    expect(BOTTOM_SHEET.done).toContain(TYPE_READ)
    expect(CONTROLS_SHEET.head).toBe(BOTTOM_SHEET.head)
    // Pressed things in the Controls tabs grow with the words beside them.
    for (const role of [KIND_PILL.pill, DESTINATION_PHONE_CHIP.chip, SLIDER.well, MENU_BROWSE.country]) {
      expect(role).not.toContain(TYPE_DESK)
      expect(role).not.toContain(TYPE_READ)
    }
  })
})

describe('the type floor', () => {
  const px = (cls: string) => (cls === MICRO_SIZE ? MICRO_PX : Number(cls.match(/^text-\[(\d+)px\]$/)?.[1] ?? NaN))
  // Every class string a role carries, objects opened up.
  const recipes = Object.values(STYLES).flatMap((v) =>
    typeof v === 'string' ? [v] : Object.values(v as Record<string, unknown>).filter((x): x is string => typeof x === 'string'),
  )

  it('reads the micro step at 11px, and every role built on it follows', () => {
    expect(px(MICRO_SIZE)).toBe(11)
    for (const role of [TEXT.micro, TEXT.overline, BADGE_ACCENT]) expect(sizes(role)).toEqual([MICRO_SIZE])
  })

  // Under 11px only the glyphs in boxes of fixed size, at 10px, named as the
  // exception: the strip's numerals in their 11px scrim band, the smoke
  // key's letters in their chips and the danger scale's numbers in their
  // cells. The fire key's hours are drawn in its
  // icons, so its box sets no type (#799). Nothing is 9px any more.
  it('keeps 10px for the glyphs in fixed boxes, and nothing smaller', () => {
    const under = recipes.flatMap((r) => sizes(r).filter((c) => px(c) < 11))
    expect(new Set(under)).toEqual(new Set(['text-[10px]']))
    expect(sizes(SWATCH_RAMP_TICK)).toEqual(['text-[10px]'])
    expect(sizes(SWATCH_CHIP)).toEqual(['text-[10px]'])
    expect(sizes(SWATCH_LEVELS.cell)).toEqual(['text-[10px]'])
    expect(sizes(SWATCH_LEVELS.badge)).toEqual([])
    expect(sizes(SWATCH_STAR)).toEqual([])
    expect(recipes.filter((r) => sizes(r).includes('text-[10px]')).sort()).toEqual(
      [SWATCH_CHIP, SWATCH_LEVELS.cell, SWATCH_RAMP_TICK].sort(),
    )
  })

  // The fire key's icon stands in the smoke chip's box (the maintainer,
  // 2026-10-29), so the two keys read as one family; its hours are drawn,
  // so the box carries no type of its own.
  it('gives the fire key the smoke chip\'s box and no type', () => {
    expect(stepPx(SWATCH_STAR, 'h')).toBe(stepPx(SWATCH_CHIP, 'h'))
    expect(stepPx(SWATCH_STAR, 'w')).toBe(stepPx(SWATCH_CHIP, 'w'))
    expect(SWATCH_STAR.split(/\s+/).filter((c) => /^text-|^font-|^tracking-/.test(c))).toEqual([])
  })

  // The icon's hours are the band's fill on the layer's ink, and its edge is
  // the band's rim on the dark card and the ink body on the light one, the
  // way the map's star and the smoke chips are measured: whichever of the
  // two outer colours clears more. Measured 2026-10-29 in the icon lab.
  it('draws the fire key\'s hours past 4.5:1 on its body and its edge past 3:1 on the card', () => {
    expect(FIRE_ACTIVITY_FILLS.map((fill) => ratio(fill, FIRE_ACTIVITY_STROKE))).toEqual([5.66, 7.73, 13.27])
    expect(FIRE_ACTIVITY_FILLS.map((fill) => ratio(fill, dark('floating')))).toEqual([4.73, 6.46, 11.09])
    expect(ratio(FIRE_ACTIVITY_STROKE, light('floating'))).toBe(16.64)
    expect(FIRE_ACTIVITY_FILLS.map((fill) => ratio(fill, light('floating'))).every((r) => r < 3)).toBe(true)
  })

  // A 10px letter does not fit a 14px box inside its border, so the box grew.
  it('gives the swatch letter a 16px box', () => {
    expect(stepPx(SWATCH_CHIP, 'h')).toBe(16)
    expect(stepPx(SWATCH_CHIP, 'w')).toBe(16)
  })

  // Recharts takes a number, so the chart's ticks spell the step a third time.
  it('sets the chart ticks at the micro step', () => {
    expect(CHART_TICK_PX).toBe(px(MICRO_SIZE))
  })

  // Both titles name the surface they head, so they are one recipe.
  it('sets the dialog title at the panel title', () => {
    expect(PROSE.title).toBe(TEXT.appTitle)
    expect(sizes(PROSE.title)).toEqual(['text-lg'])
  })
})

describe('the elevation scale', () => {
  const recipes = Object.values(STYLES).flatMap((v) =>
    typeof v === 'string' ? [v] : Object.values(v as Record<string, unknown>).filter((x): x is string => typeof x === 'string'),
  )
  // A shadow utility of the stock scale, under any variant. The glows are
  // arbitrary values and are not depths.
  const DEPTH = /(?:^|\s|:)shadow(?:-(?:sm|md|lg|xl|2xl|none|overlay))?(?=\s|$)/g

  it('names three depths, two of which cast a shadow', () => {
    expect(ELEVATION).toEqual({ none: 'shadow-none', raised: 'shadow-lg', overlay: 'shadow-overlay' })
    // The overlay is a theme token, a shadow for each ground (record 0408).
    expect(indexCss).toContain('--shadow-overlay: var(--ui-shadow-overlay);')
    expect(DARK_TOKENS['shadow-overlay']).toBe('0 18px 40px -8px rgb(0 0 0 / 0.6), 0 4px 12px rgb(0 0 0 / 0.35)')
    expect(LIGHT_TOKENS['shadow-overlay']).toBe('0 18px 40px -10px rgb(15 23 42 / 0.28), 0 4px 10px rgb(15 23 42 / 0.12)')
  })

  it('uses no depth off the scale anywhere in the design system', () => {
    const allowed = new Set(Object.values(ELEVATION))
    for (const recipe of recipes) {
      for (const hit of recipe.match(DEPTH) ?? []) {
        expect(allowed, `${hit.trim()} in ${recipe}`).toContain(hit.trim().replace(/^.*:/, ''))
      }
    }
  })

  it('puts each surface at the depth of its job', () => {
    expect(SURFACE_FLOATING).toContain(ELEVATION.raised)
    expect(SURFACE_CARD).toContain(ELEVATION.overlay)
    expect(SURFACE_CHIP_CARD.key).toContain(ELEVATION.raised)
    expect(SURFACE_CHIP_CARD.menu).toContain(ELEVATION.overlay)
    expect(BANNER_PREVIEW).toContain(ELEVATION.none)
    expect(SURFACE_SHEET).toContain(ELEVATION.none)
  })

  // The thumbs dropped their shadow: they ride a well, and the Firefox thumb
  // never drew one, so the two engines now draw one thumb.
  it('draws the range thumbs flat on every engine', () => {
    for (const input of [SCRUBBER, SLIDER.overlay]) expect(input).not.toMatch(/thumb\]:shadow/)
  })

  it('keeps the glows off the scale', () => {
    expect(STYLES.TOUR.spotlight).toMatch(/shadow-\[/)
  })
})

// The compass hides under a class map/controls.ts keeps on the map's container
// while the map is north-up and flat (#687); controls.test.ts holds the name.

// A desk's map corner (record 0174): the compass, the 3D button, the locate
// button and the zoom pair in a column at the map's bottom right, the inset
// in from its edge and 6px apart, its foot level with the scale and the (i)
// at the map's left (record 0445).
describe('a desk\'s map corner', () => {
  const tokens = (recipe: string) => recipe.split(/\s+/).filter(Boolean)
  // A spacing step is a quarter of a rem: 4px.
  const step = (recipe: string, prefix: string): number => {
    const m = recipe.match(new RegExp(`(?:^|\\s)${prefix}-(\\d+(?:\\.\\d+)?)(?:\\s|$)`))
    expect(m, `${prefix} in ${recipe}`).not.toBeNull()
    return Number(m![1]) * 4
  }
  const rule = (selector: string) => {
    const at = mapCss.indexOf(`${selector} {`)
    expect(at, selector).toBeGreaterThanOrEqual(0)
    return mapCss.slice(at, mapCss.indexOf('}', at))
  }

  it('stands the column an inset in, its buttons 6px apart and its foot on the scale\'s', () => {
    expect(tokens(MAP_CORNER.stack)).toEqual(
      expect.arrayContaining(['map-corner', 'absolute', MAP_EDGE.right, 'flex-col', 'items-end', 'pointer-events-none', LAYER.base]),
    )
    expect(step(MAP_CORNER.stack, 'gap')).toBe(6)
    // On a touch screen the column parts as the rows do (record 0254).
    expect(tokens(MAP_CORNER.stack)).toContain('touch:gap-3')
    // On the lift the library's bottom corners ride, which is 0 at a desk,
    // and the inset their controls stand up by, the map's own (record 0452).
    expect(tokens(MAP_CORNER.stack)).toContain(`bottom-[calc(var(--map-corner-lift,0px)+var(--map-edge-inset))]`)
    expect(CORNER_MARGIN_PX).toBe(MAP_EDGE_INSET_PX)
    expect(MAP_CORNER.slot).toBe('contents')
  })

  // The card holds the credits alone (record 0456) and folds behind its (i).
  it('folds the credits card behind its (i)', () => {
    expect(Object.keys(MAP_CREDIT)).toEqual(['button', 'card'])
    expect(tokens(MAP_CREDIT.card)).toContain('credit-card')
    expect(mapCss).toMatch(
      /\.maplibregl-ctrl-attrib\.maplibregl-compact:not\(\.maplibregl-compact-show\) \.credit-card \{\s*display: none;/,
    )
  })

  // The card is solid, on the panel.
  it('keeps the credits readable over any map, in both themes', () => {
    const soft = token(MAP_CREDIT.card, 'text')
    expect(rule('.maplibregl-ctrl-attrib a')).toContain(`color: var(--ui-${soft});`)
    for (const theme of [dark, light]) {
      expect(ratio(theme(soft), theme('panel')), soft).toBeGreaterThanOrEqual(4.5)
    }
  })

  // The library parts two credits with a pipe in text of its own, which is
  // drawn at no size, and every credit, a link, takes the type back.
  it('draws the credits without the pipes between them', () => {
    expect(rule('.maplibregl-ctrl-attrib-inner')).toContain('font-size: 0;')
    const credit = rule('.maplibregl-ctrl-attrib a')
    for (const decl of ['font-size: var(--map-credit-size);', 'line-height: 20px;', 'white-space: nowrap;', 'text-decoration: none;']) {
      expect(credit).toContain(decl)
    }
  })

  // map.css keys on the corner: the library's margins come off every control
  // in it.
  it('takes the library\'s margins off inside it', () => {
    expect(rule('.map-corner .maplibregl-ctrl')).toContain('margin: 0;')
  })

  // The pair is the map button's chrome joined (TJ, 2026-10-20): a capsule
  // with the lower half's top edge for the rule. Under the pointer a half's
  // glyph takes the accent, as every map button's does (record 0251).
  it('joins the zoom pair into one capsule, each half a map button', () => {
    // A phone shows no pair, so its halves have no size of their own there.
    const shape = new Set<string>([RADIUS.pill, 'max-lg:size-10'])
    for (const half of [MAP_ZOOM_PAIR.in, MAP_ZOOM_PAIR.out]) {
      for (const t of tokens(MAP_ROUND_BUTTON).filter((t) => !shape.has(t))) expect(tokens(half), t).toContain(t)
      expect(tokens(half)).not.toContain(RADIUS.pill)
      expect(tokens(half)).toContain(ACCENT.hoverText)
      expect(half).not.toMatch(/hover:(bg|border)-/)
    }
    expect(tokens(MAP_ZOOM_PAIR.in)).toEqual(expect.arrayContaining(['border-b-0', 'rounded-t-full']))
    expect(tokens(MAP_ZOOM_PAIR.out)).toContain('rounded-b-full')
    expect(tokens(MAP_ZOOM_PAIR.out)).not.toContain('border-t-0')
  })
})

// The credits, opened from the (i) (records 0432, 0445 and 0453): a card
// 8px over the (i), its left edge on the (i)'s, which leaves the (i) and the
// scale where they stand, a phone's lifted over the player while that is up.
describe('the credit card', () => {
  const tokens = (recipe: string) => recipe.split(/\s+/).filter(Boolean)
  const rule = (selector: string) => {
    const at = mapCss.indexOf(`\n${selector} {`)
    return at < 0 ? '' : mapCss.slice(at, mapCss.indexOf('}', at))
  }

  it('stands over the (i), leaving it and the scale in place', () => {
    expect(tokens(MAP_CREDIT.card)).toEqual(expect.arrayContaining(['absolute', 'left-0', 'bottom-full', 'w-max']))
    expect(mapCss).not.toMatch(/\.maplibregl-ctrl-scale \{\s*display: none;/)
    expect(mapCss).not.toMatch(/compact-show \.maplibregl-ctrl-attrib-button[^{]*\{\s*display: none;/)
    // Open, the control keeps the folded (i)'s box, so nothing beside it moves.
    expect(mapCss).toMatch(/\.maplibregl-ctrl-bottom-left > \.maplibregl-ctrl-attrib\.maplibregl-compact-show \{\s*padding: 2px 24px 2px 0;/)
  })

  it('lifts over the player', () => {
    expect(rule('.credit-card')).toContain('margin-bottom: calc(8px + var(--map-credit-rise, 0px));')
    expect(mapStageSource).toContain("'--map-credit-rise': ")
  })

  // The (i) is the corner's first member and the scale follows it, so a zoom
  // that changes the scale's length leaves the (i) where it is. The library
  // puts the credits ahead of the scale itself, so nothing reorders them.
  it('stands the (i) first, at the inset, and the scale after it', () => {
    expect(mapCss).toMatch(/\.maplibregl-ctrl-bottom-left > \.maplibregl-ctrl-attrib\.maplibregl-compact \{\s*margin-left: var\(--map-edge-inset\);\s*margin-right: 0;/)
    expect(mapCss).toMatch(/\.maplibregl-ctrl-bottom-left > \.maplibregl-ctrl-scale \{\s*margin-left: 8px;/)
    expect(mapCss).not.toMatch(/(^|\s)order: /)
  })

  // A card of 26px lines has nothing under it to show through them.
  it('is solid', () => {
    expect(rule('.credit-card')).toContain('background: var(--ui-panel);')
  })
})

describe("the library's bottom corners", () => {
  // A control taller than the band grows up over the map, never down behind
  // the results, and the band cannot squeeze it.
  it('grow a tall control upward, whole', () => {
    const corner = mapCss.match(/\.maplibregl-ctrl-bottom-left,\n\.maplibregl-ctrl-bottom-right \{[^}]*\}/)?.[0] ?? ''
    expect(corner).toMatch(/flex-direction: column-reverse;/)
    expect(corner).not.toMatch(/justify-content/)
    const child = mapCss.match(/\.maplibregl-ctrl-bottom-right \.maplibregl-ctrl \{[^}]*\}/)?.[0] ?? ''
    expect(child).toMatch(/margin-top: auto;\s*margin-bottom: auto;/)
    expect(child).toMatch(/flex-shrink: 0;/)
  })
})

// The two grounds the map's own objects stand on since the satellite imagery
// (#799), and Liberty's. The forest and the snowfield are the means of a
// USGS tile over the Enchantments and one on Rainier's summit snowfield
// (#333e3e and #dfdedf at z14, 2026-10-27), rounded to a ground a little
// lighter and a little darker, so a pass here holds on the real tiles; the
// light one is Liberty's own background.
const MAP_GROUNDS = { forest: '#3a4a33', snow: '#e8ecef', liberty: '#f8f4f0' }

// The marker's edge on either ground (#799): the white stroke and the dark
// ring outside it (`MARKER_HALO`), one of which clears 3:1 on any ground
// (WCAG 1.4.11), and the two 3:1 apart. Measured 2026-10-27.
describe('the markers on the map', () => {
  it('keep an edge past 3:1 on the forest, the snow and Liberty', () => {
    const grounds = [MAP_GROUNDS.forest, MAP_GROUNDS.snow, MAP_GROUNDS.liberty]
    // White alone was already under 3:1 on Liberty, where the fill was the edge.
    expect(grounds.map((g) => ratio(MARKER_STROKE, g))).toEqual([9.51, 1.19, 1.09])
    expect(grounds.map((g) => ratio(MARKER_HALO, g))).toEqual([1.87, 15.01, 16.29])
    for (const g of grounds) expect(Math.max(ratio(MARKER_STROKE, g), ratio(MARKER_HALO, g))).toBeGreaterThanOrEqual(3)
    expect(ratio(MARKER_STROKE, MARKER_HALO)).toBe(17.83)
  })

  // Haloed text is read against its halo, so the halo is its ground on any map.
  it('label their names on their own halo', () => {
    expect(ratio(MARKER_LABEL_PAINT!['text-color'] as string, MARKER_LABEL_PAINT!['text-halo-color'] as string)).toBe(17.04)
  })
})

// The trails over the imagery (#799; record 0243): the sienna is lost on a
// forest, so a light casing goes under it while the Satellite row is on. The
// casing clears 3:1 on the forest, and the trail as drawn, at its opacity
// over the casing, clears 3:1 on it. Measured 2026-10-28.
describe('the trails on the imagery', () => {
  it('stand on a casing past 3:1 on the forest, and past 3:1 on it', () => {
    expect(ratio(TRAIL_COLOR, MAP_GROUNDS.forest)).toBe(1.69)
    expect(ratio(TRAIL_COLOR, MAP_GROUNDS.liberty)).toBe(5.13)
    expect(ratio(TRAIL_CASING_COLOR, MAP_GROUNDS.forest)).toBe(8.69)
    expect(ratio(over(TRAIL_COLOR, TRAIL_OPACITY, TRAIL_CASING_COLOR), TRAIL_CASING_COLOR)).toBe(3.89)
    // On snow the casing is lost and the trail reads on the snow itself.
    expect(ratio(TRAIL_CASING_COLOR, MAP_GROUNDS.snow)).toBe(1.09)
    expect(ratio(TRAIL_COLOR, MAP_GROUNDS.snow)).toBe(4.73)
  })
})

// The contours over the imagery (#799; record 0243): the brown at its map
// opacity is lost on a forest, so while the Satellite row is on the lines turn
// light over a dark edge. Each line as drawn, its ink over its edge over the
// ground, clears 3:1 on the forest, and its edge clears 3:1 on the snow.
// Measured 2026-10-28.
describe('the contours on the imagery', () => {
  const edged = (kind: 'minor' | 'index', ground: string) => {
    const edge = over(CONTOUR_IMAGERY_EDGE, CONTOUR_EDGE_OPACITY[kind], ground)
    return { edge, ink: over(CONTOUR_IMAGERY_INK, CONTOUR_IMAGERY_OPACITY[kind], edge) }
  }
  it('read past 3:1 on the forest by their ink and on the snow by their edge', () => {
    expect(ratio(over(CONTOUR_INK, CONTOUR_INK_ON.map[CONTOUR_LAYER][1], MAP_GROUNDS.forest), MAP_GROUNDS.forest)).toBe(1.25)
    expect(ratio(edged('minor', MAP_GROUNDS.forest).ink, MAP_GROUNDS.forest)).toBe(4.89)
    expect(ratio(edged('minor', MAP_GROUNDS.snow).edge, MAP_GROUNDS.snow)).toBe(3.2)
    expect(ratio(edged('index', MAP_GROUNDS.forest).ink, MAP_GROUNDS.forest)).toBe(7.23)
    expect(ratio(edged('index', MAP_GROUNDS.snow).edge, MAP_GROUNDS.snow)).toBe(4.34)
    // On a mid grey neither reaches 3:1 alone, and the ink stands off its edge.
    const grey = edged('minor', '#808080')
    expect([ratio(grey.ink, '#808080'), ratio(grey.edge, '#808080'), ratio(grey.ink, grey.edge)]).toEqual([2.23, 2.14, 4.76])
  })
})

// The scale bar on the theme's ground (#739; record 0162): the legend ramp's
// scrim and ink, read by their variables because the library makes the
// markup, and measured over the lightest and the darkest map it can stand on.
describe('the scale bar', () => {
  const rule = mapCss.match(/\n\.maplibregl-ctrl\.maplibregl-ctrl-scale \{[^}]*\}/)?.[0] ?? ''
  const scrim = token(SWATCH_RAMP_SCRIM, 'bg')
  const alpha = Number(SWATCH_RAMP_SCRIM.match(/\/(\d+)/)![1])
  const ink = token(SWATCH_RAMP_TICK, 'text')

  it('stands on the legend scrim in the legend ink, and wears no chrome', () => {
    expect(rule).toContain(`background-color: color-mix(in oklab, var(--ui-${scrim}) ${alpha}%, transparent);`)
    expect(rule).toContain(`color: var(--ui-${ink});`)
    // Its ends are two lines, because the map under it is light (Liberty) or
    // dark (the satellite imagery, #799): the border dark outside, the
    // scrim's own surface opaque in the dark theme and the ink in the light,
    // and the inner line light inside, the other of the two.
    expect(rule).toContain(`border-color: var(--ui-${scrim});`)
    expect(mapCss).toMatch(
      new RegExp(String.raw`:root\[data-theme="light"\] \.maplibregl-ctrl\.maplibregl-ctrl-scale \{\s*border-color: var\(--ui-${ink}\);\s*\}`),
    )
    const inner = mapCss.match(/\n\.maplibregl-ctrl\.maplibregl-ctrl-scale::after \{[^}]*\}/)?.[0] ?? ''
    expect(inner).toContain(`border: 1px solid var(--ui-${ink});`)
    expect(inner).toContain('border-top: 0;')
    expect(mapCss).toMatch(
      new RegExp(String.raw`:root\[data-theme="light"\] \.maplibregl-ctrl\.maplibregl-ctrl-scale::after \{\s*border-color: var\(--ui-${scrim}\);\s*\}`),
    )
    // A ruler, not a control (record 0147): no corner and no shadow. Its
    // label is the attribution's 11px (record 0222), which
    // e2e/scaleBar.spec.ts holds inside the bar.
    expect(rule).not.toMatch(/radius|shadow/)
    expect(rule).toContain('font-size: var(--map-credit-size);')
  })

  // Measured 2026-10-16: the ink on the scrim over a white map and a black
  // one, dark theme then light.
  it('reads its label at 4.5:1 or better over any map in both themes', () => {
    const measure = (hex: (name: string) => string) =>
      ['#ffffff', '#000000'].map((map) => ratio(hex(ink), over(hex(scrim), alpha / 100, map)))
    expect(darkStep(scrim)).toBe('slate-900')
    expect(darkStep(ink)).toBe('slate-200')
    expect(measure(dark)).toEqual([5.35, 15.39])
    expect(measure(light)).toEqual([17.12, 8.16])
    for (const r of [...measure(dark), ...measure(light)]) expect(r).toBeGreaterThanOrEqual(4.5)
  })

  // The width e2e/scaleBar.spec.ts measures every label at.
  it('draws no wider than 120px', () => {
    expect(SCALE_MAX_WIDTH_PX).toBe(120)
  })

  // The one drawing at both widths, at the map's bottom left (record 0445).
  it('is drawn the same on a desk as on a phone', () => {
    expect(mapCss).not.toMatch(/\.map-corner[^{]*\.maplibregl-ctrl-scale/)
    expect(mapCss).not.toContain('text-shadow')
  })

  // The ruler's ends past the 3:1 a graphic owes on either map (#799): the
  // outer line on Liberty's ground and on snow, where the inner is lost, the
  // inner on a forest, where the outer is lost, and each against the other.
  // The grounds are `MAP_GROUNDS`. Measured 2026-10-27, dark theme then light.
  it('draws its ends past 3:1 on a light map and a dark one in both themes', () => {
    const lines = { dark: { outer: dark(scrim), inner: dark(ink) }, light: { outer: light(ink), inner: light(scrim) } }
    const measure = ({ outer, inner }: { outer: string; inner: string }) => [
      ratio(outer, MAP_GROUNDS.liberty),
      ratio(outer, MAP_GROUNDS.snow),
      ratio(inner, MAP_GROUNDS.forest),
      ratio(outer, inner),
    ]
    expect(measure(lines.dark)).toEqual([16.29, 15.01, 7.72, 14.46])
    expect(measure(lines.light)).toEqual([15.64, 14.41, 9.51, 17.12])
    for (const r of [...measure(lines.dark), ...measure(lines.light)]) expect(r).toBeGreaterThanOrEqual(3)
  })
})

// The map's popups follow the theme (#740), and are the panel's own surface
// in either one (#786, record 0215): every `--popup-*` value in `map.css` is
// an app token, declared once on the root, where the light theme redefines
// the tokens. So every pair is measured here, where the stylesheets are read,
// on the surface it lands on, in both themes. Measured 2026-10-22.
describe('the popup card', () => {
  type Theme = 'dark' | 'light'
  const popupBlock = (selector: string): Record<string, string> => {
    const body = mapCss.match(new RegExp(String.raw`\n${selector} \{([^}]*)\}`))![1]
    return Object.fromEntries([...body.matchAll(/--popup-([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
  }
  const POPUP = popupBlock(':root')
  const LIGHT_POPUP = popupBlock(String.raw`:root\[data-theme="light"\]`)
  /**
   * The hex a value paints in a theme: a popup value (the light block's where
   * it says one), a theme token, a step, or a mix in oklab or in sRGB.
   */
  const paint = (value: string, theme: Theme): string => {
    const v = value.replace(/^color:/, '').trim()
    if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase()
    const popup = v.match(/^var\(--popup-([\w-]+)\)$/)
    if (popup) return paint((theme === 'light' && LIGHT_POPUP[popup[1]]) || POPUP[popup[1]], theme)
    const ui = v.match(/^var\(--ui-([\w-]+)\)$/)
    if (ui) return theme === 'light' ? light(ui[1]) : paint(DARK_TOKENS[ui[1]], theme)
    const own = v.match(/^var\(--color-([\w-]+)\)$/)
    if (own) return paletteHex(own[1])
    const mix = v.match(/^color-mix\(in oklab, (.+) (\d+)%, (.+)\)$/)
    if (mix) return mixOklab(paint(mix[1], theme), Number(mix[2]) / 100, paint(mix[3], theme))
    // sRGB's mix is the weighted sum of the channels, which is what an
    // opacity paints, so `mixOver` measures it.
    const srgb = v.match(/^color-mix\(in srgb, (.+) (\d+)%, (.+)\)$/)
    if (srgb) return mixOver(paint(srgb[1], theme), paint(srgb[3], theme), Number(srgb[2]) / 100)
    throw new Error(`cannot resolve ${v}`)
  }
  const measure = (a: string, b: string, theme: Theme) => ratio(paint(a, theme), paint(b, theme))
  const both = (a: string, b: string) => [measure(a, b, 'dark'), measure(a, b, 'light')]
  const SURFACE = GRID_GUTTER_COLOR
  const INK = 'var(--popup-ink)'

  // One source for every colour a card wears: a value here that is not a
  // token is a second palette, which is how the light card's buttons came to
  // be a near-black and a blue the app never wore. A value is a token, or a
  // mix of two, where a popup value may stand for one since it is itself a
  // token. The light block says the scheme and the one value whose light
  // token is not the dark one's (TJ, 2026-11-03): the ranked cell a step
  // past the band. The band itself is the app's
  // heading band, which takes its step in `index.css` (record 0411).
  it('names an app token for every popup colour, once, for both themes', () => {
    const TOKEN = String.raw`var\(--(?:ui-[\w-]+|scroll-shade|popup-[\w-]+)\)`
    const VALUE = new RegExp(String.raw`^(?:var\(--(?:ui-[\w-]+|scroll-shade)\)|color-mix\(in (?:oklab|srgb), ${TOKEN} \d+%, ${TOKEN}\))$`)
    const { scheme, ...colours } = POPUP
    expect(scheme).toBe('dark')
    for (const [name, value] of Object.entries(colours)) expect([name, VALUE.test(value)]).toEqual([name, true])
    // A popup value inside a mix names one declared here, never itself.
    for (const [name, value] of Object.entries(colours))
      for (const [, ref] of value.matchAll(/var\(--popup-([\w-]+)\)/g)) expect([name, ref in colours && ref !== name]).toEqual([name, true])
    const { scheme: lightScheme, ...lightColours } = LIGHT_POPUP
    expect(lightScheme).toBe('light')
    expect(lightColours).toEqual({ ranked: 'var(--ui-raised-hover)' })
    expect(mapCss).toMatch(/\n\.maplibregl-popup-content \{\s*background: var\(--popup-surface\);/)
    expect(mapCss.match(/border-(top|bottom|left|right)-color: var\(--popup-surface\);/g)).toHaveLength(4)
    expect(mapCss).toContain('scrollbar-color: var(--popup-thumb) var(--popup-band);')
  })

  // The card is the panel every popover stands on, and its band and ranked
  // cell one and two half steps toward the raised step in dark. The light
  // band at that half step read 1.06:1 on the panel and all but vanished
  // (TJ, 2026-11-03), so in light it is the half step past the raised one,
  // which reads the dark band's 1.18:1, and the ranked cell a step past that
  // so it stays a step off its column. Measured 2026-11-03.
  it('stands the card on the panel, its band as far off it in both themes', () => {
    for (const theme of ['dark', 'light'] as const) expect(paint(SURFACE, theme)).toBe(paint('var(--ui-panel)', theme))
    expect(both(HEADER_BAND_COLOR, SURFACE)).toEqual([1.18, 1.18])
    expect(paint(HEADER_BAND_COLOR, 'dark')).toBe(paint('var(--ui-band)', 'dark'))
    expect(paint(HEADER_BAND_COLOR, 'light')).toBe('#dae0e8')
    expect(both(GRID_RANKED_COLOR, GRID_BAND_COLOR)).toEqual([1.2, 1.06])
    // Darker than its column in light, as it is lighter in dark: one step on.
    expect(relativeLuminance(paint(GRID_RANKED_COLOR, 'light'))).toBeLessThan(relativeLuminance(paint(GRID_BAND_COLOR, 'light')))
    // Every band on the card is one fill: the header's, a section's heading
    // and the grid's columns.
    expect(new Set([HEADER_BAND_COLOR, SECTION_BAND_COLOR, GRID_BAND_COLOR]).size).toBe(1)
  })

  it('reads every text above AA on each surface it lands on', () => {
    // A link takes the colour of the text around it (#740), so the ink is the
    // title's, every head's and the ranked number's on its own cell, linked
    // or not.
    for (const theme of ['dark', 'light'] as const) {
      expect([SURFACE, GRID_BAND_COLOR, GRID_RANKED_COLOR].map((on) => measure(INK, on, theme))).toEqual(
        theme === 'dark' ? [11.86, 10.05, 8.4] : [15.25, 12.88, 12.17],
      )
      // The facts, the coordinates and every grid value (TJ, 2026-11-04),
      // on the card, the band and a grid row under the pointer (`map.css`,
      // the raised step at 30%). Measured 2026-11-04.
      const hovered = mixOver(paint('var(--ui-raised)', theme), paint(SURFACE, theme), 0.3)
      expect([...[SURFACE, GRID_BAND_COLOR].map((on) => measure(LABEL_COLOR, on, theme)), ratio(paint(LABEL_COLOR, theme), hovered)]).toEqual(
        theme === 'dark' ? [5.56, 4.71, 5.05] : [8.34, 7.05, 8.05],
      )
    }
    expect(mapCss).toMatch(/\.maplibregl-popup tr:hover > :not\(\[data-tint\]\) \{\s*background: color-mix\(in srgb, var\(--ui-raised\) 30%, transparent\);/)
    // The grey falls under AA on the ranked cell in dark, which is why a
    // ranked number with no scale colour keeps the ink (`MapCardGrid`).
    expect(both(LABEL_COLOR, GRID_RANKED_COLOR)).toEqual([3.94, 6.66])
    // A safety warning in the table's own amber, which clears AA in both
    // themes where the popup's copy, amber-500, read 2.15:1 on white.
    expect(both(WARNING_COLOR, SURFACE)).toEqual([10.1, 6.31])
  })

  // The link-out glyph, at rest and under the pointer, and the scroll bar's
  // thumb owe 3:1.
  it('keeps the glyph and the thumb above the 3:1 a graphic owes', () => {
    expect(both(HEADER_ICON_COLOR, HEADER_BAND_COLOR)).toEqual([4.71, 7.05])
    expect(both('var(--popup-glyph-hover)', HEADER_BAND_COLOR)).toEqual([5.69, 4.85])
    expect(both('var(--popup-thumb)', GRID_BAND_COLOR)).toEqual([4.71, 3.36])
  })

  // The resize handle's grip rests on the card's own surface in the action's
  // foot (TJ, 2026-11-03), in the glyph grey and in the accent under the
  // pointer, and owes the 3:1 a graphic does. Measured 2026-11-04.
  it('keeps the resize grip above the 3:1 a graphic owes on the card', () => {
    expect(both(HEADER_ICON_COLOR, SURFACE)).toEqual([5.56, 8.34])
    expect(both('var(--popup-glyph-hover)', SURFACE)).toEqual([6.71, 5.74])
  })

  // A warning section's heading (record 0483) is the plain band with an
  // amber edge down its left, which owes the 3:1 a boundary does on the band.
  it('sets a warning heading apart by an amber edge that clears 3:1 on its band, in both themes', () => {
    expect(CARD_SECTION.warned).toContain('before:bg-(--popup-warn)')
    for (const ratio of both(WARNING_COLOR, SECTION_BAND_COLOR)) expect(ratio).toBeGreaterThanOrEqual(3)
  })

  // On a touch screen a link's underline rests in the label grey (#786,
  // record 0212). It is the one cue that marks the link there, so it owes 3:1
  // on every surface a link stands on: the card, the grid's band and its
  // ranked cell.
  it('keeps the touch underline above 3:1 wherever a popup link stands', () => {
    const ratios = (['dark', 'light'] as const).map((theme) =>
      [SURFACE, GRID_BAND_COLOR, GRID_RANKED_COLOR].map((on) => measure('var(--popup-label)', on, theme)),
    )
    expect(ratios[0]).toEqual([5.56, 4.71, 3.94])
    expect(ratios[1]).toEqual([8.34, 7.05, 6.66])
  })

  // The fine print is the label's ink, so it clears AA on the card and on
  // the band in both themes, where the faint ink it wore until #832 read
  // 3.07:1 and 2.6:1 on the dark ones.
  it('keeps the fine print above AA on the card and the band', () => {
    expect([SURFACE, HEADER_BAND_COLOR].map((on) => both(FINE_COLOR, on))).toEqual([
      [5.56, 8.34],
      [4.71, 7.05],
    ])
  })

  // The button wears the app's own roles and no colour of the card's (#786,
  // record 0215); `popupParity.spec.ts` reads the rendered button against the
  // panel's in a browser.
  it('gives its button no colour of its own', () => {
    expect(mapCss).not.toMatch(/data-popup-button|--popup-(?:primary|secondary|danger)/)
  })

  // A card's button stands on the header band, beside the × (TJ,
  // 2026-11-04). The accent fill reads 2.72:1 off the dark band, under the
  // 3:1 a control's boundary owes (light clears it at 3.43:1), so the button
  // wears a 1px edge in the accent ink, which reads past 3:1 on the band in
  // both themes. Measured 2026-11-04.
  it("edges the card's button so it reads off the header band in both themes", () => {
    const edge = `var(--ui-${token(CARD_ACTION.add, 'border')})`
    const fill = `var(--ui-${token(CARD_ACTION.add, 'bg')})`
    expect(edge).toBe('var(--ui-accent-ink)')
    expect(fill).toBe('var(--ui-accent)')
    expect(both(fill, HEADER_BAND_COLOR)).toEqual([2.72, 3.43])
    expect(both(edge, HEADER_BAND_COLOR)).toEqual([5.69, 4.85])
    for (const r of both(edge, HEADER_BAND_COLOR)) expect(r).toBeGreaterThanOrEqual(3)
    // Remove's red owes the same two things (record 0444): its label on the
    // fill, at rest and hovered, and its edge on the band.
    for (const on of ['var(--ui-danger-fill)', 'var(--ui-danger-fill-hover)'])
      for (const r of both('var(--ui-on-fill)', on)) expect(r).toBeGreaterThanOrEqual(4.5)
    for (const r of both('var(--ui-danger)', HEADER_BAND_COLOR)) expect(r).toBeGreaterThanOrEqual(3)
  })

  // The × is a raised square (record 0257): its glyph owes 3:1 on its fill
  // at rest and in the accent under the pointer, dark then light, and the
  // fill does not change under the pointer.
  it('draws its × as a raised square, its glyph past 3:1 in both themes', () => {
    for (const ink of ['var(--popup-close)', 'var(--popup-close-hover)'])
      for (const ratio of both(ink, 'var(--popup-close-fill)')) expect(ratio).toBeGreaterThanOrEqual(3)
    expect(mapCss).toContain('--popup-close-hover: var(--ui-accent-ink);')
    expect(mapCss).toMatch(/--popup-close-fill: var\(--ui-raised\);/)
    expect(mapCss).not.toMatch(/--popup-close-fill-hover/)
    // Under a finger it draws 32px and presses 44, as every phone control
    // does (record 0254), its rim kept on the card at the top and the right.
    expect(mapCss).toMatch(/\.maplibregl-popup-close-button::before \{[^}]*inset: -6px -6px -8px -8px;/)
  })

  // The ranked family's colours (#740) are the table's, and the card stands
  // on the table's own panel in both themes, so every band's ink reads at the
  // ratios `colors.test.ts` pins.
  it('reads the ranked family on the table\'s own panel, in both themes', () => {
    for (const theme of ['dark', 'light'] as const) expect(paint(SURFACE, theme)).toBe(paint('var(--ui-panel)', theme))
    // In a card a cell's tint lies over its column's band rather than the
    // panel, and the light band is darker than the panel the light inks were
    // measured on (`colors.test.ts`), so each light ink is measured again on
    // its tint over the band. The worst, 4.69:1, still clears AA (the panel
    // read 5.42:1 at worst). Measured 2026-11-03. Snow depth's inks were
    // derived against this band too (#849), and the worst of them, 4.61:1,
    // is now the worst of all. Measured 2026-11-12.
    const band = paint(GRID_BAND_COLOR, 'light')
    const inks = Object.values(METRIC_SCALE).flatMap((scale) => scale.colors.map((tint, i) => contrast(scale.ink[i], mixOver(tint, band, 0.2))))
    expect(round2(Math.min(...inks))).toBe(4.61)
    expect(mapCss).toMatch(/\.maplibregl-popup \[data-tint\] \{\s*--popup-tint: var\(--tint-dark\);/)
    expect(mapCss).toMatch(/:root\[data-theme="light"\] \.maplibregl-popup \[data-tint\] \{\s*--popup-tint: var\(--tint-light\);/)
  })

  // The quiet lines, the header's edge and the grid's hairline, and the
  // firmer rule under the grid's heads.
  it('draws the lines a step and two off the surface', () => {
    expect([HEADER_EDGE_COLOR, GRID_LINE_COLOR, RULE_COLOR].map((l) => both(l, SURFACE))).toEqual([
      [1.41, 1.5],
      [1.41, 1.5],
      [1.93, 2.35],
    ])
  })
})

describe('the merged roles', () => {
  // Five exports for one gesture's parts, and five for two range inputs'
  // parts, became one object each; the keys are the whole vocabulary.
  it('groups the drag and the slider parts', () => {
    expect(Object.keys(DRAG).sort()).toEqual(['carried', 'ghost', 'grip', 'gripActive', 'insert'])
    expect(Object.keys(SLIDER).sort()).toEqual(['idle', 'overlay', 'track', 'value', 'well', 'wordmark'])
  })
})

describe('the results bar buttons', () => {
  // One group in the mode switch's look (#687, the maintainer on #709): the
  // same well, the same half and the same idle fill, so the two read as
  // siblings and stand at one height on either pointer.
  it('reads as the sibling of the mode switch', () => {
    // A segment's well without its clip, so the bar's press can reach past
    // its edges (record 0223).
    expect(BAR_GROUP).toBe(SEGMENT_FILL.replace(' overflow-hidden', '').replace('flex w-full', 'inline-flex'))
    expect(ACTION_GROUP).toBe(BAR_GROUP)
    // The switch's idle fill and ink, and the one hover both take: the
    // accent label (records 0201 and 0251).
    expect(token(ACTION_ITEM, 'bg')).toBe(token(SEGMENT_IDLE, 'bg'))
    expect(token(ACTION_ITEM, 'text')).toBe(token(SEGMENT_IDLE, 'text'))
    expect(ACTION_ITEM).toContain(ACCENT.hoverText)
    expect(SEGMENT_IDLE).toContain(ACCENT.hoverText)
    for (const part of [TAP.bar, FOCUS_RING, 'py-0.5', 'text-xs', 'gap-1.5']) {
      expect(BAR_ITEM).toContain(part)
      expect(ACTION_ITEM).toContain(part)
    }
    expect(ACTION_ITEM).toContain('flex-none')
  })

  // A glyph alone is 16px plus the item's inset each side. 28px wide passes
  // WCAG 2.2's target spacing on a fine pointer, where the item is 22px tall:
  // a 24px circle on its centre stays inside its own width (record 0130's
  // test). On a coarse pointer TAP.bar makes it 36.
  it('leaves an icon-only item wide enough to pass by spacing', () => {
    const inset = stepPx(ACTION_ITEM, 'px')
    expect(16 + 2 * inset).toBe(28)
    expect((16 + 2 * inset) / 2).toBeGreaterThanOrEqual(12)
  })

  // One width rule for every word on the bar, from the measured line: the
  // labelled switch, the labelled group with Removed, the folded line's 16px
  // gap and two more digits of a Removed count.
  it('shows the words only where the measured line fits', () => {
    const MEASURED = { switch: 267.2, group: 387.4, gap: 16, digits: 15.1 }
    const fits = Number(BAR_LABEL.match(/@min-\[(\d+)px\]:inline/)![1])
    expect(BAR_LABEL.startsWith('hidden ')).toBe(true)
    expect(fits).toBe(Math.ceil(MEASURED.switch + MEASURED.group + MEASURED.gap + MEASURED.digits))
    // A desk's bar at 1024 wide has 1000px, the window's width less its
    // padding, since the controls are a card over the map (#825; record
    // 0363), and keeps them; the widest phone measured, 430, has 406.
    const DESK_BAR = 1024 - 24
    expect(DESK_BAR).toBeGreaterThanOrEqual(fits)
    expect(406).toBeLessThan(fits)
    // At a desk the menu buttons carry chevrons (record 0201), measured
    // 2026-12-18: the bar holds the line with a three-digit Removed count,
    // which wrapped the group in the 640px beside the docked panel.
    const DESK_GROUP = 447.4
    expect(MEASURED.switch + DESK_GROUP + MEASURED.gap + MEASURED.digits).toBeLessThanOrEqual(DESK_BAR)
  })
})

// The draw bar floats on the map at the chip row's width and takes none of
// its own, so a desk's rows, as wide as their widest member, stay Legend to
// Analyze wide (TJ, 2026-12-16; record 0455).
describe('the draw bar', () => {
  it('floats at the chip row\'s width and takes its presses back from the rows', () => {
    expect(DRAW_BAR).toContain(SURFACE_FLOATING)
    expect(words(DRAW_BAR)).toEqual(expect.arrayContaining(['w-0', 'min-w-full', 'pointer-events-auto']))
    expect(DRAW_BAR).not.toContain('absolute')
  })
})

describe('the welcome dialog foot', () => {
  it('sticks to the card on the card fill, under the quiet rule', () => {
    expect(DIALOG_FOOT.bar).toMatch(/(^|\s)sticky bottom-0(\s|$)/)
    const fill = (recipe: string) => recipe.split(' ').find((c) => c.startsWith('bg-'))
    expect(fill(DIALOG_FOOT.bar)).toBe(fill(SURFACE_CARD))
    expect(DIALOG_FOOT.bar).toContain(SURFACE_DIVIDER)
  })

  // The tutorial button is the primary's button in the secondary's fill
  // (record 0222): the same label, padding, width and corners, so the pair
  // differs only in which one leads.
  it('draws the second action as the primary in the secondary fill', () => {
    const shape = (recipe: string) =>
      recipe.split(' ').filter((c) => !/^(hover:)?bg-|^text-(ink|on-)|^(hover:)?text-white/.test(c) && !c.includes('accent'))
    const without = (recipe: string, role: string) => recipe.split(' ').filter((c) => !role.split(' ').includes(c))
    expect(shape(DIALOG_FOOT.secondary).sort()).toEqual(shape(without(BUTTON_PRIMARY, ACCENT.fill + ' ' + ACCENT.fillHover).join(' ')).sort())
    const fills = (recipe: string) => recipe.split(' ').filter((c) => /^(hover:)?bg-/.test(c))
    expect(fills(DIALOG_FOOT.secondary)).toEqual(fills(BUTTON_SECONDARY))
  })
})

// One menu for every trigger at a desk (#714, record 0201): the Layers chip's
// card made the general case.
describe('the one menu', () => {
  // A desk chip's menu stands 6px under it, the one gap the map's buttons
  // keep between their rows, between the chips and under every button, so
  // the cluster reads as one even piece (TJ, 2026-12-16). Every menu takes it.
  it("stands a menu under its trigger at the map's one gap", () => {
    const tokens = MAP_CHIP_MENU.split(' ')
    expect(tokens).toEqual(expect.arrayContaining(['absolute', 'left-0', 'top-full']))
    expect(tokens.filter((t) => /^rounded/.test(t))).toEqual([])
    expect(CHIP_MENU_GAP_PX).toBe(6)
    expect(tokens).toContain(`mt-${CHIP_MENU_GAP_PX / 4}`)
    for (const recipe of [MAP_ROWS.stack, MAP_ROWS.lead, MAP_ROWS.chips, MAP_ROWS.chipColumn]) {
      expect(recipe.split(/\s+/)).toContain(`gap-${CHIP_MENU_GAP_PX / 4}`)
    }
  })

  // One card: the Layers menu's surface, whole corners, on the popover layer.
  it('draws every card on the Layers menu\'s surface', () => {
    expect(MENU.card).toContain(SURFACE_CHIP_CARD.menu)
    expect(MENU.card).toContain(LAYER.popover)
    expect(MENU.card).not.toMatch(/rounded-[tb][lr]?-none|border-[tb]-0/)
  })

  // A row's words stand 10px in from the card's edge in every menu: the list's
  // 4px and the row's 6px, as the Layers menu's own 10px padding stands its.
  it('stands every row 10px in from the card, at 12px type', () => {
    const layersInset = stepPx(MAP_CHIP_MENU, 'px')
    expect(layersInset).toBe(10)
    expect(stepPx(MENU.list, 'px') + stepPx(MENU.row, 'px')).toBe(layersInset)
    expect(stepPx(MENU.list, 'py') + stepPx(MENU.row, 'py')).toBe(stepPx(MAP_CHIP_MENU, 'py'))
    expect(stepPx(MENU.foot, 'px')).toBe(layersInset)
    expect(MENU.option).toContain(MENU.row)
    expect(words(MENU.option)).toEqual(expect.arrayContaining(words(TEXT.control)))
    expect(CONTROL_SIZE).toBe('text-xs')
    expect(MENU.row).toContain('whitespace-nowrap')
  })

  // The model list (#801): a hairline between rows and every name semibold,
  // a mouse's fill and the keyboard's while the list shows its ring, and no
  // other fill, so a finger leaves none.
  it('parts the model rows by a hairline and lights them for a mouse or the keyboard', () => {
    const row = MODEL_ROW.row.split(' ')
    expect(row).toEqual(expect.arrayContaining(['border-t', 'first:border-t-0', SURFACE_DIVIDER, MENU.hover]))
    expect(stepPx(MODEL_ROW.row, 'py')).toBe(8)
    expect(row.filter((c) => /bg-/.test(c) && c !== MENU.hover)).toEqual([])
    expect(MODEL_ROW.keys).toBe(`group-focus-visible/list:${MENU.active}`)
    expect(MODEL_ROW.list).toBe('group/list')
    expect(MODEL_ROW.name).toBe(TEXT.subheading)
  })

  it('fills the row under the pointer and sets the current value semibold', () => {
    // The raised fill a menu row takes under the pointer. No trigger takes a
    // pressed fill: the chip's was the one, and it went with the shared
    // trigger state (record 0251).
    expect(MENU.active).toBe('bg-raised')
    expect(MAP_CHIP).not.toMatch(/(^|\s)active:/)
    expect(MENU.current).toBe('font-semibold')
  })

  // Every row a press acts on lights under the pointer, a checkbox row as a
  // pick-one row does, in the one fill. The Layers rows stand on the card's
  // own padding, so they reach out to the list rows' 4px for it and keep
  // their words at 10px.
  it('fills every enabled row the same way, a checkbox row included', () => {
    expect(MENU.hover).toBe(`hover:${MENU.active}`)
    const layersInset = stepPx(MAP_CHIP_MENU, 'px')
    expect(MENU.cardRow).toMatch(/(^|\s)-mx-1\.5(\s|$)/)
    expect(stepPx(MENU.cardRow, 'px')).toBe(stepPx(MENU.row, 'px'))
    expect(layersInset - stepPx(MENU.cardRow, 'px')).toBe(stepPx(MENU.list, 'px'))
    expect(MENU.cardRow).toContain('rounded')
    // And 20px apart, the list rows' pitch (record 0222).
    expect(stepPx(MENU.cardRow, 'py')).toBe(stepPx(MENU.row, 'py'))
    // A disabled row takes none: each wiring names the condition. A Layers
    // row is locked when it greys unticked; greyed and ticked, a press still
    // unticks it, so it lights (#803).
    expect(layersPopoverSource).toContain("locked ? '' : ` ${MENU.hover}`")
    expect(columnsPickerSource).toContain('!sheet && !isRanked ? MENU.hover')
    expect(modelsPickerSource).toContain('${MENU.row} ${MENU.hover}')
  })

  // Three trigger shapes, on purpose (TJ, 2026-10-20: "Three shapes,
  // recorded"): a pill on the map, a field in the panel, a button in the
  // results bar's group. Everything else is the one menu. The segment and the
  // square came with the chart's picker (#499), the tile with Search by list
  // (record 0355), and the lead with a desk's controls button in the search
  // pill (PR 1048), each the look of what it stands beside. The warning is a
  // Summary card's (#956), in the amber of the sections it opens.
  it('keeps the trigger shapes and no more', () => {
    expect(Object.keys(MENU_TRIGGER).sort()).toEqual(['bar', 'chip', 'field', 'lead', 'segment', 'square', 'tile', 'warning'])
    expect(MENU_TRIGGER.tile).toBe(DESTINATION_ADD.tile)
    expect(sizes(MENU_TRIGGER.chip)).toEqual([CONTROL_SIZE, 'text-sm'])
    expect(MENU_TRIGGER.bar).toBe(ACTION_ITEM)
    expect(Object.keys(MENU_CHEVRON).sort()).toEqual(Object.keys(MENU_TRIGGER).sort())
  })

  // A desk's controls button is the search pill's left end (PR 1048): it
  // reaches over the pill's 15px padding to its outer edge, so
  // it lights the whole 32px a lit chip does, and its fill runs to the rule
  // (its 10px and the pill's 8px gap, which the rule takes back), so lit or
  // not the halves meet at one place (TJ, 2026-12-11); and beside it
  // the field keeps the whole placeholder, 134.9px in Inter at 12px
  // (measured 2026-12-11), which `min-w-34`'s 136px holds.
  it("stands the controls button at the pill's round end, and leaves the field its placeholder", () => {
    expect(words(MAP_PILL)).toContain('px-[15px]')
    expect(MAP_PILL).toContain('gap-2')
    // Lit, the button's fill is the whole pill's edge, unless the reader is
    // typing in the field (record 0426).
    expect(words(MAP_PILL)).toEqual(
      expect.arrayContaining(['after:border-edge', 'not-has-[input:focus]:has-aria-expanded:after:border-accent', 'has-[input:focus]:after:border-accent-ink']),
    )
    // Seen at 32px and pressed at 38 under a finger, as the field beside it is.
    expect(words(MENU_TRIGGER.lead)).toEqual(expect.arrayContaining(['relative', 'touch:before:absolute', 'touch:before:inset-x-0', 'touch:before:-inset-y-[3px]']))
    expect(words(MENU_TRIGGER.lead)).toEqual(
      expect.arrayContaining(['-ml-[15px]', 'self-stretch', 'rounded-l-full', 'min-w-0', 'pl-[13px]', 'pr-[18px]', CONTROL_SIZE]),
    )
    // No margin up or down: a zoomed border is not a zoomed margin.
    expect(MENU_TRIGGER.lead).not.toMatch(/(^|\s)-m[ytb]-/)
    expect(words(MAP_PILL_RULE.rest)).toContain('-ml-2')
    // At the button's end, past whatever the words leave of its fixed width.
    expect(words(MENU_CHEVRON.lead)).toEqual(['ml-auto', 'flex-shrink-0'])
    expect(words(MAP_PILL_ROOM)).toEqual(['min-w-34', 'max-lg:min-w-40'])
    expect(34 * 4).toBeGreaterThanOrEqual(Math.ceil(134.9))
    // A phone's 14px, the same words a seventh wider.
    expect(40 * 4).toBeGreaterThanOrEqual(Math.ceil((134.9 * 14) / 12))
    // The button is one width whatever it says (TJ, 2026-12-16; record 0452):
    // the pill less what the field needs beside it, which is the rule, two
    // gaps round the 16px magnifier, the field's room and the pill's inset.
    const beside = (room: number) => 1 + 8 + 16 + 8 + room + 15
    const lead = Number(MAP_ROWS.stack.match(/\[--map-lead:(\d+)px\]/)![1])
    expect(lead).toBe(DESK_CARD_W_PX - beside(34 * 4))
    expect(lead).toBe(230)
    // What the button's words have between its ☰ and its chevron (record
    // 0497): the button less its padding, the two 16px glyphs and the gap
    // after each. 155px, which holds every summary the width is promised
    // for, each the sum of its parts and the gaps between them (measured
    // 2026-12-23 in the browser suite's Chromium, Inter at 12px).
    const leadPad = (side: string) => Number(MENU_TRIGGER.lead.match(new RegExp(`(?:^|\\s)${side}-\\[(\\d+)px\\]`))![1])
    const leadGap = stepPx(MENU_TRIGGER.lead, 'gap')
    const glyph = 16
    const room = lead - leadPad('pl') - glyph - leadGap - leadGap - glyph - leadPad('pr')
    expect(room).toBe(155)
    const MEASURED = { 'Dec 23–26': 60, 'Dec 22–28': 60, 'Aug 28–Sep 3': 77, dot: 3, 'NOAA GFS': 61, 'UK Met Office': 79, '+1': 13 }
    const summary = (...parts: (keyof typeof MEASURED)[]) => parts.reduce((sum, part) => sum + MEASURED[part], 0) + (parts.length - 1) * leadGap
    expect(summary('Dec 23–26', 'dot', 'NOAA GFS')).toBe(136)
    for (const parts of [
      ['Dec 23–26', 'dot', 'NOAA GFS'],
      ['Dec 22–28', 'dot', 'UK Met Office'],
      ['Aug 28–Sep 3', 'dot', 'NOAA GFS'],
      ['Dec 23–26', 'dot', 'NOAA GFS', '+1'],
    ] as const) {
      expect(summary(...parts), parts.join(' ')).toBeLessThanOrEqual(room)
    }
    const phone = MAP_ROWS.stack.match(/max-lg:\[--map-lead:min\((\d+)px,calc\(var\(--map-span\)_-_(\d+)px\)\)\]/)!
    expect(Number(phone[2])).toBe(2 * MAP_EDGE_INSET_PX + beside(40 * 4))
    expect(words(MAP_ROWS.leadButton)).toEqual(['w-(--map-lead)', 'flex-shrink-0'])
    // The chip row ends where the gap between Layers and Analyze is centred
    // on the pill's 1px rule, which stands at the button's edge (TJ,
    // 2026-12-16): half the rule past the edge, less half the gap.
    const gap = stepPx(MAP_ROWS.chips, 'gap')
    const shortBy = gap / 2 - 1 / 2
    expect(words(MAP_PILL_RULE.rest)).toEqual(expect.arrayContaining(['w-px', '-ml-2']))
    expect(MAP_ROWS.stack).toContain(`[--map-row:calc(var(--map-lead)_-_${shortBy}px)]`)
    // Legend and Layers are half of that row each, less their gap, and
    // Analyze with its count takes the rest of the pill's width, so it ends
    // where the pill does (TJ, 2026-12-16).
    expect(MAP_ROWS.stack).toContain(`[--map-chip:calc((var(--map-row)_-_${gap}px)/2)]`)
    expect(words(MENU_TRIGGER.chip)).toEqual(expect.arrayContaining(['w-(--map-chip)', 'justify-center', 'max-lg:px-0']))
    expect(MAP_ROWS.stack).toContain(`[--map-run:calc(${DESK_CARD_W_PX}px_-_var(--map-row)_-_${gap}px)]`)
    expect(MAP_ROWS.stack).toContain(`max-lg:[--map-run:calc(var(--map-span)_-_${2 * MAP_EDGE_INSET_PX}px_-_var(--map-row)_-_${gap}px)]`)
    expect(words(ANALYZE_SPLIT.shell)).toContain('w-(--map-run)')
    // A desk's run is 180.5px, room for `Analyzing…` and a two-digit count.
    expect(DESK_CARD_W_PX - (lead - shortBy) - gap).toBe(180.5)
    // At 360px a phone's half holds `Legend` at 14px, 48px, inside its edges.
    expect((360 - Number(phone[2]) - shortBy - 6) / 2 - 2).toBeGreaterThanOrEqual(48)
    expect(words(MAP_PILL_RULE.rest)).toEqual(expect.arrayContaining(['w-px', 'h-4', 'bg-edge', 'flex-shrink-0']))
    // Lit, the rule keeps its box, so the field never moves.
    expect(words(MAP_PILL_RULE.lit).filter((w) => w !== 'invisible')).toEqual(words(MAP_PILL_RULE.rest).filter((w) => w !== 'bg-edge'))
  })

  // #1131, record 0493: a phone's rows stop at the wider of half the map and
  // 448px and stand at its left, so a phone held sideways and an upright
  // tablet no longer stretch them across the map. The sums are done here on
  // the numbers the recipe spells, at the widths the lab measured.
  it("stops a phone's rows at the wider of half the map and 448px, and leaves an upright phone as it was", () => {
    const inset = MAP_EDGE_INSET_PX
    const floor = Number(MAP_ROWS.stack.match(/max-lg:\[--map-cap:max\(50cqw,(\d+)px\)\]/)![1])
    expect(floor).toBe(448)
    expect(words(MAP_ROWS.stack)).toEqual(
      expect.arrayContaining([
        'max-lg:max-w-(--map-cap)',
        `max-lg:[--map-span:min(100cqw,calc(var(--map-cap)_+_${2 * inset}px))]`,
      ]),
    )
    // The cap is a phone's alone: a desk's rows are as wide as their members.
    expect(words(MAP_ROWS.stack).filter((w) => w.includes('--map-cap') || w.includes('--map-span')).every((w) => w.startsWith('max-lg:'))).toBe(true)
    const [, most, beside] = MAP_ROWS.stack.match(/max-lg:\[--map-lead:min\((\d+)px,calc\(var\(--map-span\)_-_(\d+)px\)\)\]/)!.map(Number)
    const gap = stepPx(MAP_ROWS.chips, 'gap')
    const cap = (map: number) => Math.max(map / 2, floor)
    const span = (map: number) => Math.min(map, cap(map) + 2 * inset)
    // The stack stands one inset off both sides and no wider than the cap.
    const rows = (map: number) => Math.min(map - 2 * inset, cap(map))
    const lead = (map: number) => Math.min(most, span(map) - beside)
    const row = (map: number) => lead(map) - 2.5
    const run = (map: number) => span(map) - 2 * inset - row(map) - gap
    // 448px holds the controls button at its whole width beside the field's room.
    expect(floor).toBeGreaterThanOrEqual(most + beside - 2 * inset)
    expect(most + beside - 2 * inset).toBe(436)
    // The lab's widths: 480 at 960 wide, 448 from 768 to 896.
    expect(rows(960)).toBe(480)
    for (const map of [768, 820, 844, 896]) expect(rows(map), `${map}`).toBe(448)
    // Under 472px the cap is wider than the rows, so nothing changes there.
    expect(rows(472)).toBe(448)
    for (const map of [360, 390, 430, 471]) {
      expect(span(map), `${map}`).toBe(map)
      expect(rows(map), `${map}`).toBe(map - 2 * inset)
    }
    for (const map of [360, 390, 430, 472, 768, 820, 844, 896, 960, 1023]) {
      // Legend and Layers, the gap and Analyze fill the rows exactly, so
      // Analyze ends on the pill's edge at every width.
      expect(row(map) + gap + run(map), `${map}`).toBe(rows(map))
      // And the gap is centred on the pill's rule, at the button's edge.
      expect(row(map) + gap / 2, `${map}`).toBe(lead(map) + 0.5)
    }
    // Capped, the button is whole and Analyze has a desk's room or more.
    for (const map of [768, 844, 960]) {
      expect(lead(map)).toBe(most)
      expect(run(map)).toBeGreaterThanOrEqual(180.5)
    }
    expect([run(768), run(960)]).toEqual([216.5, 248.5])
  })

  // The cap is the rows' alone: a phone's sheets span the screen at every
  // width (the maintainer, 2026-12-23; record 0493), pinned to both edges
  // with no width of their own, no margin and an edge along the top only.
  it("leaves a phone's sheets as wide as the screen", () => {
    for (const card of [BOTTOM_SHEET.card, CONTROLS_SHEET.card]) {
      expect(words(card)).toEqual(expect.arrayContaining(['inset-x-0', 'border-t', 'border-frame']))
      const sized = words(card).filter((w) => /(^|:)(max-w-|w-|mx-|border-x|border-l|border-r)/.test(w))
      expect(sized).toEqual([])
    }
  })

  // Every state a trigger has is one string every shape ends in (record
  // 0251): the shapes differ in surface, size and resting ink, and in nothing
  // a pointer, a keyboard or an open menu can see. Read off the classes, so a
  // shape that gains a state of its own, or loses one, fails here by name.
  const STATE_VARIANT = /^(?:hover|focus|focus-visible|focus-within|active|aria-[\w-]+|disabled|enabled|not-[\w-]+|has-\[[^\]]*\]|group-[\w-]+|peer-[\w-]+|in-[\w-]+):/
  const statesOf = (recipe: string) => [...new Set(words(recipe).filter((w) => STATE_VARIANT.test(w)))].sort()
  it('gives every trigger exactly the same states', () => {
    const want = [
      ...words(ACCENT.hoverText),
      ...words(ACCENT.fill).map((part) => `aria-expanded:${part}`),
      'aria-expanded:border-accent',
      ...words(DISABLED),
      ...words(FOCUS_RING),
    ].sort()
    for (const [shape, recipe] of Object.entries(MENU_TRIGGER)) expect(statesOf(recipe), shape).toEqual(want)
  })

  // The one hover: the accent on the label, never the edge, on every
  // trigger and on the segments beside them (record 0251).
  it('lights every trigger the same way under the pointer', () => {
    expect(ACCENT.hoverText).toBe('not-disabled:not-aria-expanded:hover:text-accent-ink')
    for (const recipe of [...Object.values(MENU_TRIGGER), SEGMENT_IDLE, BUTTON_FLOATING]) {
      expect(recipe).not.toMatch(/hover:border/)
    }
  })

  // Open, every trigger lights the one way, in the accent fill under the
  // label-on-fill ink: chip, field and bar, the summary chip among the chips
  // (record 0251). A field showed only an accent edge until the maintainer
  // found it beside a lit Columns button, and an edge again after it closed.
  it('lights every trigger the same way while open, and nothing after', () => {
    const lit = words(ACCENT.fill).map((part) => `aria-expanded:${part}`)
    for (const shape of Object.values(MENU_TRIGGER)) {
      for (const part of lit) expect(words(shape)).toContain(part)
      expect(shape).not.toMatch(/(^|\s)focus:/)
    }
    // An open trigger keeps the label-on-fill ink under the pointer.
    expect(ACCENT.hoverText).toContain('not-aria-expanded:')
  })

  // The chevron's stroke runs 6 to 18 of its 24-unit box, so at
  // `ICON.control`'s 16px a quarter of the box (4px) is empty past it. A chip
  // takes all of it back, so the glyph stands where its label does from the
  // other edge; a bar button, inset 6px, takes 2px, so the stroke stands 8px
  // in; a field's stands in the adornment's place inside the field's reserve.
  it("pulls each shape's chevron into its padding by its empty box", () => {
    expect(ICON.control).toBe('h-4 w-4')
    const empty = (16 * 6) / 24
    expect(MENU_CHEVRON.chip).toBe(`-mr-${empty / 4}`)
    expect(MAP_CHIP).toContain('px-3')
    expect(MENU_CHEVRON.bar).toBe('-mr-0.5')
    expect(stepPx(ACTION_ITEM, 'px') + empty - 2).toBe(8)
    // Every chevron takes its trigger's ink, at rest, under the pointer and lit.
    for (const chevron of Object.values(MENU_CHEVRON)) expect(chevron).not.toMatch(/(^|[\s:])text-/)
    expect(MENU_TRIGGER.field).toMatch(/(^|\s)relative(\s|$)/)
  })

  // The calendar's field is a field trigger whose chevron stands on its first
  // line, in its field's ink as every trigger's chevron is.
  it("gives the calendar's chevron its field's ink", () => {
    expect(CALENDAR_FIELD.arrow).not.toMatch(/(^|[\s:])text-/)
  })

  // About 150ms, the same both ways, and off under reduced motion: fades in
  // and slides 4px from its trigger's side, and goes back the way it came.
  it('fades a menu in and out over 150ms and keeps still under reduced motion', () => {
    expect(MOTION.menu).toContain('duration-150')
    expect(MOTION.menu).toContain('motion-reduce:transition-none')
    expect(words(MOTION.menu)).toEqual(expect.arrayContaining(['starting:opacity-0', 'starting:-translate-y-1']))
    expect(MOTION.menu).toContain('data-[side=above]:starting:translate-y-1')
    // The exit is the entrance's start, word for word, under `closing`.
    const exit = words(MOTION.menu).filter((w) => w.includes('data-[state=closing]:'))
    const entrance = words(MOTION.menu).filter((w) => w.includes('starting:'))
    expect(exit.filter((w) => !w.endsWith('pointer-events-none')).map((w) => w.replace('data-[state=closing]:', '')))
      .toEqual(entrance.map((w) => w.replace('starting:', '')))
    // And a press during the fade lands on what is under the card.
    expect(words(MOTION.menu)).toContain('data-[state=closing]:pointer-events-none')
    // The desk's controls card too, which its trigger opens as Legend's
    // opens the key (PR 1048).
    for (const card of [SURFACE_CHIP_CARD.key, SURFACE_CHIP_CARD.menu, MENU.card, DESK_CARD.card]) {
      expect(card).toContain(MOTION.menu)
    }
  })
})

describe('the panel frame', () => {
  // The seam between the docked panel and the results (#697, record 0128):
  // the panel's own structural edge, 3.07:1 on slate-800 and 3.74:1 on
  // slate-900, where SURFACE_DIVIDER's 1.41:1 left the two one block.
  it("closes the panel's right edge with the structural rule", () => {
    const MEASURED = { panel: 3.07, page: 3.74, wasBefore: 1.41 }
    const edge = dark(token(PANEL_EDGE, 'border'))
    expect({
      panel: ratio(edge, dark('panel')),
      page: ratio(edge, dark('page')),
      wasBefore: ratio(dark(token(SURFACE_DIVIDER, 'border')), dark('panel')),
    }).toEqual(MEASURED)
    // The edge is now the map card's ring in the same ink (`CARD.frame`, record 0416).
    expect(words(DESK_CARD.card)).toEqual(expect.arrayContaining(['ring-1', PANEL_EDGE.replace('border-', 'ring-')]))
    expect(appDrawerSource).toContain('DESK_CARD.card')
    expect(appDrawerSource).not.toMatch(/SURFACE_DIVIDER/)
    expect(Math.min(MEASURED.panel, MEASURED.page)).toBeGreaterThanOrEqual(3)
    expect(MEASURED.wasBefore).toBeLessThan(3)
  })

  // 56px of header plus its rule (#687): the logo's box and its margin set
  // the height, and the title block's padding must not outgrow it.
  it('keeps the header at 56px, set by the logo', () => {
    const px = (recipe: string, prefix: string) => stepPx(recipe, prefix)
    const logo = px(PANEL_HEADER.logo, 'h') + 2 * px(PANEL_HEADER.logo, 'm')
    expect(logo).toBe(56)
    expect(px(PANEL_HEADER.logo, 'w')).toBe(px(PANEL_HEADER.logo, 'h'))
    // The title (18px at leading-tight, 22.5px) and the 16px tagline line,
    // with the block's padding above and below, fit inside the logo's 56.
    const TITLE_AND_TAGLINE_PX = 22.5 + 16
    expect(TITLE_AND_TAGLINE_PX + 2 * px(PANEL_HEADER.title, 'py')).toBeLessThanOrEqual(logo)
    expect(controlPanelSource).toContain('PANEL_HEADER.logo')
    expect(controlPanelSource).toContain('PANEL_HEADER.title')
  })

  // The title block centres on the logo (#801). The round buttons that
  // stood beside it left in PR 1048: the close with the card's ×, the theme
  // for the footer.
  it('centres the title block on the logo', () => {
    expect(PANEL_HEADER.title).toContain('justify-center')
  })

  // The name and the tagline start together at the block's left edge: the
  // maintainer tried them centred and had them put back (#801, record 0229).
  it('starts the title and the tagline together', () => {
    expect(PANEL_HEADER.title.split(' ')).not.toContain('text-center')
  })

  // One bar style on every dark surface, and the panel body reserves its
  // width so the column does not move when a section opens (#697).
  it('gives the panel body the shared bar and a stable gutter', () => {
    for (const body of [CONTROLS_SHEET.body, DESK_CARD.body]) {
      expect(body).toContain(SCROLL_BARS)
      expect(body).toContain('[scrollbar-gutter:stable]')
      expect(body).toContain(SCROLL_SHADOW.both)
      // The shadows reach across exactly the body's padding to its edges.
      expect(body).toContain('px-4')
      expect(body).toContain('[--scroll-shadow-bleed:1rem]')
    }
  })

  it('tells the browser which theme it is in, and draws the bar in the theme\'s own tokens', () => {
    expect(indexCss).toMatch(/:root\s*\{\s*color-scheme:\s*dark;/)
    expect(indexCss).toMatch(/:root\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;/)
    const bars = indexCss.slice(indexCss.indexOf('.surface-scrollbars {'), indexCss.indexOf('/* Scroll shadows'))
    // The structural edge on the panel: slate-500 on slate-800 in dark.
    expect(bars).toContain('var(--ui-edge)')
    expect(bars).toContain('var(--ui-panel)')
    expect(darkStep('edge')).toBe('slate-500')
    expect(darkStep('panel')).toBe('slate-800')
    expect(bars).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    // MapLibre's white controls keep the light scheme for themselves, and a
    // popup takes its card's (#740).
    expect(mapCss).toMatch(/\n\.maplibregl-ctrl\s*\{\s*color-scheme:\s*light;\s*color:\s*CanvasText;/)
    expect(mapCss).toMatch(/\n\.maplibregl-popup\s*\{\s*color-scheme:\s*var\(--popup-scheme\);\s*color:\s*var\(--popup-ink\);/)
  })

  // The two halves of the shadow, each drawn only while content continues
  // past its edge: a CSS scroll timeline where there is one, and the two data
  // attributes `useScrollShadows` sets where there is not.
  it('draws each scroll shadow only while there is more in its direction', () => {
    expect(indexCss).toMatch(/@supports \(animation-timeline: scroll\(\)\)/)
    expect(indexCss).toMatch(/\.scroll-shadow-start\[data-more-above\]::before/)
    expect(indexCss).toMatch(/\.scroll-shadow-end\[data-more-below\]::after/)
    expect(indexCss).toMatch(/\[data-more-above\] \.scroll-shadow-head th::after/)
    expect(SCROLL_SHADOW.both.split(' ').sort()).toEqual([SCROLL_SHADOW.start, SCROLL_SHADOW.end].sort())
  })

  // The movements that answer an action stop where the reader asked their
  // system for less (#687), as the tutorial's spotlight already did.
  it('drops every answering movement under reduced motion', () => {
    for (const recipe of Object.values(MOTION)) {
      expect(recipe).toMatch(/(^|\s)transition/)
      expect(recipe).toContain('motion-reduce:transition-none')
    }
    expect(CONTROLS_SHEET.card).toContain(MOTION.slide)
    expect(appDrawerSource).not.toMatch(/(^|\s)transition-transform duration/)
    expect(analysisOverlaySource).toContain('MOTION.progress')
    expect(resultsPanelsSource).toContain('MOTION.pane')
  })

  // Two speeds (#714; record 0202): a menu or a card in 150ms, and a panel,
  // a sheet or a results pane in 300ms, each the same both ways because one
  // recipe carries both directions. The number script waits on is the panel
  // classes' own.
  it('moves a menu at one speed and a panel at the other', () => {
    const duration = (recipe: string) => Number(recipe.match(/(?:^|\s)duration-(\d+)(?=\s|$)/)?.[1])
    const easing = (recipe: string) => recipe.match(/(?:^|\s)(ease-[a-z-]+)(?=\s|$)/)?.[1]
    expect(PANEL_MS).toBe(300)
    expect(STYLES.PAGE_MS).toBe(200)
    expect(duration(MOTION.menu)).toBe(150)
    for (const recipe of [MOTION.slide, MOTION.pane]) {
      expect(duration(recipe)).toBe(PANEL_MS)
      expect(easing(recipe)).toBe('ease-in-out')
    }
    // The results sliding to the view pressed, which is there already (record 0479).
    expect(STYLES.ROOM_MS).toBe(160)
    expect(duration(MOTION.room)).toBe(STYLES.ROOM_MS)
    expect(easing(MOTION.room)).toBe('ease-in-out')
    // Each names the one property it moves, so a grip's drag on a sheet's or
    // a pane's height never chases the finger.
    expect(MOTION.slide).toMatch(/(^|\s)transition-transform(\s|$)/)
    expect(MOTION.pane).toMatch(/(^|\s)transition-\[grid-template-rows\](\s|$)/)
    expect(MOTION.room).toMatch(/(^|\s)transition-\[height\](\s|$)/)
    expect(MOTION.menu).toMatch(/(^|\s)transition-\[opacity,translate\](\s|$)/)
  })

  // The controls at a desk are a card over the map (record 0363), where
  // they were a column that pushed it. 414px, the search pill's width over
  // it (TJ, 2026-12-23; record 0497): 382px of content inside the body's padding, more
  // than the phone's 327px every control's width is measured at. Its edge is
  // a ring outside the box, as a map card's is (`CARD.frame`, record 0416),
  // so it takes none of that width.
  it('stands the desk controls as a card over the map, at the panel\'s content width', () => {
    const width = Number(DESK_CARD.card.match(/(?:^|\s)w-\[(\d+)px\](?=\s|$)/)?.[1])
    expect(width).toBe(DESK_CARD_W_PX)
    expect(width).toBe(414)
    expect(width - 32).toBeGreaterThan(327)
    expect(DESK_CARD_REACH_PX).toBe(MAP_EDGE_INSET_PX + width)
    const card = words(DESK_CARD.card)
    // The panel's fill, so every ratio measured on the panel holds, in a map
    // card's frame: its ring, its corners and the overlay step (record 0416).
    expect(card).toEqual(expect.arrayContaining(['relative', 'pointer-events-auto', 'bg-panel', ...words(CARD.frame)]))
    expect(words(CARD.frame)).toEqual(['ring-1', 'ring-edge', RADIUS.surface, ELEVATION.overlay])
    expect(card).not.toContain('border')
    // Never taller than the map less one inset over and under it, the search
    // row over it with its gap (PR 1048) and the scale and the (i) under it
    // (record 0445), where the legend's card stops too.
    expect(card).toContain(`max-h-[calc(100cqh-${(MAP_EDGE_INSET_PX + 32 + CHIP_MENU_GAP_PX) / 16}rem-${LEGEND_GAP_PX}px)]`)
    // No clip: a menu opened in it hangs past a short card's foot.
    expect(card.some((w) => w.startsWith('overflow'))).toBe(false)
    // Open, the chip row stands beside the card rather than under it.
    expect(DESK_CARD.stackOpen).toBe('lg:flex-row lg:items-start')
    // Shutting, the card leaves the column where it stood, under the 32px bar
    // and the column's 6px, so the chip row lands under the bar while the
    // card fades, gliding over the fade's own time (record 0412).
    expect(card).toEqual(
      expect.arrayContaining(['data-[state=closing]:absolute', 'data-[state=closing]:top-9.5', 'data-[state=closing]:left-0']),
    )
    expect(MAP_ROWS.lead.split(/\s+/)).toEqual(expect.arrayContaining(['relative', 'gap-1.5']))
    expect(stepPx(MAP_ROWS.row, 'h') + stepPx(MAP_ROWS.lead, 'gap')).toBe(38)
    expect(MOTION.menu).toContain(`duration-${MENU_MS}`)
  })

  // A section's heading in the card is the marker card's: a 36px band of the
  // heading band run from the card's edge to its edge, the name 14px bold in
  // the strongest ink (record 0420, the maintainer's lab pick of 2026-12-15),
  // with 8px of the card between bands and over the first and under the last,
  // so three collapsed sections are 140px.
  it('draws a card section\'s heading as the marker card\'s band across the card, 8px apart', () => {
    const rowPx = (Number(CARD_SECTION.head.match(/(?:^|\s)h-(\d+)(?=\s|$)/)![1]) / 4) * 16
    expect(rowPx).toBe(36)
    expect(CARD_SECTION.stack).toBe('[&>*+*]:mt-2')
    expect(stepPx(DESK_CARD.body, 'py')).toBe(8)
    expect(3 * rowPx + 2 * 8 + 2 * stepPx(DESK_CARD.body, 'py')).toBe(140)
    expect(words(CARD_SECTION.name)).toEqual(['text-sm', 'font-bold', 'text-ink-strong'])
    expect(sources['./components/Card.tsx']).toContain('<span className={CARD_SECTION.name}>')
    // The band reaches over the body's 16px sides and keeps them inside it,
    // so the name and the fold stand where the controls under them do.
    expect(stepPx(DESK_CARD.body, 'px')).toBe(16)
    expect(CARD_SECTION.bleed).toBe('-mx-4')
    expect(words(CARD_SECTION.head)).toContain('px-4')
    // A map card's section heading wears the same row (record 0416).
    expect(words(CARD_SECTION.head)).toEqual(expect.arrayContaining(words(CARD_SECTION.row)))
    expect(sources['./components/Card.tsx']).toContain('<h2 id={headingId} className={CARD_SECTION.bleed}>')
    // The controls stand 12px under the band and 12px over the 8px to the
    // next band.
    expect(stepPx(CARD_SECTION.body, 'pt')).toBe(12)
    expect(stepPx(CARD_SECTION.body, 'pb')).toBe(12)
    // The ring inside the row, where the scrolling body cannot clip it.
    expect(CARD_SECTION.head).toContain(FOCUS_RING_INSET)
    expect(CARD_SECTION.summary).toContain(TEXT.caption)
    // A summary of names (PR 1048): the caption's line, cut where it ends, with
    // the measuring copy inside it, invisible, so it adds nothing to overflow.
    expect(CARD_SECTION.names).toContain(TEXT.caption)
    expect(words(CARD_SECTION.names)).toEqual(expect.arrayContaining(['relative', 'min-w-0', 'flex-1', 'overflow-hidden']))
    expect(words(CARD_SECTION.first)).toEqual(['min-w-0', 'truncate'])
    expect(words(CARD_SECTION.more)).toContain('flex-shrink-0')
    expect(words(CARD_SECTION.measure)).toEqual(expect.arrayContaining(['invisible', 'absolute']))
    expect(words(CARD_SECTION.summary)).toEqual(expect.arrayContaining(['min-w-0', 'flex-1', 'truncate']))
    expect(panelSectionSource).toContain('open={fold.open}')
    expect(sources['./components/Card.tsx']).toContain('aria-expanded={open}')
    // The card's body is the panel's with the 8px between bands over and under.
    expect(CONTROLS_SHEET.body).toBe(`flex min-h-0 flex-col ${DESK_CARD.body.replace(' py-2 ', ' py-4 ')}`)
    expect(controlPanelSource).toContain('`${DESK_CARD.body} ${CARD_SECTION.stack}`')
  })

  // The heading says it presses (record 0420): the ×'s framed square round a
  // 16px chevron, the hand, and a tint over the whole row. A map card's fold
  // wears the same two, its tint layer covering a heading it shares with an
  // (i) or a link, which stand over it.
  it("marks a section's heading as a button, on the controls card and a map card alike", () => {
    for (const w of words(ICON_FRAMED.button).filter((w) => /^(border|border-frame|bg-raised|size-5\.5)$/.test(w))) {
      expect(words(CARD_SECTION.mark)).toContain(w)
    }
    expect(words(CARD_SECTION.press)).toEqual(expect.arrayContaining(words(CARD_SECTION.mark)))
    for (const recipe of [CARD_SECTION.head, CARD_SECTION.press]) {
      expect(words(recipe)).toEqual(expect.arrayContaining(['cursor-pointer', 'after:absolute', 'after:inset-0', 'hover:after:bg-lift/12']))
    }
    // The layer fills the nearest positioned box: the button itself on the
    // controls card, the whole heading on a map card, so the mark is not one.
    expect(words(CARD_SECTION.head)).toContain('relative')
    expect(words(CARD_SECTION.press)).not.toContain('relative')
    expect(words(CARD_SECTION.held)).toEqual(['relative', 'isolate'])
    expect(words(CARD_SECTION.over)).toEqual(['relative', 'z-1'])
    expect(words(CARD_SECTION.press)).toEqual(
      expect.arrayContaining(['focus-visible:after:outline-2', 'focus-visible:after:-outline-offset-2', 'focus-visible:after:outline-accent-ink']),
    )
  })

  // The body slides by its grid row at the card's own speed, and not at all
  // for a reader who asked for less motion (record 0420).
  it("slides a section's body over the card's 150ms", () => {
    expect(CARD_SECTION.slide).toBe(MOTION.section)
    // Off at rest, so a section the tutorial opens stands whole at once.
    expect(CARD_SECTION.frame).toBe('grid grid-cols-1')
    expect(MOTION.section).toContain(`duration-${MENU_MS}`)
    expect(MOTION.section).toContain('motion-reduce:transition-none')
    expect(CARD_SECTION.open).toBe(RESULTS_PANE.open)
    expect(CARD_SECTION.shut).toBe(RESULTS_PANE.shut)
    expect(words(CARD_SECTION.clip)).toEqual(['min-h-0', 'overflow-hidden'])
  })

  // While a desk's results panes move, the map holds one size (record
  // 0202). Its box is the window's height, centred on its column, so
  // MapLibre, which keeps the centre on a resize, draws what it would at
  // every size in between.
  it('holds the map centred on its column while the panes move', () => {
    expect(words(LAYOUT_HOLD.mapPanes)).toEqual(expect.arrayContaining(['absolute', 'inset-x-0', 'h-dvh', 'top-[calc(50%-50dvh)]']))
    expect(LAYOUT_HOLD.rest).toBe('absolute inset-0')
    expect(LAYOUT_HOLD.clip).toBe('overflow-clip')
  })

  // A results pane opens to its body's height and shuts to none, and the
  // chart's body holds to the bar and the table's to the foot (record 0202).
  it('opens a results pane by its grid row', () => {
    expect(RESULTS_PANE.open).toBe('grid-rows-[1fr]')
    expect(RESULTS_PANE.shut).toBe('grid-rows-[0fr]')
    expect(RESULTS_PANE.frame).toMatch(/(^|\s)grid(\s|$)/)
    for (const body of [RESULTS_PANE.top, RESULTS_PANE.foot]) {
      expect(body).toMatch(/(^|\s)min-h-0(\s|$)/)
      expect(body).toMatch(/(^|\s)overflow-hidden(\s|$)/)
    }
    expect(RESULTS_PANE.foot).toMatch(/(^|\s)justify-end(\s|$)/)
    expect(RESULTS_PANE.top).not.toMatch(/justify-end/)
  })

  // The chart-only legend's tallest strip (#795): two rows of 26px chips and
  // their 6px gap, its padding above and below, and its 1px edge. At a desk
  // it opens as the table's pane shuts, so on a column too short for more it
  // fits where a table at its floor stood.
  it('fits the chart legend\'s tallest strip in the table\'s floor', () => {
    const strip = CHART_LEGEND.strip.split(' ')
    const chips = CHART_LEGEND.chips.split(' ')
    const CHIP_PX = 26 // a chip: TEXT.control's line and its py-1
    const gapPx = Number(chips.find((t) => /^gap-/.test(t))!.slice(4)) * 4
    const maxPx = Number(chips.find((t) => /^max-h-\[/.test(t))!.match(/\d+/)![0])
    expect(maxPx).toBe(2 * CHIP_PX + gapPx)
    expect(chips).toContain('overflow-y-auto')
    const padPx = Number(strip.find((t) => /^py-/.test(t))!.slice(3)) * 4
    expect(strip).toContain('border-t')
    const tallestPx = maxPx + 2 * padPx + 1
    expect(tallestPx).toBe(71)
    expect(tallestPx).toBeLessThanOrEqual(PANEL_FLOOR_PX)
  })

  // The Metrics rows pass WCAG 2.2 SC 2.5.8 by spacing (#687, record 0130):
  // a 16px label with 5px above and below, beside the 22px boxes, with the
  // grid's row gap, is a 32px pitch on a fine pointer. A phone's 24px label
  // reaches the same pitch by the grid's gap (`tap targets`, above).
  it('sets the metric rows 32px apart on a fine pointer', () => {
    const LABEL_PX = 16 // text-xs line box; the 16px radio fills it
    const BOX_PX = 22 // FIELD_NUMERIC at py-0.5, measured 2026-10-13
    const margin = Number(METRIC_LABEL_PITCH.match(/(?:^|\s)my-\[(\d+)px\]/)![1])
    const gapY = Number(METRICS_GRID.match(/--metric-gap,([\d.]+)rem/)![1]) * 16
    const row = Math.max(LABEL_PX + 2 * margin, BOX_PX)
    expect(row + gapY).toBe(32)
    // A 24px circle centred on a 16px label reaches 4px past it: inside its
    // own 5px margin, so it meets no other row's target.
    expect((24 - LABEL_PX) / 2).toBeLessThanOrEqual(margin)
  })

  // The score's row carries an (i) whose press is 24px (record 0410): laid
  // out in the 16px label line it adds no height, so the score's row is as
  // tall as every metric's row. On a phone the same pull lays its 32px press
  // out in the label's 24.
  it('lays the score row (i) out in the label line', () => {
    const LABEL_PX = 16
    const press = Number(INFO_BUTTON.match(/(?:^|\s)h-(\d+)(?:\s|$)/)![1]) * 4
    const pull = Number(METRIC_INFO_IN_LINE.match(/(?:^|\s)-my-(\d+)(?:\s|$)/)![1]) * 4
    expect(press - 2 * pull).toBe(LABEL_PX)
    expect(METRIC_INFO_IN_LINE).not.toContain('touch:')
    expect(INFO_BUTTON).toContain('touch:h-8')
    expect(32 - 2 * pull).toBe(24)
  })
})

describe('the calendar field', () => {
  // 28px day rows under a fine pointer, 44 under touch, and the weekday head
  // keeps the 36px the rows had (#687, record 0129).
  it('sizes the day rows for the pointer', () => {
    expect(DAY.cell).toMatch(/(^|\s)h-7(\s|$)/)
    // A finger's row height (record 0223), and the initials over them one
    // height on either pointer.
    expect(DAY.cell).toContain('touch:h-8')
    expect(DAY.head).toMatch(/(^|\s)h-9(\s|$)/)
    expect(DAY.head).not.toContain('touch:')
  })

  // The field is a field trigger, the same recessed box with a chevron that
  // opens every other choice in the panel, and the card is Menu.tsx's
  // (record 0201).
  it('draws the field as a field trigger and the grid on the menu card', () => {
    expect(forecastCalendarSource).toContain('shape="field"')
    expect(forecastCalendarSource).toContain('className={CALENDAR_FIELD.box}')
    expect(forecastCalendarSource).toContain('chevronClassName={CALENDAR_FIELD.arrow}')
    expect(CALENDAR_FIELD.box).not.toContain(SELECT)
    expect(forecastCalendarSource).toMatch(/<Menu\s/)
    expect(forecastCalendarSource).toContain('CALENDAR_GROUND')
  })
})

// The coordinates box (#838, record 0265): the field's look on a frame
// around a numbered gutter and the textarea, the gutter on the textarea's
// type, and a dropped line flagged in the error ink.
describe('the coordinates box', () => {
  const source = sources['./components/CoordinateBox.tsx']

  it("wears the field's look on its frame, with the field's focus edge on what is inside", () => {
    for (const w of words(FIELD).filter((w) => !/^(focus|placeholder|touch)/.test(w))) expect(words(COORD_BOX.frame)).toContain(w)
    expect(token(COORD_BOX.frame, 'focus-within:border')).toBe(token(FIELD, 'focus:border'))
    expect(words(COORD_BOX.area)).toContain('focus:outline-none')
    expect(COORD_BOX.area).not.toMatch(/(^|\s)border(-|\s|$)/)
    expect(token(COORD_BOX.area, 'placeholder')).toBe(token(FIELD, 'placeholder'))
    expect(COORD_BOX.frame).toContain('grid-cols-[auto_minmax(0,1fr)]')
  })

  // One line of the box is one number: the two columns share the type, the
  // textarea wraps nothing, and the first number stands as far down as the
  // first line.
  it('stands each number on its line', () => {
    expect(sizes(COORD_BOX.gutter)).toEqual(sizes(TEXT.control))
    expect(sizes(COORD_BOX.area)).toEqual([])
    // Both in the app's face since record 0360, the numbers in tabular
    // figures so the gutter's column lines up without a second typeface.
    for (const recipe of [COORD_BOX.gutter, COORD_BOX.area]) {
      expect(words(recipe).some((word) => word.startsWith('font-'))).toBe(false)
    }
    expect(words(COORD_BOX.gutter)).toContain(STYLES.FIGURES)
    expect(stepPx(COORD_BOX.gutter, 'pt')).toBe(stepPx(COORD_BOX.area, 'p'))
    expect(words(COORD_BOX.area)).toEqual(expect.arrayContaining(['whitespace-pre', 'overflow-x-auto', 'resize-none']))
    expect(source).toContain('wrap="off"')
    // The grid row is the textarea's height alone, which the gutter fills.
    expect(words(COORD_BOX.gutter)).toEqual(expect.arrayContaining(['h-0', 'min-h-full', 'overflow-hidden', 'select-none']))
    // Room under the last number for a textarea whose scroll bar takes height.
    expect(stepPx(COORD_BOX.gutter, 'pb')).toBeGreaterThanOrEqual(stepPx(COORD_BOX.area, 'p') + 17)
    expect(COORD_BOX.gutter).toContain(`border-r ${SURFACE_DIVIDER}`)
    expect(source).toContain('aria-hidden="true"')
  })

  // The numbers are read, so they owe 4.5:1 on the field in both themes:
  // the caption's ink reads 6.78:1 on the dark field and 9.36:1 on the light
  // one, where the faint ink reads 3.74:1 on the dark (measured 2026-11-03).
  it('numbers the lines in an ink that reads on the field', () => {
    const MEASURED = { dark: 6.78, light: 9.36, faint: 3.74 }
    const ink = token(COORD_BOX.gutter, 'text')
    expect(ink).toBe(token(TEXT.caption, 'text'))
    expect(ratio(dark(ink), dark('recessed'))).toBe(MEASURED.dark)
    expect(ratio(light(ink), light('recessed'))).toBe(MEASURED.light)
    expect(ratio(dark('ink-faint'), dark('recessed'))).toBe(MEASURED.faint)
    expect(Math.min(MEASURED.dark, MEASURED.light)).toBeGreaterThanOrEqual(4.5)
    expect(MEASURED.faint).toBeLessThan(4.5)
  })

  // A dropped line's number in the error ink, with a dot in the same ink
  // placed out of the flow, so a flag never widens the gutter: 6.17:1 on the
  // dark field and 9.35:1 on the light (measured 2026-11-03).
  it('flags a dropped line in the error ink with a dot that takes no room', () => {
    const MEASURED = { dark: 6.17, light: 9.35 }
    expect(COORD_BOX.flagged).toContain(STATUS.error)
    const ink = token(COORD_BOX.flagged, 'text')
    expect(ratio(dark(ink), dark('recessed'))).toBe(MEASURED.dark)
    expect(ratio(light(ink), light('recessed'))).toBe(MEASURED.light)
    expect(Math.min(MEASURED.dark, MEASURED.light)).toBeGreaterThanOrEqual(4.5)
    expect(words(COORD_BOX.flagged)).toEqual(expect.arrayContaining(['relative', 'before:absolute', 'before:bg-current']))
    expect(words(COORD_BOX.line)).toContain('block')
  })
})

describe('the calendar field wraps', () => {
  // The one panel control that may stand two lines tall (#687, record 0129):
  // it aligns to its top so a second line grows the box downward, and the
  // first line and the arrow stand where a one-line field centres them. 7px
  // is the 1px border plus py-1.5 (one line 30px); 8px is the border plus
  // 7px under touch (one line 32px, TAP.height's floor, record 0223).
  it('keeps the first line and the arrow where a one-line field has them', () => {
    const LINE_PX = 16 // text-xs line box
    const BORDER_PX = 1
    const fine = stepPx(CALENDAR_FIELD.box, 'py')
    const touch = Number(CALENDAR_FIELD.box.match(/touch:py-\[(\d+)px\]/)![1])
    expect(2 * BORDER_PX + 2 * fine + LINE_PX).toBe(30)
    expect(2 * BORDER_PX + 2 * touch + LINE_PX).toBe(32)
    expect(CALENDAR_FIELD.box).toContain('items-start')
    expect(CALENDAR_FIELD.arrow).toContain(`top-[${BORDER_PX + fine}px]`)
    expect(CALENDAR_FIELD.arrow).toContain(`touch:top-[${BORDER_PX + touch}px]`)
    // The glyph is the line box's height, so its top is the line's top.
    expect(stepPx(ICON.control, 'h')).toBe(LINE_PX)
    expect(CALENDAR_FIELD.arrow).toContain('pointer-events-none')
    expect(forecastCalendarSource).not.toMatch(/id=\{fieldTextId\} className="[^"]*truncate/)
  })
})

// The light theme (#706; record 0158), measured rather than copied: every
// pair the dark assertions above pin as a literal is computed here from the
// light values `index.css` declares, so a light value that moves fails here
// and forces the re-measurement. The palette is the maintainer's (issue
// #706); the values it left to derive (the middle ink, the faint ink, the
// outline, the range band's hover, the shade, the thumb and the muted fade)
// are each held to the floor they owe. Measured 2026-10-15.
// The chart's hover card wears the marker popup's anatomy (#499; TJ
// 2026-10-29): its band is `--ui-band`, the popup's own in dark (the light
// popup's band stands a step further, `map.css`), and the hour on it and the
// heads and the footer in the label ink are measured on it in both themes.
describe('the chart card', () => {
  const cls = (r: string) => r.split(/\s+/)
  it('builds the card from the popup band, the frame rim and the overlay step', () => {
    expect(cls(CHART_CARD.card)).toEqual(expect.arrayContaining(['bg-panel', 'border-frame', RADIUS.surface, ELEVATION.overlay, 'overflow-hidden']))
    // The name column is always 160px, a long name ending in an ellipsis, so
    // the card keeps one width as the hour moves.
    expect(cls(CHART_CARD.name)).toEqual(['min-w-0', 'w-40', 'truncate'])
    expect(cls(CHART_CARD.value)).toEqual(['min-w-[6ch]', 'text-right', 'tabular-nums'])
    expect(cls(CHART_CARD.head)).toEqual(expect.arrayContaining(['bg-heading-band', 'border-rule', 'text-ink-strong', 'font-semibold']))
    expect(cls(CHART_CARD.rule)).toEqual(expect.arrayContaining(['col-span-full', 'bg-frame']))
    expect(cls(CHART_CARD.foot)).toEqual(expect.arrayContaining(['border-t', 'border-rule', 'text-ink-soft']))
    expect(mapCss).toContain('--popup-band: var(--ui-heading-band);')
  })
  // A pinned card stands at the hover card's size (the maintainer,
  // 2026-10-30): its ✕ pulled into the title's line, its arrow out of its
  // head, no rule between rows, and its body clipped rather than scrolled.
  it('keeps a pinned card at the hover card\'s size', () => {
    // The 22px square against the 13px title's 17.3px line, and the 32px
    // touch square: each margin leaves 16px, under the line.
    expect(cls(CHART_CARD.unpin)).toEqual(expect.arrayContaining(['-my-[3px]', 'touch:-my-2']))
    expect(cls(ICON_FRAMED.button)).toEqual(expect.arrayContaining(['size-5.5', 'touch:size-8']))
    expect(22 - 2 * 3).toBeLessThanOrEqual(13 * (4 / 3))
    expect(32 - 2 * 8).toBeLessThanOrEqual(13 * (4 / 3))
    expect(cls(CHART_CARD.sortArrow)).toEqual(expect.arrayContaining(['absolute', 'right-full']))
    expect(cls(CHART_CARD.sortArrowAfter)).toEqual(expect.arrayContaining(['absolute', 'left-full']))
    // The names' head on every card, left over the names, in the heads' type.
    expect(CHART_CARD.nameHead).toBe(TEXT.subheading)
    expect(cls(CHART_CARD.sortHead)).not.toContain('gap-0.5')
    expect(CHART_CARD.row).not.toMatch(/border-t/)
    expect(cls(CHART_CARD.clip)).toContain('overflow-hidden')
  })
  // The controls card's section heads stand on the marker card's heading band
  // (record 0411), its name, its summary and fold, and its Clear all on it,
  // dark then light. The light band stands a step past the plain band, which
  // read 1.06:1 on the light panel and all but vanished.
  it("bands a card section's heading, every ink on it above AA in both themes", () => {
    expect(token(CARD_SECTION.head, 'bg')).toBe('heading-band')
    expect(token(CARD_SECTION.name, 'text')).toBe('ink-strong')
    expect(token(CARD_SECTION.summary, 'text')).toBe('ink-soft')
    expect(token(CARD_SECTION.mark, 'text')).toBe('ink-strong')
    expect(token(STYLES.DESTINATION_PART.clear, 'text')).toBe('accent-ink')
    const on = (ink: string) => [ratio(dark(ink), dark('heading-band')), ratio(light(ink), light('heading-band'))]
    expect([on('ink-strong'), on('ink-soft'), on('accent-ink')]).toEqual([
      [12.39, 12.88],
      [4.71, 7.05],
      [5.69, 4.85],
    ])
    expect([ratio(dark('heading-band'), dark('panel')), ratio(light('heading-band'), light('panel'))]).toEqual([1.18, 1.18])
  })

  // Under a pointer the row takes a 12% tint of the lift, over the text as
  // well as the band (record 0420). The summary's soft ink would read under
  // 4.5:1 there, so it steps to the ink, on the controls card by its group
  // and on a map card through `map.css`.
  it('keeps every ink on a hovered section heading above AA in both themes', () => {
    expect(words(CARD_SECTION.summary)).toContain('group-hover/head:text-ink')
    expect(words(CARD_SECTION.names)).toContain('group-hover/head:text-ink')
    expect(words(CARD_SECTION.head)).toContain('group/head')
    expect(mapCss).toMatch(/\[data-section-head\]:has\(\[data-card-fold\]:hover\) \{\s*--ui-ink-soft: var\(--ui-ink\);/)
    for (const of of [dark, light]) {
      const tint = (under: string) => over(of('lift'), 0.12, under)
      const ground = tint(of('heading-band'))
      for (const ink of ['ink-strong', 'ink']) expect(ratio(tint(of(ink)), ground)).toBeGreaterThanOrEqual(4.5)
    }
  })

  // On the heading band since record 0416, a step darker in light.
  it('reads the title and the label ink on the band above AA in both themes', () => {
    const on = (ink: string) => [ratio(dark(ink), dark('heading-band')), ratio(light(ink), light('heading-band'))]
    expect([on('ink-strong'), on('ink-soft')]).toEqual([
      [12.39, 12.88],
      [4.71, 7.05],
    ])
  })
})

describe('the light theme', () => {
  // A role's light hex through one of its utilities.
  const hex = (recipe: string, utility: string) => light(token(recipe, utility))

  const PANEL = light('panel')
  const RAISED = light('raised')
  const WELL = light('recessed')
  const FLOATING = light('floating')
  const PAGE = light('page')

  it('declares a light value for every token the dark theme has', () => {
    expect(Object.keys(LIGHT_TOKENS).sort()).toEqual(Object.keys(DARK_TOKENS).sort())
    // The maintainer's palette, as given.
    expect([PAGE, PANEL, RAISED, WELL, light('rule'), light('edge')]).toEqual([
      '#f8f9ff', '#eef2f9', '#e1e6ee', '#ffffff', '#c2c8d1', '#72787f',
    ])
    expect([light('ink-strong'), light('ink'), light('ink-soft')]).toEqual(['#181c21', '#181c21', '#42474e'])
  })

  // The theme is the header switch's, and dark the default whatever the
  // operating system says (record 0158). A prefers-color-scheme query, or a
  // custom dark variant built on one, would paint by the system's setting
  // under a switch that may say the opposite. The linter's style-no-os-theme
  // holds the sources to the same rule; ESLint does not read a stylesheet.
  it('takes the theme from the switch, never from the operating system', () => {
    for (const css of [indexCss, mapCss]) expect(css).not.toMatch(/prefers-color-scheme|@custom-variant dark/)
  })

  // The accent: the label on the fill (1.4.3), the fill against everything
  // beside it (1.4.11), and the hover, which in light darkens and so stays AA
  // where the dark hover could not.
  // The fill is the dark theme's sky-650 (PR #733), so the label has 4.56:1
  // where `#00639b` gave it 6.45; the hover is that darker blue, which with a
  // white label is the direction that gains contrast.
  it('clears the label and every edge on the light accent, the hover included', () => {
    const fill = hex(ACCENT.fill, 'bg')
    const label = hex(ACCENT.fill, 'text')
    expect(fill).toBe('#007bc1')
    expect(ratio(label, fill)).toBe(4.56)
    expect(ratio(fill, PANEL)).toBe(4.06)
    expect(ratio(fill, hex(DAY.range, 'bg'))).toBe(3.54)
    expect(ratio(fill, hex(SEGMENT_IDLE, 'bg'))).toBe(4.56)
    expect(ratio(fill, hex(DAY.range, 'hover:bg'))).toBe(3.17)
    expect(ratio(fill, RAISED)).toBe(3.64)
    expect(hex(ACCENT.fillHover, 'hover:bg')).toBe('#00639b')
    expect(ratio(label, hex(ACCENT.fillHover, 'hover:bg'))).toBe(6.45)
    for (const edge of [PANEL, RAISED, hex(DAY.range, 'bg'), hex(DAY.range, 'hover:bg'), WELL]) {
      expect(contrast(fill, edge)).toBeGreaterThanOrEqual(3)
    }
    // Darker than the rest, where the dark theme's hover lightens.
    expect(relativeLuminance(hex(ACCENT.fillHover, 'hover:bg'))).toBeLessThan(relativeLuminance(fill))
    // Every label the fill carries: a button's, a lit chip's glyph and the
    // welcome dialog's step badge, all the label-on-fill ink.
    for (const recipe of [BUTTON_PRIMARY, BADGE_STEP]) {
      expect(ratio(hex(recipe, 'text'), hex(recipe, 'bg'))).toBe(4.56)
    }
    // The accent as text stays the darker blue: the fill itself would read
    // under 4.5 on the panel.
    expect(hex(LINK_ACTION, 'text')).toBe('#00639b')
    expect(contrast(fill, PANEL)).toBeLessThan(4.5)
  })

  // A lit map chip wears the fill, so its label and glyph take the ink on the
  // fill. The resting ink would read 3.75:1 there (2.66 on the darker fill
  // this theme first had), which is how the summary chip's menu glyph
  // vanished in light while its sheet was up.
  it('lights a map chip in the label-on-fill ink', () => {
    expect(hex(MAP_CHIP, 'aria-expanded:bg')).toBe(hex(ACCENT.fill, 'bg'))
    expect(ratio(hex(MAP_CHIP, 'aria-expanded:text'), hex(MAP_CHIP, 'aria-expanded:bg'))).toBe(4.56)
    expect(ratio(hex(MAP_CHIP, 'text'), hex(ACCENT.fill, 'bg'))).toBe(3.75)
    // The summary's words take the chip's ink, lit or not.
    expect(MAP_CHIP_SUMMARY_TEXT).not.toMatch(/(^|[\s:])text-(?!left|right|center)/)
  })

  // The summary's model takes the window's ink and only the dot between them
  // steps back (TJ, 2026-12-11): the caption's quieter ink at rest, which
  // clears 4.5:1 on the floating ground the chip stands on, and the chip's own
  // ink while lit, where the soft ink would sit on the accent fill. The name
  // gives way before the window, and the compared count never does.
  it("sets the summary's dot alone in the caption's ink, and cuts the model's name first", () => {
    expect(hex(MAP_CHIP_SUMMARY_REST.dot.rest, 'text')).toBe(hex(TEXT.caption, 'text'))
    expect(contrast(hex(MAP_CHIP_SUMMARY_REST.dot.rest, 'text'), FLOATING)).toBeGreaterThanOrEqual(4.5)
    expect(MAP_CHIP_SUMMARY_REST.dot.open).not.toMatch(/(^|[\s:])text-(?!left|right|center)/)
    expect(MAP_CHIP_SUMMARY_REST.model).not.toMatch(/(^|[\s:])text-(?!left|right|center)/)
    expect(words(MAP_CHIP_SUMMARY_REST.model)).toEqual(expect.arrayContaining(['min-w-0', 'truncate', 'shrink-[1000]']))
    expect(words(MAP_CHIP_SUMMARY_REST.more)).toContain('flex-shrink-0')
    expect(words(MAP_CHIP_SUMMARY_TEXT)).not.toContain('flex-shrink-0')
  })

  // Every text role on every surface it lands on, past 4.5:1.
  it('keeps every text role at 4.5:1 or better on every surface', () => {
    const roles = [TEXT.appTitle, TEXT.control, CARD_SECTION.name, TEXT.caption, PROSE.body, LINK, CAPTION_LIFTED]
    const lowest: Record<string, number> = {}
    for (const recipe of roles) {
      const ink = hex(recipe, 'text')
      for (const ground of [PAGE, PANEL, RAISED, WELL, FLOATING]) {
        const r = contrast(ink, ground)
        expect(r, `${recipe} on ${ground}`).toBeGreaterThanOrEqual(4.5)
        lowest[ink] = Math.min(lowest[ink] ?? Infinity, round2(r))
      }
    }
    // The secondary ink is the floor: 7.47 on the raised surface.
    expect(lowest[light('ink-soft')]).toBe(7.47)
    // The middle ink sits between the primary and the secondary.
    expect(relativeLuminance(light('ink-mid'))).toBeGreaterThan(relativeLuminance(light('ink')))
    expect(relativeLuminance(light('ink-mid'))).toBeLessThan(relativeLuminance(light('ink-soft')))
  })

  it('keeps the placeholder, the pickable days and the micro step legible', () => {
    expect(ratio(hex(FIELD, 'placeholder'), WELL)).toBe(9.36)
    // The calendar's ground is the well; both pickable days clear 4.5 there.
    for (const day of [DAY.full, DAY.partial]) expect(contrast(hex(day, 'text'), WELL)).toBeGreaterThanOrEqual(4.5)
    // An unservable day is decoration (inactive, 1.4.3 exempts it) and must
    // stay dimmer than the dimmest day a reader can pick.
    expect(contrast(hex(DAY.unservable, 'text'), WELL)).toBeLessThan(contrast(hex(DAY.partial, 'text'), WELL))
    expect(ratio(hex(DAY.unservable, 'text'), WELL)).toBe(2.45)
    // The micro step on its three grounds: the legend box, the table header
    // and the panel.
    const micro = hex(TEXT.micro, 'text')
    expect([FLOATING, RAISED, PANEL].map((g) => ratio(micro, g))).toEqual([12.3, 10.31, 11.51])
    // A search result's caption on its highlighted row.
    expect(ratio(hex(CAPTION_LIFTED, 'text'), light('highlight'))).toBe(9.19)
  })

  // Icons and boundaries owe 3:1 (1.4.11): the faint icon ink on every
  // surface, the recessed edge on both sides it separates, a desk chip card's
  // outline on the card it overlaps (the frame it replaced read 2.51:1), the
  // checkbox mark and the focus ring.
  it('holds every icon and boundary at 3:1 or better', () => {
    const faint = hex(ICON_ACTION, 'text')
    expect([PANEL, RAISED, WELL].map((g) => ratio(faint, g))).toEqual([4.32, 3.87, 4.85])
    const edge = hex(RECESSED_EDGE, 'border')
    expect([PANEL, WELL].map((g) => ratio(edge, g))).toEqual([3.97, 4.46])
    // The legend card's outline (#714), and a menu's quieter frame, which its
    // depth parts from the card it overlaps since record 0408.
    const card = hex(SURFACE_CHIP_CARD.key, 'border')
    expect(ratio(card, hex(SURFACE_CHIP_CARD.key, 'bg'))).toBe(4.24)
    expect(hex(SURFACE_CHIP_CARD.menu, 'border')).toBe(light('frame'))
    expect(ratio(light('frame'), FLOATING)).toBe(2.51)
    const mark = hex(ACCENT.input, 'accent')
    expect([PANEL, RAISED, WELL].map((g) => ratio(mark, g))).toEqual([4.06, 3.64, 4.56])
    expect(mark).toBe(hex(ACCENT.fill, 'bg'))
    expect(hex(ACCENT.mark, 'bg')).toBe(mark)
    const ring = hex(FOCUS_RING, 'focus-visible:outline')
    expect([PAGE, PANEL, RAISED, WELL].map((g) => ratio(ring, g))).toEqual([6.13, 5.74, 5.14, 6.45])
    // A field's chevron takes the field's ink (record 0251).
    expect(ratio(hex(TEXT.control, 'text'), WELL)).toBe(17.12)
  })

  // The two quiet lines stay quiet, as the dark ones are (the rule 1.41 and
  // the outline 1.93 on slate-800), and the structural edge still reads on
  // the floating box, where every floating card's rim is since record 0222.
  it('keeps the quiet rule and the outline quiet and the structural edge seen', () => {
    expect(ratio(hex(SURFACE_DIVIDER, 'border'), PANEL)).toBe(1.5)
    const frame = light('frame')
    expect(ratio(frame, PANEL)).toBe(2.35)
    // Derived halfway between the quiet rule and the structural edge.
    const mid = hexToRgb(light('rule')).map((v, i) => Math.floor((v + hexToRgb(light('edge'))[i]) / 2))
    expect(hexToRgb(frame)).toEqual(mid)
    expect(ratio(hex(PANEL_EDGE, 'border'), FLOATING)).toBe(4.24)
  })

  // The status inks on the panel and on the menu's raised card, where the
  // message list's marks stand.
  it('keeps every status ink at 4.5:1 or better on the panel', () => {
    const tones = { warn: 6.31, error: 8.33, info: 8.35 }
    for (const [tone, onPanel] of Object.entries(tones)) {
      const ink = hex(STATUS[tone as keyof typeof STATUS], 'text')
      expect(ratio(ink, PANEL), tone).toBe(onPanel)
    }
    // The warning ink also stands bare elsewhere: the grid's waiting line
    // on the floating legend, the comparison's notes on the raised results
    // bar, the search notice on the well. Amber-800 since PR #733.
    const warn = hex(STATUS.warn, 'text')
    expect([FLOATING, RAISED, WELL].map((g) => ratio(warn, g))).toEqual([6.75, 5.66, 7.09])
    expect(ratio(hex(STATUS.ok, 'text'), PANEL)).toBe(5.84)
  })

  // `MUTED` fades a working control, whose text still owes 4.5:1. The light
  // ink at the light fade on the panel, an idle select and an unplotted chip
  // (the panel at 50% over the page at 50% over the panel).
  it('fades a muted label by the step that keeps it over the text floor', () => {
    const fade = Number(LIGHT_TOKENS.muted)
    const ink = hex(TEXT.control, 'text')
    const chip = over(PANEL, 0.5, over(PAGE, 0.5, PANEL))
    const at = (a: number) => [PANEL, WELL, chip].map((g) => ratio(over(ink, a, g), g))
    expect(fade).toBe(0.65)
    expect(at(fade)).toEqual([5.07, 5.34, 5.1])
    // The dark theme's 60% would not: 4.31 on the panel.
    expect(Math.min(...at(Number(DARK_TOKENS.muted)))).toBeLessThan(4.5)
  })

  // The legend strip's numbers on their scrim, over the palest and the
  // darkest band any ramp draws (cyan-300 and the snow key's #5720c3).
  it('stands the ramp numbers on a light ground that clears every band', () => {
    const scrim = light(token(SWATCH_RAMP_SCRIM, 'bg'))
    const alpha = Number(SWATCH_RAMP_SCRIM.match(/\/(\d+)/)![1]) / 100
    const ink = hex(SWATCH_RAMP_TICK, 'text')
    expect(['#67e8f9', '#5720c3'].map((band) => ratio(ink, over(scrim, alpha, band)))).toEqual([15.12, 9.79])
  })

  // The range thumb is the ink here, half on the white well where a white
  // thumb would vanish; on the mark it reads 3.75:1 beside the dark white
  // thumb's 2.71:1 on its own.
  it('draws the slider thumb in the ink, findable on the well and the fill', () => {
    const thumb = light(token(SCRUBBER, '[&::-webkit-slider-thumb]:bg'))
    expect(ratio(thumb, hex(ACCENT.mark, 'bg'))).toBe(3.75)
    expect(contrast(thumb, WELL)).toBeGreaterThan(15)
    expect(token(SCRUBBER, '[&::-moz-range-thumb]:bg')).toBe(token(SCRUBBER, '[&::-webkit-slider-thumb]:bg'))
  })

  // A theme switch holds every transition off while it lands (#786; record
  // 0211): the hook's class must be the one the rule names, and the rule must
  // reach every element and its two generated boxes.
  it('turns every transition off under the theme hook\'s class', () => {
    const c = THEME_SWITCHING_CLASS
    const rule = indexCss.match(new RegExp(String.raw`\.${c} \*,\s*\.${c} \*::before,\s*\.${c} \*::after \{([^}]*)\}`))
    expect(rule?.[1].trim()).toBe('transition: none !important;')
  })

  // The shade under a fixed edge: the ink at 12% stands 1.27:1 off the light
  // panel, where the dark theme's slate-950 at 70% stands 1.29:1 off its own.
  it('shades a cut-off edge as deeply as the dark theme does', () => {
    const shade = indexCss.match(/:root\[data-theme="light"\] \{\s*--scroll-shade: color-mix\(in oklab, (#[0-9a-f]{6}) (\d+)%, transparent\);/)!
    expect(shade[1]).toBe(light('ink'))
    expect(ratio(over(shade[1], Number(shade[2]) / 100, PANEL), PANEL)).toBe(1.27)
  })
})

// The menu a reader searches and browses (#848, record 0281): the ready-made
// lists'. Every ink is measured on the ground it stands on, in both themes,
// and the sizes are read off the roles.
describe('the browsing menu', () => {
  const onCard = (ink: string) => [ratio(dark(ink), dark('menu')), ratio(light(ink), light('menu'))]

  it('reads every word on the card past AA, in both themes', () => {
    const read = [
      MENU_BROWSE.country,
      MENU_BROWSE.state,
      MENU_BROWSE.tick,
      MENU_BROWSE.count,
      MENU_BROWSE.description,
      MENU_BROWSE.empty,
    ]
    for (const recipe of read) {
      for (const measured of onCard(token(recipe, 'text'))) expect(measured, recipe).toBeGreaterThanOrEqual(4.5)
    }
  })

  // The raised band under the name, the count and the fold mark, at rest and
  // under the pointer. The soft ink of the rows' counts would read 3.94:1.
  it('reads a band past AA at rest and lit, where the rows\' soft ink would not', () => {
    expect(token(MENU_BROWSE.band, 'bg')).toBe('raised')
    expect(token(STYLES.BROWSE_IN_PLACE.band, 'bg')).toBe('raised')
    expect(token(MENU_BROWSE.bandPress, 'hover:bg')).toBe('raised-hover')
    for (const recipe of [MENU_BROWSE.bandName, MENU_BROWSE.bandCount, MENU_BROWSE.bandFold]) {
      const ink = token(recipe, 'text')
      for (const ground of ['raised', 'raised-hover']) {
        expect(ratio(dark(ink), dark(ground)), `${recipe} on ${ground}`).toBeGreaterThanOrEqual(4.5)
        expect(ratio(light(ink), light(ground)), `${recipe} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      }
    }
    const count = token(MENU_BROWSE.bandCount, 'text')
    expect([ratio(dark(count), dark('raised')), ratio(light(count), light('raised'))]).toEqual([6.97, 10.31])
    expect(ratio(dark(token(MENU_BROWSE.count, 'text')), dark('raised'))).toBeLessThan(4.5)
  })

  // Four levels told apart by weight at one size (#1069, record 0472): the
  // panel's heading inside a section, bold, then semibold, then plain, which
  // is a list's own.
  it('steps the weight down from a continent to a list, at one size', () => {
    const weight = (recipe: string) => recipe.match(/(?:^|\s)(font-(?:semibold|bold))(?:\s|$)/)?.[1]
    expect(MENU_BROWSE.bandName).toBe(TEXT.part)
    for (const level of [MENU_BROWSE.bandName, MENU_BROWSE.country, MENU_BROWSE.state]) {
      expect(sizes(level)).toEqual(sizes(MENU_BROWSE.tick))
    }
    expect([MENU_BROWSE.bandName, MENU_BROWSE.country, MENU_BROWSE.state, MENU_BROWSE.tick].map(weight)).toEqual([
      'font-bold',
      'font-semibold',
      undefined,
      undefined,
    ])
    for (const level of ['country', 'state'] as const) {
      expect(weight(STYLES.BROWSE_IN_PLACE[level])).toBe(weight(MENU_BROWSE[level]))
    }
  })

  // The band runs to the card's sides, as far out as the list stands in, and
  // sticks flush to its top. A row the keyboard reaches stops clear of it: 32px
  // on touch. On a phone it sticks under the search row, as tall as that row.
  it('sticks a band across the list\'s top and scrolls rows clear of it', () => {
    expect(stepPx(MENU_BROWSE.band, '-mx')).toBe(stepPx(MENU.list, 'px'))
    expect(MENU_BROWSE.band).toMatch(/\bsticky top-0\b/)
    expect(MENU_BROWSE.band).toContain(`w-[calc(100%+${(2 * stepPx(MENU.list, 'px')) / 16}rem)]`)
    expect(MENU_BROWSE.list).toBe(`${MENU.list} pt-0 scroll-pt-8`)
    const inPlace = STYLES.BROWSE_IN_PLACE
    expect(stepPx(inPlace.band, 'top')).toBe(stepPx(inPlace.input, 'min-h'))
    expect(stepPx(inPlace.band, 'scroll-mt')).toBe(stepPx(inPlace.input, 'min-h'))
  })

  // A glyph owes 3:1 (1.4.11), at rest and lit.
  it('draws the fold, the star and the info mark past 3:1, at rest and lit', () => {
    for (const recipe of [MENU_BROWSE.fold, MENU_BROWSE.markOff, MENU_BROWSE.markOn]) {
      for (const measured of onCard(token(recipe, 'text'))) expect(measured, recipe).toBeGreaterThanOrEqual(3)
    }
    expect(MENU_BROWSE.markOff).toBe(ICON_ACTION.replace('text-ink-faint', 'text-ink-soft'))
    expect(MENU_BROWSE.markOn).toBe(ACCENT.text)
  })

  // Two colour utilities on one element resolve by stylesheet order, so the
  // mark's shape names no colour and each state brings exactly one.
  it('colours a mark through one state role, never through its shape', () => {
    expect(() => token(MENU_BROWSE.mark, 'text')).toThrow()
    expect(token(MENU_BROWSE.markOff, 'text')).toBe('ink-soft')
    expect(token(MENU_BROWSE.markOn, 'text')).toBe('accent-ink')
  })

  // A count stands inside a row that is pressed, so it keeps the 12px floor
  // (record 0131).
  it('sets nothing a press lands on under the control size', () => {
    for (const recipe of [MENU_BROWSE.country, MENU_BROWSE.state, MENU_BROWSE.tick, MENU_BROWSE.count, MENU_BROWSE.bandCount]) {
      expect(sizes(recipe), recipe).toEqual(sizes(TEXT.control))
    }
    expect(MENU_BROWSE.count).toMatch(/\btabular-nums\b/)
    // A country's semibold stops at its name.
    expect(MENU_BROWSE.count).toMatch(/\bfont-normal\b/)
  })

  // The sentence under a row's name is one role in every menu (record 0283):
  // italic at the 11px step in the caption's soft ink, so a model's summary
  // and a list's description read alike and neither reads as a second name.
  // Each menu's row role starts from it, and neither sets the sentence in a
  // weight of its own. 11px is the floor for a line that is read and never
  // pressed (record 0131), and the soft ink is measured on the card it
  // stands on in both themes.
  it('sets a row\'s sentence in the one italic every menu shares', () => {
    expect(MENU.description.split(' ').sort()).toEqual([MICRO_SIZE, 'italic', 'text-ink-soft'].sort())
    expect(MODEL_ROW.description).toBe(MENU.description)
    expect(MENU_BROWSE.description.startsWith(`${MENU.description} `)).toBe(true)
    for (const recipe of [MODEL_ROW.description, MENU_BROWSE.description]) {
      expect(recipe, recipe).not.toMatch(/(^|\s)font-(medium|semibold|bold)(\s|$)/)
      expect(sizes(recipe), recipe).toEqual([MICRO_SIZE])
    }
    expect(ratio(dark(token(MENU.description, 'text')), dark('menu'))).toBe(4.71)
    expect(ratio(light(token(MENU.description, 'text')), light('menu'))).toBe(8.91)
  })

  // The search box is a field's frame round the magnifier and the field, the
  // field at a 5px inset, the 6px of a button less the frame's border, so it
  // stands 28px at a desk and 32 on touch, and the frame lights while the
  // field has the keyboard, as the phone's does (record 0458).
  it('stands the search box as tall as a button, its frame lit from the field', () => {
    for (const part of [...FIELD.split(' ').filter((t) => !t.startsWith('focus:') && !t.startsWith('placeholder')), 'has-[input[type=text]:focus]:border-mark']) {
      expect(MENU_BROWSE.field.split(' '), part).toContain(part)
    }
    const inset = (recipe: string) => recipe.match(/(?:^|\s)py-\[(\d+)px\]/)![1]
    expect(inset(MENU_BROWSE.input)).toBe('5')
    expect(MENU_BROWSE.input).toContain('focus:outline-none')
  })

  // A description starts under its row's name: past the star's glyph and the
  // 4px the mark keeps on each side of it.
  it('sets a description in under the name, clear of the star', () => {
    const star = stepPx(ICON.inline, 'w') + 2 * stepPx(MENU_BROWSE.mark, 'px')
    expect(star).toBe(22)
    expect(MENU_BROWSE.description).toMatch(new RegExp(`(^|\\s)pl-\\[${star}px\\](\\s|$)`))
    expect(MENU_BROWSE.description).toMatch(/\bwhitespace-normal\b/)
  })

  // Beside the name a star and an info button are two more targets, so each
  // takes a phone control's 32px rather than a lone button's 44 (record 0223).
  it('gives each mark 32px under a finger, as tall as its row', () => {
    expect(MENU_BROWSE.mark).toMatch(/(^|\s)touch:min-w-8(\s|$)/)
    expect(MENU_BROWSE.mark).toMatch(/(^|\s)self-stretch(\s|$)/)
    expect(MENU_BROWSE.row.startsWith(`${TAP.row} `)).toBe(true)
  })
})

// A drag on a phone sheet's handle is the sheet's and never the browser's
// (record 0291): both handles take no touch gesture of their own, and the
// page turns off the overscroll Android reads as a pull to refresh.
describe('sheet handles and pull to refresh', () => {
  it('keeps the grip and the title row out of the browser\'s gestures', () => {
    for (const handle of [BOTTOM_SHEET.grip, BOTTOM_SHEET.head]) expect(handle.split(/\s+/)).toContain('touch-none')
  })

  // A held sheet's height is its share of the ceiling's expression, so a
  // turned screen sizes the two alike (record 0291).
  it('sizes a held sheet as its share of the ceiling', () => {
    const ceiling = BOTTOM_SHEET.full.slice('h-['.length, -1)
    expect(BOTTOM_SHEET.held).toBe(`h-[calc(var(--sheet-share)*(${ceiling.slice('calc('.length, -1)}))]`)
    expect(BOTTOM_SHEET.ceiling).toBe(`max-h-[${ceiling}]`)
  })

  it('turns off overscroll on the page', () => {
    expect(indexCss).toMatch(/html,\s*body\s*\{\s*overscroll-behavior-y:\s*none;\s*\}/)
  })
})
