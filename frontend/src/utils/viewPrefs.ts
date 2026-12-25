// The reading posture this browser remembers: which panels the results area
// opens with, which columns the table carries, in which order, how a desk
// arranges the chart's panels, whether the forecast player shows, how faded
// each base map draws, whether a desk's legend is folded, which sections of a
// desk's controls are open, which tab a phone's controls were last on, whether the welcome modal has been seen, whether
// the avalanche notice was agreed to, and which theme it reads in.
//
// One module rather than the six inline reads App.tsx used to carry, because
// every one of them re-parsed the same stored object behind its own try/catch
// and only one of them ran the column migration below — so a preference read
// somewhere new inherited neither. Split into a read and a write the way
// `urlState.ts` splits the URL, and kept apart from it on purpose: a link is
// the session someone shares, and these are the habits of one browser that no
// link should carry.
//
// Every accessor is total. A storage that refuses to answer — private mode,
// a full quota, a render with no `window` at all — yields the defaults rather
// than throwing into a component's initializer. The global is first read
// inside each try, never in a guard before it: where site data is blocked,
// reading `localStorage` throws, `typeof localStorage` included.
import { FAMILY_KEYS } from '../metrics'
import { OPACITY_LAYERS, type OpacityLayer, type LayerOpacity, DEFAULT_LAYER_OPACITY, clampOpacity } from './layerOpacity'
import { type ChartLayout, isChartLayout } from './chart/chartLayout'
import { PANEL_SECTIONS, type PanelSectionId } from './controlsSummary'
import { isFiniteNumber } from './numbers'
import { type PlaybackSpeed, isPlaybackSpeed } from './timeline'
import { CLOSURE_KEY, SOURCE_KEY, WILDFIRE_KEY, withHazardsKey } from './tableColumns'

// Exported for the privacy page's test, which holds the page's account of what
// this browser keeps to the keys that are actually written.
export const VIEW_KEY = 'bluebird_forecast_view'
export const WELCOME_KEY = 'bluebird_forecast_welcomed'
/**
 * The theme, under a key of its own rather than inside `VIEW_KEY`'s object
 * (#706), because `public/theme.js` reads it before the first paint: a classic
 * script that compares one string, rather than parsing the view object, is
 * what keeps it small enough to block the paint for. `theme.test.ts` holds that
 * script's spelling of the key to this one.
 */
export const THEME_KEY = 'bluebird_forecast_theme'

/**
 * The coordinate lists this browser starred (#848), under a key of its own:
 * a pick from a menu rather than a layout of the screen, and written from the
 * Search by list menu alone.
 */
export const STARRED_LISTS_KEY = 'bluebird_forecast_starred_lists'

/**
 * The deployment's capabilities as they were last answered (record 0342):
 * not a habit of the reader's at all, but kept beside them because this module
 * is the one that owns local storage.
 */
export const CAPABILITIES_KEY = 'bluebird_forecast_capabilities'

/** The agreement to the Avalanche danger layer's notice (#1062), and when it was given. */
export const AVALANCHE_AGREED_KEY = 'bluebird_forecast_avalanche_agreed'

/**
 * Which wording of the notice was agreed to. Raise it with any change to what
 * `AvalancheTerms` says, and every browser is asked again, because nobody has
 * agreed to words they were never shown.
 */
export const AVALANCHE_TERMS = 1

/** How long an agreement stands (TJ, 2026-12-18): a season is too long to remember a warning for. */
export const AVALANCHE_AGREEMENT_MS = 30 * 24 * 60 * 60 * 1000

/** The two themes the app paints in (#706). */
export type Theme = 'dark' | 'light'

/** Which views the results area shows: chart-only, table-only, or both. */
export type ResultsMode = 'chart' | 'table' | 'both' | 'summary'

/** The controls' sections a reader has pressed, and whether each was left open (record 0424). */
export type SectionsOpen = Readonly<Partial<Record<PanelSectionId, boolean>>>

/**
 * The stored object as older builds wrote it. Typed rather than `any` for the
 * reader's sake only — nothing here is trusted, and every accessor below
 * re-checks the value it takes.
 *
 * `columns` through `columns10` are the retired generations of the column set. The
 * `mode` field older builds wrote beside `modeChosen` is absent here because
 * nothing reads it (see `readViewPrefs`); it is left in storage rather than
 * deleted, since tidying up after a build nobody runs is not this module's job.
 */
interface StoredView {
  modeChosen?: string
  columns?: string[]
  columns2?: string[]
  columns3?: string[]
  columns4?: string[]
  columns5?: string[]
  columns6?: string[]
  columns7?: string[]
  columns8?: string[]
  columns9?: string[]
  columns10?: string[]
  columns11?: string[]
  modelColumn?: boolean
  columnOrder?: string[]
  legendOpen?: boolean
  sectionsOpen?: Partial<Record<string, boolean>>
  controlsTab?: string
  chartLayout?: string
  showPlayer?: boolean
  // Named for the four base-map layers, which were the first to have a level.
  // The name stays, so a browser keeps the levels it has.
  baseOpacity?: Partial<Record<string, number>>
  playbackSpeed?: number
}

export interface ViewPrefs {
  /** The mode an explicit press chose, or null while nobody has pressed. */
  modeChosen: ResultsMode | null
  /** The chosen column set, already migrated, or null for the default narrowed one. */
  columns: Set<string> | null
  /** The Model column's own answer, or null to follow the report's model count. */
  modelColumn: boolean | null
  /** The order columns were dragged into, or null for the automatic one. */
  columnOrder: readonly string[] | null
  /** Whether a desk's legend card was last left open, or null while nobody has folded it (#696). */
  legendOpen: boolean | null
  /** The controls' sections as the reader left them, the pressed ones alone, or null while none has been (record 0424). */
  sectionsOpen: SectionsOpen | null
  /** The tab a phone's controls were last turned to, or null while none has been pressed (record 0427). */
  controlsTab: PanelSectionId | null
  /** The arrangement picked from the chart's Panel layout menu, or null for the panel count's own (#864). */
  chartLayout: ChartLayout | null
  /** The forecast player's switch as the reader left it, or null while they have not touched it, which is off (#864, #1079). */
  showPlayer: boolean | null
  /** The layers' opacity levels (`utils/layerOpacity.ts`), or null while every slider is where it starts (#864). */
  layerOpacity: LayerOpacity | null
  /** The forecast player's speed as the reader left it, or null for 1x (TJ, 2026-12-11). */
  playbackSpeed: PlaybackSpeed | null
}

function readStored(): StoredView {
  try {
    return (JSON.parse(localStorage.getItem(VIEW_KEY) ?? '{}') ?? {}) as StoredView
  } catch {
    return {}
  }
}

function isMode(value: unknown): value is ResultsMode {
  return value === 'chart' || value === 'table' || value === 'both' || value === 'summary'
}

/**
 * One key per generation of the column set, because a stored set cannot
 * otherwise be told apart from a deliberate choice to hide the newest column:
 * `columns` predates the wildfire column joining the picker (#288),
 * `columns2` predates the freezing level (#295), `columns3` predates snow
 * depth (#449), `columns4` predates the cloud columns (#117), `columns5`
 * predates the Closure column (#550), `columns6` predates the cloud deck
 * that replaced #117's two cloud families (#670), `columns7` predates the
 * snowfall columns that replaced snow depth (#678), `columns8` predates
 * snow depth's return beside them (#849), `columns9` predates the Source
 * column (#1129) and `columns10` predates the Hazards column that replaced
 * Wildfire and Closure (#1155), so reading any of them
 * verbatim would hide a new column from everyone who has
 * ever touched the picker. Each migrates with the newer keys added, which is
 * what those users were already seeing, and then shows Hazards where either
 * column it replaced was shown (`withHazardsKey`). A key a stored set still
 * holds for a column the table no longer has is left in place, where nothing
 * reads it.
 */
function storedColumns(stored: StoredView): Set<string> | null {
  if (Array.isArray(stored.columns11)) return new Set(stored.columns11)
  const before = columnsBeforeHazards(stored)
  return before && withHazardsKey(before)
}

/** A column set stored before the Hazards column, with every column added since its own generation. */
function columnsBeforeHazards(stored: StoredView): Set<string> | null {
  const cloud = FAMILY_KEYS.cloud_deck
  const snowfall = FAMILY_KEYS.snowfall
  const snow = FAMILY_KEYS.snow_depth
  try {
    if (stored.columns10) return new Set(stored.columns10)
    if (stored.columns9) return new Set<string>([...stored.columns9, SOURCE_KEY])
    if (stored.columns8) return new Set<string>([...stored.columns8, ...snow, SOURCE_KEY])
    if (stored.columns7) return new Set<string>([...stored.columns7, ...snowfall, ...snow, SOURCE_KEY])
    if (stored.columns6) return new Set<string>([...stored.columns6, ...cloud, ...snowfall, ...snow, SOURCE_KEY])
    if (stored.columns5)
      return new Set<string>([...stored.columns5, ...cloud, CLOSURE_KEY, ...snowfall, ...snow, SOURCE_KEY])
    if (stored.columns4)
      return new Set<string>([...stored.columns4, ...cloud, CLOSURE_KEY, ...snowfall, ...snow, SOURCE_KEY])
    if (stored.columns3)
      return new Set<string>([...stored.columns3, ...snowfall, ...snow, ...cloud, CLOSURE_KEY, SOURCE_KEY])
    if (stored.columns2)
      return new Set<string>([
        ...stored.columns2,
        ...FAMILY_KEYS.freeze,
        ...snowfall,
        ...snow,
        ...cloud,
        CLOSURE_KEY,
        SOURCE_KEY,
      ])
    if (stored.columns)
      return new Set<string>([
        ...stored.columns,
        WILDFIRE_KEY,
        ...FAMILY_KEYS.freeze,
        ...snowfall,
        ...snow,
        ...cloud,
        CLOSURE_KEY,
        SOURCE_KEY,
      ])
  } catch {
    // A value no older build could have written. The default set is a better
    // answer than no table.
  }
  return null
}

/**
 * The opacity levels, each held to a whole percent from 0 to 100 and a
 * missing or unreadable one read as the default, or null when none is stored.
 */
function storedOpacity(stored: StoredView): LayerOpacity | null {
  const levels = stored.baseOpacity
  if (typeof levels !== 'object' || levels === null) return null
  const out: Record<OpacityLayer, number> = { ...DEFAULT_LAYER_OPACITY }
  for (const layer of OPACITY_LAYERS) {
    const level = levels[layer]
    if (isFiniteNumber(level)) out[layer] = clampOpacity(level)
  }
  return out
}

/** The sections stored with an answer, one no build wrote dropped, or null when none is left. */
function storedSections(stored: StoredView): SectionsOpen | null {
  const sections = stored.sectionsOpen
  if (typeof sections !== 'object' || sections === null) return null
  const out: Partial<Record<PanelSectionId, boolean>> = {}
  for (const id of PANEL_SECTIONS) {
    const open = sections[id]
    if (typeof open === 'boolean') out[id] = open
  }
  return Object.keys(out).length > 0 ? out : null
}

/**
 * Every stored preference, in one parse. Call it once per mount and read the
 * fields off the result: a second call is a second parse of the same string.
 */
export function readViewPrefs(): ViewPrefs {
  const stored = readStored()
  return {
    // The `mode` field older builds wrote is deliberately ignored: it stored
    // every mode change, including the automatic desktop widening, so nothing
    // in it says whether the reader ever actually chose.
    modeChosen: isMode(stored.modeChosen) ? stored.modeChosen : null,
    columns: storedColumns(stored),
    modelColumn: typeof stored.modelColumn === 'boolean' ? stored.modelColumn : null,
    columnOrder: Array.isArray(stored.columnOrder) ? stored.columnOrder : null,
    legendOpen: typeof stored.legendOpen === 'boolean' ? stored.legendOpen : null,
    sectionsOpen: storedSections(stored),
    controlsTab: PANEL_SECTIONS.find((id) => id === stored.controlsTab) ?? null,
    chartLayout: typeof stored.chartLayout === 'string' && isChartLayout(stored.chartLayout) ? stored.chartLayout : null,
    showPlayer: typeof stored.showPlayer === 'boolean' ? stored.showPlayer : null,
    layerOpacity: storedOpacity(stored),
    playbackSpeed: isPlaybackSpeed(stored.playbackSpeed) ? stored.playbackSpeed : null,
  }
}

/**
 * Merge a preference into the stored object, leaving the rest of it alone.
 *
 * A merge rather than a replace because the preferences are written from
 * different places at different times — the segment on a press, the columns
 * from an effect — and a writer that replaced would drop whatever it did not
 * happen to know about. A field given `null` is dropped from storage rather
 * than stored as null, so "no answer yet" survives a reload as the absence it
 * is.
 */
export function writeViewPrefs(patch: Partial<ViewPrefs>): void {
  try {
    const stored = readStored()
    if ('modeChosen' in patch) stored.modeChosen = patch.modeChosen ?? undefined
    if ('modelColumn' in patch) stored.modelColumn = patch.modelColumn ?? undefined
    if ('legendOpen' in patch) stored.legendOpen = patch.legendOpen ?? undefined
    if ('sectionsOpen' in patch) stored.sectionsOpen = patch.sectionsOpen ? { ...patch.sectionsOpen } : undefined
    if ('controlsTab' in patch) stored.controlsTab = patch.controlsTab ?? undefined
    if ('chartLayout' in patch) stored.chartLayout = patch.chartLayout ?? undefined
    if ('showPlayer' in patch) stored.showPlayer = patch.showPlayer ?? undefined
    if ('playbackSpeed' in patch) stored.playbackSpeed = patch.playbackSpeed ?? undefined
    if ('layerOpacity' in patch) stored.baseOpacity = patch.layerOpacity ? { ...patch.layerOpacity } : undefined
    if ('columnOrder' in patch) {
      stored.columnOrder = patch.columnOrder ? [...patch.columnOrder] : undefined
    }
    if ('columns' in patch) {
      // The retired generations go with the write that supersedes them: the
      // chosen set is now spelled in the current key, so an older one left
      // behind is a stale answer waiting for the day the current key is not
      // there to outrank it. The `mode` field above is not in this class — it
      // is ignored on read rather than superseded, so the write leaves it be.
      delete stored.columns
      delete stored.columns2
      delete stored.columns3
      delete stored.columns4
      delete stored.columns5
      delete stored.columns6
      delete stored.columns7
      delete stored.columns8
      delete stored.columns9
      delete stored.columns10
      stored.columns11 = patch.columns ? [...patch.columns] : undefined
    }
    localStorage.setItem(VIEW_KEY, JSON.stringify(stored))
  } catch {
    // A storage that refuses the write loses the preference, never the render.
  }
}

/** Whether this browser has already dismissed the welcome modal. */
export function hasWelcomed(): boolean {
  try {
    return Boolean(localStorage.getItem(WELCOME_KEY))
  } catch {
    return false
  }
}

/** Record the dismissal, so the modal opens once per browser rather than per visit. */
export function setWelcomed(): void {
  try {
    localStorage.setItem(WELCOME_KEY, '1')
  } catch {
    // As above: a storage that refuses only costs the reader a second welcome.
  }
}

/**
 * Whether an agreement given at `agreedAt` still stands. One dated after now
 * does not: a clock set back would otherwise hold it for years.
 */
export function avalancheAgreementHolds(agreedAt: number | null, nowMs: number): boolean {
  return agreedAt !== null && agreedAt <= nowMs && nowMs - agreedAt < AVALANCHE_AGREEMENT_MS
}

/** When this browser agreed to the notice as it reads now, or null where it must be asked. */
export function readAvalancheAgreement(nowMs: number): number | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(AVALANCHE_AGREED_KEY) ?? 'null')
    if (typeof stored !== 'object' || stored === null) return null
    const { terms, at } = stored as { terms?: unknown; at?: unknown }
    return terms === AVALANCHE_TERMS && isFiniteNumber(at) && avalancheAgreementHolds(at, nowMs) ? at : null
  } catch {
    return null
  }
}

/** Record the agreement and the wording it was given to. */
export function writeAvalancheAgreement(nowMs: number): void {
  try {
    localStorage.setItem(AVALANCHE_AGREED_KEY, JSON.stringify({ terms: AVALANCHE_TERMS, at: nowMs }))
  } catch {
    // A storage that refuses keeps the agreement for this visit only.
  }
}

/**
 * The theme this browser holds over its device's, or null while it follows
 * the device (#843). Anything else in the key, a value no build wrote
 * included, reads as null too.
 */
export function readTheme(): Theme | null {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return stored === 'light' || stored === 'dark' ? stored : null
  } catch {
    return null
  }
}

/**
 * Record the theme. Dark and light are stored by name, because since #843
 * the absence means "follow the device" rather than dark; null removes the
 * key, so a browser that went back to following the device keeps nothing,
 * which is what the privacy page's account of this key says.
 */
export function writeTheme(theme: Theme | null): void {
  try {
    if (theme === null) localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    // A storage that refuses keeps the choice for this visit only.
  }
}

/**
 * The ids of the coordinate lists this browser starred (#848), in the order
 * they were starred. Empty when none is, when the storage refuses, or when
 * the key holds something no build wrote. An id the manifest no longer names
 * is the caller's to drop: this module does not know the lists.
 */
export function readStarredLists(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STARRED_LISTS_KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

/**
 * Record the starred lists. None removes the key rather than storing an empty
 * list, so a browser that unstarred everything keeps nothing.
 */
export function writeStarredLists(ids: readonly string[]): void {
  try {
    if (ids.length > 0) localStorage.setItem(STARRED_LISTS_KEY, JSON.stringify(ids))
    else localStorage.removeItem(STARRED_LISTS_KEY)
  } catch {
    // A storage that refuses keeps the stars for this visit only.
  }
}

/**
 * The last `/api/capabilities` body this browser was sent (record 0342), kept
 * so a visit when the server cannot be reached still offers the deployment's
 * forecast models and limits rather than the compiled stand-ins. Null when
 * none was kept, when the storage refuses, or when the key holds no object.
 */
export function readCapabilitiesCopy(): object | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(CAPABILITIES_KEY) ?? 'null')
    return stored !== null && typeof stored === 'object' && !Array.isArray(stored) ? stored : null
  } catch {
    return null
  }
}

/** Keep the body the server just sent, replacing the last one. */
export function writeCapabilitiesCopy(body: object): void {
  try {
    localStorage.setItem(CAPABILITIES_KEY, JSON.stringify(body))
  } catch {
    // A storage that refuses only costs the next unreachable visit its models.
  }
}
