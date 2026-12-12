import { Fragment } from 'react'
import type { SyntheticEvent } from 'react'
import { SortBy } from '../types'
import {
  ACCENT,
  BUTTON_SECONDARY,
  CHOICE_INPUT,
  CHOICE_ROW,
  DISABLED,
  FIELD_NUMERIC,
  METRICS_GRID,
  METRIC_HEAD_GAP,
  METRIC_BOX_W,
  METRIC_CHART,
  METRIC_LABEL_PITCH,
  MUTED,
  SEGMENT_FILL,
  SEGMENT_DIVIDER,
  SEGMENT_IDLE,
  SEGMENT_ITEM,
  SELECT_W_AGGREGATE,
  TEXT,
} from '../styles'
import { MenuSelect } from './Menu'
import PanelSection, { type SectionFold } from './PanelSection'
import { ScoreInfoButton } from './ScoreInfo'
import { IconChart } from './icons'
import { useShiftRange } from '../hooks/useShiftRange'
import { SCORE_COL } from '../utils/tableColumns'
import { shiftHeld } from '../utils/rangeSelect'
import { MAX_CHART_PANELS, rankedChartMetric, type ChartMetric, type ChartMetrics } from '../utils/chart/chartData'
import {
  AGGREGATE,
  FAMILY_KEYS,
  MetricFamily,
  NOUN,
  RANKED_FAMILIES,
  UNIT,
  familyOf,
  rankingTitle,
  windowAggregate,
} from '../metrics'
import { Constraints, hasConstraints } from '../utils/analysis/clientAnalyze'
import { FAMILY_BOUNDS, invertedFamilies } from '../utils/constraints'
import { TRIP_HOURS, type TripHours } from '../utils/score/windowScore'
import { ALL_ANSWERED, type UnansweredMetrics } from '../utils/metricReach'
import { DEFAULT_LIMIT, clampLimit } from '../utils/urlState'

// The app's core question: "top N peaks by <metric's aggregate>, lowest or
// highest". Each row is a metric; which of its aggregate columns it ranks by
// is the row's dropdown (#291), so the label is the bare noun and the
// reduction lives in the control beside it.

// The two cells of a filter row, and what an empty one says it is for.
//
// The bounds label themselves rather than sitting under a heading row: that row
// cost a line of vertical space and pushed the first control twice as far below
// the section heading as every other section's. A filled cell drops its placeholder,
// by which point its position has said the same thing four rows running.
// Why raising this costs nothing: the cap trims what is LISTED, never what is
// fetched. Every destination in the area is forecast either way, which is also
// why the table's header can say "N of M" without a second analysis.
const LIMIT_NOTE =
  'Only limits how many destinations are added to the results. All destinations are still forecasted.'

const EDGES = [
  ['lower', AGGREGATE.minimum],
  ['upper', AGGREGATE.maximum],
] as const

// What each bound box compares, per ranked metric. The box columns are headed
// with the two aggregate names because for most rows that is literally what
// they are: the wind, temperature and freezing-level rows bound each row's own
// extremes, so a ceiling of 20 on the wind row holds the table's windiest-hour
// column at or below 20. Two cells stretch that reading, deliberately.
// Precipitation and snowfall are bounded on the window TOTAL in both columns,
// because a per-hour floor would be 0.000 almost everywhere and the noun
// already means the total in its aggregate dropdown. And the air-quality floor reads the
// worst hour too, there being no other aggregate to read.
//
// The hint is the accessible name's second sentence: a floor reads the window's
// best hour and a ceiling its worst, which is the whole design and also the
// thing that looks like a bug the first time a wind floor of 15 empties the
// table — nowhere is continuously windy. The mapping is fixed for the life of
// the app, so it is stated rather than computed.
//
// Which `Constraints` field each box edits is `FAMILY_BOUNDS` in
// `constraints.ts`, the table the gate's order check reads too (#803).
//
// `note` is the tooltip on the one row whose value can genuinely be missing —
// air quality past its ~5-day horizon. The absence is no evidence of bad
// conditions, so the row is not filtered out. Read the tooltip note in
// docs/STYLES.md before copying this pattern: an approved exception, not a
// new tool.
const BOUNDS: Record<
  MetricFamily,
  {
    id: string
    step: number
    hint: readonly [string, string]
    note?: string
  }
> = {
  precip: {
    id: 'precipitation',
    step: 0.01,
    hint: ['The total over the window must be at least this.', 'The total over the window must be at most this.'],
  },
  wind: {
    id: 'wind',
    step: 1,
    hint: ['The calmest hour must be at least this.', 'The windiest hour must be at most this.'],
  },
  temp: {
    id: 'temperature',
    step: 1,
    hint: ['The coldest hour must be at least this.', 'The hottest hour must be at most this.'],
  },
  freeze: {
    id: 'freezing-level',
    step: 100,
    hint: ['The lowest hour must be at least this.', 'The highest hour must be at most this.'],
  },
  // Precipitation's sentences word for word, because it bounds the same
  // thing: the window total at both ends (#678). A tenth of an inch per step
  // rather than a hundredth, because snow is reported in tenths.
  snowfall: {
    id: 'snowfall',
    step: 0.1,
    hint: ['The total over the window must be at least this.', 'The total over the window must be at most this.'],
  },
  // The temperature's sentences with a day for an hour, because the depth is
  // read once a day (#849): a floor on the shallowest day, a ceiling on the
  // deepest.
  snow_depth: {
    id: 'snow-depth',
    step: 1,
    hint: ['The shallowest day must be at least this.', 'The deepest day must be at most this.'],
  },
  // The cloud row reuses the freezing level's sentences word for word,
  // because it bounds the same thing: a floor on the window's lowest hour and
  // a ceiling on its highest (#117, #670).
  cloud_deck: {
    id: 'cloud-deck',
    step: 100,
    hint: ['The lowest hour must be at least this.', 'The highest hour must be at most this.'],
  },
  aqi: {
    id: 'air-quality',
    note: 'Destinations with no air quality forecast are included.',
    hint: ['The worst hour must be at least this.', 'The worst hour must be at most this.'],
    step: 1,
  },
}

// Every numeric box in the Metrics grid, in one shape so a new box cannot pick
// its own height or inset: py-0.5 matches the dropdown and the segment beside
// it. Only the width differs, and only because the grid gives a box either one
// column or two.
const METRIC_BOX_SHAPE = `${FIELD_NUMERIC} px-2 py-0.5 text-center`
/** A bound: one box column, paired with its opposite edge on the same row. */
const METRIC_BOX = `${METRIC_BOX_SHAPE} ${METRIC_BOX_W}`
/**
 * The results cap: both box columns, because it is one number rather than a
 * floor and a ceiling, and half a row of empty grid beside it read as a missing
 * control (TJ, 2026-09-14). `w-full` rather than a width of its own, so it
 * tracks the two columns and their gap however wide METRIC_BOX_W becomes.
 */
const METRIC_BOX_WIDE = `${METRIC_BOX_SHAPE} w-full`

// What an empty box shows. It is the metric's unit for four of the five rows,
// which is where the unit went when the labels lost the room to carry it.
//
// The US AQI has no unit: it is a dimensionless index, and `metrics.ts` says so
// by giving it an empty string — a decision that belongs to the table headers,
// which read `UNIT` through `metricLabel` and must not grow an `AQI (US)`
// (#176). So the fallback lives here rather than there. An empty box in a
// column of five filled ones read as a control that had lost its label, and the
// metric's own name is what goes in it (TJ, 2026-09-14). Lower case like every
// unit beside it, because in this column it is doing a unit's job.
const BOX_PLACEHOLDER: Record<MetricFamily, string> = {
  ...UNIT,
  aqi: 'aqi',
}

// The score's row bounds the window score at both ends, 0 to 100, and its
// empty box names the score the way the air-quality row's names its index,
// there being no unit to show (record 0365).
const SCORE_BOUNDS = {
  id: 'score',
  hint: ['The score must be at least this.', 'The score must be at most this.'],
} as const

// Where the metric rows have their aggregate, the score's row has the length
// of the stretch of daylight it reads (record 0361): the same menu, the
// lengths in hours.
const TRIP_OPTIONS = TRIP_HOURS.map((hours) => ({ value: String(hours), label: `${hours} hr` }))

// The order a Shift range walks the chart toggles in: the score's row, then
// the metrics', as they stand in the table.
const CHART_ROWS: readonly ChartMetric[] = ['score', ...RANKED_FAMILIES]

// Each row's aggregate menu at a desk (record 0201): the keys its family
// ranks by, in the words the native select's options carried.
const AGGREGATE_OPTIONS = Object.fromEntries(
  RANKED_FAMILIES.map((family) => [
    family,
    FAMILY_KEYS[family].map((key) => ({ value: key, label: windowAggregate(key) })),
  ]),
) as Record<MetricFamily, { value: SortBy; label: string }[]>

// The ranking's two directions, by the word each half of the segment shows,
// which the section's summary line repeats (record 0363).
const DIRECTIONS = [
  { desc: false, label: 'Lowest' },
  { desc: true, label: 'Highest' },
] as const

interface Props {
  sortBy: SortBy
  setSortBy: (s: SortBy) => void
  sortDesc: boolean
  setSortDesc: (d: boolean) => void
  /** Whether the score ranks the field in place of a metric (record 0359). */
  byScore: boolean
  /** Rank by the score. A metric's radio or a direction lets go of it. */
  onRankByScore: () => void
  /** How long a stretch of daylight the score reads (record 0361). */
  tripHours: TripHours
  setTripHours: (h: TripHours) => void
  // Each metric row's aggregate choice (#291), active row included. App owns
  // the invariant that the active family's entry equals sortBy; changing any
  // row's dropdown goes through setSortBy, which is what makes a dropdown
  // change activate its row the way the direction toggle always has.
  rowKeys: Record<MetricFamily, SortBy>
  // Whether the panel's When selection is a single hourly stamp. The aggregate
  // dropdowns hide then, because min, average and maximum of one hour are the
  // same number, the same way the calendar's Hours row hides under a selection
  // that takes no hours. It reads the panel rather than the analyzed report, so
  // the dropdowns follow a When switch before it is analyzed.
  pointSample: boolean
  constraints: Constraints
  setConstraints: (c: Constraints) => void
  // Clears every bound and the results cap. No bound can widen past what the
  // browser holds, so clearing is as live as typing and never needs an Analyze.
  onClearFilters: () => void
  limit: number
  setLimit: (n: number) => void
  // Live ceiling for the results knob, from /api/capabilities (falls back to
  // the compiled analysis cap).
  maxLimit: number
  // A phone (#696), where the aggregate's menu opens as a bottom sheet; a
  // desk's opens the one menu's card (records 0201 and 0252).
  phone?: boolean
  // The metrics the selected window and models cannot answer (#803,
  // `unansweredMetrics`): each one's row greys, the way a Layers row greys
  // outside its coverage. The grey row is the whole message; the line that
  // blocks a ranking on one is the Analyze button's.
  unanswered?: UnansweredMetrics
  // The results chart's panels (`useChartMetrics`), and the press that draws
  // metrics as panels or takes them away (records 0290 and 0365). Any of them,
  // the score's included, can be taken away.
  charted: ChartMetrics
  onChart: (keys: readonly ChartMetric[], on: boolean) => void
  // A desk's card opens and collapses the section under its heading (record 0363).
  fold?: SectionFold
}

/**
 * The panel's third section: the ranking and the bounds in one table. Every
 * knob here is a presentation knob, so nothing in it needs an Analyze.
 */
export default function MetricsTable({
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
  limit,
  setLimit,
  maxLimit,
  phone = false,
  unanswered = ALL_ANSWERED,
  charted,
  onChart,
  fold,
}: Props) {
  // What Clear filters offers to undo, and therefore whether it is enabled.
  // The button is always drawn: a control that appears and disappears moves
  // everything under it and has to be found again, where a disabled one stays
  // where the reader last saw it (TJ, 2026-09-14). The results cap counts even
  // though it bounds nothing: it is one of the seven knobs in the table, a
  // reader who typed a number there looks for the same way back as for a
  // bound, and leaving it out meant the one control the button skipped was the
  // one sitting right above it.
  //
  // A value an inert box holds counts too (#803). A greyed box cannot be
  // typed in, so this button is the one way to empty it, and the number stays
  // on screen; a button that ignored it would leave a value the reader can
  // see and cannot remove.
  const filtersActive = limit !== DEFAULT_LIMIT || hasConstraints(constraints)
  // The rows whose floor is above their ceiling (#803, W7), each pair marked
  // invalid for a screen reader. The panel has no invalid look for a field, so
  // the Analyze button's line is what says it on screen.
  const inverted = new Set(invertedFamilies(constraints))

  // A chart toggle's press, with Shift reaching every row between it and the
  // last one pressed (record 0209). A greyed row a range crosses is left out;
  // past the chart's cap a range draws what fits (`chartFamilies`). The ranked
  // row's chart is held on while it ranks (record 0400, as record 0290 had
  // it), and so is the last one charted, since a chart always has one (record
  // 0390). The table is always open, so the anchor lives as long as the panel
  // does.
  const pressRange = useShiftRange(true)
  const full = charted.length >= MAX_CHART_PANELS
  const greyed = (key: ChartMetric) => key !== 'score' && unanswered.has(key)
  function toggleChart(key: ChartMetric, e: SyntheticEvent) {
    const on = !charted.includes(key)
    const keys = pressRange(CHART_ROWS, key, shiftHeld(e)) as ChartMetric[]
    onChart(
      keys.filter((k) => !greyed(k)),
      on,
    )
  }
  // One row's chart toggle. No title: a tooltip does not exist on touch, and
  // the pressed state is announced. The ranked row's and the last row charted
  // stay lit and take no press (records 0390 and 0400).
  const ranked = rankedChartMetric(sortBy, byScore)
  function chartToggle(key: ChartMetric, name: string, inert: boolean) {
    const drawn = charted.includes(key)
    const held = drawn && (key === ranked || charted.length <= 1)
    return (
      <button
        type="button"
        aria-label={`Show ${name} on the chart`}
        aria-pressed={drawn}
        aria-disabled={held || undefined}
        disabled={inert || (!drawn && full)}
        onClick={(e) => {
          if (!held) toggleChart(key, e)
        }}
        className={`${METRIC_CHART.toggle} ${drawn ? METRIC_CHART.on : METRIC_CHART.off}`}
      >
        <IconChart filled={drawn} />
      </button>
    )
  }

  // Metrics — the ranking and the bounds in one table (#341). One row
  // per metric: its radio, its aggregate dropdown, and its floor and
  // ceiling boxes, so the two questions the panel used to ask in two
  // sections 50px apart in height — "order by what?" and "who
  // qualifies?" — are answered on the same line. The Lowest/Highest
  // choice is ONE segment above the rows rather than one per row: it is
  // a property of the ranking, not of each metric, and four of the five
  // per-row segments were disabled at any moment. The dropdowns hide
  // for a single-hour window, where every aggregate is the same number,
  // and each label spans the empty column so the row keeps one gap.
  //
  // The section reads in two blocks, and nothing is drawn between
  // them. A rule there read as a break the size of the one between whole
  // sections, which is the only thing that weight is allowed to say (TJ,
  // 2026-09-14). Shape and space tell them apart instead: two wide
  // controls saying how the list is ordered and how far down it goes,
  // then METRIC_HEAD_GAP above the two box headings, then the table
  // of the five bounds the ranking can use.
  return (
    <PanelSection
      data-tour="metrics"
      heading="Metrics"
      fold={fold}
      summary={rankingTitle(sortBy, sortDesc, pointSample, byScore)}
    >
      <div className={METRICS_GRID}>
        {/* The one direction. Pressing a half never changes WHICH metric
            ranks; the radios own that. Two grid cells rather than a row of
            its own: the label spans the label and dropdown columns like
            each metric row's label below, and the segment spans the two box columns, so
            it is the boxes' width in both states and every control in the
            section shares their two edges. That is why it wears
            SEGMENT_FILL rather than SEGMENT, whose CONTROL_W would hang
            past the boxes on the left. */}
        <span id="rank-by" className={`${TEXT.control} col-span-2 truncate`}>
          Rank by
        </span>
        <div className={`${SEGMENT_FILL} col-span-2`} role="group" aria-labelledby="rank-by">
          {DIRECTIONS.map((dir, i) => (
            <button
              key={dir.label}
              aria-pressed={!byScore && sortDesc === dir.desc}
              onClick={() => setSortDesc(dir.desc)}
              className={`${SEGMENT_ITEM} ${i > 0 ? SEGMENT_DIVIDER : ''} ${
                !byScore && sortDesc === dir.desc ? ACCENT.fill : SEGMENT_IDLE
              }`}
            >
              {dir.label}
            </button>
          ))}
        </div>
        {/* How many of that order to show, directly under the direction
            that orders it: the two finish one sentence — "the 200 lowest by
            total precipitation" — and neither is a bound, so they sit above
            the table of bounds rather than in it (TJ, 2026-09-14). Being
            the pair of wide controls over a table of narrow ones is what
            separates them; nothing is drawn.

            The ceiling is the live analysis cap from /api/capabilities. The
            default rides as a placeholder, like the boxes below, so
            changing it is one keystroke rather than a select-and-erase.
            Empty means the DEFAULT here, not "no cap" as it does for a
            bound: this knob always has a value, and the row count in the
            table's header says what it is doing. */}
        <label
          htmlFor="max-results"
          className={`${TEXT.control} col-span-2 truncate`}
          title={LIMIT_NOTE}
        >
          {AGGREGATE.maximum} results
        </label>
        <input
          id="max-results"
          type="number"
          min={1}
          max={maxLimit}
          placeholder={String(DEFAULT_LIMIT)}
          value={limit === DEFAULT_LIMIT ? '' : limit}
          onChange={(e) =>
            setLimit(clampLimit(parseInt(e.target.value) || DEFAULT_LIMIT, maxLimit))
          }
          title={LIMIT_NOTE}
          className={`${METRIC_BOX_WIDE} col-span-2`}
        />
        {/* The box columns' headings, the two aggregate names: for most
            rows that is literally what a box bounds (see BOUNDS). The
            unit moved from the label into each box's placeholder, because
            `Freezing level (ft)` does not fit beside a dropdown and two
            boxes; the heading is what says which box is which.

            The row carries the section's one deliberate gap. Padding above
            every cell of it, rather than a margin on one, keeps the four
            columns of the grid in step; it is what tells the two wide
            controls above from the table below now that no rule may (TJ,
            2026-09-14). */}
        {/* What the score is. At a desk it stands beside `Bluebird score`,
            where the 392px card left room for it (TJ, 2026-12-11; record
            0386); a phone's panel, at most 360px, has none, so there it
            stands over the radio in the cell the box headings leave empty
            (the maintainer, 2026-12-10; record 0366). */}
        <div className={`flex col-span-2 ${METRIC_HEAD_GAP}`}>
          {phone && (
            <span className="-ml-1">
              <ScoreInfoButton sheet />
            </span>
          )}
        </div>
        {EDGES.map(([edge, aggregate]) => (
          <span
            key={edge}
            className={`${TEXT.caption} ${METRIC_HEAD_GAP} text-center`}
            aria-hidden="true"
          >
            {aggregate}
          </span>
        ))}
        {/* The score's row (records 0359 and 0365), the first of the radios
            and the one a new visit opens on. It ranks best first, so neither
            direction above is lit while it is picked, and a press on either,
            or on a metric's radio, is a ranking by that metric. It charts and
            bounds like the rows under it; where they pick an aggregate, it
            picks the trip length, which re-scores the held hours and fetches
            nothing. */}
        <div className={`flex min-w-0 items-center ${METRIC_LABEL_PITCH} ${pointSample ? 'col-span-2' : ''}`}>
          {/* The (i) beside the name and outside its label, so a press on it
              never picks the score. */}
          <span className="flex min-w-0 flex-1 items-center">
            <label className={`${CHOICE_ROW} min-w-0`}>
              <input
                type="radio"
                name="sort_metric"
                checked={byScore}
                onChange={onRankByScore}
                className={CHOICE_INPUT}
              />
              <span className="truncate">{SCORE_COL.label}</span>
            </label>
            {!phone && <ScoreInfoButton inLine />}
          </span>
          {chartToggle('score', SCORE_COL.label, false)}
        </div>
        {!pointSample && (
          <div className={`relative flex ${byScore ? '' : MUTED}`}>
            <MenuSelect
              label="Trip length"
              value={String(tripHours)}
              options={TRIP_OPTIONS}
              onChange={(v) => setTripHours(Number(v) as TripHours)}
              sheet={phone}
              className={`${SELECT_W_AGGREGATE} px-2 py-0.5`}
            />
          </div>
        )}
        {EDGES.map(([edge, aggregate], i) => (
          <input
            key={edge}
            id={`${SCORE_BOUNDS.id}-${edge}`}
            type="number"
            step={1}
            min={0}
            max={100}
            placeholder="score"
            aria-label={`${SCORE_COL.label} ${aggregate}. ${SCORE_BOUNDS.hint[i]}`}
            aria-invalid={inverted.has('score') ? true : undefined}
            value={constraints[FAMILY_BOUNDS.score[i]] ?? ''}
            onChange={(e) =>
              setConstraints({
                ...constraints,
                [FAMILY_BOUNDS.score[i]]: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className={`${METRIC_BOX} ${DISABLED}`}
          />
        ))}
        {RANKED_FAMILIES.map((family) => {
          const rowKey = rowKeys[family]
          const isActive = !byScore && familyOf(sortBy) === family
          const bounds = BOUNDS[family]
          const edgeKeys = FAMILY_BOUNDS[family]
          // The window or the models cannot answer this metric: its radio, its
          // aggregate and its boxes grey and take no input, the boxes keeping
          // what they hold. A ranking already on it stays checked, and the
          // gate blocks it with the line that says why.
          const inert = unanswered.has(family)
          return (
            <Fragment key={family}>
              {/* The cell's own margin sets the row pitch (32px on a fine
                  pointer), so the radio and the bound boxes pass the 24px
                  spacing test without any of them growing (#687). The label
                  takes what the chart toggle leaves, and the toggle stands at
                  the cell's far edge, 6px from the aggregate, so a short name
                  leaves room between the two presses. */}
              <div className={`flex min-w-0 items-center ${METRIC_LABEL_PITCH} ${pointSample ? 'col-span-2' : ''}`}>
                <label
                  className={`${CHOICE_ROW} min-w-0 flex-1`}
                  title={inert ? undefined : bounds.note}
                >
                  <input
                    type="radio"
                    name="sort_metric"
                    checked={isActive}
                    disabled={inert}
                    onChange={() => setSortBy(rowKey)}
                    className={CHOICE_INPUT}
                  />
                  <span className="truncate">{NOUN[family]}</span>
                </label>
                {chartToggle(family, NOUN[family], inert)}
              </div>
              {!pointSample && (
                // flex, not block: an inline-level select in a block
                // wrapper reserves baseline descender space below itself,
                // which read as the dropdown sitting ~1px lower than the
                // boxes it must align with.
                <div className={`relative flex ${isActive || inert ? '' : MUTED}`}>
                  {/* py-0.5 is SEGMENT_ITEM_SHAPE's own vertical padding, so the
                      dropdown, the boxes and the segment above are the
                      same height. */}
                  {/* The one menu at a desk and its sheet on a phone (record
                      0252), so the aggregate is a field trigger like every other. */}
                  <MenuSelect
                    label={`${NOUN[family]} aggregate`}
                    value={rowKey}
                    options={AGGREGATE_OPTIONS[family]}
                    onChange={setSortBy}
                    disabled={inert}
                    sheet={phone}
                    className={`${SELECT_W_AGGREGATE} px-2 py-0.5`}
                  />
                </div>
              )}
              {EDGES.map(([edge, aggregate], i) => (
                <input
                  key={edge}
                  id={`${bounds.id}-${edge}`}
                  title={inert ? undefined : bounds.note}
                  type="number"
                  step={bounds.step}
                  placeholder={BOX_PLACEHOLDER[family]}
                  aria-label={`${NOUN[family]} ${aggregate}. ${bounds.hint[i]}`}
                  aria-invalid={!inert && inverted.has(family) ? true : undefined}
                  disabled={inert}
                  value={constraints[edgeKeys[i]] ?? ''}
                  onChange={(e) =>
                    setConstraints({
                      ...constraints,
                      [edgeKeys[i]]: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className={`${METRIC_BOX} ${DISABLED}`}
                />
              ))}
            </Fragment>
          )
        })}
        {/* Under the two box columns, on their outer edges, so the one
            control with no label sits where every bound it clears does. */}
        <button
          onClick={onClearFilters}
          disabled={!filtersActive}
          className={`${BUTTON_SECONDARY} ${DISABLED} col-span-2 col-start-3 mt-0.5`}
        >
          Clear filters
        </button>
      </div>
    </PanelSection>
  )
}
