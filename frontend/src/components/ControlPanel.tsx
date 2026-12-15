import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { SortBy } from '../types'
import DestinationsSection, { type DestinationsInputs } from './DestinationsSection'
import ForecastSection from './ForecastSection'
import MetricsTable from './MetricsTable'
import PanelFooter from './PanelFooter'
import type { SectionFold } from './PanelSection'
import type { PanelSectionId } from '../utils/controlsSummary'
import { parseCustomCsv } from '../utils/customDestinations'
import { distinctRows } from '../utils/customList'
import { CARD, CARD_SECTION, CONTROLS_SHEET, DESK_CARD, PANEL_BODY, PANEL_HEADER, PANEL_SECTIONS, TEXT } from '../styles'
import { useScrollShadows } from '../hooks/useScrollShadows'
import type { PanelMessages } from '../hooks/usePanelMessages'
import { MetricFamily } from '../metrics'
import { Constraints } from '../utils/analysis/clientAnalyze'
import { type AutoAnalyzeStep, autoAnalyzeStep } from '../utils/analysis/analyzeGate'
import { ForecastSelection } from '../utils/calendar/calendar'
import { type ForecastModelOption } from '../hooks/useCapabilities'
import { logoUrl } from '../logo'
import type { ChartMetric, ChartMetrics } from '../utils/chart/chartData'
import type { TripHours } from '../utils/score/windowScore'

// The panel's frame: the header, the three sections and the footer, and the
// state they share. Each section is its own component taking only the inputs
// it draws. Every message the panel has to say is composed in
// `utils/panelMessages.ts` and held by `usePanelMessages` above the panel,
// since Analyze on the map reads it too (record 0377): the footer draws the
// document links.

// Each field that one section alone draws is described on that section's own
// props, beside the code that reads it.

/**
 * A desk's card around the panel (#825; record 0363): whether it is open, and
 * which of the three sections are. Shut, everything is hidden rather than
 * unmounted, so the panel's state and a link's run on open outlive a close.
 */
export interface PanelCard {
  open: boolean
  /** Whether a section is open; each opens and collapses on its own (`useCardSections`). */
  isOpen: (id: PanelSectionId) => boolean
  /** Opens a section, or collapses it if it is open, leaving the others as they are. */
  onSection: (id: PanelSectionId) => void
}
interface Props {
  /** The Destinations section's inputs, handed through whole (`DestinationsSection`). */
  destinations: DestinationsInputs
  // What the analysis asks about: the current hour, or days off the calendar.
  // One value rather than a mode plus three sets of timestamps (#166), so there
  // is no dormant state to preserve across a switch.
  selection: ForecastSelection
  setSelection: (s: ForecastSelection) => void
  limit: number
  setLimit: (n: number) => void
  sortBy: SortBy
  setSortBy: (s: SortBy) => void
  sortDesc: boolean
  setSortDesc: (d: boolean) => void
  byScore: boolean
  onRankByScore: () => void
  tripHours: TripHours
  setTripHours: (h: TripHours) => void
  rowKeys: Record<MetricFamily, SortBy>
  // Whether the panel's When selection is one hourly stamp, handed through to
  // the Metrics table. It reads the selection and not the analyzed report,
  // because the table's dropdowns must follow a When switch before Analyze.
  pointSample: boolean
  constraints: Constraints
  setConstraints: (c: Constraints) => void
  onClearFilters: () => void
  // Which weather model answers, and the set this deployment offers, from
  // /api/capabilities. A data knob: models disagree, so changing one needs new
  // forecasts rather than a re-presentation of held ones.
  forecastModel: string
  setForecastModel: (id: string) => void
  forecastModels: readonly ForecastModelOption[]
  comparedModels: readonly string[]
  setComparedModels: (ids: string[]) => void
  defaultForecastModel: string
  // Every message the panel has to say and the Analyze gate
  // (`usePanelMessages`): held above the panel, because Analyze and its
  // messages stand on the map (record 0377). The panel reads the gate's
  // parts its sections show.
  messages: PanelMessages
  // The link asked for its analysis to run on open (`analyze=1`) and has not
  // run it yet. Held by App, which owns the URL; decided here, which owns
  // the panel. `onAutoAnalyze` is the click plus the URL cleanup on `run`, and
  // the URL cleanup alone on `drop`.
  autoAnalyze: boolean
  // Whether /api/capabilities has settled AND the limits it clamps have been
  // applied, so the gate below reads the deployment's numbers.
  capabilitiesSettled: boolean
  onAutoAnalyze: (step: Exclude<AutoAnalyzeStep, 'wait'>) => void
  onTutorial: () => void
  tutorialWaits?: boolean
  /** The theme button: in a desk's head where a map card's × stands, and at the end of a phone's footer (record 0416). */
  theme?: ReactNode
  maxLimit: number
  // Live polygon-area gate from /api/capabilities, same contract as maxLimit
  // above: the deployment's number, with a compiled fallback behind it. The
  // polygon block prints it beside an oversized ring's area.
  maxAreaKm2: number
  // How far back the calendar may reach, from /api/capabilities: the archive
  // endpoint's reach, same contract as the two ceilings above.
  archiveDays: number
  // How far ahead air quality reaches, from /api/capabilities: what dims the
  // calendar's later days.
  aqiForecastDays: number
  // A phone, where the panel is the Controls sheet (#696; record 0141): the
  // sheet's own head replaces the logo and the title.
  phone?: boolean
  // The results chart's panels, which each Metrics row's chart toggle draws
  // or takes away (record 0290; `useChartMetrics`).
  charted: ChartMetrics
  onChart: (keys: readonly ChartMetric[], on: boolean) => void
  // A desk's card (record 0363). Absent on a phone, and where the panel is
  // drawn whole with no card around it.
  card?: PanelCard
}

export default function ControlPanel({
  destinations,
  selection,
  setSelection,
  limit,
  setLimit,
  sortBy,
  setSortBy,
  sortDesc,
  setSortDesc,
  byScore,
  onRankByScore,
  tripHours,
  setTripHours,
  rowKeys,
  pointSample,
  constraints,
  setConstraints,
  onClearFilters,
  forecastModel,
  setForecastModel,
  forecastModels,
  comparedModels,
  setComparedModels,
  defaultForecastModel,
  messages,
  autoAnalyze,
  capabilitiesSettled,
  onAutoAnalyze,
  onTutorial,
  tutorialWaits,
  theme,
  maxLimit,
  maxAreaKm2,
  archiveDays,
  aqiForecastDays,
  phone = false,
  charted,
  onChart,
  card,
}: Props) {
  // A line pasted twice is one destination, and the count says so (#579).
  // Parsed once per change for the count; the gate reads App's parse.
  const customCount = useMemo(() => distinctRows(parseCustomCsv(destinations.customCsv)).length, [destinations.customCsv])
  const { analyzeEnabled, areaTooLarge, modelDisabled, unanswered } = messages

  // A link's run on open is decided from here rather than from App because the
  // panel is what the link opens on. The ref keeps it to once per panel even
  // if a render lands before App has cleared `autoAnalyze`. Decided once the
  // limits settle, run or dropped (#803, M3), never left armed for an edit.
  const autoFiredRef = useRef(false)
  useEffect(() => {
    const step = autoAnalyzeStep({
      requested: autoAnalyze,
      capabilitiesSettled,
      gateOpen: analyzeEnabled,
      fired: autoFiredRef.current,
    })
    if (step === 'wait') return
    autoFiredRef.current = true
    onAutoAnalyze(step)
    // `onAutoAnalyze` is left out on purpose: it is a new function on every
    // App render, and listing it would re-run this on every render for nothing.
    // The flags above are what can change the answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAnalyze, capabilitiesSettled, analyzeEnabled])

  // The body's scroll shadows, for the browsers whose CSS cannot tell on its
  // own whether there is more above or below (#697).
  const bodyRef = useRef<HTMLDivElement>(null)
  useScrollShadows(bodyRef)

  // At a desk the footer is fixed under the scrolling body; on a phone it is
  // the body's last child (#696; record 0141).
  // The theme button stands in a desk's head, where a map card's × does
  // (record 0416), and ends a phone's footer, whose sheet's head holds Done.
  const footer = <PanelFooter onTutorial={onTutorial} tutorialWaits={tutorialWaits} phone={phone} theme={phone ? theme : undefined} />

  // A shut card draws nothing; its parts stay mounted. Each hidden part is
  // inert too, which is how the focus hand-off knows a control inside can no
  // longer hold the keyboard (`useFocusHandoff`): the browser
  // moves the focus off a hidden element only at its next frame.
  const shut = card !== undefined && !card.open
  const fold = (id: PanelSectionId): SectionFold | undefined =>
    card && { open: card.isOpen(id), onToggle: () => card.onSection(id) }

  return (
    // The panel a menu opened in it stays inside (`usePopover`, record 0201):
    // the model list lines up with its field's right edge rather than
    // spilling over the map. `min-h-0` so a card shorter than its sections
    // scrolls its body rather than running past the map's foot.
    <div data-menu-bound="" className="flex flex-col h-full min-h-0">
      {/* Header, at a desk: a phone's sheet carries its own (`AppDrawer`). */}
      {!phone && (
        // The map card's head band, its corners the card's (`CARD.head`,
        // record 0416), with the theme button where a map card's × stands.
        <div inert={shut} className={shut ? 'hidden' : `relative ${CARD.head} flex flex-shrink-0`}>
          <img
            src={logoUrl}
            alt=""
            width={256}
            height={256}
            className={PANEL_HEADER.logo}
          />
          <div className={PANEL_HEADER.title}>
            <h1 className={TEXT.appTitle}>Bluebird Forecast</h1>
            <p className={TEXT.caption}>Weather Window Finder</p>
          </div>
          <div className={CARD.corner}>{theme}</div>
        </div>
      )}

      <div
        // The room between sections, set by the stack rather than by each
        // section (record 0360), so a section added later cannot forget its
        // gap or add a second one.
        ref={bodyRef}
        inert={shut}
        className={
          shut
            ? 'hidden'
            : card
              ? `${DESK_CARD.body} ${CARD_SECTION.stack}`
              : `${PANEL_BODY} ${PANEL_SECTIONS} ${phone ? CONTROLS_SHEET.body : ''}`
        }
      >
        {/* Destinations: every way of naming them, as chips in one
            field, unioned into a single ranked report */}
        <DestinationsSection
          {...destinations}
          areaTooLarge={areaTooLarge}
          maxAreaKm2={maxAreaKm2}
          parsedCount={customCount}
          phone={phone}
          fold={fold('destinations')}
        />

        {/* which model answers, and over which hours. One calendar,
            replacing the three mutually exclusive modes and their four
            date/time pairs (#166); the model above it bounds how far the
            calendar reaches. */}
        <ForecastSection
          forecastModel={forecastModel}
          setForecastModel={setForecastModel}
          forecastModels={forecastModels}
          comparedModels={comparedModels}
          setComparedModels={setComparedModels}
          defaultForecastModel={defaultForecastModel}
          modelDisabled={modelDisabled}
          selection={selection}
          setSelection={setSelection}
          archiveDays={archiveDays}
          aqiForecastDays={aqiForecastDays}
          phone={phone}
          fold={fold('forecast')}
        />

        <MetricsTable
          sortBy={sortBy}
          setSortBy={setSortBy}
          sortDesc={sortDesc}
          setSortDesc={setSortDesc}
          byScore={byScore}
          onRankByScore={onRankByScore}
          tripHours={tripHours}
          setTripHours={setTripHours}
          rowKeys={rowKeys}
          pointSample={pointSample}
          constraints={constraints}
          setConstraints={setConstraints}
          onClearFilters={onClearFilters}
          limit={limit}
          setLimit={setLimit}
          maxLimit={maxLimit}
          unanswered={unanswered}
          phone={phone}
          charted={charted}
          onChart={onChart}
          fold={fold('metrics')}
        />

        {/* A phone's footer is the document links, the last thing in the
            body, read only by a reader who scrolls to it: the sheet spends no
            fixed height on it, and Analyze and its count are the map's. */}
        {phone && footer}
      </div>

      {!phone && (
        <div inert={shut} className={shut ? 'hidden' : 'flex-shrink-0'}>
          {footer}
        </div>
      )}
    </div>
  )
}
