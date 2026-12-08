import { NOUN } from '../metrics'
import { FIRE_UNAVAILABLE_NOTE } from './fireProximity'
import { BASEMAP_FAILED_NOTE } from './basemapFailure'
import { PRESET_LIST_FAILED_NOTE } from './presetLists'
import { CLOSURE_UNAVAILABLE_NOTE } from './closureProximity'
import { type FailingLayer, LAYER_FAILURES } from './layerFailures'
import type { CommitReason } from './present'
import type { AnalyzeBlocker } from './analyzeGate'
import { BLOCKER_SEVERITY, blockerKey, listPhrase, noticeKey, type FooterMessage } from './notices'
import { archiveSeamPhrase } from './calendar/calendar'
import type { WindowLimits, WindowSource } from './forecastWindow'
import { grouped } from './numbers'
import { capDetail, spendDetail } from './clientAnalyze'
import { COVERAGE_PHRASE } from './openMeteoErrors'
import { glacierNote } from './snowCeiling'
import type { LinkDrop } from './urlState'

// Which messages the panel has to say, and in what order. A module of its own
// because that decision is pure data: the panel's state in, a list of lines
// out. `notices.ts` takes the list from here and owns what happens to it next
// (the boxes, the dismissal keys, the pruning); this file owns only which
// lines exist.

// Why a knob stopped applying live. Each case names the reason the
// controls went quiet, which is the thing this cue exists to not leave unsaid.
//
// One frame, three subjects (TJ, 2026-08-22): the sentence is spelled once so
// the cues cannot drift apart word by word, and a reword is one edit rather
// than three. The run errors are deliberately NOT this pattern — they are
// defined at their sources (the backend's SSE strings, the Open-Meteo
// client), and only share the "Try again later." tail as a convention.
const commitCue = (subject: string) => `A new ${subject} requires a new analysis.`
const COMMIT_CUE: Record<CommitReason, string> = {
  'window-changed': commitCue('forecast range'),
  'model-changed': commitCue('forecast model'),
  'polygon-changed': commitCue('search area'),
  'types-changed': commitCue('destination type'),
  'destination-added': commitCue('destination'),
}

// The AQI info line's dismissal key (#253): a condition, not a message, like
// every derived line's.
export const AQI_NOTE_KEY = 'aqi:none'
// The partial line's (#803, D5), its own condition beside the one above.
export const AQI_PARTIAL_KEY = 'aqi:partial'
export const CLOUD_UNAVAILABLE_KEY = 'cloud:unavailable'
// Approved by the maintainer on PR #1001 (2026-11-25), in the overlays' words.
export const CLOUD_DATA_UNAVAILABLE = 'Cloud data unavailable. Try again later.'

/**
 * The lines whose arrival opens the list (#834; the maintainer, 2026-10-30):
 * a check or the basemap failing, which no change of the reader's caused and
 * which they would not think to look for, the way a failed run is opened for
 * (record 0233). Every other line draws the eye to the badge and no further:
 * a blocker or a cue answers a change the reader just made, and opening the
 * list for one would put a card over the control under their hand.
 */
export const LIST_OPENING_KEYS: ReadonlySet<string> = new Set([
  'fire:unavailable',
  'closure:unavailable',
  'map:style',
  'list:failed',
  // The cloud column of the report on screen (record 0350): the run landed,
  // so nothing else would say why one column of it reads N/A.
  CLOUD_UNAVAILABLE_KEY,
  // A map layer that is on and failing (record 0344): no change of the
  // reader's caused it either, and an empty layer looks like a quiet one.
  ...LAYER_FAILURES.map((f) => f.key),
])

// One sentence for the AQI warning over a report and for the blocker that
// stops a ranking on air quality the window has none of (#803), so the two
// cannot describe one gap two ways.
const AQI_UNAVAILABLE = `${NOUN.aqi} data is not available for this forecast window.`
const archiveGap = (subject: string) => `${subject} data is not available for archive windows.`

// --- #803 (M6): what a share link carried and could not restore ---
// One line each, said once the decoder or the published list has dropped it,
// keyed on the condition and gone when the reader supplies the thing. Info,
// because nothing is wrong with the panel: it opened without part of what was
// shared, and a reader who did not know the link carried a ring would
// otherwise never learn it did.
const LINK_LOST: Record<LinkDrop, string> = {
  ring: "The link's search area could not be restored.",
  list: "The link's destination list could not be restored.",
  model: "The link's forecast model is not available here.",
}
const LINK_LOST_ORDER: readonly LinkDrop[] = ['ring', 'list', 'model']
// Approved by the maintainer on #864 (2026-11-04).
const LIST_TOO_LONG_NOTE = 'This list is too long to share in a link.'
// --- end #803 ---

// What each Analyze blocker reads as. A function rather than a record because
// several quote a number or a name the panel holds, and the area cap in
// particular is published by /api/capabilities rather than written here.
//
// The destinations line names no method. It used to list all three ("Draw a
// search area, paste custom coordinates, or search for a place"), which is the
// panel's own table of contents read back to someone who is looking straight at
// it; what they are missing is a destination, not a menu.
type BlockerFacts = Pick<
  PanelMessageInputs,
  'maxAreaKm2' | 'pointsNeeded' | 'freezeGaps' | 'refusal' | 'overCap' | 'spend' | 'modelDomain' | 'viewIsArea'
>

function blockerText(blocker: AnalyzeBlocker, facts: BlockerFacts): string {
  const { maxAreaKm2, pointsNeeded, freezeGaps } = facts
  switch (blocker) {
    // The refused run's own sentence, which the pod or the browser wrote.
    // The gate names this blocker only while a refusal stands, so the
    // fallback is never read.
    case 'refusal':
      return facts.refusal?.message ?? ''
    // The over-cap refusal's sentence, said before the run rather than after
    // it (#803). The gate names this blocker only with its count.
    case 'over-cap':
      return facts.overCap ? capDetail(facts.overCap.found, facts.overCap.noun, facts.overCap.limit) : ''
    case 'spend':
      return facts.spend ? spendDetail(facts.spend.needed, facts.spend.limit) : ''
    case 'archive-cloud':
      return archiveGap(NOUN.cloud_deck)
    case 'archive-freeze':
      return archiveGap(NOUN.freeze)
    case 'aqi-horizon':
      return AQI_UNAVAILABLE
    // The model-coverage failure's first sentence, said before the run: the
    // model is a control in the panel, so the line names it.
    case 'model-domain':
      return `${facts.modelDomain ?? ''} ${COVERAGE_PHRASE}`
    case 'bound-order':
      return 'A filter minimum is above its maximum.'
    // The map's view is the search area until a loop is drawn (record 0309),
    // and a view has no edge to drag, so its line says the one thing that
    // shrinks it (TJ, 2026-11-25).
    case 'area':
      if (facts.viewIsArea) return 'Zoom in to forecast here.'
      return `The polygon is too large. The maximum supported size is ${grouped(maxAreaKm2)} km².`
    case 'window':
      return 'Adjust the forecast window to continue.'
    case 'dates':
      return 'Select at least one date to analyze.'
    case 'destinations':
      return 'Provide at least one destination to analyze.'
    case 'polygon':
      return `Add at least ${pointsNeeded} more point${pointsNeeded !== 1 ? 's' : ''} to the polygon to continue.`
    case 'types':
      return 'Select at least one destination type for the polygon search.'
    case 'compare-aqi':
      // Two lines, and the exception that proves the one-line rule: the
      // reader needs both halves, that the data is one source and that the
      // comparison is therefore off, and neither half stands alone (TJ,
      // 2026-09-14). Measured at 69 characters against a 92-character
      // two-line budget.
      return `${NOUN.aqi} data is retrieved independently of the model and cannot be compared.`
    case 'compare-freeze':
      // Names the models rather than counting them, because a model is a
      // control in the panel: the reader can see the one the sentence is
      // about (TJ, 2026-09-14).
      return `${NOUN.freeze} data is not available for ${listPhrase(freezeGaps)}.`
    case 'compare-snow':
      // The air-quality line's twin, and for the same reason: one source
      // answers whatever model ranks the field, so there is nothing for a
      // second chip to draw (TJ, 2026-09-22, and again 2026-11-12).
      return `${NOUN.snow_depth} is retrieved independently of the model and cannot be compared.`
  }
}

/** Everything the message list depends on, already derived by the panel. */
export interface PanelMessageInputs {
  loading: boolean
  error: { message: string } | null
  refusal: { message: string } | null
  // Every knob that has stopped applying live, in `commitNeeded`'s order.
  commitReasons: readonly CommitReason[]
  // The ranking model's name as the picker shows it.
  modelLabel: string
  modelClamped: boolean
  windowWarning: 'past' | 'future' | 'order' | null
  // The selected window in epoch ms, or null for a Dates arm with no day.
  window: { startMs: number; endMs: number } | null
  // Which endpoint answers that window, or null when there is none.
  source: WindowSource | null
  // How much of the window the air-quality forecast covers.
  aqiCoverage: 'full' | 'partial' | 'none'
  blockers: readonly AnalyzeBlocker[]
  // What the gate's vetoes quote (`AnalyzeGate`): the count over the cap, the
  // spend over the quota, and the model with no coverage, each null when off.
  overCap: { found: number; noun: string; limit: number } | null
  spend: { needed: number; limit: number } | null
  modelDomain: string | null
  // A finished ring with no type checked beside another input that keeps
  // Analyze open (`ringAddsNothing`): the `types` line as information.
  ringIgnored: boolean
  pointsNeeded: number
  // The compared models with no freezing level, by name.
  freezeGaps: readonly string[]
  maxAreaKm2: number
  /** The map's view is the search area, no loop being drawn (`searchArea`'s `view` source). Absent reads as a drawn ring. */
  viewIsArea?: boolean
  archiveDays: number
  aqiForecastDays: number
  windowLimits: WindowLimits
  // Whether a report is on screen at all.
  hasReport: boolean
  aqiAllNull: boolean
  // The report's air quality failed for some of its field and not all of it
  // (#803, D5): one refused batch nulls every batch after it (`fetchAqi`).
  aqiPartial: boolean
  /** The report's cloud column failed, so it reads N/A (record 0350). Absent reads as not. */
  cloudFailed?: boolean
  /** Displayed rows on the snow depth ceiling while snow depth ranks (`glacierRowCount`). Absent reads as none. */
  glacierRows?: number
  wildfireCheckFailed: boolean
  closureCheckFailed: boolean
  // The basemap style is failing to load (#580).
  basemapFailed: boolean
  /** The pod's map layers that are on and failing (record 0344). Absent reads as none. */
  failingLayers?: ReadonlySet<FailingLayer>
  /** The preset list last picked beside List search did not arrive (#838). */
  presetListFailed: boolean
  /** The pasted list is too long for a link to carry (`customCsvTooLong`, #864). Absent reads as not. */
  listTooLong?: boolean
  // What the link carried and could not restore (`useLinkDrops`, #803). Absent
  // reads as nothing lost.
  linkLost?: readonly LinkDrop[]
  now: Date
}

/**
 * Every message the panel has to say, as one list feeding at most three
 * boxes — one per severity, in error, warning, info order (`noticeBoxes` in
 * `utils/notices.ts`). They used to box by SOURCE — the warnings in one
 * frame, the refusal and the error in frames of their own — which read as
 * kinds of problem when the difference was plumbing, not meaning (#245
 * review, then the severity split, TJ 2026-08-22). Within a severity the
 * order is what the reader can act on: why the last run failed, why the
 * report on screen is stale, why the button is disabled, then what a
 * delivered report is missing.
 *
 * Each line carries the key its dismissal lives under — the CONDITION for
 * derived lines, the MESSAGE for the run error — so the polygon
 * blocker counting down as you draw stays one dismissed thing (see
 * `utils/notices.ts`).
 */
export function panelMessages(p: PanelMessageInputs): FooterMessage[] {
  // The event key: the run error keys on its MESSAGE, because each new
  // message is a new fact the reader has not seen. The refusal is a blocker
  // (#803), keyed on its condition like every blocker.
  const errorKey = p.error ? noticeKey('error', p.error.message) : null
  // Lines about the report on screen, which a run in flight is replacing
  // and a failed or refused one is not the subject of.
  const reportSettled = p.hasReport && !p.loading && !p.error && !p.refusal
  // The AQI line qualifies the ANALYSIS rather than the view of it: every
  // displayed row has null AQI although the window is inside the horizon.
  const aqiNoteActive = reportSettled && p.aqiAllNull && p.aqiCoverage !== 'none'
  // Part of the field ranks with no air quality because its fetch failed
  // (#803, D5). The line above already speaks when every displayed row is
  // null, so this one stays quiet then rather than saying it twice.
  const aqiPartialActive = reportSettled && p.aqiPartial && !aqiNoteActive
  const cloudFailedActive = reportSettled && p.cloudFailed === true

  // Everything the Forecast section has to say, said below the button with
  // every other message (#123 review). These used to render inside that section
  // — one above the calendar, two beneath it — which put a warning about the
  // window a screen away from the warnings about everything else, and made the
  // panel's one notice block a half-truth. Their order here is the order they
  // had there: the model's clamp, then the window's own problem, then what the
  // window costs in air quality.
  //
  // Each keys on its CONDITION, like every other derived line: the seam notice
  // re-arms when a window stops crossing the boundary and crosses it again,
  // rather than on every recomputation of the same sentence.
  const windowMessages: FooterMessage[] = [
    // Why the model control is faded, for the one window it does not apply to
    // (TJ, 2026-09-14). It was a tooltip on the control, which put it out of
    // reach of every touch reader and sat it away from the one block that
    // explains this panel. Info rather than warn for the reason the seam line
    // below is: nothing is wrong and nothing is blocked. It leads the list
    // because it is a statement about the model, and the clamp under it is
    // the other one.
    ...(p.source === 'archive'
      ? [
          {
            key: 'window:archive-model',
            text: 'Archive data uses no forecast model.',
            severity: 'info' as const,
          },
        ]
      : []),
    ...(p.modelClamped
      ? [
          {
            key: 'window:clamped',
            text: `${p.modelLabel} shortened the window.`,
            severity: 'warn' as const,
          },
        ]
      : []),
    ...(p.windowWarning
      ? [
          {
            key: `window:${p.windowWarning}`,
            text:
              p.windowWarning === 'order'
                ? 'The narrowed hours end before they start.'
                : p.windowWarning === 'past'
                  ? `Forecast range starts before the ${p.archiveDays}-day limit.`
                  : `${p.modelLabel} does not reach that far.`,
            severity: 'warn' as const,
          },
        ]
      : []),
    // Where a window crossing the archive boundary changes source (#123). Info
    // rather than warn: nothing is wrong and nothing is blocked, but a report
    // whose early hours are a reanalysis and whose later ones are a model run
    // should say so rather than let the reader assume one dataset.
    ...(p.source === 'spanning' && p.window !== null
      ? [
          {
            key: 'window:spanning',
            text: archiveSeamPhrase(
              p.window.startMs,
              p.window.endMs,
              p.modelLabel,
              p.now,
              p.windowLimits,
            ),
            severity: 'info' as const,
          },
        ]
      : []),
    // One sentence for both the partial and the fully-past-horizon case. They
    // used to be two, each spelling out which columns would be empty and
    // reassuring the reader that weather was unaffected — but the calendar
    // already dims the days past the horizon, so the only thing left to say is
    // where that edge is.
    ...(!p.windowWarning && p.aqiCoverage !== 'full'
      ? [
          {
            key: 'window:aqi-horizon',
            text: `${NOUN.aqi} forecasts only extend ${p.aqiForecastDays} days.`,
            severity: 'info' as const,
          },
        ]
      : []),
  ]

  return [
    // One run's outcome. Whether it is worth repeating is the Analyze
    // button's to say (#736, `retryStands`), not a button of this box's.
    ...(p.error && errorKey && !p.refusal
      ? [{ key: errorKey, text: p.error.message, severity: 'error' as const }]
      : []),
    // Every stale-report reason at once (TJ, 2026-08-22): a user who changed
    // the window and the model is owed both sentences, in `commitNeeded`'s
    // fixed order, each dismissable alone. One severity for the whole cue
    // family: the report no longer answers what the panel asks, which is
    // warn's definition.
    ...(!p.loading
      ? p.commitReasons.map((reason) => ({
          key: `cue:${reason}`,
          text: COMMIT_CUE[reason],
          severity: 'warn' as const,
        }))
      : []),
    // What the page opened without, before the window's own lines: it is
    // about the link the panel was built from (#803).
    ...LINK_LOST_ORDER.filter((what) => p.linkLost?.includes(what)).map((what) => ({
      key: `link:${what}`,
      text: LINK_LOST[what],
      severity: 'info' as const,
    })),
    // A pasted list the link leaves out (#864): the address bar is still a
    // link, and it opens without these rows, so the reader who copies it is
    // told before they send it. Info, like the lines above: nothing is wrong
    // with the panel or the analysis. Gone when the list is short enough.
    ...(p.listTooLong ? [{ key: 'link:list-too-long', text: LIST_TOO_LONG_NOTE, severity: 'info' as const }] : []),
    ...windowMessages,
    ...p.blockers.map((blocker) => ({
      key: blockerKey(blocker),
      text: blockerText(blocker, p),
      severity: BLOCKER_SEVERITY[blocker],
    })),
    // The `types` sentence, unchanged, where it blocks nothing: the ring is
    // finished and finds nothing, while another input runs the analysis. Its
    // own key, because it is a different condition from the blocker, and
    // information rather than the blocker's error (#579; record 0210):
    // nothing is held up, so the badge must not read red for it.
    ...(p.ringIgnored
      ? [
          {
            key: 'ring:types',
            text: blockerText('types', p),
            severity: 'info' as const,
          },
        ]
      : []),
    // The same sentence the N/A cells' hover text shows, from one constant,
    // so the panel and the table cannot describe one failure two ways.
    ...(p.wildfireCheckFailed && !p.loading
      ? [
          {
            key: 'fire:unavailable',
            text: FIRE_UNAVAILABLE_NOTE,
            severity: 'error' as const,
          },
        ]
      : []),
    // The closure check's failure on the same terms, and from the same
    // constant its N/A cells' hover reads (#550).
    ...(p.closureCheckFailed && !p.loading
      ? [
          {
            key: 'closure:unavailable',
            text: CLOSURE_UNAVAILABLE_NOTE,
            severity: 'error' as const,
          },
        ]
      : []),
    // The map itself, which says nothing about the analysis but is the one
    // place a reader would otherwise learn why the map is blank (#580). Keyed
    // on its condition like every derived line, and gone once the style loads.
    ...(p.basemapFailed
      ? [{ key: 'map:style', text: BASEMAP_FAILED_NOTE, severity: 'error' as const }]
      : []),
    // Each pod layer that is on and failing (record 0344), in the sentence
    // its fetch throws, so an empty layer no longer reads as a quiet one.
    // A warning: the layer is missing, and nothing else is wrong.
    ...LAYER_FAILURES.filter((f) => f.layers.some((layer) => p.failingLayers?.has(layer))).map((f) => ({
      key: f.key,
      text: f.text,
      severity: 'warn' as const,
    })),
    // A list picked beside List search that did not arrive (#838; record
    // 0263): the reader asked for rows and the box stayed as it was, so the
    // line opens the list the way the map's does. Gone when the next pick
    // lands.
    ...(p.presetListFailed
      ? [{ key: 'list:failed', text: PRESET_LIST_FAILED_NOTE, severity: 'error' as const }]
      : []),
    ...(aqiNoteActive
      ? [
          {
            key: AQI_NOTE_KEY,
            text: AQI_UNAVAILABLE,
            severity: 'warn' as const,
          },
        ]
      : []),
    // Approved by the maintainer on #803 (2026-10-27).
    ...(aqiPartialActive
      ? [
          {
            key: AQI_PARTIAL_KEY,
            text: 'Air quality data is missing for some destinations.',
            severity: 'warn' as const,
          },
        ]
      : []),
    ...(cloudFailedActive
      ? [{ key: CLOUD_UNAVAILABLE_KEY, text: CLOUD_DATA_UNAVAILABLE, severity: 'warn' as const }]
      : []),
    // Keyed on the condition, not the count, so one dismissal holds while the
    // reader changes the ring or the window (#849).
    ...(p.hasReport && (p.glacierRows ?? 0) > 0
      ? [{ key: 'snow:glacier', text: glacierNote(p.glacierRows ?? 0), severity: 'info' as const }]
      : []),
  ]
}
