import { useMemo, useRef } from 'react'
import ForecastCalendar from './ForecastCalendar'
import ModelPicker from './ModelPicker'
import { CONTROL_W, TEXT } from '../styles'
import type { ForecastSelection } from '../utils/calendar/calendar'
import { modelForecastHours, type ForecastModelOption } from '../hooks/useCapabilities'
import PanelSection, { type SectionFold } from './PanelSection'
import { comparedExtra } from '../utils/model/modelSelection'
import { controlsSummary, forecastSummary } from '../utils/controlsSummary'

interface Props {
  // Which weather model answers, and the set this deployment offers, from
  // /api/capabilities.
  forecastModel: string
  setForecastModel: (id: string) => void
  forecastModels: readonly ForecastModelOption[]
  // The extra models the chart draws beside the ranking one (#232). Ticked in
  // the same list the ranking model is chosen from, because it is the same
  // reading: which model answers, and which others to see it against.
  comparedModels: readonly string[]
  setComparedModels: (ids: string[]) => void
  // Which of them the server would use if asked for none. Marked in the list so
  // a reader who has wandered off it can find the way back; the ordering alone
  // cannot say it, since best-first and default-first need not agree.
  defaultForecastModel: string
  // The selected window is one the archive answers, where no model applies.
  modelDisabled: boolean
  selection: ForecastSelection
  setSelection: (s: ForecastSelection) => void
  // How far back and how far ahead (in air quality) the calendar draws, both
  // published by /api/capabilities.
  archiveDays: number
  aqiForecastDays: number
  // A phone, where the model list opens as a bottom sheet (record 0136) and
  // the calendar stands in the tab (record 0429).
  phone?: boolean
  // A desk's card opens and collapses the section under its heading (record 0363).
  fold?: SectionFold
  /** On a phone, whether the section's tab is up (record 0427). */
  shown?: boolean
  /** Whether a phone's Controls sheet is up, which the calendar in it follows as it shuts. */
  sheetUp?: boolean
}

/**
 * The panel's second section: which model answers, and over which hours. It
 * says nothing of its own; every message about the window is a line in the
 * list the Analyze button's count opens.
 */
export default function ForecastSection({
  forecastModel,
  setForecastModel,
  forecastModels,
  comparedModels,
  setComparedModels,
  defaultForecastModel,
  modelDisabled,
  selection,
  setSelection,
  archiveDays,
  aqiForecastDays,
  phone = false,
  fold,
  shown,
  sheetUp,
}: Props) {
  const forecastHours = modelForecastHours(forecastModels, forecastModel)
  // The Model row, which the model list spans (record 0134).
  const modelRowRef = useRef<HTMLDivElement>(null)
  // Memoized because the calendar's grid hangs off it: a new object on every
  // render would rebuild the month grid on every keystroke in the panel.
  const band = useMemo(
    () => ({ forecastHours, pastDays: archiveDays, aqiDays: aqiForecastDays }),
    [forecastHours, archiveDays, aqiForecastDays],
  )

  return (
    <PanelSection
      data-tour="forecast"
      heading="Forecast"
      fold={fold}
      shown={shown}
      dense
      summary={forecastSummary(
        controlsSummary(
          selection,
          forecastModels,
          forecastModel,
          comparedExtra(forecastModel, comparedModels, modelDisabled ? 'archive' : null),
        ),
      )}
    >

      {/* Above the calendar rather than in Options, because it bounds the
          calendar: the grid below redraws when this changes, and a control
          whose effect is the next control down belongs beside it. A data
          knob either way — sort, limit and the bounds re-present held
          rows, while a different model is different numbers. Ordered longest-reach-first by the server. */}
      <div ref={modelRowRef} className={`flex items-center gap-2 ${phone ? 'min-h-8' : 'mb-3'}`}>
        {/* Label beside its control, like every other row in the panel.
            The trigger is a button carrying its own aria-label, not an
            input, so this is a span with nothing to point `htmlFor` at.
            A narrow trigger costs the list nothing: the list takes this
            row's width, under the label (record 0201). */}
        <span className={`${TEXT.control} flex-1`}>Model</span>
        <div className={`relative ${CONTROL_W}`}>
          {/* A model named by a link but not offered here still has to
              appear, or the control would silently show a different model
              than the one about to be requested. */}
          <ModelPicker
            models={
              forecastModels.some((m) => m.id === forecastModel)
                ? forecastModels
                : [
                    {
                      id: forecastModel,
                      label: forecastModel,
                      summary: '',
                      finestGridKm: 0,
                      forecastHours: 0,
                      regional: false,
                      blend: false,
                      domain: null,
                    },
                    ...forecastModels,
                  ]
            }
            value={forecastModel}
            defaultId={defaultForecastModel}
            onChange={setForecastModel}
            compared={comparedModels}
            onComparedChange={setComparedModels}
            disabled={modelDisabled}
            rowRef={modelRowRef}
            sheet={phone}
          />
        </div>
      </div>
      {/* Nothing stands between the model and the calendar or under it:
          every message this section has to make is a line in the list the
          Analyze button's count opens (`utils/panelMessages.ts`). */}
      <ForecastCalendar selection={selection} onChange={setSelection} band={band} inline={phone} sheetUp={sheetUp} />
    </PanelSection>
  )
}
