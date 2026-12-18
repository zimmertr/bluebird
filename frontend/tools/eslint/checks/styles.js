// See plugin.js for the shape of a check.
import { calls, named, text } from '../plugin.js'

// The text-bearing sources, where a class list can be written: the same set
// eslint.config.js hands the class bans. The map's modules count, because a
// folder of their own must not be a way out of the rules MapView.tsx kept.
const SOURCES = ['src/App.tsx', 'src/components/*.tsx', 'src/map/**/*.{ts,tsx}']
// A component's test renders the rules rather than breaking them.
const TESTS = ['src/**/*.test.ts', 'src/**/*.test.tsx']

// Every source the app ships, test files aside: the reach of the value bans
// below, which is wider than SOURCES because a hex colour in a hook or a util
// reaches the screen as surely as one in a component (#365).
const SHIPPED = ['src/**/*.ts', 'src/**/*.tsx']

// The modules that OWN a colour, each for a stated reason: the metric scales
// and the chart palette, the design system itself, the map's own paint and the
// basemap's terrain-matched labels, each overlay's pure module (which feeds
// the map layer and the legend swatch from one constant), the two keys to a
// third party's ramp (NOAA's snow bands, IEM's reflectivity), and the SVG
// sources, whose fills are the glyph. Everything else composes them.
const COLOR_OWNERS = [
  'src/styles.ts',
  'src/utils/colors.ts',
  'src/utils/chart/chartColors.ts',
  // Composes a pair the two owners above measured into the one string that
  // carries both themes (#786); it names no colour of its own.
  'src/utils/themeColor.ts',
  'src/utils/resultFeatures.ts',
  // Not the popup chrome: every colour a card wears is a `--popup-*` value
  // that names an app token in map.css (#786, record 0215), and a literal
  // there would be a second palette beside the app's.
  'src/map/mapStyles.ts',
  'src/map/basemap.ts',
  // The relief's shadow and light and the contours' ink, matched to the
  // basemap's ground the way basemap.ts's colours are (#799).
  'src/map/terrain.ts',
  'src/utils/wildfires.ts',
  'src/utils/smoke.ts',
  'src/utils/avalanche.ts',
  'src/utils/closures.ts',
  'src/utils/snowDepth.ts',
  'src/utils/radar.ts',
  'src/utils/fireActivity.ts',
  // The slope angle bands, CalTopo's, which the raster paints and the legend
  // keys (#799).
  'src/utils/slopeAngle.ts',
  // The cloud deck's two tones, which the raster paints and the legend keys.
  'src/utils/cloudSea.ts',
  'src/iconPaths.ts',
  'src/logo.ts',
]

// A colour value: a hex triplet or sextet where CSS or a paint spec would put
// one, or a CSS colour function (`rgb()`, `hsl()`, `oklch()` and the rest,
// which since #706 are as fixed to one theme as a hex is). Three-digit hex is
// matched only after a `:`, `(` or `,`, because `#123` is also how a string
// names an issue.
const COLOR_VALUE = String.raw`#[0-9a-fA-F]{6}(?![0-9a-zA-Z])|[:(,]\s*#[0-9a-fA-F]{3}(?![0-9a-zA-Z])|^#[0-9a-fA-F]{3}$|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|light-dark)\(`

// How many interpolations into one template the helpers below look through.
// No class template in the app comes near it.
const SLOTS = 8
const upTo = (from, to) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)

// Expression k of a template is `${ROLE}` or `${ROLE.key}`.
const exprIs = (k, ref) => {
  const [object, property] = ref.split('.')
  return property
    ? `[expressions.${k}.object.name="${object}"][expressions.${k}.property.name="${property}"]`
    : `[expressions.${k}.name="${object}"]`
}

// `${ROLE}` anywhere in a template, one match per interpolation.
const interp = (ref) => {
  const [object, property] = ref.split('.')
  return property
    ? `TemplateLiteral > MemberExpression[object.name="${object}"][property.name="${property}"]`
    : `TemplateLiteral > Identifier[name="${object}"]`
}

// Whatever rides along after `${ROLE}` in its template: every later chunk of
// the template, and (with `literals`) every string inside a later
// interpolation. A class spelled there shares a class list with the role.
const ride = (ref, pattern, { literals = true } = {}) =>
  upTo(0, SLOTS)
    .flatMap((k) =>
      upTo(k + 1, SLOTS + 1).flatMap((j) => {
        const tl = `TemplateLiteral${exprIs(k, ref)}`
        const out = [`${tl} > TemplateElement:nth-child(${j + 1})[value.raw=/${pattern}/]`]
        if (literals && j < SLOTS) {
          out.push(
            `${tl} > :not(TemplateElement):nth-child(${j + 1}):matches(Literal[value=/${pattern}/], :has(Literal[value=/${pattern}/]))`,
          )
        }
        return out
      }),
    )
    .join(', ')

// The chunk right after `${ROLE}`, or right before it.
const follows = (ref, pattern) =>
  upTo(0, SLOTS)
    .map((k) => `TemplateLiteral${exprIs(k, ref)} > TemplateElement:nth-child(${k + 2})[value.raw=/${pattern}/]`)
    .join(', ')
const precedes = (ref, pattern) =>
  upTo(0, SLOTS)
    .map((k) => `TemplateLiteral${exprIs(k, ref)} > TemplateElement:nth-child(${k + 1})[value.raw=/${pattern}/]`)
    .join(', ')

// `${A}<sep>${B}`: two interpolations side by side, one match per pair.
const pair = (a, b, sep) =>
  upTo(0, SLOTS - 1)
    .map(
      (k) =>
        `TemplateLiteral${exprIs(k, a)}${exprIs(k + 1, b)} > TemplateElement:nth-child(${k + 2})[value.raw=/${sep}/]`,
    )
    .join(', ')

// An element, or its opening tag, whose className is the bare role `{ROLE}`.
const classIs = (prefix, ref) =>
  upTo(0, 6)
    .map(
      (k) =>
        `[${prefix}attributes.${k}.name.name="className"][${prefix}attributes.${k}.value.expression.name="${ref}"]`,
    )
    .join(', ')
const elementWith = (ref) => `JSXElement:matches(${classIs('openingElement.', ref)})`
const classAttr = (ref) =>
  `JSXAttribute[name.name="className"] > JSXExpressionContainer > Identifier[name="${ref}"]`

// text() scoped under a node: each of its three node kinds, inside `scope`.
const within = (scope, pattern) =>
  text(pattern)
    .split(', ')
    .map((s) => `${scope} ${s}`)
    .join(', ')

// A node that comes after `anchor` in source order: inside a later sibling of
// the anchor, or of anything that contains it.
const after = (anchor, target) =>
  [`${anchor} ~ * ${target}`, `*:has(${anchor}) ~ * ${target}`, `*:has(${anchor}) ~ ${target}`].join(', ')

const PANEL = {
  frame: 'src/components/ControlPanel.tsx',
  destinations: 'src/components/DestinationsSection.tsx',
  forecast: 'src/components/ForecastSection.tsx',
  metrics: 'src/components/MetricsTable.tsx',
  footer: 'src/components/PanelFooter.tsx',
}
// The panel's messages (record 0377): the list the Analyze split's count
// opens, the split with the one live region inside it, and the phone's foot,
// which held the split until it joined the chip row (record 0448).
const MESSAGES = {
  list: 'src/components/MessageList.tsx',
  split: 'src/components/AnalyzeSplit.tsx',
  phoneFoot: 'src/components/PhoneFoot.tsx',
}

const role = (name) => `MemberExpression[object.name="${name}"]`

// A class string handed to a trigger, or to anything inside one.
const IN_TRIGGER =
  'JSXElement[openingElement.name.name=/^Menu(Button|Select)$/] JSXAttribute[name.name=/^(className|chevronClassName)$/]'
// A colour utility on a theme token or a palette hue, or a state variant.
const TRIGGER_LOOK = String.raw`(^|[\s:])(text|bg|border|outline|ring|fill|stroke|decoration)-(ink|accent|on-fill|edge|rule|frame|panel|raised|recessed|floating|warn|danger|mark|lift|range|white|black|slate|sky|red|amber|green)|(^|[\s:])(hover|focus|focus-visible|focus-within|active|aria-[\w-]+|disabled|enabled|not-[\w-]+|group-[\w-]+|peer-[\w-]+|in-[\w-]+|has-\[[^\]]*\]):`
const defaultExport = (name) => `ExportDefaultDeclaration[declaration.id.name="${name}"]`
// The body of the default export and everything after it.
const fromExport = (name, target) =>
  `${defaultExport(name)} ${target}, ${defaultExport(name)} ~ * ${target}`

const ICON_SIZE = String.raw`(^|\s)[hw]-(\d|\[)`
// The old popover card, which every menu wore before record 0201.
const POPOVER_BOX = pair('SURFACE_CARD', 'LAYER.popover', '^ $')

// A trigger in one of the three shapes (record 0201).
const MENU_BUTTON = (shape) =>
  `JSXOpeningElement[name.name="MenuButton"]:has(> JSXAttribute[name.name="shape"][value.value="${shape}"])`

const GRID = elementWith('METRICS_GRID')
const CLEAR = 'JSXOpeningElement:has(JSXAttribute[name.name="onClick"] > JSXExpressionContainer > Identifier[name="onClearFilters"])'
const MESSAGE_ROW = 'JSXOpeningElement[name.name="MessageRow"]'
const LIVE_REGION = 'JSXAttribute[name.name="role"][value.value="status"]'
const METRIC_BOX_USE = ':matches(TemplateLiteral, JSXExpressionContainer) > Identifier[name=/^METRIC_BOX(_WIDE)?$/]'

// `<span className={`${ROLE} truncate`}>{windowTitle}</span>`: the role last in
// a class list that is the tag's last attribute, and the title its first child.
const titleCaption = (ref) =>
  'JSXElement:matches([children.0.expression.name="windowTitle"], ' +
  '[children.0.type="JSXText"][children.0.value=/^\\s*$/][children.1.expression.name="windowTitle"]) > ' +
  `JSXOpeningElement:matches(${upTo(0, 6)
    .map((i) => `[attributes.${i}.name.name="className"]:not([attributes.${i + 1}])`)
    .join(', ')}) > ` +
  'JSXAttribute[name.name="className"] > JSXExpressionContainer > ' +
  `TemplateLiteral:matches(${upTo(0, SLOTS)
    .map((k) => `${exprIs(k, ref)}[quasis.${k + 1}.value.raw=" truncate"][quasis.${k + 1}.tail=true]`)
    .join(', ')})`

// The spinner's square. The pill and its list take the row's width.
const SEARCH_WIDTHS = ['4']

const PLAYER_ROW = 'VariableDeclarator[id.name="MAP_LAYERS"] ObjectExpression:has(> Property[key.name="label"][value.value="Forecast player"])'

export const STYLES = [
  {
    // Bans every call site is under. Each is a class the design system owns,
    // spelled beside the role that already answers it.
    name: 'style-call-site-classes',
    files: SOURCES,
    ignores: TESTS,
    ban: [
      {
        // Two width utilities resolve by stylesheet order rather than by class
        // order, so a width beside the role breaks the alignment it holds and
        // cannot even be relied on to win.
        selector: ride('SEGMENT', String.raw`(^|\s)w-\S`),
        message: 'Re-width no segment: SEGMENT carries the control width.',
      },
      {
        // The error boundary's fallback replaces the tree it guards, so it
        // cannot inherit the ground, and a fourth spelling is how the grounds
        // would part. A translucent scrim over the map is a different thing.
        selector: text(String.raw`bg-page(?![\x2f\w-])`),
        message: 'Stand a page on SURFACE_PAGE rather than spelling its ground.',
      },
      {
        // A call site says where a glyph sits and what colour it reaches for;
        // icons.tsx says how big it is.
        selector: `JSXOpeningElement[name.name=/^Icon/] Literal[value=/${ICON_SIZE}/], JSXOpeningElement[name.name=/^Icon/] TemplateElement[value.raw=/${ICON_SIZE}/]`,
        message: 'Hand no icon a size: the icon module sizes every glyph.',
      },
      {
        // The size lives in ACCENT.input, which CHOICE_INPUT composes. An input
        // that re-sizes itself after taking it is how the chart's radio came to
        // wear the tint at the browser's default size.
        selector: ride('ACCENT.input', String.raw`\bh-[\d.]+`, { literals: false }),
        message: 'Re-size no input after ACCENT.input.',
      },
      {
        // The ghost and the insert bar carry their own stacking order, which
        // is part of what they are. A layer beside them is half of a pair.
        selector: upTo(0, SLOTS - 1)
          .flatMap((k) =>
            ['object.name', 'name'].map(
              (key) =>
                `TemplateLiteral[expressions.${k}.object.name="DRAG"][expressions.${k}.property.name=/^(ghost|insert)$/][quasis.${k + 1}.value.raw=/^\\s*$/][expressions.${k + 1}.${key}=/^LAYER/]`,
            ),
          )
          .join(', '),
        message: 'Add no layer to DRAG.ghost or DRAG.insert: each carries its own.',
      },
    ],
  },
  {
    // One module draws every glyph, which is what stops the close cross
    // existing six times at three sizes and two stroke weights again.
    name: 'style-own-glyphs',
    files: SOURCES,
    // The Scoring page's diagrams draw the score's own numbers rather than a
    // glyph, so they are a drawing with a module of its own (record 0366).
    ignores: [...TESTS, 'src/components/icons.tsx', 'src/components/ScoreDiagrams.tsx'],
    ban: [
      {
        selector: `JSXOpeningElement[name.name="svg"], ${text('<svg')}`,
        message: 'Draw a glyph in components/icons.tsx, never at the call site.',
      },
    ],
  },
  {
    // The safe area is read once, in index.css, as four custom properties
    // the start-up script zeroes on Android, where Firefox reports a band
    // the page never runs under (PR 1048, task 11; record 0371). An env()
    // read anywhere else would put the band back on that phone.
    name: 'safe-area-one-home',
    files: SHIPPED,
    ignores: TESTS,
    probe: 'src/styles.ts',
    ban: [
      {
        selector: 'Literal[value=/safe-area-inset/], TemplateElement[value.raw=/safe-area-inset/]',
        message: 'Read the safe area through var(--safe-top), --safe-right, --safe-bottom or --safe-left.',
      },
    ],
  },
  {
    // An icon button is one of two roles, framed or dismiss (PR 1048, task 9;
    // record 0369), where the × alone had been drawn in eleven looks. A button
    // around a close, plus or chevron glyph names one of them in its class
    // list. The table row's ×, shown on hover only, is the named exception.
    name: 'icon-button-role',
    files: [...SOURCES, 'src/tour/*.tsx'],
    ignores: [...TESTS, 'src/components/ResultsTableRow.tsx'],
    ban: [
      {
        selector:
          // The opening tag rather than the element, so a glyph's own
          // `size={ICON_DISMISS.glyph}` cannot stand in for the role.
          'JSXElement[openingElement.name.name="button"]' +
          ':has(> JSXElement[openingElement.name.name=/^Icon(Close|Plus|Chevron)$/])' +
          ' > JSXOpeningElement:not(:has(Identifier[name=/^ICON_(FRAMED|DISMISS)$/]))',
        message: 'An icon button wears ICON_FRAMED or ICON_DISMISS from styles.ts.',
      },
    ],
  },
  {
    // The glyph ban above exempts this module, and is vacuous if it stops
    // being where the glyphs are.
    name: 'style-icon-module',
    files: ['src/components/icons.tsx'],
    require: [{ selector: 'JSXOpeningElement[name.name="svg"]', min: 11, message: 'icons.tsx draws the glyphs.' }],
  },
  {
    // Menu.tsx owns the fixed box, the card and the stacking order (record
    // 0201), so a fix reaches every menu. A menu that spells them again
    // drifts a step, which is how the app came to have five.
    name: 'style-own-menu',
    files: SOURCES,
    ignores: [...TESTS, 'src/components/Menu.tsx'],
    ban: [
      {
        selector: 'Property:matches([key.name="position"], [key.value="position"])[value.value="fixed"]',
        message: 'Position a menu through Menu.tsx.',
      },
      {
        selector: `${role('MENU')}[property.name="card"], ${POPOVER_BOX}`,
        message: 'Stand a menu in Menu.tsx rather than spelling its card.',
      },
    ],
  },
  {
    name: 'style-menu-shell',
    files: ['src/components/Menu.tsx'],
    require: [
      { selector: `${role('MENU')}[property.name="card"]`, count: 1, message: 'Menu.tsx stands the card on MENU.card.' },
      { selector: calls('createPortal'), count: 1, message: 'Menu.tsx portals the card to the body.' },
      { selector: role('MENU_TRIGGER'), count: 1, message: 'MenuButton wears MENU_TRIGGER.' },
      { selector: 'JSXOpeningElement[name.name="IconChevron"]', count: 1, message: 'MenuButton draws the one chevron.' },
    ],
  },
  {
    // The sentence under a row's name is MENU.description in every menu
    // (record 0283): the model list's summaries and the Search by list
    // menu's descriptions wear it through their own row roles, which
    // styles.test.ts holds to it. A menu file that reaches for the helper's
    // type itself is where the two would part again.
    name: 'style-menu-description',
    files: ['src/components/BrowseList.tsx', 'src/components/ModelPicker.tsx'],
    require: [
      {
        selector: `${role('MENU_BROWSE')}[property.name="description"], ${role('MODEL_ROW')}[property.name="description"]`,
        count: 1,
        message: "A menu sets a row's sentence in its row role's description, once.",
      },
    ],
    ban: [
      {
        selector: `${role('TEXT')}[property.name="helper"]`,
        message: "Set a menu row's sentence in the row role's description, never in TEXT.helper spelled again.",
      },
    ],
  },
  {
    // The reading tier is for surfaces wide enough to hold a paragraph: the
    // dialogs, the analysis overlay and the pages. A menu, a card or the
    // panel reads at TEXT's compact tier. The score's (i) card read at the
    // Scoring page's 14px, a size over every other map menu, because the one
    // component took PROSE wherever it stood (TJ, 2026-12-11); it now takes
    // its tier from `SCORE_RULE`, and nothing else may reach for PROSE.
    name: 'style-prose-reading-tier',
    files: ['src/App.tsx', 'src/components/*.tsx', 'src/hooks/*.ts', 'src/map/**/*.{ts,tsx}', 'src/utils/**/*.ts'],
    ignores: [
      ...TESTS,
      'src/components/AnalysisOverlay.tsx',
      'src/components/AvalancheNotice.tsx',
      'src/components/ContactBody.tsx',
      'src/components/DataSourceList.tsx',
      'src/components/ErrorBoundary.tsx',
      'src/components/PageShell.tsx',
      'src/components/PrivacyPage.tsx',
      'src/components/ScoreDiagrams.tsx',
      'src/components/ScoringPage.tsx',
      'src/components/TermsPage.tsx',
      'src/components/WelcomeModal.tsx',
    ],
    probe: 'src/components/ScoreInfo.tsx',
    ban: [
      {
        selector: role('PROSE'),
        message: 'Read PROSE only on a dialog, the overlay or a page; a menu, a card or the panel reads at TEXT.',
      },
    ],
  },
  {
    // The placement is wired from a hook, so the files a second caller could
    // hide in are wider than the components.
    name: 'style-one-placement',
    files: ['src/App.tsx', 'src/components/*.tsx', 'src/hooks/*.ts', 'src/map/**/*.{ts,tsx}', 'src/utils/**/*.ts'],
    ignores: [...TESTS, 'src/utils/listbox.ts', 'src/hooks/usePopover.ts'],
    ban: [
      {
        selector: `${calls('popoverBox')}, FunctionDeclaration[id.name="popoverBox"]`,
        message: 'Ask usePopover where a panel goes, never popoverBox itself.',
      },
    ],
  },
  {
    // Every desk menu is the one menu (#714, record 0201): it stands 4px under
    // its trigger wherever it opens, so no caller picks a placement, and a
    // list of options lives inside its card. The search box's results list is
    // the stated exception, so its file is the one left out. A native select
    // opens the platform's own list, which no stylesheet reaches, and its
    // field was a second trigger drawn to look like the first, so there is
    // none: a phone picks from the same MenuSelect, in a sheet (record 0252).
    name: 'style-one-menu',
    files: ['src/App.tsx', 'src/components/*.tsx', 'src/hooks/*.ts', 'src/map/**/*.{ts,tsx}'],
    ignores: [...TESTS, 'src/hooks/usePopover.ts', 'src/components/SearchBox.tsx'],
    probe: 'src/components/ColumnsPicker.tsx',
    ban: [
      {
        selector: 'CallExpression[callee.name="usePopover"] Property[key.name="placement"]',
        message: 'Pass usePopover no placement: every menu stands 4px under its trigger.',
      },
      {
        selector:
          'JSXAttribute[name.name="role"][value.value="listbox"]:not(JSXElement[openingElement.name.name="Menu"] JSXAttribute)',
        message: 'A list of options lives in the card Menu.tsx draws; only the search box keeps its own.',
      },
      {
        selector: 'JSXOpeningElement[name.name="select"]',
        message: 'Draw no native select: pick from MenuSelect, a card at a desk and a sheet on a phone.',
      },
    ],
  },
  {
    // The joined unfurl of record 0134 is gone, and with it the card it stood
    // on, the attribute that squared its trigger and the placements that put
    // a card anywhere but under its trigger (record 0201). A role brought back
    // under its old name would bring the second look back with it.
    name: 'style-no-unfurl',
    files: SHIPPED,
    ignores: TESTS,
    probe: 'src/styles.ts',
    ban: [
      {
        selector:
          'Identifier[name=/^(SURFACE_POPOVER|UNFURLED|UNFURL_ANCHOR|UNFURL_FLOOR_PX|unfurledBox)$/], ' +
          'JSXAttribute[name.name="data-unfurled"], Literal[value=/^(data-unfurled|unfurl|cover|hang)$/]',
        message: 'Bring back no unfurled or covering menu: every menu stands under its trigger on one card.',
      },
    ],
  },
  {
    // Every control that opens a menu or a sheet is a MenuButton in one of
    // the three shapes (record 0201), so it carries the chevron, the hover and
    // the lit state every trigger shares (record 0251). A plain button with
    // aria-expanded is a fourth trigger with a look of its own. The summary
    // chip that raises the Controls sheet is a MenuButton chip too. The one
    // exception is the count half of the Analyze split (record 0377): half of
    // one control under one outline rather than a shape of its own, wearing
    // the trigger's states inside the split's clip. A section's heading in a desk's controls card (record
    // 0305) is no trigger at all: it opens its own section in place, where a
    // trigger opens a card or a sheet over the page, and `aria-expanded` is
    // how a disclosure says which state it is in.
    name: 'style-menu-trigger',
    files: SOURCES,
    ignores: [...TESTS, 'src/components/Menu.tsx', 'src/components/BrowseList.tsx', MESSAGES.split, 'src/components/PanelSection.tsx'],
    probe: 'src/components/ResultsBar.tsx',
    ban: [
      {
        selector: 'JSXOpeningElement[name.name="button"]:has(> JSXAttribute[name.name="aria-expanded"])',
        message: 'Open a menu from MenuButton, never from a button of its own.',
      },
    ],
  },
  {
    // A trigger's look is its shape's and every state is TRIGGER_STATE's
    // (record 0251), so what a call site hands a MenuButton or a MenuSelect,
    // or puts inside one, is layout and width alone. A colour, a state
    // variant or a state role there is a trigger beginning to differ.
    name: 'style-trigger-no-look',
    files: SOURCES,
    ignores: TESTS,
    probe: 'src/components/ResultsBar.tsx',
    ban: [
      {
        selector: `${IN_TRIGGER} Literal[value=/${TRIGGER_LOOK}/]`,
        message: 'Give a trigger no colour or state at its call site: its shape and TRIGGER_STATE are its whole look.',
      },
      {
        selector: `${IN_TRIGGER} TemplateElement[value.raw=/${TRIGGER_LOOK}/]`,
        message: 'Spell no colour or state in a trigger template: its shape and TRIGGER_STATE are its whole look.',
      },
      {
        selector: `${IN_TRIGGER} Identifier[name=/^(DISABLED|MUTED|FOCUS_RING|FOCUS_RING_INSET|ACCENT|STATUS)$/]`,
        message: 'Hand a trigger no state role: TRIGGER_STATE already fades it, rings it and lights it.',
      },
    ],
  },
  {
    // The one hover is the accent ink (record 0251), spelled once as
    // ACCENT.hoverText. A hover that brightens or dims a label instead is a
    // second hover beside it.
    name: 'style-hover-accent-only',
    files: SHIPPED,
    ignores: TESTS,
    probe: 'src/styles.ts',
    ban: [
      {
        selector: text(String.raw`hover:text-(?!accent-ink\b)`),
        message: 'Light a label under the pointer in the accent ink alone (ACCENT.hoverText, record 0251).',
      },
    ],
  },
  {
    // The panel's menus and the chart's open from the field shape: the model
    // picker, the calendar, each metric's aggregate, the score's trip length
    // and the chart's metric. At least one each, since the Metrics table has
    // two (record 0365).
    name: 'style-menu-field',
    files: [
      'src/components/ModelPicker.tsx',
      'src/components/ForecastCalendar.tsx',
      'src/components/MetricsTable.tsx',
      'src/components/TimeSeriesChart.tsx',
    ],
    require: [
      {
        selector: `${MENU_BUTTON('field')}, JSXOpeningElement[name.name="MenuSelect"]`,
        min: 1,
        message: 'Open a panel menu from the field shape: one MenuButton shape="field" or MenuSelect.',
      },
    ],
  },
  {
    name: 'style-placement-caller',
    files: ['src/hooks/usePopover.ts'],
    require: [{ selector: calls('popoverBox'), message: 'usePopover asks popoverBox where a panel goes.' }],
  },
  {
    name: 'style-placement-module',
    files: ['src/utils/listbox.ts'],
    require: [
      {
        selector: 'ExportNamedDeclaration > FunctionDeclaration[id.name="popoverBox"]',
        message: 'listbox.ts exports popoverBox.',
      },
    ],
  },
  {
    // Every full page stands on the one ground.
    name: 'style-page-ground',
    files: ['src/App.tsx', 'src/components/PageShell.tsx', 'src/components/ErrorBoundary.tsx'],
    require: [{ selector: interp('SURFACE_PAGE'), message: 'Stand the page on SURFACE_PAGE.' }],
  },
  {
    // The map's chrome at both widths (#714, record 0174): the two rows, the
    // chips and the menus that stand under them. A width, height or offset
    // spelled beside a role moves one part without moving what is derived
    // from the role, and an inset spelled at a call site is how the old
    // column came to sit 4px right of the legends.
    name: 'style-map-chrome',
    files: [
      'src/App.tsx',
      'src/components/AnalysisOverlay.tsx',
      'src/components/LayersPopover.tsx',
      'src/components/MapRows.tsx',
      'src/components/MapLegend.tsx',
    ],
    ban: [
      {
        selector: ride('MAP_CHIP_MENU', String.raw`(^|\s)(w-|top-|left-|right-)`),
        message: 'Spell no width or offset beside MAP_CHIP_MENU.',
      },
      {
        // A range rather than a list, so a step nobody thought of still fails,
        // and guarded so a max-w is not read as a width.
        selector: text(String.raw`(?<![-\w])w-(?:4\d|5\d)\b`),
        message: 'Take the chip card widths from CHIP_CARD_W.',
      },
      {
        selector: within(`${MENU_BUTTON('chip')} > JSXAttribute[name.name="className"]`, String.raw`(^|\s)(h-|min-h-|px-|py-)`),
        message: 'Spell no height or padding on a chip: its shape carries both.',
      },
      { selector: text(String.raw`\btop-3\b`), message: 'Take the top inset from MAP_EDGE.top.' },
      { selector: text(String.raw`\bleft-(2|3)\b|\bleft-\[`), message: 'Take the left inset from MAP_EDGE.left.' },
    ],
  },
  {
    // Everything inside the wrapper, which MapStage draws, inherits the one
    // inset, and the legend card reads the wrapper's height (`100cqh`).
    name: 'style-map-wrapper',
    files: ['src/components/MapStage.tsx'],
    require: [
      { selector: role('MAP_EDGE') + '[property.name="publish"]', message: 'The map wrapper publishes MAP_EDGE.publish.' },
    ],
  },
  {
    // The Legend chip and the card under it (#714, record 0174): the chip is
    // the chip shape of the one trigger (record 0201), and the card wears the
    // menu role on the chip cards' one surface (TJ, 2026-10-18).
    name: 'style-map-legend-chip',
    files: ['src/components/MapLegend.tsx'],
    require: [
      { selector: MENU_BUTTON('chip'), count: 1, message: 'The Legend chip is a MenuButton in the chip shape.' },
      { selector: interp('MAP_CHIP_MENU'), count: 1, message: 'The legend card wears MAP_CHIP_MENU.' },
      { selector: role('CHIP_CARD_W') + '[property.name="key"]', count: 1, message: 'The legend card is CHIP_CARD_W.key wide.' },
      { selector: role('SURFACE_CHIP_CARD') + '[property.name="key"]', count: 1, message: 'The legend card stands on SURFACE_CHIP_CARD.key.' },
    ],
  },
  {
    // The two rows: the pill, then the chips. A stacking context orders only its own children, so the layer
    // is useless unless the stack itself wears it. The chips and whatever
    // stands under them (the draw bar) are one column that moves as one: the
    // one glide is the column's, so nothing in it can stand still while the
    // chips slide (TJ, 2026-12-16; record 0455).
    name: 'style-map-rows',
    files: ['src/components/MapRows.tsx'],
    require: [
      { selector: role('MAP_ROWS') + '[property.name="stack"]', message: 'The rows stand in MAP_ROWS.stack.' },
      { selector: role('LAYER') + '[property.name="mapControls"]', message: 'The rows wear LAYER.mapControls.' },
      {
        selector: `JSXOpeningElement:has(${role('MAP_ROWS')}[property.name="chipColumn"]):has(${named('GLIDE_ATTR')})`,
        count: 1,
        message: 'The chip column glides as one: GLIDE_ATTR stands on the element wearing MAP_ROWS.chipColumn.',
      },
      { selector: `JSXOpeningElement:has(${named('GLIDE_ATTR')})`, count: 1, message: 'Glide one element in the rows: the chip column.' },
      { selector: 'CallExpression[callee.name="useGlide"]', count: 1, message: 'The rows run one glide, the chip column\'s.' },
    ],
  },
  {
    // A phone's map buttons stand in their slots on its results sheet (record 0433).
    name: 'style-map-buttons',
    files: ['src/components/PhoneFoot.tsx'],
    require: [
      { selector: role('MAP_SLOT') + '[property.name="stack"]', message: 'The map buttons stand in MAP_SLOT.stack.' },
      { selector: role('MAP_SLOT') + '[property.name="slot"]', count: 3, message: 'The compass, 3D and the locate button each stand in a MAP_SLOT.slot.' },
    ],
  },
  {
    // The Layers chip and the menu under it, unjoined like the legend's
    // (record 0174), on the legend card's surface with the deeper shadow, as
    // wide as its widest row where the legend card is one fixed width. Its
    // wrapper stands over the Legend chip's, so the menu opens over the legend
    // card rather than under it.
    name: 'style-map-layers-chip',
    files: ['src/components/LayersPopover.tsx'],
    require: [
      { selector: MENU_BUTTON('chip'), count: 1, message: 'The Layers chip is a MenuButton in the chip shape.' },
      { selector: interp('MAP_CHIP_MENU'), count: 1, message: 'The Layers menu wears MAP_CHIP_MENU.' },
      { selector: role('CHIP_CARD_W') + '[property.name="menu"]', count: 1, message: 'The Layers menu is CHIP_CARD_W.menu wide.' },
      { selector: role('SURFACE_CHIP_CARD') + '[property.name="menu"]', count: 1, message: 'The Layers menu stands on SURFACE_CHIP_CARD.menu.' },
      { selector: text(String.raw`(^|\s)z-\[1\](\s|$)`), message: 'Stand the Layers menu over the legend card with z-[1].' },
    ],
  },
  {
    // The results bar's buttons are controls, so they read at the control
    // size; the micro step is for text that is present but never first. Since
    // #687 they are one group in the mode switch's look rather than links,
    // every word on the bar is shown by the one width rule (`BAR_LABEL`), and
    // the Open-Meteo credit lives on the map's attribution line, so the bar
    // holds no link at all. The window caption sits on the lifted fill, where
    // the caption tier fails AA.
    name: 'style-results-bar',
    files: ['src/components/ResultsBar.tsx'],
    ban: [
      { selector: interp('TEXT.micro'), message: 'Reach for no TEXT.micro in the results bar.' },
      { selector: titleCaption('TEXT.caption'), message: 'Set the window title in CAPTION_LIFTED, not TEXT.caption.' },
      { selector: 'JSXOpeningElement[name.name="a"]', message: 'Put no link in the results bar: its credit is on the map\'s attribution line.' },
      { selector: interp('LINK'), message: 'Draw a results bar button as ACTION_ITEM, not as a link.' },
    ],
    require: [
      {
        // Download CSV opens nothing, so it is the one button that is not a
        // menu's trigger and carries no chevron (record 0201). It may add
        // DISABLED, greyed until there is a row to download (record 0219).
        selector:
          'JSXAttribute[name.name="className"] > JSXExpressionContainer > Identifier[name="ACTION_ITEM"], ' +
          'JSXAttribute[name.name="className"] > JSXExpressionContainer > TemplateLiteral > Identifier[name="ACTION_ITEM"]',
        count: 1,
        message: 'Download CSV wears ACTION_ITEM.',
      },
      {
        selector: MENU_BUTTON('bar'),
        count: 3,
        message: 'The three menu buttons are MenuButtons in the bar shape.',
      },
      {
        selector: 'JSXAttribute[name.name="className"] > JSXExpressionContainer > Identifier[name="ACTION_GROUP"]',
        count: 1,
        message: 'The results bar buttons stand in one ACTION_GROUP.',
      },
      {
        selector: 'JSXAttribute[name.name="className"] > JSXExpressionContainer > Identifier[name="BAR_LABEL"]',
        count: 7,
        message: 'Every word on the bar, the switch\'s three and the buttons\' four, wears BAR_LABEL.',
      },
      { selector: titleCaption('CAPTION_LIFTED'), message: 'Set the window title in CAPTION_LIFTED.' },
    ],
  },
  {
    // 12px is the floor for anything pressed and 11px for text that is read
    // (#687), so a button or a link never wears the micro step. A credit link
    // inside a micro line takes the line's size and stays a footnote; one that
    // sizes ITSELF at the micro step is a control set below the floor, which
    // is what the Removed list's Restore buttons were.
    name: 'style-micro-not-pressed',
    files: SOURCES,
    ignores: TESTS,
    probe: 'src/components/RemovedPicker.tsx',
    ban: [
      {
        selector:
          'JSXOpeningElement[name.name=/^(button|a)$/] > JSXAttribute[name.name="className"] MemberExpression[object.name="TEXT"][property.name="micro"]',
        message: 'Set a button or a link at TEXT.control or CONTROL_SIZE, never TEXT.micro.',
      },
    ],
  },
  {
    // App.tsx and the map column keep the results bar's rule: nothing they
    // draw is text that is present but never first.
    name: 'style-app-micro',
    files: ['src/App.tsx', 'src/components/MapStage.tsx'],
    ban: [{ selector: interp('TEXT.micro'), message: 'Reach for no TEXT.micro in App.tsx or MapStage.tsx.' }],
  },
  {
    // The legend's scale key: one strip, drawn from the roles, edged from one
    // place, and not hidden now that it holds its numbers.
    name: 'style-legend-ramp',
    files: ['src/components/MapLegend.tsx'],
    ban: [
      { selector: 'Literal[value="#475569"]', message: 'Edge a swatch with SWATCH_EDGE, not a hex.' },
      {
        selector: `JSXOpeningElement:matches(${classIs('', 'SWATCH_RAMP')}):has(JSXAttribute[name.name="aria-hidden"])`,
        message: 'Leave the ramp visible to assistive technology: it holds the numbers.',
      },
    ],
    require: [
      { selector: classAttr('SWATCH_RAMP'), count: 1, message: 'One strip wears SWATCH_RAMP.' },
      { selector: classAttr('SWATCH_RAMP_TICK'), message: 'The strip numbers wear SWATCH_RAMP_TICK.' },
    ],
  },
  {
    // Every layer row is in the list every time, so switching one layer never
    // moves the rows under it. A row out of play greys and says nothing else.
    name: 'style-layer-rows',
    files: ['src/components/LayersPopover.tsx'],
    ban: [
      {
        selector: 'VariableDeclarator[id.name="MAP_LAYERS"] SpreadElement',
        message: 'Spread no row in and out of MAP_LAYERS.',
      },
      { selector: `${PLAYER_ROW} > Property[key.name="note"]`, message: 'Write the player row no note.' },
    ],
    require: [
      {
        selector: `${PLAYER_ROW} > Property[key.name="disabled"] > UnaryExpression[operator="!"] > Identifier[name="playerOffered"]`,
        message: 'Grey the Forecast player row with disabled: !playerOffered.',
      },
    ],
  },
  {
    // The search pill, its results and its message: the row's width and one
    // opaque surface.
    name: 'style-search-box',
    files: ['src/components/SearchBox.tsx'],
    ban: [
      {
        // The pill and its list are the row's width, so the one fixed width
        // left is the spinner's square.
        selector: text(`(?<![-\\w])w-(?!(?:${SEARCH_WIDTHS.join('|')})(?:\\s|$))\\d`),
        message: 'Pick no width in SearchBox beyond the spinner.',
      },
      { selector: ride('DROPDOWN', String.raw`\sbg-`), message: 'Spell no surface beside DROPDOWN.' },
    ],
    require: [
      { selector: interp('MAP_PILL_FIELD'), count: 1, message: 'The search field wears MAP_PILL_FIELD.' },
      ...SEARCH_WIDTHS.map((w) => ({
        selector: text(`(?<![-\\w])w-${w}(?:\\s|$)`),
        message: `SearchBox keeps its w-${w}.`,
      })),
      {
        selector:
          'VariableDeclarator[id.name="DROPDOWN"] > TemplateLiteral > MemberExpression[object.name="SURFACE_CHIP_CARD"][property.name="menu"]',
        message: 'DROPDOWN stands on SURFACE_CHIP_CARD.menu, the card every menu wears.',
      },
      { selector: interp('DROPDOWN'), count: 2, message: 'The list and the message both ride DROPDOWN.' },
      { selector: interp('SEARCH_TYPE.caption'), message: 'The result captions wear SEARCH_TYPE.caption.' },
      { selector: interp('SEARCH_TYPE.kind'), count: 1, message: "A result's kind wears SEARCH_TYPE.kind." },
      { selector: interp('STATUS.warn'), message: 'The search message takes STATUS.warn.' },
    ],
  },
  {
    // The chart's metric menu cannot follow the panel column down: its
    // labels carry units. The row it stands in wraps since #499 (TJ
    // 2026-10-29), because four pickers, their × and the + outgrow a narrow
    // desk; each picker still holds CHART_METRIC_W whatever its labels say.
    name: 'style-chart-metric',
    files: ['src/components/TimeSeriesChart.tsx'],
    ban: [
      { selector: named('CONTROL_W'), message: 'Size the chart metric menu by CHART_METRIC_W, not CONTROL_W.' },
    ],
    require: [
      { selector: named('CHART_METRIC_W'), message: 'TimeSeriesChart reads CHART_METRIC_W.' },
      {
        selector:
          'JSXOpeningElement[name.name="MenuSelect"]:has(JSXAttribute[name.name="className"] Identifier[name="CHART_METRIC_W"])',
        message: 'Build the desk\'s chart metric as MenuSelect at CHART_METRIC_W.',
      },
    ],
  },
  {
    // The bar wears the axis switch's role, or the role is a number nothing reads.
    name: 'style-axis-item',
    files: ['src/components/TimelineTransport.tsx'],
    require: [{ selector: named('TRANSPORT_AXIS_SWITCH'), message: 'TimelineTransport reads TRANSPORT_AXIS_SWITCH.' }],
  },
  {
    // The Metrics section: every control stands on the box columns' edges,
    // every numeric box comes off one shape, nothing is drawn inside the
    // table, and Clear filters is always drawn and disables instead.
    name: 'style-metrics-table',
    files: [PANEL.metrics],
    ban: [
      { selector: within(GRID, 'border-t|border-b'), message: 'Draw no rule inside the Metrics table.' },
      { selector: `${CLEAR} Identifier[name="CONTROL_W"]`, message: 'Size Clear filters by the box columns, not CONTROL_W.' },
      {
        // A button that appears and disappears moves everything under it.
        selector: 'JSXExpressionContainer > LogicalExpression[operator="&&"][left.name="filtersActive"]',
        message: 'Draw Clear filters always and disable it instead.',
      },
    ],
    balance: [
      {
        selectors: ['JSXAttribute[name.name="type"][value.value="number"]', METRIC_BOX_USE],
        message: 'Build every numeric box from METRIC_BOX or METRIC_BOX_WIDE.',
      },
    ],
    require: [
      { selector: 'JSXAttribute[name.name="type"][value.value="number"]', min: 2, message: 'The Metrics section draws its numeric boxes.' },
      {
        selector:
          'VariableDeclarator[id.name="METRIC_BOX"] > TemplateLiteral[expressions.0.name="METRIC_BOX_SHAPE"][expressions.1.name="METRIC_BOX_W"][quasis.0.value.raw=""][quasis.1.value.raw=" "][quasis.2.value.raw=""]',
        message: 'METRIC_BOX is METRIC_BOX_SHAPE at METRIC_BOX_W.',
      },
      {
        selector:
          'VariableDeclarator[id.name="METRIC_BOX_WIDE"] > TemplateLiteral[expressions.0.name="METRIC_BOX_SHAPE"][quasis.0.value.raw=""][quasis.1.value.raw=" w-full"][quasis.1.tail=true]',
        message: 'METRIC_BOX_WIDE is METRIC_BOX_SHAPE at full width.',
      },
      // Spanning the two box columns rather than spelling their sum.
      { selector: follows('METRIC_BOX_WIDE', '^ col-span-2'), message: 'Span the wide box over the two box columns.' },
      { selector: follows('SEGMENT_FILL', '^ col-span-2'), message: 'Span the fill segment over the two box columns.' },
      // Vacuous if the grid stops being where the section is.
      { selector: within(GRID, 'Rank by'), message: 'The Metrics grid holds Rank by.' },
      { selector: within(GRID, 'results'), message: 'The Metrics grid holds the results cap.' },
      {
        // One per heading cell: the spacer, and the two headings EDGES maps.
        selector: `${GRID} Identifier[name="METRIC_HEAD_GAP"]`,
        count: 2,
        message: 'Two heading cells in the grid wear METRIC_HEAD_GAP.',
      },
      {
        selector: precedes('METRIC_HEAD_GAP', 'col-span-2 $')
          .split(', ')
          .map((s) => `${GRID} ${s}`)
          .join(', '),
        message: 'The heading spacer spans two columns before METRIC_HEAD_GAP.',
      },
      {
        selector: `${CLEAR}:has(${text('col-span-2')}):has(${text('col-start-3')})`,
        message: 'Stand Clear filters under the bound boxes.',
      },
      {
        selector: `${CLEAR}:has(JSXAttribute[name.name="disabled"] > JSXExpressionContainer > UnaryExpression[operator="!"] > Identifier[name="filtersActive"]):has(TemplateLiteral > Identifier[name="DISABLED"])`,
        message: 'Disable Clear filters on !filtersActive and wear DISABLED.',
      },
    ],
  },
  {
    // Every message in the app fits one line at 360px, measured with the full
    // text column. A list indent and its marker take 16px of it.
    name: 'style-panel-messages',
    files: [...Object.values(PANEL), MESSAGES.list],
    ban: [
      {
        selector: `JSXOpeningElement[name.name="ul"], ${text('list-disc')}, ${text('<ul')}`,
        message: 'Give the messages the whole text column: no list.',
      },
    ],
  },
  {
    // Every message is in the one list the Analyze split's count opens
    // (record 0377): a row is built in MessageList's MessageRow alone,
    // rendered from one element, on the one menu, and the list announces
    // nothing itself, since the live region in the split is mounted for good
    // and the list only while it is open.
    name: 'style-message-list',
    files: [MESSAGES.list],
    ban: [
      {
        selector: fromExport('MessageList', role('STATUS')),
        message: 'Colour nothing by STATUS in the list body.',
      },
      { selector: LIVE_REGION, message: 'Announce nothing from the list: the one live region is MessageRegion.' },
    ],
    require: [
      { selector: 'FunctionDeclaration[id.name="MessageRow"]', message: 'MessageList builds MessageRow.' },
      { selector: MESSAGE_ROW, count: 1, message: 'Render MessageRow in one place.' },
      { selector: 'JSXOpeningElement[name.name="Menu"]', count: 1, message: 'Stand the list on the one menu.' },
    ],
  },
  {
    // Nothing outside the list and the split marks a message, and nothing
    // outside the list renders its row.
    name: 'style-notice-once',
    files: SOURCES,
    ignores: [...TESTS, MESSAGES.list, MESSAGES.split],
    probe: PANEL.footer,
    ban: [
      { selector: role('MESSAGE_MARK'), message: 'Mark a message in MessageList or AnalyzeSplit alone.' },
      { selector: `${MESSAGE_ROW}, ${text('<MessageRow\\b')}`, message: 'Render MessageRow in MessageList alone.' },
    ],
  },
  {
    // The one live region for the panel's messages, mounted for good inside
    // the split so a message is announced as it arrives, list open or shut.
    name: 'style-live-region',
    files: [MESSAGES.split],
    require: [{ selector: LIVE_REGION, count: 1, message: 'AnalyzeSplit mounts the one live region for the messages.' }],
  },
  {
    // The Analyze split at either width holds the region and opens the one
    // list, a card at a desk and a sheet on a phone, and a blocker greys the
    // run half rather than disabling it, so a press on it opens the list (the
    // maintainer, 2026-10-21).
    name: 'style-analyze-split',
    files: [MESSAGES.split],
    require: [
      { selector: 'JSXOpeningElement[name.name="MessageRegion"]', count: 1, message: 'Mount MessageRegion once in the split.' },
      {
        selector: 'JSXOpeningElement[name.name="MessageList"]',
        count: 2,
        message: "Open the list from the split, as a desk's card and a phone's sheet.",
      },
      {
        selector: 'JSXAttribute[name.name="aria-disabled"] > JSXExpressionContainer > LogicalExpression[left.name="blocked"]',
        count: 1,
        message: 'Grey a blocked Analyze with aria-disabled on blocked, never disabled, so a press opens the list.',
      },
    ],
  },
  {
    // The rest of the panel and the phone's foot mark no message, colour
    // nothing by status and announce nothing of their own.
    name: 'style-panel-no-status',
    files: [PANEL.frame, PANEL.forecast, PANEL.metrics, PANEL.footer, MESSAGES.phoneFoot],
    ban: [
      { selector: role('MESSAGE_MARK'), message: 'Mark no message outside the list.' },
      { selector: role('STATUS'), message: 'Colour nothing by STATUS outside MessageList.' },
      { selector: LIVE_REGION, message: 'Announce nothing of your own: the one live region is MessageRegion.' },
    ],
  },
  {
    // The bare STATUS outside the list, pinned by count: the area being drawn
    // colours its captions by state. The Area part keeps the large area's
    // note; a second is a message that wandered out of the list.
    name: 'style-draw-counter',
    files: [PANEL.destinations],
    require: [
      {
        selector: fromExport('DestinationsSection', role('STATUS')),
        count: 1,
        message: 'The Area part colours its large-area note by STATUS.',
      },
    ],
  },
  {
    // The draw bar's half (record 0455): the ring's size past the cap, and
    // the point count, which is `DrawReadout`.
    name: 'style-draw-bar',
    files: ['src/components/MapDrawBar.tsx'],
    require: [
      {
        selector: fromExport('MapDrawBar', role('STATUS')),
        count: 1,
        message: 'The draw bar colours the size past the cap by STATUS.',
      },
      { selector: 'JSXOpeningElement[name.name="DrawReadout"]', count: 1, message: 'Say the point count with DrawReadout.' },
    ],
  },
  {
    // The point count's three states, each coloured by STATUS: with the
    // note and the size, the five STATUS colours a drawing wears.
    name: 'style-draw-readout',
    files: ['src/components/DrawReadout.tsx'],
    require: [
      {
        selector: fromExport('DrawReadout', role('STATUS')),
        count: 3,
        message: 'The draw readout colours its three states by STATUS.',
      },
    ],
  },
  {
    // The second STATUS colour outside the list, pinned by count beside the
    // draw counter's: the coordinates box's gutter numbers a line the parse
    // drops in the error ink (record 0265). Like the counter it is the
    // field's own readout beside the field rather than a message about the
    // analysis, so it stays out of the list. The ink rides the role
    // (`COORD_BOX.flagged`), so the file names no STATUS of its own, and the
    // caption under the box says the count in words: a live region here would
    // be a second voice beside MessageRegion.
    name: 'style-coord-gutter',
    files: ['src/components/CoordinateBox.tsx'],
    ban: [
      { selector: role('STATUS'), message: 'Flag a line with COORD_BOX.flagged, never a bare STATUS.' },
      { selector: LIVE_REGION, message: 'Announce nothing from the coordinates box: the caption under it says the count.' },
    ],
    require: [
      {
        selector: 'MemberExpression[object.name="COORD_BOX"][property.name="flagged"]',
        count: 1,
        message: 'The gutter flags a dropped line with COORD_BOX.flagged, once.',
      },
    ],
  },
  {
    // Why the model control is faded is said in the message block, not on it.
    name: 'style-model-picker-quiet',
    files: ['src/components/ModelPicker.tsx'],
    ban: [
      {
        selector: text('Archive data uses no forecast model\\.'),
        message: 'Say why the model picker is faded in the panel messages.',
      },
    ],
  },
  {
    name: 'style-window-messages',
    files: ['src/utils/panelMessages.ts'],
    require: [
      {
        selector: [
          `VariableDeclarator[id.name="windowMessages"] Literal[value=/Archive data uses no forecast model\\./]`,
          ...after('VariableDeclarator[id.name="windowMessages"]', 'Literal[value=/Archive data uses no forecast model\\./]').split(', '),
        ].join(', '),
        message: 'windowMessages says why the model picker is faded.',
      },
    ],
  },
  {
    // A map popup is markup for setHTML, and the one glyph it draws comes from
    // iconPaths.ts rather than being typed out again.
    name: 'style-popup-glyph',
    files: ['src/utils/popup/popupChrome.ts'],
    ban: [{ selector: text('<svg[\\s>]'), message: 'Draw the popup glyph from iconPaths.ts.' }],
    require: [
      {
        selector: 'CallExpression[callee.name="externalLinkMarkup"][arguments.length=0]',
        message: 'The popup draws its link-out arrow with externalLinkMarkup().',
      },
    ],
  },
  {
    // Every popup that describes a thing is one card (#738): the header band
    // with the title and facts line, then the notices, the body and the
    // action, all drawn by popupCard in popupChrome.ts. The fire, closure and
    // smoke popups kept a ruled shell of their own for a release after the
    // destination card moved on, because nothing said a popup had to be the
    // card. A builder (`*PopupHtml`) that never calls popupCard is a card of
    // its own, and a <strong>, <br> or <hr> outside the chrome is a title, a
    // line break or a rule written by hand.
    name: 'style-popup-card',
    files: SHIPPED,
    ignores: [...TESTS, 'src/utils/popup/popupChrome.ts'],
    probe: 'src/utils/wildfires.ts',
    ban: [
      {
        selector: [
          'FunctionDeclaration[id.name=/PopupHtml$/]:not(:has(CallExpression[callee.name="popupCard"]))',
          'VariableDeclarator[id.name=/PopupHtml$/]:not(:has(CallExpression[callee.name="popupCard"]))',
        ].join(', '),
        message: 'Build a popup with popupCard from popupChrome.ts, which every card shares.',
      },
      {
        selector: text('<(strong|br|hr)[\\s/>]'),
        message: 'A title, a line and a rule are the card\'s: compose factsLine, bodyLines and popupCard.',
      },
    ],
  },
  {
    // The rank cell trades its number for the remove cross by visibility, in
    // one grid cell, so the column never grows on hover. And both kinds of
    // body row come off one recipe, whose group is what the cross hangs on.
    name: 'style-rank-cell',
    files: ['src/components/ResultsTableRow.tsx'],
    ban: [
      {
        selector: text('group-hover:(hidden|inline|block|flex)\\b'),
        message: 'Trade visibility, never display, on row hover.',
      },
    ],
    require: [
      {
        selector: 'MemberExpression[property.name="rankFace"]:matches([object.name="TABLE"], [object.property.name="TABLE"])',
        count: 2,
        message: 'Both faces of the rank cell wear TABLE.rankFace.',
      },
      {
        selector: 'MemberExpression[property.name="row"]:matches([object.name="TABLE"], [object.property.name="TABLE"])',
        count: 2,
        message: 'Both kinds of body row wear TABLE.row.',
      },
    ],
  },
  {
    // The design system stops at the Tailwind class, and four channels put
    // pixels on the screen without one: MapLibre paint, canvas drawing, popup
    // HTML and Recharts props. The hue ban in eslint.config.js cannot see a
    // hex literal, which is how `#3b82f6` (blue-500, which would fail that ban
    // as `bg-blue-500`) sat in the map's paint for a year (#365). A colour is
    // written in one of the owners above and composed everywhere else.
    name: 'value-hex',
    files: SHIPPED,
    ignores: [...TESTS, ...COLOR_OWNERS],
    probe: 'src/hooks/useChartSelection.ts',
    ban: [
      {
        selector: text(COLOR_VALUE),
        message: 'Name a colour in the module that owns it (colors.ts, chartColors.ts, map/mapStyles.ts or an overlay module), never at the call site.',
      },
    ],
  },
  {
    // The theme is the theme button's (#706, #843; records 0158 and 0422):
    // the reader's last press, or the device's setting until there is one,
    // and either way one attribute on the root that every colour reads.
    // Tailwind's dark variant is a prefers-color-scheme query, so a class
    // wearing it paints by the device under a button that may say the
    // opposite, and a matchMedia on the same query does the same in script.
    // useTheme.ts is the one module that asks the device, and it answers by
    // writing the attribute. A colour that differs by theme is a token in
    // index.css with a value in each block. styles.test.ts holds the
    // stylesheets to the same rule, since ESLint does not read CSS.
    name: 'style-no-os-theme',
    files: SHIPPED,
    ignores: [...TESTS, 'src/hooks/useTheme.ts'],
    probe: 'src/styles.ts',
    ban: [
      {
        selector: text(String.raw`(^|\s)dark:(\[|[a-z])|prefers-color-scheme`),
        message: "The theme is the menu's: only useTheme.ts asks the device. Give the colour a token in index.css with a value in each theme.",
      },
    ],
  },
  {
    // One hover across the app (record 0251): under the pointer a control's
    // label or glyph takes the accent, and nothing lights its edge. A dropdown
    // lighting its edge beside a segment that lit its label only was what the
    // maintainer found on 2026-10-30. Any variant before `hover:` counts
    // (`enabled:`, `group-`), and so does `group-hover:`. An open dropdown's
    // accent edge is `aria-expanded:`, a state rather than a hover, and passes.
    // styles.test.ts holds map.css to the same rule, since ESLint does not read CSS.
    name: 'style-hover-no-edge',
    files: SHIPPED,
    ignores: TESTS,
    probe: 'src/styles.ts',
    ban: [
      {
        selector: text(String.raw`(^|[\s:])(group-|peer-)?hover:(?:[\w-]+:)*(border|outline|ring)-`),
        message: 'Light the label or glyph in the accent under the pointer, never the edge (record 0251).',
      },
    ],
  },
  {
    // Popup markup is handed to MapLibre's setHTML, so its type ramp cannot be
    // a TEXT role. popupChrome.ts owns the three sizes, the button and the
    // rule; a `font-size:` spelled anywhere else is how the popups came to
    // carry one size in five files.
    name: 'value-inline-style',
    files: SHIPPED,
    ignores: [...TESTS, 'src/utils/popup/popupChrome.ts'],
    probe: 'src/utils/destinationCard.ts',
    ban: [
      {
        selector: text(String.raw`\b(font-size|padding|border-radius|background)\s*:`),
        message: 'Compose popup type, padding, radius and background from popupChrome.ts, never inline.',
      },
    ],
  },
  {
    // The app's own layers (results, pending, the ring) read their paint from
    // map/mapStyles.ts, so a radius or a halo cannot be spelled twice the way
    // the result and pending markers' were. The overlays are not under this
    // check: each one's pure module is already the one place its look lives,
    // and the basemap's numbers, and the ground's laid over it (terrain.ts,
    // #799), match OpenFreeMap rather than the app.
    name: 'map-paint-named',
    files: ['src/map/*.ts'],
    ignores: [...TESTS, 'src/map/mapStyles.ts', 'src/map/basemap.ts', 'src/map/terrain.ts'],
    probe: 'src/map/resultsLayer.ts',
    ban: [
      {
        selector: 'Property[key.value=/^(circle|line|fill|text|icon)-/] > Literal[value=type(number)]',
        message: 'Name a paint number in map/mapStyles.ts rather than spelling it in a layer.',
      },
    ],
  },
]
