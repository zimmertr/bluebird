/**
 * The guided tutorial's steps (#536): what each one points at, what it says,
 * and which side of the app it lives on. Pure data, so the suite can prove
 * every anchor is a real control without a page: `tourSteps.test.ts` reads
 * the component sources as text and fails an anchor that appears nowhere, or
 * twice. The copy is TJ's, verbatim (2026-09-29; the Chart card 2026-10-14;
 * the Messages card 2026-10-21; the Panels, Panel layout and Pinned hours
 * cards 2026-11-03; the Metrics card's new text and the Bluebird score card
 * 2026-12-09, PR 1048; the Summary card 2026-12-19, #956).
 *
 * One card per panel section rather than one per control. A card per control
 * was built and cut the same day: numbered cards read as steps to take in
 * order, so four destination methods read as four things to do, and a lead
 * card saying "or" made the four after it say the list twice.
 *
 * The Messages card (#786, the maintainer 2026-10-21) points at the count on
 * the Analyze button and the list it opens, over a demonstration
 * (`tour/demoMessages.ts`): a reader's own messages may be none, and the
 * maintainer wants every tour to explain them, so the card always runs.
 */

import { PANEL_SECTIONS, type PanelSectionId } from './controlsSummary'

/** The attribute a component marks its control with. */
export const TOUR_ATTR = 'data-tour'

/**
 * The path that opens the app with the tour running, so a link can start it
 * (TJ, 2026-09-29). Spelled again as the route in `backend/app/main.py` that
 * serves the app's own page there; `tourSteps.test.ts` reads that file.
 */
export const TUTORIAL_PATH = '/tutorial'

type TourPlace = 'panel' | 'map'

/**
 * What a step has to bring on screen before it can point at it. `layers`
 * opens the Layers menu, so the card frames the choices rather than a button.
 * `results` shows the results sheet over a demonstration report, because a
 * first-visit tour runs before any analysis and the sheet is otherwise empty;
 * the Bluebird score card keeps it, to point at the score's column.
 * `summary` turns that sheet to its Summary (#956).
 * `chart` turns that sheet to its chart with the readout standing on the
 * window's middle hour, as a resting finger shows it (#696).
 * `marker` flies to one of that report's markers and opens its popup.
 * `messages` greys Analyze under a demonstration's count and holds the list
 * open over it.
 * `panels` draws that chart as four panels, the ranked metric and the three
 * the + would add, so the card is read beside what the + gives (#850).
 * `layout` holds a desk's Panel layout menu open over those four panels.
 * `pins` stands two of the window's hours pinned as cards in a desk's plot.
 */
type TourReveal = 'layers' | 'messages' | 'results' | 'summary' | 'chart' | 'panels' | 'layout' | 'pins' | 'marker'

/**
 * How the spotlight fits its target. `section` is one of the controls' three,
 * at the panel's full width with the same room above it as below; `column` is
 * a table's column, from the heading that carries the anchor down to the last
 * row in view; `box` is
 * the target's own box, for a surface that carries its own edges (the results
 * sheet, the panel footer); `control` is the box with a few pixels of breath,
 * for a control and its menu, or a popup.
 */
export type TourSpot = 'section' | 'column' | 'box' | 'control'

export interface TourStep {
  /** The `data-tour` value on the target element. */
  anchor: string
  title: string
  text: string
  /** Which side of a phone's layout holds the target: the drawer or the map. */
  place: TourPlace
  /** How the spotlight fits the target; `box` when unsaid. */
  spot?: TourSpot
  /** What the step opens first; its anchor is absent until it does. */
  reveal?: TourReveal
  /**
   * Further anchors the spotlight frames together with the target. The Layers
   * menu is absolutely positioned, so its button's box does not grow to hold
   * it, and a spotlight over the button alone leaves the menu in the dark.
   */
  frames?: readonly string[]
  /**
   * An anchor this target may run beneath. The spotlight stops at its top
   * edge, so only the part of the target a reader can see is lit: the
   * marker's popup under the results sheet on a short screen.
   */
  under?: string
  /**
   * An anchor the card stands clear of, as if the light framed it too: the
   * light frames the control and the card keeps off what the control
   * changes. The Panels card lights the picker row and keeps off the four
   * panels under it, which a card below the row stood over (#850).
   */
  keepClear?: string
  /**
   * The step's target is drawn at a desk alone, so a phone's tour leaves the
   * step out (#850): a phone stacks the panels in one column and has no
   * Panel layout button, and its finger pins nothing.
   */
  deskOnly?: boolean
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    anchor: 'destinations',
    spot: 'section',
    title: 'Destinations',
    text: 'Provide a list of destinations to compare by searching by name, selecting a point on the map, picking a list or pasting your own coordinates, or drawing a polygon to include every destination inside it.',
    place: 'panel',
  },
  {
    anchor: 'forecast',
    spot: 'section',
    title: 'Forecast',
    text: 'Set the weather model and the date and time to forecast. Different models have different strengths and weaknesses.',
    place: 'panel',
  },
  {
    anchor: 'metrics',
    spot: 'section',
    title: 'Metrics',
    text: 'Destinations rank by their Bluebird score unless you pick a metric. Set a lowest or highest value to hide destinations outside it.',
    place: 'panel',
  },
  {
    // The whole button, its message count included (TJ, 2026-12-15), where
    // the Messages card after it lights the count alone.
    anchor: 'analyze-split',
    spot: 'control',
    title: 'Analyze',
    text: 'Fetch the forecast for every destination and rank them.',
    // Analyze stands on the map at either width (record 0377): the end of a
    // desk's chip row, and a phone's button, which the Controls sheet stands
    // over, so the step lowers the sheet.
    place: 'map',
  },
  {
    anchor: 'messages',
    spot: 'control',
    title: 'Messages',
    text: 'The number on Analyze counts messages about your settings. Select it to read them. While Analyze is greyed out, something must be fixed before it can run, and the messages say what.',
    // On Analyze's count at either width, so it lives where that step does.
    place: 'map',
    reveal: 'messages',
    frames: ['messages-list'],
  },
  {
    anchor: 'layers',
    spot: 'control',
    title: 'Layers',
    text: 'Enable or disable drawing additional information on the map.',
    place: 'map',
    reveal: 'layers',
    frames: ['layers-menu'],
  },
  {
    anchor: 'results',
    title: 'Results',
    text: 'After analysis, the selected destinations are ranked by your chosen metric and constraints.',
    place: 'map',
    reveal: 'results',
  },
  {
    // The score's column in the demonstration's table, which is scored like
    // a real report (PR 1048), so the card is read beside the numbers it
    // explains.
    anchor: 'score',
    spot: 'column',
    title: 'Bluebird score',
    text: 'Every destination starts at 100 and loses points for cloud, wind, precipitation, poor air and cold or heat during its best stretch of daylight. Select a marker to see where its points went.',
    place: 'map',
    reveal: 'results',
  },
  {
    anchor: 'summary',
    title: 'Summary',
    text: "Switch to Summary to read the forecast in plain words. Each card shows a destination's best hours, its weather and any warnings nearby.",
    place: 'map',
    reveal: 'summary',
  },
  {
    anchor: 'chart',
    title: 'Chart',
    text: "Switch to the chart to compare every destination's forecast hour by hour. Select an hour to read every value at that moment.",
    place: 'map',
    reveal: 'chart',
  },
  {
    anchor: 'chart-panels',
    spot: 'control',
    keepClear: 'chart',
    title: 'Panels',
    text: 'Add a panel to chart another metric, up to four. Each one reads the same hours, so the metrics line up for comparison.',
    place: 'map',
    reveal: 'panels',
  },
  {
    anchor: 'chart-layout',
    spot: 'control',
    keepClear: 'chart',
    title: 'Panel layout',
    text: 'Pick a layout to arrange the panels. Drag the gap between two panels to resize them, or double-press it to even them out.',
    place: 'map',
    reveal: 'layout',
    // The menu is portalled to the body, so the button's box does not hold it.
    frames: ['chart-layout-menu'],
    deskOnly: true,
  },
  {
    anchor: 'chart-pins',
    title: 'Pinned hours',
    text: 'Select an hour to pin its reading as a card you can move, size and sort. Pin more hours to compare them side by side.',
    place: 'map',
    reveal: 'pins',
    // The anchor is the layer the two cards stand on, which is the chart's
    // own size, so the light stands where the Chart card's did, and appears
    // with the cards.
    deskOnly: true,
  },
  {
    anchor: 'marker',
    spot: 'control',
    under: 'results',
    title: 'Markers',
    text: 'Select a marker on the map to see a summary of the forecast for that destination.',
    place: 'map',
    reveal: 'marker',
  },
]

/**
 * Whether a phone's tour cuts to this step rather than moving to it (#800,
 * record 0498): the Results card and every card after it. Those steps mount
 * the results and what they show, which took 0.75 to 2 s to settle with the
 * motion on, up to 3.8 s on a slow phone, and the Results card still covered
 * more than half its path in one frame. The panel cards before it settle
 * with the motion on as fast as a desk's (record 0214's band), so they glide
 * and slide on a phone as at a desk. A step this list does not hold moves.
 */
export function cutsOnPhone(step: Pick<TourStep, 'anchor'>): boolean {
  const at = TOUR_STEPS.findIndex((s) => s.anchor === step.anchor)
  return at !== -1 && at >= TOUR_STEPS.findIndex((s) => s.anchor === 'results')
}

// What a desk's controls card holds (record 0363): its three sections.
// Analyze and its count stand on the map (record 0377).
const DESK_CARD_ANCHORS: ReadonlySet<string> = new Set(PANEL_SECTIONS)

/**
 * What a step needs of the controls. At a desk they are a card over the map
 * that the reader may have shut, so a step whose target stands in it needs it
 * open, and every other step leaves it as it is: `null`. On a phone they are
 * a sheet that covers the map, so a panel step needs it open and a map step
 * needs it closed.
 */
export function stepLayout(step: TourStep, isDesktop: boolean): { drawerOpen: boolean | null } {
  if (isDesktop) return { drawerOpen: DESK_CARD_ANCHORS.has(step.anchor) ? true : null }
  return { drawerOpen: step.place === 'panel' }
}

/**
 * The section of a desk's controls card a step lights, which the card shows
 * open for the step (record 0363), or null for a step that lights none.
 */
export function stepSection(step: TourStep): PanelSectionId | null {
  return PANEL_SECTIONS.find((id) => id === step.anchor) ?? null
}

/** The selector that finds a step's target. */
export function anchorSelector(anchor: string): string {
  return `[${TOUR_ATTR}="${anchor}"]`
}
