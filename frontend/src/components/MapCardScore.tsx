import { CARD_TEXT } from '../styles'
import { SCORE_LOSS_COLOR, SCORE_SCALE, colorOnScale, scoreBadgeInk } from '../utils/colors'
import { clamp } from '../utils/numbers'
import { INK_COLOR, LABEL_COLOR, SECTION_BAND_COLOR } from '../utils/popup/popupChrome'
import { BEST_WINDOW } from '../utils/score/bestWindow'
import type { StripBar } from '../utils/score/scoreStrip'

// The body of a ranked card's score section (records 0361 and 0366): the
// badge beside the best window, a bar for every daylight hour, and where the
// points went.

/**
 * How strongly each loss's red stands over the band, largest loss first
 * (record 0398): a step lighter each, so five segments side by side still
 * part, and the lightest still reads off the band in both themes.
 */
const LOSS_SHADES = [100, 72, 52, 38, 28] as const
/** The bar's height, and a row's under it. */
const BAR_PX = 18
const ROW_PX = 18
/** From the bar to the first row, and between two rows: the lanes a line turns in. */
const TOP_PX = 12
const GAP_PX = 8
/**
 * A row's three cells at fixed widths, so every number ends at one x, which
 * is where the lines run in: the swatch, the name (7em holds `Precipitation`
 * at the body's 12px with room) and the points.
 */
const SWATCH_PX = 10
const ROW_GAP_PX = 6
const NAME_EM = 7
const POINTS_EM = 2.25
/** Where every row's points end, from the bar's left edge. */
const POINTS_END = `(${SWATCH_PX + 2 * ROW_GAP_PX}px + ${NAME_EM + POINTS_EM}em)`
/** The x a line turns down at when its segment stands over the names rather than past the points. */
const PAST_POINTS = `(${POINTS_END} + 12px)`
/** How tall the strip's bars stand at a score of 100, and the room the best stretch's underline takes. */
const STRIP_PX = 24
const STRIP_LINE_PX = 4

interface Props {
  score: number
  when: string | null
  days: readonly (readonly StripBar[])[]
  losses: readonly { label: string; points: number }[]
}

export default function MapCardScore({ score, when, days, losses }: Props) {
  return (
    <>
      {/* The badge, then the best window's label over its day and hours, a key
          over its value, stepped as a line's are (record 0383). */}
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className={CARD_TEXT.badge}
          style={{ background: colorOnScale(score, SCORE_SCALE), color: scoreBadgeInk(score) }}
        >
          {score}
        </span>
        {when !== null && (
          <div className="flex min-w-0 flex-col">
            <span className={`${CARD_TEXT.small} ${CARD_TEXT.bold}`} style={{ color: INK_COLOR }}>
              {BEST_WINDOW}
            </span>
            <span className="truncate" style={{ color: LABEL_COLOR }}>
              {when}
            </span>
          </div>
        )}
      </div>
      <HourStrip days={days} />
      <ScoreBreakdown score={score} losses={losses} />
    </>
  )
}

/**
 * Every daylight hour in the window as a bar, grouped by day (record 0366):
 * each as tall as its score out of 100 and in its colour, and the best
 * stretch underlined in the ink, so the reader sees where the badge's hours
 * fall among the rest. Each day is as wide as its hours, so every bar is one
 * width. Hidden from a screen reader, which hears the best window named in
 * words above it.
 */
function HourStrip({ days }: Pick<Props, 'days'>) {
  const shown = days.filter((day) => day.length > 0)
  if (shown.length === 0) return null
  return (
    <div aria-hidden="true" className="my-1.5 flex gap-1" style={{ height: STRIP_PX + STRIP_LINE_PX }}>
      {shown.map((hours, day) => (
        <span key={day} className="flex h-full min-w-0 gap-px" style={{ flex: `${hours.length} 1 0` }}>
          {hours.map(({ score, best }, hour) => (
            <span key={hour} className="flex h-full min-w-px flex-[1_1_0] flex-col justify-end">
              <span
                className={CARD_TEXT.hour}
                style={{ height: `max(2px, ${clamp(score, 0, 100)}%)`, background: colorOnScale(score, SCORE_SCALE) }}
              />
              <span className="mt-0.5 h-0.5" style={{ background: best ? INK_COLOR : 'transparent' }} />
            </span>
          ))}
        </span>
      ))}
    </div>
  )
}

/**
 * Where a score's points went (record 0398): one bar a hundred wide, the
 * score in its own colour and then a segment for each factor that took points,
 * largest first, each a step lighter, so the bar is the sum the badge is.
 * Under it one row per factor that took points, its swatch, its name and what
 * it took (`-49`), and a thin line in the segment's colour from the segment
 * down and into the right of its number. A factor that cost nothing, or that
 * the forecast never answered, has no row (TJ, PR 1048, 2026-12-11).
 *
 * The rows go largest first, as the segments do left to right, so a line only
 * ever runs left of every line after it, and none cross. A segment whose
 * middle stands over the names goes round by the lane above its row, past the
 * points, and in from the right. Each line is up to four hairlines placed by
 * `calc`, from the segment's middle (a share of the bar, less the 1px gaps
 * before it) to the fixed end of the points, so nothing is measured. The
 * score's number stands in its segment where it fits, in the badge's ink; a
 * loss's number is its row's, because the red's lighter steps cannot carry a
 * number at 4.5:1. The bar and the lines are hidden from a screen reader,
 * which hears each row's name and points.
 */
export function ScoreBreakdown({ score, losses }: Pick<Props, 'score' | 'losses'>) {
  const taken = losses
    .filter((l) => l.points > 0)
    .map((l, i) => ({ ...l, i }))
    .sort((a, b) => b.points - a.points || a.i - b.i)
    .map((l, j) => ({
      ...l,
      color: `color-mix(in srgb, ${SCORE_LOSS_COLOR} ${LOSS_SHADES[Math.min(j, LOSS_SHADES.length - 1)]}%, ${SECTION_BAND_COLOR})`,
    }))
  const gaps = taken.length + (score > 0 ? 1 : 0) - 1
  // A number fits where its share of a bar at least 300px wide holds its digits.
  const numberFits = score * 3 >= String(score).length * 7 + 8
  let before = Math.max(score, 0)
  const lines = taken.map(({ label, points, color }, j) => {
    // The segment's middle: its share of the bar less the gaps' share, plus the gaps before it.
    const mid = before + points / 2
    const x = `(${mid}% + ${j + (score > 0 ? 1 : 0) - (mid * gaps) / 100}px)`
    before += points
    const top = BAR_PX + TOP_PX + j * (ROW_PX + GAP_PX)
    const lane = top - (j === 0 ? TOP_PX : GAP_PX) / 2
    const middle = top + ROW_PX / 2
    const turn = `max(${x}, ${PAST_POINTS})`
    const edge = `1px solid ${color}`
    return (
      <span key={label}>
        <span className="absolute" style={{ left: `calc${x}`, top: BAR_PX, height: lane - BAR_PX, borderLeft: edge }} />
        <span className="absolute" style={{ left: `calc${x}`, top: lane, width: `calc(${turn} - ${x})`, borderTop: edge }} />
        <span className="absolute" style={{ left: turn, top: lane, height: middle - lane, borderLeft: edge }} />
        <span
          className="absolute"
          style={{ left: `calc(${POINTS_END} + 4px)`, top: middle, width: `calc(${turn} - ${POINTS_END} - 4px)`, borderTop: edge }}
        />
      </span>
    )
  })
  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className={`flex gap-px overflow-hidden ${CARD_TEXT.bar}`}
        style={{ height: BAR_PX, background: SECTION_BAND_COLOR }}
      >
        {score > 0 && (
          <span
            className={CARD_TEXT.segment}
            style={{ flex: `${score} 1 0`, background: colorOnScale(score, SCORE_SCALE), color: scoreBadgeInk(score) }}
          >
            {numberFits && score}
          </span>
        )}
        {taken.map(({ label, points, color }) => (
          <span key={label} className={CARD_TEXT.segment} style={{ flex: `${points} 1 0`, background: color }} />
        ))}
      </div>
      {taken.length > 0 && (
        <>
          <div
            className="grid items-center"
            style={{
              gridTemplateColumns: `${SWATCH_PX}px ${NAME_EM}em ${POINTS_EM}em`,
              gridAutoRows: ROW_PX,
              columnGap: ROW_GAP_PX,
              rowGap: GAP_PX,
              paddingTop: TOP_PX,
            }}
          >
            {taken.map(({ label, points, color }) => [
              <span
                key={`${label} swatch`}
                aria-hidden="true"
                className={CARD_TEXT.mark}
                style={{ width: SWATCH_PX, height: SWATCH_PX, background: color }}
              />,
              <span key={`${label} name`} className="truncate" style={{ color: INK_COLOR }}>
                {label}
              </span>,
              <span
                key={`${label} points`}
                className={`text-right ${CARD_TEXT.value} ${CARD_TEXT.bold}`}
                style={{ color: INK_COLOR }}
              >
                {`-${points}`}
              </span>,
            ])}
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {lines}
          </div>
        </>
      )}
    </div>
  )
}
